/* 臺灣極簡天氣預報 PWA 主程式 */

(() => {
  const { searchLocations, normalizeTW } = window.TW_DATA;
  const API = window.TW_API;

  // ---------- DOM Cache ----------
  const el = {
    searchInput: document.getElementById('search-input'),
    searchClear: document.getElementById('search-clear'),
    searchResults: document.getElementById('search-results'),
    btnGps: document.getElementById('btn-gps'),
    btnRefresh: document.getElementById('btn-refresh'),
    btnSettings: document.getElementById('btn-settings'),
    btnGoSettings: document.getElementById('btn-go-settings'),
    statusBanner: document.getElementById('status-banner'),

    viewSetup: document.getElementById('view-setup'),
    viewEmpty: document.getElementById('view-empty'),
    viewLoading: document.getElementById('view-loading'),
    viewWeather: document.getElementById('view-weather'),

    locName: document.getElementById('loc-name'),
    locBadge: document.getElementById('loc-badge'),
    locMeta: document.getElementById('loc-meta'),

    nowTemp: document.getElementById('now-temp'),
    nowAt: document.getElementById('now-at'),
    nowWxIcon: document.getElementById('now-wx-icon'),
    nowWxText: document.getElementById('now-wx-text'),
    nowPop: document.getElementById('now-pop'),
    nowWind: document.getElementById('now-wind'),
    nowAqi: document.getElementById('now-aqi'),
    nowAqiDot: document.getElementById('now-aqi-dot'),
    nowAqiSite: document.getElementById('now-aqi-site'),
    nowUv: document.getElementById('now-uv'),
    nowUvDot: document.getElementById('now-uv-dot'),
    nowUvTag: document.getElementById('now-uv-tag'),
    nowSunrise: document.getElementById('now-sunrise'),
    nowSunset: document.getElementById('now-sunset'),

    tomorrowDateLabel: document.getElementById('tomorrow-date-label'),
    tmrSunrise: document.getElementById('tmr-sunrise'),
    tmrSunset: document.getElementById('tmr-sunset'),
    tomorrowList: document.getElementById('tomorrow-list'),
    threeList: document.getElementById('three-list'),
    updatedTime: document.getElementById('updated-time'),

    panels: {
      now: document.getElementById('panel-now'),
      tomorrow: document.getElementById('panel-tomorrow'),
      three: document.getElementById('panel-three')
    },
    navTabs: Array.from(document.querySelectorAll('.nav-tab')),

    settingsBackdrop: document.getElementById('settings-backdrop'),
    btnCloseSettings: document.getElementById('btn-close-settings'),
    settingsForm: document.getElementById('settings-form'),
    inputCwaKey: document.getElementById('input-cwa-key'),
    inputMoenvKey: document.getElementById('input-moenv-key'),
    btnClearCache: document.getElementById('btn-clear-cache')
  };

  let activeTab = 'now';
  let currentData = null;
  let isLoading = false;
  let bannerTimer = null;

  // ---------- Minimal SVG Weather Icons ----------
  function getWeatherSvg(wxText = '', wxCode = '') {
    const t = String(wxText || '');
    const code = Number(wxCode);

    // 雷雨
    if (t.includes('雷') || (code >= 15 && code <= 22) || code === 33 || code === 34) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 15a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 8a3.5 3.5 0 0 1 .5 7"/><path d="m13 13-2.5 4h3l-2 4"/></svg>`;
    }
    // 降雨
    if (t.includes('雨') || (code >= 8 && code <= 14) || (code >= 29 && code <= 32)) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 14.5a3.8 3.8 0 0 1-.4-7.6A5.4 5.4 0 0 1 16.5 7a3.4 3.4 0 0 1 .5 6.8H6.5z"/><path d="M9 17.5v2M13 18v2M17 17.5v2"/></svg>`;
    }
    // 霧 / 霾
    if (t.includes('霧') || (code >= 24 && code <= 28)) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 10h16M6 14h12M4 18h16"/></svg>`;
    }
    // 晴
    if (t === '晴' || code === 1) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>`;
    }
    // 晴時多雲 / 多雲時晴
    if ((t.includes('晴') && t.includes('雲')) || code === 2 || code === 3) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="15.5" cy="8.5" r="3"/><path d="M15.5 3v1.2M21 8.5h-1.2M19.4 4.6l-.9.9"/><path d="M6.5 18h10a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6-1.2A3.6 3.6 0 0 0 6.5 18z"/></svg>`;
    }
    // 多雲 / 陰（預設）
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 17.5h11a3.7 3.7 0 0 0 .4-7.4 5.2 5.2 0 0 0-10-1.3 3.8 3.8 0 0 0-1.4 8.7z"/></svg>`;
  }

  // ---------- View Helpers ----------
  function showView(name) {
    el.viewSetup.hidden = name !== 'setup';
    el.viewEmpty.hidden = name !== 'empty';
    el.viewLoading.hidden = name !== 'loading';
    el.viewWeather.hidden = name !== 'weather';
  }

  function showBanner(msg, { isError = false, autoHideMs = 0 } = {}) {
    if (bannerTimer) {
      clearTimeout(bannerTimer);
      bannerTimer = null;
    }
    if (!msg) {
      el.statusBanner.hidden = true;
      el.statusBanner.textContent = '';
      el.statusBanner.classList.remove('is-error');
      return;
    }
    el.statusBanner.textContent = msg;
    el.statusBanner.classList.toggle('is-error', isError);
    el.statusBanner.hidden = false;

    if (autoHideMs > 0) {
      bannerTimer = setTimeout(() => {
        el.statusBanner.hidden = true;
      }, autoHideMs);
    }
  }

  function setLoading(flag) {
    isLoading = flag;
    el.btnRefresh.classList.toggle('is-spinning', flag);
    el.btnRefresh.disabled = flag;
  }

  function setTab(tab) {
    activeTab = tab;
    for (const [key, panel] of Object.entries(el.panels)) {
      panel.hidden = key !== tab;
    }
    for (const btn of el.navTabs) {
      const selected = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-selected', String(selected));
    }
  }

  function formatTempNum(val) {
    return val === null || val === undefined || !Number.isFinite(val) ? '--' : String(Math.round(val));
  }

  function applyWarnClass(node, warnClass) {
    node.classList.remove('warn-orange', 'warn-red', 'warn-purple');
    if (warnClass) node.classList.add(warnClass);
  }

  // ---------- Render Weather Data ----------
  function renderData(data, { isFallbackCache = false } = {}) {
    currentData = data;
    showView('weather');

    // GPS 按鈕高亮
    el.btnGps.classList.toggle('is-active', data.mode === 'gps' && !isFallbackCache);

    // 地點標頭
    el.locName.textContent = data.location.displayName || data.location.county || '--';

    if (isFallbackCache) {
      el.locBadge.textContent = '快取';
      el.locBadge.hidden = false;
    } else if (data.mode === 'gps') {
      el.locBadge.textContent = 'GPS';
      el.locBadge.hidden = false;
    } else {
      el.locBadge.hidden = true;
    }

    const metaParts = [];
    if (data.location.stationName) metaParts.push(`測站 ${data.location.stationName}`);
    if (data.location.stationDistKm !== null && data.location.stationDistKm !== undefined) {
      metaParts.push(`${data.location.stationDistKm} km`);
    }
    el.locMeta.textContent = metaParts.join(' · ') || '官方開放資料';

    // 現在（即時）
    const cur = data.current;
    el.nowTemp.textContent = formatTempNum(cur.temp);
    el.nowAt.textContent = formatTempNum(cur.at);
    el.nowWxIcon.innerHTML = getWeatherSvg(cur.weather, cur.wxCode);
    el.nowWxText.textContent = cur.weather || '--';

    el.nowPop.textContent = cur.pop !== null && cur.pop !== undefined ? String(cur.pop) : '--';
    el.nowWind.textContent = cur.wind || '--';

    // AQI：警告色僅作用於數字與小圓點
    const aqiVal = cur.aqi?.value ?? null;
    el.nowAqi.textContent = aqiVal !== null ? String(aqiVal) : '--';
    el.nowAqiSite.textContent = cur.aqi?.site || '';
    const aqiLevel = API.getAqiLevel(aqiVal);
    applyWarnClass(el.nowAqi, aqiLevel.colorClass);
    applyWarnClass(el.nowAqiDot, aqiLevel.colorClass);

    // UV：警告色僅作用於數字與小圓點
    const uvVal = cur.uv?.value ?? null;
    el.nowUv.textContent = uvVal !== null ? String(uvVal) : '--';
    el.nowUvTag.textContent = cur.uv?.label === '當日最高' ? '最高' : '';
    const uvLevel = API.getUvLevel(uvVal);
    applyWarnClass(el.nowUv, uvLevel.colorClass);
    applyWarnClass(el.nowUvDot, uvLevel.colorClass);

    // 日出 / 日落（今日）
    el.nowSunrise.textContent = data.astro?.today?.sunrise || '--:--';
    el.nowSunset.textContent = data.astro?.today?.sunset || '--:--';

    // 明天（24 小時逐 3 小時）
    const tmr = data.tomorrowRows || [];
    const tmrDate = data.threeDays?.[1];
    el.tomorrowDateLabel.textContent = tmrDate
      ? `明天 ${tmrDate.dateShort}（${tmrDate.weekday}）`
      : '明天 24 小時';
    el.tmrSunrise.textContent = data.astro?.tomorrow?.sunrise || '--:--';
    el.tmrSunset.textContent = data.astro?.tomorrow?.sunset || '--:--';

    el.tomorrowList.textContent = '';
    if (!tmr.length) {
      const empty = document.createElement('div');
      empty.className = 'ft-row';
      empty.style.justifyContent = 'center';
      empty.style.gridTemplateColumns = '1fr';
      empty.style.color = 'var(--text-muted)';
      empty.textContent = '無逐 3 小時預報資料';
      el.tomorrowList.appendChild(empty);
    } else {
      for (const row of tmr) {
        const div = document.createElement('div');
        div.className = 'ft-row';
        div.setAttribute('role', 'row');

        const timeEl = document.createElement('span');
        timeEl.className = 'ft-time';
        timeEl.textContent = row.timeLabel;

        const wxEl = document.createElement('span');
        wxEl.className = 'ft-wx';
        wxEl.title = row.wx || '';
        wxEl.innerHTML = getWeatherSvg(row.wx, row.wxCode);

        const tempsEl = document.createElement('div');
        tempsEl.className = 'ft-temps';
        const tAct = document.createElement('span');
        tAct.textContent = row.temp !== null ? `${row.temp}°` : '--';
        const sep = document.createElement('span');
        sep.className = 'ft-sep';
        sep.textContent = '/';
        const tApp = document.createElement('span');
        tApp.textContent = row.at !== null ? `${row.at}°` : '--';
        tempsEl.append(tAct, sep, tApp);

        const popEl = document.createElement('span');
        popEl.className = 'ft-pop ft-right';
        popEl.textContent = row.pop !== null ? `${row.pop}%` : '--';

        const windEl = document.createElement('span');
        windEl.className = 'ft-wind ft-right';
        windEl.textContent = row.wind || '--';

        div.append(timeEl, wxEl, tempsEl, popEl, windEl);
        el.tomorrowList.appendChild(div);
      }
    }

    // 未來三天（72 小時）
    el.threeList.textContent = '';
    const days = data.threeDays || [];
    for (const d of days) {
      const card = document.createElement('article');
      card.className = 'day-card';

      const top = document.createElement('div');
      top.className = 'day-top';

      const heading = document.createElement('div');
      heading.className = 'day-heading';
      const title = document.createElement('span');
      title.className = 'day-title';
      title.textContent = d.label;
      const dateSpan = document.createElement('span');
      dateSpan.className = 'day-date';
      dateSpan.textContent = `${d.dateShort}（${d.weekday}）`;
      heading.append(title, dateSpan);

      const wxWrap = document.createElement('div');
      wxWrap.className = 'day-wx-wrap';
      const wxIcon = document.createElement('span');
      wxIcon.className = 'wx-icon';
      wxIcon.innerHTML = getWeatherSvg(d.wxDay, d.wxDayCode);
      const wxLbl = document.createElement('span');
      wxLbl.textContent = d.wxDay || d.wxNight || '--';
      wxWrap.append(wxIcon, wxLbl);

      top.append(heading, wxWrap);

      // 實際 vs 體感：字體大小完全一樣
      const tempPair = document.createElement('div');
      tempPair.className = 'day-temp-pair';

      const colAct = document.createElement('div');
      colAct.className = 'day-temp-col';
      const lblAct = document.createElement('span');
      lblAct.className = 'day-temp-label';
      lblAct.textContent = '實際氣溫';
      const rangeAct = document.createElement('span');
      rangeAct.className = 'day-temp-range';
      rangeAct.textContent = d.tempMin !== null && d.tempMax !== null
        ? `${d.tempMin}° – ${d.tempMax}°`
        : '--';
      colAct.append(lblAct, rangeAct);

      const divider = document.createElement('div');
      divider.className = 'day-temp-divider';

      const colApp = document.createElement('div');
      colApp.className = 'day-temp-col';
      const lblApp = document.createElement('span');
      lblApp.className = 'day-temp-label';
      lblApp.textContent = '體感溫度';
      const rangeApp = document.createElement('span');
      rangeApp.className = 'day-temp-range';
      rangeApp.textContent = d.atMin !== null && d.atMax !== null
        ? `${d.atMin}° – ${d.atMax}°`
        : '--';
      colApp.append(lblApp, rangeApp);

      tempPair.append(colAct, divider, colApp);

      const bottom = document.createElement('div');
      bottom.className = 'day-bottom';
      const astroDay = data.astro?.byDate?.[d.dateStr] || { sunrise: '--:--', sunset: '--:--' };

      const popStat = document.createElement('span');
      popStat.className = 'day-stat';
      popStat.innerHTML = `<span class="day-stat-label">降雨</span> ${d.popMax !== null ? `${d.popMax}%` : '--'}`;

      const windStat = document.createElement('span');
      windStat.className = 'day-stat';
      windStat.innerHTML = `<span class="day-stat-label">風速</span> ${d.windMax || '--'}`;

      const sunStat = document.createElement('span');
      sunStat.className = 'day-stat';
      sunStat.textContent = `↑${astroDay.sunrise} ↓${astroDay.sunset}`;

      bottom.append(popStat, windStat, sunStat);

      card.append(top, tempPair, bottom);
      el.threeList.appendChild(card);
    }

    // 清楚標示更新時間，避免誤看快取舊資料
    const fetchStr = API.formatShortTime(data.fetchedAt);
    const obsStr = cur.obsTime ? API.formatShortTime(cur.obsTime) : '';
    const parts = [];
    if (obsStr) parts.push(`觀測 ${obsStr}`);
    parts.push(`更新 ${fetchStr}`);
    if (isFallbackCache || data.fromCache) parts.push('快取');
    el.updatedTime.textContent = parts.join(' · ');
  }

  // ---------- Geolocation Helper ----------
  function getCurrentPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('此裝置不支援定位'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(pos.coords),
        (err) => {
          if (err.code === 1) reject(new Error('未授權 GPS 定位'));
          else if (err.code === 3) reject(new Error('GPS 定位逾時'));
          else reject(new Error('無法取得 GPS 定位'));
        },
        {
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 5 * 60 * 1000
        }
      );
    });
  }

  // ---------- Data Loaders ----------
  async function loadViaGps({ forceRefresh = false } = {}) {
    const keys = API.getApiKeys();
    if (!keys.cwa) {
      showView('setup');
      return;
    }

    const last = API.getLastResult();
    if (last && !currentData) {
      renderData(last, { isFallbackCache: true });
    } else if (!currentData) {
      showView('loading');
    }

    setLoading(true);
    showBanner('定位中…');

    try {
      const coords = await getCurrentPosition();
      showBanner('讀取氣象資料…');
      const data = await API.loadByCoords(coords.latitude, coords.longitude, { forceRefresh });
      renderData(data, { isFallbackCache: false });

      if (data.warnings && data.warnings.length) {
        showBanner(data.warnings[0], { isError: true, autoHideMs: 5000 });
      } else {
        showBanner('');
      }
    } catch (err) {
      const msg = err?.message || '定位失敗';
      if (msg === 'MISSING_CWA_KEY') {
        showView('setup');
        showBanner('');
      } else if (last) {
        // 退回上一次成功查詢的位置快取
        renderData(last, { isFallbackCache: true });
        showBanner(`${msg}，顯示上次查詢（${API.formatShortTime(last.fetchedAt)}）`, { isError: true });
      } else {
        showView('empty');
        showBanner(msg, { isError: true });
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadSearchedLocation(county, town, { forceRefresh = false } = {}) {
    const keys = API.getApiKeys();
    if (!keys.cwa) {
      openSettings();
      return;
    }

    if (!currentData) showView('loading');
    setLoading(true);
    showBanner('讀取資料…');

    try {
      const data = await API.loadByLocation(county, town, { forceRefresh });
      renderData(data, { isFallbackCache: false });

      if (data.warnings && data.warnings.length) {
        showBanner(data.warnings[0], { isError: true, autoHideMs: 5000 });
      } else {
        showBanner('');
      }
    } catch (err) {
      const msg = err?.message || '查詢失敗';
      if (msg === 'MISSING_CWA_KEY') {
        showView('setup');
        showBanner('');
      } else {
        if (!currentData) {
          const last = API.getLastResult();
          if (last) renderData(last, { isFallbackCache: true });
          else showView('empty');
        }
        showBanner(msg, { isError: true });
      }
    } finally {
      setLoading(false);
    }
  }

  // ---------- Search UI ----------
  function closeSearchDropdown() {
    el.searchResults.hidden = true;
    el.searchResults.textContent = '';
  }

  function renderSearchDropdown(query) {
    const matches = searchLocations(query, 8);
    el.searchResults.textContent = '';

    if (!matches.length) {
      closeSearchDropdown();
      return;
    }

    for (const item of matches) {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');

      const main = document.createElement('span');
      main.textContent = item.label;

      const sub = document.createElement('span');
      sub.className = 'search-sub';
      sub.textContent = item.sublabel;

      li.append(main, sub);
      li.addEventListener('click', () => {
        el.searchInput.value = item.label;
        el.searchClear.hidden = false;
        closeSearchDropdown();
        el.searchInput.blur();
        loadSearchedLocation(item.county, item.town, { forceRefresh: false });
      });

      el.searchResults.appendChild(li);
    }
    el.searchResults.hidden = false;
  }

  el.searchInput.addEventListener('input', () => {
    const val = el.searchInput.value;
    el.searchClear.hidden = !val;
    if (val.trim()) renderSearchDropdown(val);
    else closeSearchDropdown();
  });

  el.searchInput.addEventListener('focus', () => {
    if (el.searchInput.value.trim()) renderSearchDropdown(el.searchInput.value);
  });

  el.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = normalizeTW(el.searchInput.value);
      if (!q) return;
      const matches = searchLocations(q, 1);
      if (matches.length) {
        const top = matches[0];
        el.searchInput.value = top.label;
        el.searchClear.hidden = false;
        closeSearchDropdown();
        el.searchInput.blur();
        loadSearchedLocation(top.county, top.town, { forceRefresh: false });
      } else {
        closeSearchDropdown();
        showBanner(`找不到「${q}」`, { isError: true, autoHideMs: 3000 });
      }
    } else if (e.key === 'Escape') {
      closeSearchDropdown();
    }
  });

  el.searchClear.addEventListener('click', () => {
    el.searchInput.value = '';
    el.searchClear.hidden = true;
    closeSearchDropdown();
    el.searchInput.focus();
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      closeSearchDropdown();
    }
  });

  // ---------- Buttons & Navigation ----------
  el.btnGps.addEventListener('click', () => {
    el.searchInput.value = '';
    el.searchClear.hidden = true;
    closeSearchDropdown();
    loadViaGps({ forceRefresh: false });
  });

  el.btnRefresh.addEventListener('click', () => {
    if (isLoading) return;
    if (currentData && currentData.mode === 'search' && currentData.query) {
      loadSearchedLocation(currentData.query.county, currentData.query.town, { forceRefresh: true });
    } else {
      loadViaGps({ forceRefresh: true });
    }
  });

  for (const btn of el.navTabs) {
    btn.addEventListener('click', () => {
      setTab(btn.dataset.tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // ---------- Settings Sheet ----------
  function openSettings() {
    const keys = API.getApiKeys();
    el.inputCwaKey.value = keys.cwa;
    el.inputMoenvKey.value = keys.moenv;
    el.settingsBackdrop.hidden = false;
  }

  function closeSettings() {
    el.settingsBackdrop.hidden = true;
  }

  el.btnSettings.addEventListener('click', openSettings);
  el.btnGoSettings.addEventListener('click', openSettings);
  el.btnCloseSettings.addEventListener('click', closeSettings);
  el.settingsBackdrop.addEventListener('click', (e) => {
    if (e.target === el.settingsBackdrop) closeSettings();
  });

  el.settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const cwa = el.inputCwaKey.value.trim();
    const moenv = el.inputMoenvKey.value.trim();
    API.saveApiKeys({ cwa, moenv });
    closeSettings();

    if (!cwa) {
      showView('setup');
      showBanner('請輸入 CWA API 金鑰', { isError: true, autoHideMs: 3500 });
      return;
    }

    if (currentData && currentData.mode === 'search' && currentData.query) {
      loadSearchedLocation(currentData.query.county, currentData.query.town, { forceRefresh: true });
    } else {
      loadViaGps({ forceRefresh: true });
    }
  });

  el.btnClearCache.addEventListener('click', () => {
    API.clearDataCache();
    showBanner('已清除暫存快取', { autoHideMs: 2500 });
  });

  // ---------- Service Worker Registration ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // 註冊失敗不阻斷核心功能
      });
    });
  }

  // ---------- Boot ----------
  setTab('now');
  const keys = API.getApiKeys();
  if (!keys.cwa) {
    showView('setup');
  } else {
    loadViaGps({ forceRefresh: false });
  }
})();
