/* 官方開放資料 API 串接模組（CWA 中央氣象署 + MOENV 環境部）
 * - 純前端直連 HTTPS，絕不寫死任何 API Key
 * - 內建 Haversine 距離配對、蒲福風級換算、體感溫度計算、逾時/CORS 錯誤處理與精簡 localStorage 快取
 */

window.TW_API = (() => {
  const { normalizeTW, getCountyByName } = window.TW_DATA;

  const STORAGE_KEYS = {
    API_KEYS: 'tw_weather_api_keys_v1',
    LAST_RESULT: 'tw_weather_last_result_v1',
    CACHE_OBS: 'tw_weather_cache_obs_v1',
    CACHE_UV_MAX: 'tw_weather_cache_uvmax_v1',
    CACHE_AQI: 'tw_weather_cache_aqi_v1',
    CACHE_ASTRO_PREFIX: 'tw_weather_cache_astro_v1_',
    CACHE_FC_PREFIX: 'tw_weather_cache_fc_v1_'
  };

  const TTL = {
    OBS: 10 * 60 * 1000,          // 10 分鐘
    FORECAST: 30 * 60 * 1000,     // 30 分鐘
    AQI: 30 * 60 * 1000,          // 30 分鐘
    UV_MAX: 60 * 60 * 1000,       // 60 分鐘
    ASTRO: 12 * 60 * 60 * 1000    // 12 小時
  };

  const FETCH_TIMEOUT_MS = 12000;

  // ---------- Storage Helpers ----------
  function safeGetJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function safeSetJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // 容量不足時清除縣市預報與天文快取後重試一次
      if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
        try {
          const toRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.startsWith(STORAGE_KEYS.CACHE_FC_PREFIX) || k.startsWith(STORAGE_KEYS.CACHE_ASTRO_PREFIX))) {
              if (k !== key) toRemove.push(k);
            }
          }
          toRemove.forEach((k) => localStorage.removeItem(k));
          localStorage.setItem(key, JSON.stringify(value));
        } catch {
          // 仍失敗則忽略快取，不影響畫面顯示
        }
      }
    }
  }

  function getApiKeys() {
    const saved = safeGetJSON(STORAGE_KEYS.API_KEYS);
    return {
      cwa: saved && typeof saved.cwa === 'string' ? saved.cwa.trim() : '',
      moenv: saved && typeof saved.moenv === 'string' ? saved.moenv.trim() : ''
    };
  }

  function saveApiKeys({ cwa, moenv }) {
    safeSetJSON(STORAGE_KEYS.API_KEYS, {
      cwa: String(cwa || '').trim(),
      moenv: String(moenv || '').trim()
    });
  }

  function clearDataCache() {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith('tw_weather_cache_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  }

  function getLastResult() {
    return safeGetJSON(STORAGE_KEYS.LAST_RESULT);
  }

  function saveLastResult(result) {
    safeSetJSON(STORAGE_KEYS.LAST_RESULT, result);
  }

  function readCache(key, ttlMs, forceRefresh) {
    if (forceRefresh) return null;
    const entry = safeGetJSON(key);
    if (!entry || !entry.ts || !('data' in entry)) return null;
    if (Date.now() - entry.ts > ttlMs) return null;
    return entry;
  }

  function writeCache(key, data) {
    const entry = { ts: Date.now(), data };
    safeSetJSON(key, entry);
    return entry;
  }

  // ---------- Taiwan Time Utilities (Asia/Taipei) ----------
  function getTaiwanDateParts(date = new Date()) {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    const parts = {};
    for (const p of fmt.formatToParts(date)) {
      if (p.type !== 'literal') parts[p.type] = p.value;
    }
    const hour = parts.hour === '24' ? '00' : parts.hour;
    return {
      dateStr: `${parts.year}-${parts.month}-${parts.day}`,
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      hour: Number(hour),
      minute: Number(parts.minute)
    };
  }

  function addDaysToDateStr(dateStr, deltaDays) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }

  function getWeekdayLabel(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const map = ['日', '一', '二', '三', '四', '五', '六'];
    return map[dt.getUTCDay()];
  }

  function parseCwaDateTime(str) {
    if (!str) return null;
    const s = String(str).trim().replace(' ', 'T');
    // 若缺少時區資訊，視為臺灣時間 +08:00
    const normalized = /[Z+-]\d{2}:?\d{2}$|Z$/.test(s) ? s : `${s}+08:00`;
    const d = new Date(normalized);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function formatShortTime(tsOrStr) {
    const d = typeof tsOrStr === 'number' ? new Date(tsOrStr) : parseCwaDateTime(tsOrStr);
    if (!d || Number.isNaN(d.getTime())) return '--:--';
    const p = getTaiwanDateParts(d);
    return `${String(p.month).padStart(2, '0')}/${String(p.day).padStart(2, '0')} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
  }

  // ---------- Geo & Meteorology Helpers ----------
  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function parseValidNumber(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'string') {
      const s = val.trim();
      if (!s || s === '-' || s === 'X' || s === 'ND') return null;
      if (s === 'T') return 0; // 微量雨量
      const m = s.match(/-?\d+(\.\d+)?/);
      if (!m) return null;
      const n = Number(m[0]);
      if (!Number.isFinite(n) || n <= -90) return null;
      return n;
    }
    const n = Number(val);
    if (!Number.isFinite(n) || n <= -90) return null;
    return n;
  }

  // m/s → 蒲福風級（WMO / 中央氣象署標準）
  function msToBeaufort(msVal) {
    if (msVal === null || msVal === undefined) return null;
    if (typeof msVal === 'string' && msVal.includes('>=')) {
      const num = parseValidNumber(msVal);
      if (num !== null) {
        const level = msToBeaufort(num);
        return level !== null ? level : null;
      }
    }
    const v = Number(msVal);
    if (!Number.isFinite(v) || v < 0) return null;
    const thresholds = [0.2, 1.5, 3.3, 5.4, 7.9, 10.7, 13.8, 17.1, 20.7, 24.4, 28.4, 32.6, 36.9, 41.4, 46.1, 50.9, 56.0];
    for (let i = 0; i < thresholds.length; i++) {
      if (v <= thresholds[i]) return i;
    }
    return 17;
  }

  function formatBeaufort(val, isDirectScale = false) {
    if (val === null || val === undefined || val === '') return '--';
    const rawStr = String(val).trim();
    if (isDirectScale) {
      const num = parseValidNumber(rawStr);
      if (num === null) return '--';
      if (rawStr.includes('>=')) return `${Math.round(num)}級+`;
      return `${Math.round(num)}級`;
    }
    const level = msToBeaufort(rawStr);
    if (level === null) return '--';
    return `${level}級`;
  }

  // 中央氣象署採用的 Steadman 體感溫度公式（結合即時溫濕風）
  function calcApparentTemp(tempC, rhPct, windMs) {
    if (tempC === null || rhPct === null || windMs === null) return null;
    if (!Number.isFinite(tempC) || !Number.isFinite(rhPct) || !Number.isFinite(windMs)) return null;
    const e = (rhPct / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
    const at = tempC + 0.33 * e - 0.7 * windMs - 4.0;
    return Math.round(at * 10) / 10;
  }

  function getAqiLevel(aqi) {
    if (aqi === null || aqi === undefined || !Number.isFinite(aqi)) {
      return { level: 'none', colorClass: '' };
    }
    if (aqi <= 50) return { level: 'good', colorClass: '' };
    if (aqi <= 100) return { level: 'moderate', colorClass: '' };
    if (aqi <= 150) return { level: 'sensitive', colorClass: 'warn-orange' };
    if (aqi <= 200) return { level: 'unhealthy', colorClass: 'warn-red' };
    return { level: 'very-unhealthy', colorClass: 'warn-purple' };
  }

  function getUvLevel(uv) {
    if (uv === null || uv === undefined || !Number.isFinite(uv)) {
      return { level: 'none', colorClass: '' };
    }
    if (uv < 8) return { level: 'normal', colorClass: '' };
    if (uv < 11) return { level: 'very-high', colorClass: 'warn-orange' };
    return { level: 'extreme', colorClass: 'warn-purple' };
  }

  // ---------- HTTP Fetch with Timeout & Concise Error Messages ----------
  async function fetchJson(url, sourceLabel) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error(`${sourceLabel} 金鑰無效或無權限`);
        }
        if (res.status === 429) {
          throw new Error(`${sourceLabel} 請求過於頻繁`);
        }
        throw new Error(`${sourceLabel} 回應異常 (${res.status})`);
      }

      const data = await res.json();
      if (data && data.success === 'false') {
        throw new Error(`${sourceLabel} 金鑰錯誤或無資料`);
      }
      if (data && typeof data === 'object' && data.error) {
        throw new Error(`${sourceLabel} 錯誤`);
      }
      return data;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error(`${sourceLabel} 連線逾時`);
      }
      // TypeError 通常代表斷線或 CORS 被擋
      if (err && err.name === 'TypeError') {
        throw new Error(`${sourceLabel} 無法連線或受 CORS 限制`);
      }
      throw err instanceof Error ? err : new Error(`${sourceLabel} 讀取失敗`);
    } finally {
      clearTimeout(timer);
    }
  }

  // ---------- CWA Observation Parsing (O-A0003-001 + O-A0001-001) ----------
  function extractWgs84(geoInfo) {
    const coords = geoInfo && (geoInfo.Coordinates || geoInfo.coordinates);
    if (!Array.isArray(coords) || coords.length === 0) return null;
    const wgs = coords.find((c) => (c.CoordinateName || c.coordinateName) === 'WGS84') || coords[0];
    const lat = Number(wgs.StationLatitude ?? wgs.stationLatitude);
    const lon = Number(wgs.StationLongitude ?? wgs.stationLongitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat, lon };
  }

  function normalizeObsStations(json, sourceTag) {
    const list = json?.records?.Station || json?.records?.station || [];
    if (!Array.isArray(list)) return [];

    const out = [];
    for (const s of list) {
      const geo = s.GeoInfo || s.geoInfo || {};
      const ll = extractWgs84(geo);
      if (!ll) continue;

      const we = s.WeatherElement || s.weatherElement || {};
      const temp = parseValidNumber(we.AirTemperature ?? we.airTemperature);
      const rh = parseValidNumber(we.RelativeHumidity ?? we.relativeHumidity);
      const windMs = parseValidNumber(we.WindSpeed ?? we.windSpeed);
      const uvRaw = parseValidNumber(we.UVIndex ?? we.uvIndex);
      const uv = uvRaw !== null && uvRaw >= 0 && uvRaw <= 25 ? Math.round(uvRaw * 10) / 10 : null;
      const precipRaw = we.Now?.Precipitation ?? we.now?.precipitation ?? null;
      const precip = parseValidNumber(precipRaw);
      const weatherRaw = String(we.Weather ?? we.weather ?? '').trim();
      const weather = weatherRaw === '-99' ? '' : weatherRaw;
      const county = normalizeTW(geo.CountyName || geo.countyName || '');
      const town = normalizeTW(geo.TownName || geo.townName || '');
      const obsTime = s.ObsTime?.DateTime || s.obsTime?.dateTime || '';

      if (temp === null && uv === null) continue;

      out.push({
        id: String(s.StationId || s.StationID || s.stationId || ''),
        name: String(s.StationName || s.stationName || ''),
        county,
        town,
        lat: ll.lat,
        lon: ll.lon,
        temp,
        rh,
        windMs,
        precip,
        weather,
        uv,
        obsTime,
        src: sourceTag
      });
    }
    return out;
  }

  async function getObservations(cwaKey, forceRefresh = false) {
    const cached = readCache(STORAGE_KEYS.CACHE_OBS, TTL.OBS, forceRefresh);
    if (cached) return { stations: cached.data, fetchedAt: cached.ts, fromCache: true };

    const base = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore';
    const [r3, r1] = await Promise.allSettled([
      fetchJson(`${base}/O-A0003-001?Authorization=${encodeURIComponent(cwaKey)}&format=JSON`, 'CWA 綜觀站'),
      fetchJson(`${base}/O-A0001-001?Authorization=${encodeURIComponent(cwaKey)}&format=JSON`, 'CWA 氣象站')
    ]);

    const stations = [];
    if (r3.status === 'fulfilled') {
      stations.push(...normalizeObsStations(r3.value, 'O-A0003-001'));
    }
    if (r1.status === 'fulfilled') {
      stations.push(...normalizeObsStations(r1.value, 'O-A0001-001'));
    }

    if (stations.length === 0) {
      const reason =
        (r3.status === 'rejected' && r3.reason?.message) ||
        (r1.status === 'rejected' && r1.reason?.message) ||
        'CWA 觀測站無可用資料';
      // 若網路失敗但有過期快取，回退使用
      const stale = safeGetJSON(STORAGE_KEYS.CACHE_OBS);
      if (stale?.data?.length) {
        return { stations: stale.data, fetchedAt: stale.ts, fromCache: true, error: reason };
      }
      throw new Error(reason);
    }

    const entry = writeCache(STORAGE_KEYS.CACHE_OBS, stations);
    return { stations, fetchedAt: entry.ts, fromCache: false };
  }

  // ---------- CWA Daily Max UV (O-A0005-001) ----------
  async function getDailyUvMax(cwaKey, forceRefresh = false) {
    const cached = readCache(STORAGE_KEYS.CACHE_UV_MAX, TTL.UV_MAX, forceRefresh);
    if (cached) return { map: cached.data, fetchedAt: cached.ts, fromCache: true };

    const url = `https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0005-001?Authorization=${encodeURIComponent(cwaKey)}&format=JSON`;
    const json = await fetchJson(url, 'CWA 紫外線');

    const we = json?.records?.weatherElement || json?.records?.WeatherElement || {};
    const locs = we.location || we.Location || [];
    const date = we.Date || we.date || '';
    const map = {};
    if (Array.isArray(locs)) {
      for (const l of locs) {
        const sid = String(l.StationID || l.StationId || l.stationId || '');
        const uv = parseValidNumber(l.UVIndex ?? l.uvIndex);
        if (sid && uv !== null && uv >= 0 && uv <= 25) {
          map[sid] = uv;
        }
      }
    }

    const payload = { date, values: map };
    const entry = writeCache(STORAGE_KEYS.CACHE_UV_MAX, payload);
    return { map: payload, fetchedAt: entry.ts, fromCache: false };
  }

  // ---------- CWA Township 3-day Forecast (F-D0047-xxx) ----------
  function parseForecastLocations(json) {
    const rootLocs = json?.records?.Locations || json?.records?.locations;
    const group = Array.isArray(rootLocs) ? rootLocs[0] : rootLocs;
    const locList = group?.Location || group?.location || [];
    if (!Array.isArray(locList)) return [];

    return locList.map((loc) => {
      const name = normalizeTW(loc.LocationName || loc.locationName || '');
      const lat = Number(loc.Latitude ?? loc.lat ?? NaN);
      const lon = Number(loc.Longitude ?? loc.lon ?? NaN);
      const elements = loc.WeatherElement || loc.weatherElement || [];

      const byType = {
        temp: [],
        at: [],
        pop: [],
        ws: [],
        wx: []
      };

      for (const el of elements) {
        const ename = String(el.ElementName || el.elementName || '').trim();
        const times = el.Time || el.time || [];
        if (!Array.isArray(times)) continue;

        for (const t of times) {
          const evList = t.ElementValue || t.elementValue || [];
          const ev = Array.isArray(evList) ? (evList[0] || {}) : evList;
          const timeStr = t.DataTime || t.dataTime || t.StartTime || t.startTime || '';
          const endStr = t.EndTime || t.endTime || '';
          const startMs = parseCwaDateTime(timeStr)?.getTime() ?? null;
          const endMs = endStr ? (parseCwaDateTime(endStr)?.getTime() ?? null) : null;
          if (startMs === null) continue;

          if (ename === '溫度' || ename === 'T') {
            const v = parseValidNumber(ev.Temperature ?? ev.value);
            if (v !== null) byType.temp.push({ t: startMs, v });
          } else if (ename === '體感溫度' || ename === 'AT') {
            const v = parseValidNumber(ev.ApparentTemperature ?? ev.value);
            if (v !== null) byType.at.push({ t: startMs, v });
          } else if (ename.includes('降雨機率') || ename === 'PoP6h' || ename === 'PoP3h' || ename === 'PoP12h') {
            const v = parseValidNumber(ev.ProbabilityOfPrecipitation ?? ev.value);
            if (v !== null) byType.pop.push({ t: startMs, e: endMs || startMs + 3 * 3600000, v });
          } else if (ename === '風速' || ename === 'WS') {
            const wsMs = parseValidNumber(ev.WindSpeed ?? ev.value);
            const bf = ev.BeaufortScale ?? ev.beaufortScale ?? null;
            byType.ws.push({
              t: startMs,
              ms: wsMs,
              bf: bf !== null ? String(bf).trim() : null
            });
          } else if (ename === '天氣現象' || ename === 'Wx') {
            const wxText = String(ev.Weather ?? ev.weather ?? ev.value ?? '').trim();
            const wxCode = String(ev.WeatherCode ?? ev.weatherCode ?? '').trim();
            if (wxText) {
              byType.wx.push({ t: startMs, e: endMs || startMs + 3 * 3600000, wx: wxText, code: wxCode });
            }
          }
        }
      }

      // 依時間排序
      for (const k of Object.keys(byType)) {
        byType[k].sort((a, b) => a.t - b.t);
      }

      return {
        name,
        lat: Number.isFinite(lat) ? lat : null,
        lon: Number.isFinite(lon) ? lon : null,
        el: byType
      };
    });
  }

  async function getCountyForecast(cwaKey, countyName, forceRefresh = false) {
    const countyInfo = getCountyByName(countyName);
    if (!countyInfo) {
      throw new Error(`找不到縣市「${countyName}」`);
    }

    const cacheKey = `${STORAGE_KEYS.CACHE_FC_PREFIX}${countyInfo.dataset3d}`;
    const cached = readCache(cacheKey, TTL.FORECAST, forceRefresh);
    if (cached) return { county: countyInfo.name, towns: cached.data, fetchedAt: cached.ts, fromCache: true };

    const url = `https://opendata.cwa.gov.tw/api/v1/rest/datastore/${countyInfo.dataset3d}?Authorization=${encodeURIComponent(cwaKey)}&format=JSON`;
    try {
      const json = await fetchJson(url, 'CWA 鄉鎮預報');
      const towns = parseForecastLocations(json);
      if (!towns.length) {
        throw new Error('CWA 鄉鎮預報無可用資料');
      }
      const entry = writeCache(cacheKey, towns);
      return { county: countyInfo.name, towns, fetchedAt: entry.ts, fromCache: false };
    } catch (err) {
      const stale = safeGetJSON(cacheKey);
      if (stale?.data?.length) {
        return { county: countyInfo.name, towns: stale.data, fetchedAt: stale.ts, fromCache: true, error: err.message };
      }
      throw err;
    }
  }

  function pickAtTime(list, targetMs, fallbackNearest = true) {
    if (!Array.isArray(list) || !list.length) return null;
    // 優先找區間涵蓋 [t, e)
    for (const item of list) {
      if (item.e !== undefined && targetMs >= item.t && targetMs < item.e) {
        return item;
      }
    }
    if (!fallbackNearest) return null;
    let best = list[0];
    let bestDiff = Math.abs(list[0].t - targetMs);
    for (let i = 1; i < list.length; i++) {
      const diff = Math.abs(list[i].t - targetMs);
      if (diff < bestDiff) {
        best = list[i];
        bestDiff = diff;
      }
    }
    return best;
  }

  function buildForecastViews(townObj, nowMs = Date.now()) {
    const todayStr = getTaiwanDateParts(new Date(nowMs)).dateStr;
    const el = townObj.el || {};

    // 建立明天 24 小時（逐 3 小時：00, 03, 06, 09, 12, 15, 18, 21）
    const tomorrowStr = addDaysToDateStr(todayStr, 1);
    const tomorrowRows = [];
    for (const hr of [0, 3, 6, 9, 12, 15, 18, 21]) {
      const hh = String(hr).padStart(2, '0');
      const slotMs = parseCwaDateTime(`${tomorrowStr}T${hh}:00:00+08:00`).getTime();
      const tempItem = pickAtTime(el.temp, slotMs);
      const atItem = pickAtTime(el.at, slotMs);
      const popItem = pickAtTime(el.pop, slotMs);
      const wsItem = pickAtTime(el.ws, slotMs);
      const wxItem = pickAtTime(el.wx, slotMs);

      const windLabel = wsItem?.bf
        ? formatBeaufort(wsItem.bf, true)
        : formatBeaufort(wsItem?.ms, false);

      tomorrowRows.push({
        timeLabel: `${hh}:00`,
        wx: wxItem?.wx || '',
        wxCode: wxItem?.code || '',
        temp: tempItem ? Math.round(tempItem.v) : null,
        at: atItem ? Math.round(atItem.v) : null,
        pop: popItem ? Math.round(popItem.v) : null,
        wind: windLabel
      });
    }

    // 建立未來三天（今天 / 明天 / 後天）摘要
    const threeDays = [];
    for (let offset = 0; offset < 3; offset++) {
      const dateStr = addDaysToDateStr(todayStr, offset);
      const dayStart = parseCwaDateTime(`${dateStr}T00:00:00+08:00`).getTime();
      const dayEnd = dayStart + 24 * 3600 * 1000;

      const temps = (el.temp || []).filter((x) => x.t >= dayStart && x.t < dayEnd).map((x) => x.v);
      const ats = (el.at || []).filter((x) => x.t >= dayStart && x.t < dayEnd).map((x) => x.v);
      const pops = (el.pop || []).filter((x) => x.t < dayEnd && x.e > dayStart).map((x) => x.v);
      const winds = (el.ws || []).filter((x) => x.t >= dayStart && x.t < dayEnd);

      const noonMs = dayStart + 12 * 3600 * 1000;
      const nightMs = dayStart + 21 * 3600 * 1000;
      const wxDay = pickAtTime(el.wx, noonMs);
      const wxNight = pickAtTime(el.wx, nightMs);

      let maxWindLabel = '--';
      if (winds.length) {
        let bestMs = -1;
        let bestBf = null;
        for (const w of winds) {
          if (w.ms !== null && w.ms > bestMs) {
            bestMs = w.ms;
            bestBf = w.bf;
          } else if (w.ms === null && w.bf) {
            bestBf = w.bf;
          }
        }
        if (bestBf) maxWindLabel = formatBeaufort(bestBf, true);
        else if (bestMs >= 0) maxWindLabel = formatBeaufort(bestMs, false);
      }

      const [, mm, dd] = dateStr.split('-');
      const dayTitles = ['今天', '明天', '後天'];

      threeDays.push({
        dateStr,
        label: dayTitles[offset],
        dateShort: `${Number(mm)}/${Number(dd)}`,
        weekday: getWeekdayLabel(dateStr),
        wxDay: wxDay?.wx || '',
        wxDayCode: wxDay?.code || '',
        wxNight: wxNight?.wx || '',
        tempMin: temps.length ? Math.round(Math.min(...temps)) : null,
        tempMax: temps.length ? Math.round(Math.max(...temps)) : null,
        atMin: ats.length ? Math.round(Math.min(...ats)) : null,
        atMax: ats.length ? Math.round(Math.max(...ats)) : null,
        popMax: pops.length ? Math.round(Math.max(...pops)) : null,
        windMax: maxWindLabel
      });
    }

    // 目前時段的預報補充（降雨機率、備用體感/溫度/風速/天氣）
    const curTemp = pickAtTime(el.temp, nowMs);
    const curAt = pickAtTime(el.at, nowMs);
    const curPop = pickAtTime(el.pop, nowMs);
    const curWs = pickAtTime(el.ws, nowMs);
    const curWx = pickAtTime(el.wx, nowMs);

    return {
      now: {
        temp: curTemp ? Math.round(curTemp.v * 10) / 10 : null,
        at: curAt ? Math.round(curAt.v * 10) / 10 : null,
        pop: curPop ? Math.round(curPop.v) : null,
        windMs: curWs?.ms ?? null,
        windBf: curWs?.bf ?? null,
        wx: curWx?.wx || '',
        wxCode: curWx?.code || ''
      },
      tomorrowDate: tomorrowStr,
      tomorrowRows,
      threeDays
    };
  }

  // ---------- CWA Sunrise / Sunset (A-B0062-001) ----------
  async function getAstronomy(cwaKey, countyName, forceRefresh = false) {
    const cName = normalizeTW(countyName);
    const todayStr = getTaiwanDateParts().dateStr;
    const cacheKey = `${STORAGE_KEYS.CACHE_ASTRO_PREFIX}${cName}_${todayStr}`;
    const cached = readCache(cacheKey, TTL.ASTRO, forceRefresh);
    if (cached) return { days: cached.data, fetchedAt: cached.ts, fromCache: true };

    const endDateStr = addDaysToDateStr(todayStr, 3);
    const base = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore/A-B0062-001';
    const url = `${base}?Authorization=${encodeURIComponent(cwaKey)}&format=JSON&CountyName=${encodeURIComponent(cName)}&timeFrom=${todayStr}&timeTo=${endDateStr}`;

    let json = await fetchJson(url, 'CWA 日出日落');
    let locs = json?.records?.locations?.location || json?.records?.Locations?.Location || [];

    // 若 timeFrom/timeTo 參數未回傳，退回僅帶 CountyName
    if (!Array.isArray(locs) || !locs.length || !(locs[0].time || locs[0].Time || []).length) {
      const fallbackUrl = `${base}?Authorization=${encodeURIComponent(cwaKey)}&format=JSON&CountyName=${encodeURIComponent(cName)}`;
      json = await fetchJson(fallbackUrl, 'CWA 日出日落');
      locs = json?.records?.locations?.location || json?.records?.Locations?.Location || [];
    }

    const wanted = new Set([
      todayStr,
      addDaysToDateStr(todayStr, 1),
      addDaysToDateStr(todayStr, 2)
    ]);

    const matched = locs.find((l) => normalizeTW(l.CountyName || l.countyName || '') === cName) || locs[0];
    const times = matched?.time || matched?.Time || [];
    const days = {};

    for (const t of times) {
      const d = String(t.Date || t.date || '').slice(0, 10);
      if (wanted.has(d)) {
        days[d] = {
          sunrise: t.SunRiseTime || t.sunRiseTime || '--:--',
          sunset: t.SunSetTime || t.sunSetTime || '--:--'
        };
      }
    }

    const entry = writeCache(cacheKey, days);
    return { days, fetchedAt: entry.ts, fromCache: false };
  }

  // ---------- MOENV AQI (aqx_p_432 v2) ----------
  function pickField(obj, keys) {
    if (!obj || typeof obj !== 'object') return undefined;
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(obj, k)) return obj[k];
    }
    const lowerMap = {};
    for (const k of Object.keys(obj)) {
      lowerMap[k.toLowerCase()] = obj[k];
    }
    for (const k of keys) {
      const lk = k.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(lowerMap, lk)) return lowerMap[lk];
    }
    return undefined;
  }

  function extractAqiRecords(json) {
    if (Array.isArray(json)) return json;
    if (!json || typeof json !== 'object') return [];
    const direct = json.records ?? json.Records ?? json.data ?? json.Data ?? json.items ?? json.Items;
    if (Array.isArray(direct)) return direct;
    for (const val of Object.values(json)) {
      if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'object') {
        return val;
      }
    }
    return [];
  }

  async function getAqiStations(moenvKey, forceRefresh = false) {
    const cleanKey = String(moenvKey || '').trim();
    if (!cleanKey) {
      return { stations: [], fetchedAt: null, fromCache: false, error: '未設定 MOENV 金鑰' };
    }
    const cached = readCache(STORAGE_KEYS.CACHE_AQI, TTL.AQI, forceRefresh);
    if (cached) return { stations: cached.data, fetchedAt: cached.ts, fromCache: true };

    const url = `https://data.moenv.gov.tw/api/v2/aqx_p_432?language=zh&offset=0&limit=1000&format=json&api_key=${encodeURIComponent(cleanKey)}`;
    try {
      const json = await fetchJson(url, '環境部 AQI');
      const records = extractAqiRecords(json);
      if (!records.length) {
        const shapeInfo = Array.isArray(json)
          ? 'array(0)'
          : (json && typeof json === 'object' ? `keys: ${Object.keys(json).slice(0, 5).join(', ')}` : typeof json);
        throw new Error(`環境部 AQI 回傳空資料（${shapeInfo}）`);
      }

      const stations = [];
      for (const r of records) {
        const lat = Number(pickField(r, ['latitude', 'Latitude']));
        const lon = Number(pickField(r, ['longitude', 'Longitude']));
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        const aqiVal = parseValidNumber(pickField(r, ['aqi', 'AQI']));
        stations.push({
          site: String(pickField(r, ['sitename', 'SiteName']) || '').trim(),
          county: normalizeTW(pickField(r, ['county', 'County']) || ''),
          lat,
          lon,
          aqi: aqiVal !== null && aqiVal >= 0 ? Math.round(aqiVal) : null,
          status: String(pickField(r, ['status', 'Status']) || '').trim(),
          pubTime: String(pickField(r, ['publishtime', 'PublishTime']) || '').trim()
        });
      }

      if (!stations.length) {
        throw new Error('環境部 AQI 無法解析測站座標');
      }

      const entry = writeCache(STORAGE_KEYS.CACHE_AQI, stations);
      return { stations, fetchedAt: entry.ts, fromCache: false };
    } catch (err) {
      const stale = safeGetJSON(STORAGE_KEYS.CACHE_AQI);
      if (stale?.data?.length) {
        return { stations: stale.data, fetchedAt: stale.ts, fromCache: true, error: err.message };
      }
      return { stations: [], fetchedAt: null, fromCache: false, error: err.message };
    }
  }

  // ---------- Matching Helpers ----------
  function findNearest(stations, lat, lon, filterFn = null) {
    let best = null;
    let bestDist = Infinity;
    for (const s of stations) {
      if (filterFn && !filterFn(s)) continue;
      const d = haversineKm(lat, lon, s.lat, s.lon);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best ? { station: best, distKm: bestDist } : null;
  }

  function findBestObsStation(stations, lat, lon, preferredCounty = null, preferredTown = null) {
    // 1. 若有指定鄉鎮，先找該縣市+鄉鎮內有效氣溫的測站
    if (preferredCounty && preferredTown) {
      const cNorm = normalizeTW(preferredCounty);
      const tNorm = normalizeTW(preferredTown);
      const inTown = stations.filter(
        (s) => s.temp !== null && s.county === cNorm && s.town === tNorm
      );
      if (inTown.length) {
        const syn = inTown.find((s) => s.src === 'O-A0003-001');
        return { station: syn || inTown[0], distKm: null };
      }
    }

    // 2. 以 Haversine 距離配對：若 5km 內有 O-A0003-001 綜觀站（10分鐘更新）優先採用
    const nearAny = findNearest(stations, lat, lon, (s) => s.temp !== null);
    const nearSyn = findNearest(stations, lat, lon, (s) => s.temp !== null && s.src === 'O-A0003-001');

    if (nearSyn && nearSyn.distKm <= 5) return nearSyn;
    if (nearAny && nearSyn && nearSyn.distKm - nearAny.distKm <= 2.5) return nearSyn;
    return nearAny || nearSyn;
  }

  function resolveUv(obsStations, uvMaxPayload, lat, lon) {
    // 優先取最近具即時 UV 的 O-A0003-001 測站
    const nearUv = findNearest(obsStations, lat, lon, (s) => s.src === 'O-A0003-001' && s.uv !== null);
    if (nearUv) {
      return { value: nearUv.station.uv, label: '即時', site: nearUv.station.name };
    }
    // 備案：每日紫外線最大值 O-A0005-001（以 StationID 對回座標）
    if (uvMaxPayload && uvMaxPayload.values) {
      const candidates = obsStations.filter(
        (s) => s.id && Object.prototype.hasOwnProperty.call(uvMaxPayload.values, s.id)
      );
      const nearMax = findNearest(candidates, lat, lon);
      if (nearMax) {
        return {
          value: uvMaxPayload.values[nearMax.station.id],
          label: '當日最高',
          site: nearMax.station.name
        };
      }
    }
    return { value: null, label: '', site: '' };
  }

  // ---------- Unified Fetch by Coordinates (GPS) ----------
  async function loadByCoords(lat, lon, { forceRefresh = false } = {}) {
    const keys = getApiKeys();
    if (!keys.cwa) throw new Error('MISSING_CWA_KEY');

    const warnings = [];
    const obsRes = await getObservations(keys.cwa, forceRefresh);
    if (obsRes.error) warnings.push(obsRes.error);

    const bestObs = findBestObsStation(obsRes.stations, lat, lon);
    if (!bestObs) {
      throw new Error('找不到附近的氣象觀測站');
    }

    const obs = bestObs.station;
    const countyName = normalizeTW(obs.county || '臺北市');

    const [fcRes, aqiRes, astroRes] = await Promise.allSettled([
      getCountyForecast(keys.cwa, countyName, forceRefresh),
      getAqiStations(keys.moenv, forceRefresh),
      getAstronomy(keys.cwa, countyName, forceRefresh)
    ]);

    let fcViews = null;
    let matchedTown = obs.town || '';
    if (fcRes.status === 'fulfilled') {
      if (fcRes.value.error) warnings.push(fcRes.value.error);
      const towns = fcRes.value.towns;
      let chosenTown =
        towns.find((t) => t.name === normalizeTW(obs.town)) ||
        findNearest(
          towns.filter((t) => t.lat !== null && t.lon !== null),
          lat,
          lon
        )?.station ||
        towns[0];

      if (chosenTown) {
        matchedTown = chosenTown.name;
        fcViews = buildForecastViews(chosenTown);
      }
    } else {
      warnings.push(fcRes.reason?.message || '鄉鎮預報載入失敗');
    }

    let uvInfo = resolveUv(obsRes.stations, null, lat, lon);
    if (uvInfo.value === null) {
      try {
        const uvMaxRes = await getDailyUvMax(keys.cwa, forceRefresh);
        uvInfo = resolveUv(obsRes.stations, uvMaxRes.map, lat, lon);
      } catch (e) {
        warnings.push(e.message);
      }
    }

    let aqiInfo = { value: null, site: '', distKm: null, pubTime: '' };
    if (aqiRes.status === 'fulfilled') {
      if (aqiRes.value.error) warnings.push(aqiRes.value.error);
      const nearAqi = findNearest(aqiRes.value.stations, lat, lon, (s) => s.aqi !== null);
      if (nearAqi) {
        aqiInfo = {
          value: nearAqi.station.aqi,
          site: nearAqi.station.site,
          distKm: Math.round(nearAqi.distKm * 10) / 10,
          pubTime: nearAqi.station.pubTime
        };
      }
    }

    let astroDays = {};
    if (astroRes.status === 'fulfilled') {
      astroDays = astroRes.value.days || {};
    } else {
      warnings.push(astroRes.reason?.message || '日出日落載入失敗');
    }

    const apparentLive = calcApparentTemp(obs.temp, obs.rh, obs.windMs);
    const apparentFinal = apparentLive !== null ? apparentLive : (fcViews?.now?.at ?? null);
    const actualFinal = obs.temp !== null ? Math.round(obs.temp * 10) / 10 : (fcViews?.now?.temp ?? null);
    const windText = obs.windMs !== null
      ? formatBeaufort(obs.windMs, false)
      : (fcViews?.now?.windBf ? formatBeaufort(fcViews.now.windBf, true) : formatBeaufort(fcViews?.now?.windMs, false));

    const todayStr = getTaiwanDateParts().dateStr;
    const tomorrowStr = addDaysToDateStr(todayStr, 1);

    const result = {
      mode: 'gps',
      coords: { lat, lon },
      location: {
        county: countyName,
        town: matchedTown,
        displayName: `${countyName} ${matchedTown}`.trim(),
        stationName: obs.name,
        stationDistKm: bestObs.distKm !== null ? Math.round(bestObs.distKm * 10) / 10 : null
      },
      current: {
        temp: actualFinal !== null ? Math.round(actualFinal * 10) / 10 : null,
        at: apparentFinal !== null ? Math.round(apparentFinal * 10) / 10 : null,
        weather: obs.weather || fcViews?.now?.wx || '',
        wxCode: fcViews?.now?.wxCode || '',
        pop: fcViews?.now?.pop ?? null,
        wind: windText,
        rh: obs.rh !== null ? Math.round(obs.rh) : null,
        precip: obs.precip,
        aqi: aqiInfo,
        uv: uvInfo,
        obsTime: obs.obsTime || ''
      },
      astro: {
        today: astroDays[todayStr] || { sunrise: '--:--', sunset: '--:--' },
        tomorrow: astroDays[tomorrowStr] || { sunrise: '--:--', sunset: '--:--' },
        byDate: astroDays
      },
      tomorrowRows: fcViews?.tomorrowRows || [],
      threeDays: fcViews?.threeDays || [],
      fetchedAt: Date.now(),
      fromCache: Boolean(obsRes.fromCache),
      warnings: Array.from(new Set(warnings))
    };

    saveLastResult(result);
    return result;
  }

  // ---------- Unified Fetch by Searched County/Town ----------
  async function loadByLocation(countyInput, townInput = '', { forceRefresh = false } = {}) {
    const keys = getApiKeys();
    if (!keys.cwa) throw new Error('MISSING_CWA_KEY');

    const countyInfo = getCountyByName(countyInput);
    if (!countyInfo) {
      throw new Error(`找不到縣市「${countyInput}」`);
    }
    const countyName = countyInfo.name;
    const townNorm = normalizeTW(townInput);
    const warnings = [];

    // 先平行抓取預報、觀測站、AQI、天文資料
    const [fcRes, obsRes, aqiRes, astroRes] = await Promise.allSettled([
      getCountyForecast(keys.cwa, countyName, forceRefresh),
      getObservations(keys.cwa, forceRefresh),
      getAqiStations(keys.moenv, forceRefresh),
      getAstronomy(keys.cwa, countyName, forceRefresh)
    ]);

    if (fcRes.status === 'rejected' && obsRes.status === 'rejected') {
      throw new Error(fcRes.reason?.message || obsRes.reason?.message || '資料載入失敗');
    }

    let fcViews = null;
    let targetLat = countyInfo.lat;
    let targetLon = countyInfo.lon;
    let matchedTown = townNorm || countyInfo.towns[0];

    if (fcRes.status === 'fulfilled') {
      if (fcRes.value.error) warnings.push(fcRes.value.error);
      const towns = fcRes.value.towns;
      const found =
        (townNorm && towns.find((t) => t.name === townNorm)) ||
        (townNorm && towns.find((t) => t.name.includes(townNorm) || townNorm.includes(t.name.replace(/[區鄉鎮市]$/, '')))) ||
        towns[0];

      if (found) {
        matchedTown = found.name;
        if (found.lat !== null && found.lon !== null) {
          targetLat = found.lat;
          targetLon = found.lon;
        }
        fcViews = buildForecastViews(found);
      }
    } else {
      warnings.push(fcRes.reason?.message || '鄉鎮預報載入失敗');
    }

    let obs = null;
    let obsDistKm = null;
    let obsStations = [];
    if (obsRes.status === 'fulfilled') {
      if (obsRes.value.error) warnings.push(obsRes.value.error);
      obsStations = obsRes.value.stations;
      const best = findBestObsStation(obsStations, targetLat, targetLon, countyName, matchedTown);
      if (best) {
        obs = best.station;
        obsDistKm = best.distKm;
      }
    } else {
      warnings.push(obsRes.reason?.message || '觀測站載入失敗');
    }

    let uvInfo = resolveUv(obsStations, null, targetLat, targetLon);
    if (uvInfo.value === null && obsStations.length) {
      try {
        const uvMaxRes = await getDailyUvMax(keys.cwa, forceRefresh);
        uvInfo = resolveUv(obsStations, uvMaxRes.map, targetLat, targetLon);
      } catch (e) {
        warnings.push(e.message);
      }
    }

    let aqiInfo = { value: null, site: '', distKm: null, pubTime: '' };
    if (aqiRes.status === 'fulfilled') {
      if (aqiRes.value.error) warnings.push(aqiRes.value.error);
      const nearAqi = findNearest(aqiRes.value.stations, targetLat, targetLon, (s) => s.aqi !== null);
      if (nearAqi) {
        aqiInfo = {
          value: nearAqi.station.aqi,
          site: nearAqi.station.site,
          distKm: Math.round(nearAqi.distKm * 10) / 10,
          pubTime: nearAqi.station.pubTime
        };
      }
    }

    let astroDays = {};
    if (astroRes.status === 'fulfilled') {
      astroDays = astroRes.value.days || {};
    } else {
      warnings.push(astroRes.reason?.message || '日出日落載入失敗');
    }

    const apparentLive = obs ? calcApparentTemp(obs.temp, obs.rh, obs.windMs) : null;
    const apparentFinal = apparentLive !== null ? apparentLive : (fcViews?.now?.at ?? null);
    const actualFinal = obs && obs.temp !== null ? obs.temp : (fcViews?.now?.temp ?? null);
    const windText = obs && obs.windMs !== null
      ? formatBeaufort(obs.windMs, false)
      : (fcViews?.now?.windBf ? formatBeaufort(fcViews.now.windBf, true) : formatBeaufort(fcViews?.now?.windMs, false));

    const todayStr = getTaiwanDateParts().dateStr;
    const tomorrowStr = addDaysToDateStr(todayStr, 1);

    const result = {
      mode: 'search',
      query: { county: countyName, town: matchedTown },
      coords: { lat: targetLat, lon: targetLon },
      location: {
        county: countyName,
        town: matchedTown,
        displayName: `${countyName} ${matchedTown}`.trim(),
        stationName: obs ? obs.name : '',
        stationDistKm: obsDistKm !== null ? Math.round(obsDistKm * 10) / 10 : null
      },
      current: {
        temp: actualFinal !== null ? Math.round(actualFinal * 10) / 10 : null,
        at: apparentFinal !== null ? Math.round(apparentFinal * 10) / 10 : null,
        weather: obs?.weather || fcViews?.now?.wx || '',
        wxCode: fcViews?.now?.wxCode || '',
        pop: fcViews?.now?.pop ?? null,
        wind: windText,
        rh: obs?.rh !== null && obs?.rh !== undefined ? Math.round(obs.rh) : null,
        precip: obs?.precip ?? null,
        aqi: aqiInfo,
        uv: uvInfo,
        obsTime: obs?.obsTime || ''
      },
      astro: {
        today: astroDays[todayStr] || { sunrise: '--:--', sunset: '--:--' },
        tomorrow: astroDays[tomorrowStr] || { sunrise: '--:--', sunset: '--:--' },
        byDate: astroDays
      },
      tomorrowRows: fcViews?.tomorrowRows || [],
      threeDays: fcViews?.threeDays || [],
      fetchedAt: Date.now(),
      fromCache: Boolean(obsRes.status === 'fulfilled' && obsRes.value.fromCache && fcRes.status === 'fulfilled' && fcRes.value.fromCache),
      warnings: Array.from(new Set(warnings))
    };

    saveLastResult(result);
    return result;
  }

  return {
    getApiKeys,
    saveApiKeys,
    clearDataCache,
    getLastResult,
    loadByCoords,
    loadByLocation,
    formatShortTime,
    formatBeaufort,
    getAqiLevel,
    getUvLevel,
    getTaiwanDateParts
  };
})();
