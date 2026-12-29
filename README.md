# 臺灣極簡天氣預報 PWA

專為 **Android 手機單手瀏覽**設計的台灣極簡天氣與空氣品質預報純靜態網頁 App（無後端，可直接部署於 GitHub Pages）。

## 特色

- **純靜態架構・零金鑰外洩**：不寫死任何 API Key，所有金鑰由使用者於右上角「設定」輸入並僅存於瀏覽器 `localStorage`。
- **官方開放資料串接**：
  - **中央氣象署（CWA）**：`O-A0003-001`（10 分鐘綜觀站與即時 UV）、`O-A0001-001`（全臺自動氣象站）、`O-A0005-001`（每日 UV 最大值備案）、`F-D0047-xxx`（22 縣市鄉鎮未來 3 天預報）、`A-B0062-001`（日出/日落時刻）。
  - **環境部（MOENV）**：`aqx_p_432` v2 API（空氣品質指標 AQI）。
- **GPS 自動配對與備案**：以 Haversine 公式配對最近測站；定位失敗或未授權時自動退回顯示「上一次成功查詢」快取並清楚標示更新時間。
- **離線搜尋**：內建臺灣 22 縣市與 368 鄉鎮市區對照表，自動將「台」轉為「臺」。
- **極簡冷色系視覺規則**：
  - 實際氣溫與體感溫度**等大並排**顯示。
  - 風速自動換算為**蒲福風級（例：`3級`）**。
  - 僅在 **AQI ≥ 101** 或 **UV ≥ 8** 時，讓該數值與小圓點顯示橘／紅／紫警告色，卡片本身維持冷色系。
- **Android PWA**：含 `manifest.json`、標準與 maskable 圖示及 Service Worker App Shell 快取，支援 Chrome「加入主畫面」。

## API 金鑰申請

1. **中央氣象署（CWA）**：前往 [氣象資料開放平臺](https://opendata.cwa.gov.tw/index) 註冊並取得授權碼（`CWA-...`）。
2. **環境部（MOENV）**：前往 [環境資料開放平臺](https://data.moenv.gov.tw/api-term) 註冊會員並申請 API Key。

## GitHub Pages 免費部署步驟

1. 前往本 Repository 頁面的 **Settings**。
2. 左側選單點選 **Pages**。
3. 在 **Build and deployment → Source** 選擇 **Deploy from a branch**。
4. **Branch** 選擇 `main`、資料夾選擇 `/ (root)`，點擊 **Save**。
5. 等待約 1 分鐘後重新整理，即可取得 HTTPS 網址（`https://<username>.github.io/tw-weather-pwa/`）。
6. 用 Android Chrome 開啟網址 → 右上角選單 → **加到主畫面 / 安裝應用程式**。
