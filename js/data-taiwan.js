/* 臺灣 22 縣市與 368 鄉鎮市區靜態對照表（供離線搜尋與 CWA F-D0047 未來 3 天預報資料集代碼對應） */

window.TW_DATA = (() => {
  const COUNTIES = [
    {
      name: '臺北市',
      dataset3d: 'F-D0047-061',
      lat: 25.0375,
      lon: 121.5637,
      towns: ['中正區', '大同區', '中山區', '松山區', '大安區', '萬華區', '信義區', '士林區', '北投區', '內湖區', '南港區', '文山區']
    },
    {
      name: '新北市',
      dataset3d: 'F-D0047-069',
      lat: 25.0120,
      lon: 121.4657,
      towns: ['板橋區', '三重區', '中和區', '永和區', '新莊區', '新店區', '樹林區', '鶯歌區', '三峽區', '淡水區', '汐止區', '瑞芳區', '土城區', '蘆洲區', '五股區', '泰山區', '林口區', '深坑區', '石碇區', '坪林區', '三芝區', '石門區', '八里區', '平溪區', '雙溪區', '貢寮區', '金山區', '萬里區', '烏來區']
    },
    {
      name: '基隆市',
      dataset3d: 'F-D0047-049',
      lat: 25.1283,
      lon: 121.7419,
      towns: ['仁愛區', '信義區', '中正區', '中山區', '安樂區', '暖暖區', '七堵區']
    },
    {
      name: '桃園市',
      dataset3d: 'F-D0047-005',
      lat: 24.9936,
      lon: 121.3010,
      towns: ['桃園區', '中壢區', '大溪區', '楊梅區', '蘆竹區', '大園區', '龜山區', '八德區', '龍潭區', '平鎮區', '新屋區', '觀音區', '復興區']
    },
    {
      name: '新竹市',
      dataset3d: 'F-D0047-053',
      lat: 24.8066,
      lon: 120.9687,
      towns: ['東區', '北區', '香山區']
    },
    {
      name: '新竹縣',
      dataset3d: 'F-D0047-009',
      lat: 24.8268,
      lon: 121.0129,
      towns: ['竹北市', '竹東鎮', '新埔鎮', '關西鎮', '湖口鄉', '新豐鄉', '芎林鄉', '橫山鄉', '北埔鄉', '寶山鄉', '峨眉鄉', '尖石鄉', '五峰鄉']
    },
    {
      name: '苗栗縣',
      dataset3d: 'F-D0047-013',
      lat: 24.5648,
      lon: 120.8208,
      towns: ['苗栗市', '苑裡鎮', '通霄鎮', '竹南鎮', '頭份市', '後龍鎮', '卓蘭鎮', '大湖鄉', '公館鄉', '銅鑼鄉', '南庄鄉', '頭屋鄉', '三義鄉', '西湖鄉', '造橋鄉', '三灣鄉', '獅潭鄉', '泰安鄉']
    },
    {
      name: '臺中市',
      dataset3d: 'F-D0047-073',
      lat: 24.1618,
      lon: 120.6469,
      towns: ['中區', '東區', '南區', '西區', '北區', '西屯區', '南屯區', '北屯區', '豐原區', '東勢區', '大甲區', '清水區', '沙鹿區', '梧棲區', '后里區', '神岡區', '潭子區', '大雅區', '新社區', '石岡區', '外埔區', '大安區', '烏日區', '大肚區', '龍井區', '霧峰區', '太平區', '大里區', '和平區']
    },
    {
      name: '彰化縣',
      dataset3d: 'F-D0047-017',
      lat: 24.0755,
      lon: 120.5446,
      towns: ['彰化市', '鹿港鎮', '和美鎮', '線西鄉', '伸港鄉', '福興鄉', '秀水鄉', '花壇鄉', '芬園鄉', '員林市', '溪湖鎮', '田中鎮', '大村鄉', '埔鹽鄉', '埔心鄉', '永靖鄉', '社頭鄉', '二水鄉', '北斗鎮', '二林鎮', '田尾鄉', '埤頭鄉', '芳苑鄉', '大城鄉', '竹塘鄉', '溪州鄉']
    },
    {
      name: '南投縣',
      dataset3d: 'F-D0047-021',
      lat: 23.9026,
      lon: 120.6905,
      towns: ['南投市', '埔里鎮', '草屯鎮', '竹山鎮', '集集鎮', '名間鄉', '鹿谷鄉', '中寮鄉', '魚池鄉', '國姓鄉', '水里鄉', '信義鄉', '仁愛鄉']
    },
    {
      name: '雲林縣',
      dataset3d: 'F-D0047-025',
      lat: 23.6992,
      lon: 120.5263,
      towns: ['斗六市', '斗南鎮', '虎尾鎮', '西螺鎮', '土庫鎮', '北港鎮', '古坑鄉', '大埤鄉', '莿桐鄉', '林內鄉', '二崙鄉', '崙背鄉', '麥寮鄉', '東勢鄉', '褒忠鄉', '臺西鄉', '元長鄉', '四湖鄉', '口湖鄉', '水林鄉']
    },
    {
      name: '嘉義市',
      dataset3d: 'F-D0047-057',
      lat: 23.4801,
      lon: 120.4491,
      towns: ['東區', '西區']
    },
    {
      name: '嘉義縣',
      dataset3d: 'F-D0047-029',
      lat: 23.4589,
      lon: 120.2929,
      towns: ['太保市', '朴子市', '布袋鎮', '大林鎮', '民雄鄉', '溪口鄉', '新港鄉', '六腳鄉', '東石鄉', '義竹鄉', '鹿草鄉', '水上鄉', '中埔鄉', '竹崎鄉', '梅山鄉', '番路鄉', '大埔鄉', '阿里山鄉']
    },
    {
      name: '臺南市',
      dataset3d: 'F-D0047-077',
      lat: 22.9917,
      lon: 120.1850,
      towns: ['新營區', '鹽水區', '白河區', '柳營區', '後壁區', '東山區', '麻豆區', '下營區', '六甲區', '官田區', '大內區', '佳里區', '學甲區', '西港區', '七股區', '將軍區', '北門區', '新化區', '善化區', '新市區', '安定區', '山上區', '玉井區', '楠西區', '南化區', '左鎮區', '仁德區', '歸仁區', '關廟區', '龍崎區', '永康區', '東區', '南區', '北區', '安南區', '安平區', '中西區']
    },
    {
      name: '高雄市',
      dataset3d: 'F-D0047-065',
      lat: 22.6204,
      lon: 120.3120,
      towns: ['鹽埕區', '鼓山區', '左營區', '楠梓區', '三民區', '新興區', '前金區', '苓雅區', '前鎮區', '旗津區', '小港區', '鳳山區', '林園區', '大寮區', '大樹區', '大社區', '仁武區', '鳥松區', '岡山區', '橋頭區', '燕巢區', '田寮區', '阿蓮區', '路竹區', '湖內區', '茄萣區', '永安區', '彌陀區', '梓官區', '旗山區', '美濃區', '六龜區', '甲仙區', '杉林區', '內門區', '茂林區', '桃源區', '那瑪夏區']
    },
    {
      name: '屏東縣',
      dataset3d: 'F-D0047-033',
      lat: 22.6828,
      lon: 120.4879,
      towns: ['屏東市', '潮州鎮', '東港鎮', '恆春鎮', '萬丹鄉', '長治鄉', '麟洛鄉', '九如鄉', '里港鄉', '鹽埔鄉', '高樹鄉', '萬巒鄉', '內埔鄉', '竹田鄉', '新埤鄉', '枋寮鄉', '新園鄉', '崁頂鄉', '林邊鄉', '南州鄉', '佳冬鄉', '琉球鄉', '車城鄉', '滿州鄉', '枋山鄉', '三地門鄉', '霧臺鄉', '瑪家鄉', '泰武鄉', '來義鄉', '春日鄉', '獅子鄉', '牡丹鄉']
    },
    {
      name: '宜蘭縣',
      dataset3d: 'F-D0047-001',
      lat: 24.7309,
      lon: 121.7630,
      towns: ['宜蘭市', '羅東鎮', '蘇澳鎮', '頭城鎮', '礁溪鄉', '壯圍鄉', '員山鄉', '冬山鄉', '五結鄉', '三星鄉', '大同鄉', '南澳鄉']
    },
    {
      name: '花蓮縣',
      dataset3d: 'F-D0047-041',
      lat: 23.9911,
      lon: 121.6112,
      towns: ['花蓮市', '鳳林鎮', '玉里鎮', '新城鄉', '吉安鄉', '壽豐鄉', '光復鄉', '豐濱鄉', '瑞穗鄉', '富里鄉', '秀林鄉', '萬榮鄉', '卓溪鄉']
    },
    {
      name: '臺東縣',
      dataset3d: 'F-D0047-037',
      lat: 22.7554,
      lon: 121.1505,
      towns: ['臺東市', '成功鎮', '關山鎮', '卑南鄉', '鹿野鄉', '池上鄉', '東河鄉', '長濱鄉', '太麻里鄉', '大武鄉', '綠島鄉', '海端鄉', '延平鄉', '金峰鄉', '達仁鄉', '蘭嶼鄉']
    },
    {
      name: '澎湖縣',
      dataset3d: 'F-D0047-045',
      lat: 23.5698,
      lon: 119.5795,
      towns: ['馬公市', '湖西鄉', '白沙鄉', '西嶼鄉', '望安鄉', '七美鄉']
    },
    {
      name: '金門縣',
      dataset3d: 'F-D0047-085',
      lat: 24.4367,
      lon: 118.3186,
      towns: ['金城鎮', '金湖鎮', '金沙鎮', '金寧鄉', '烈嶼鄉', '烏坵鄉']
    },
    {
      name: '連江縣',
      dataset3d: 'F-D0047-081',
      lat: 26.1506,
      lon: 119.9517,
      towns: ['南竿鄉', '北竿鄉', '莒光鄉', '東引鄉']
    }
  ];

  // 統一將「台」轉為「臺」並清理空白
  function normalizeTW(str) {
    return String(str || '')
      .trim()
      .replace(/台/g, '臺')
      .replace(/\s+/g, '');
  }

  // 縣市名索引 Map
  const countyMap = new Map();
  const searchIndex = [];

  for (const c of COUNTIES) {
    countyMap.set(c.name, c);
    const shortCounty = c.name.replace(/[縣市]$/, '');
    searchIndex.push({
      type: 'county',
      county: c.name,
      town: c.towns[0],
      label: c.name,
      sublabel: '預設 ' + c.towns[0],
      dataset3d: c.dataset3d,
      key: normalizeTW(c.name),
      shortKey: normalizeTW(shortCounty)
    });
    for (const t of c.towns) {
      const shortTown = t.replace(/[區鄉鎮市]$/, '');
      searchIndex.push({
        type: 'town',
        county: c.name,
        town: t,
        label: `${c.name} ${t}`,
        sublabel: c.name,
        dataset3d: c.dataset3d,
        key: normalizeTW(`${c.name}${t}`),
        shortComboKey: normalizeTW(`${shortCounty}${t}`),
        townKey: normalizeTW(t),
        shortKey: normalizeTW(shortTown)
      });
    }
  }

  function getCountyByName(name) {
    const n = normalizeTW(name);
    if (countyMap.has(n)) return countyMap.get(n);
    for (const c of COUNTIES) {
      if (c.name.startsWith(n) || n.startsWith(c.name.replace(/[縣市]$/, ''))) {
        return c;
      }
    }
    return null;
  }

  function searchLocations(query, limit = 10) {
    const q = normalizeTW(query);
    if (!q) return [];

    const scored = [];
    for (const item of searchIndex) {
      let score = 0;
      if (item.type === 'county') {
        if (item.key === q || item.shortKey === q) score = 100;
        else if (item.key.startsWith(q) || item.shortKey.startsWith(q)) score = 80;
        else if (item.key.includes(q)) score = 40;
      } else {
        if (item.key === q || item.shortComboKey === q) score = 110;
        else if (item.townKey === q || item.shortKey === q) score = 95;
        else if (item.key.startsWith(q) || item.shortComboKey.startsWith(q)) score = 85;
        else if (item.townKey.startsWith(q)) score = 75;
        else if (item.key.includes(q) || item.shortComboKey.includes(q)) score = 55;
      }
      if (score > 0) scored.push({ item, score });
    }

    scored.sort((a, b) => b.score - a.score || a.item.label.length - b.item.label.length);
    return scored.slice(0, limit).map((s) => s.item);
  }

  return {
    COUNTIES,
    normalizeTW,
    getCountyByName,
    searchLocations
  };
})();
