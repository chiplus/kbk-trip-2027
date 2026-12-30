# 京阪神自駕六日(2027/2/8–2/13)

上架後網址:https://chiplus.github.io/kbk-trip-2027/

純靜態網站(HTML + CSS + JavaScript),不需要安裝任何套件,GitHub Pages 直接就能跑。版面沿用四國家族旅行網站的做法。

## 資料夾結構

```
kbk-trip-2027/
├─ index.html        頁面骨架(標題列、時鐘、日期列、工具列)
├─ css/style.css     所有樣式與每天的配色
├─ js/
│  ├─ data.js        ← 改行程主要改這裡:每天的時間表、路線圖、待決定、預約資料、預設待辦
│  ├─ geo.js         路線圖底圖(真實海岸線,自動產生,勿手改)
│  └─ app.js         畫面、記帳分帳、待辦、同步(通常不用動)
├─ img/              停車指引圖(公開、沒有個資)
├─ sw.js             離線用:把網站存在手機裡
├─ tools/mkgeo.js    重新產生 geo.js 的小工具
└─ publish.ps1       一鍵上架到 GitHub
```

## 常見修改

- **改某個時段**:`js/data.js` 找到那天的 `items`,每一筆是 `{s:'開始', e:'結束', k:'種類', ti:'標題', p:'地點代號', n:'備註', tags:[['price','價錢']]}`。
- **新增地點**:先在 `places` 加一筆 `代號:{n:'名稱', la:緯度, lo:經度, q:'Google 地圖搜尋字'}`,再到那天的 `items` 用 `p:'代號'`。
- **路線圖**:每天的 `route.nodes` 是圖上的點,`legs` 是點和點之間的交通(`m` 是 drive/walk/subway)。改了點之後要重跑 `tools/mkgeo.js`(用法寫在檔案最上面)。點擠在一起時,可以像 2/12 那樣用 `inset` 把那一區放大畫在旁邊。
- **退稅頁**:店家手續費和官方連結在 `js/data.js` 的 `tax`;規則文字和試算在 `js/app.js` 的 `viewTax`、`taxCalc`。
- **優惠券頁**:券的資料、期限、原圖網址和條碼位置在 `js/data.js` 的 `coupons`。原圖不放進 repo,每支手機打開網站時自己下載,存在瀏覽器的 `kbk-coupon` 快取,`sw.js` 負責離線時拿出來。加新的圖床網域時,`sw.js` 的 `COUPON_HOSTS` 也要加。
- **待辦預設值**:`todos`,`owners` 可以放多個人,例如 `['kiwi','lica']`。網頁上新增、修改的待辦存在手機裡。改已經上架的待辦時,要在那筆加上或更新 `u`(毫秒時間),大家的手機才會換成新內容。

## 在 VS Code 預覽

用 VS Code 擴充功能「Live Server」:在 `index.html` 上按右鍵 →「Open with Live Server」。

## 上架/更新

在 **VS Code 的終端機(PowerShell)**、這個資料夾裡執行:

```powershell
powershell -ExecutionPolicy Bypass -File .\publish.ps1
```

第一次會建立公開 repo `chiplus/kbk-trip-2027` 並開啟 GitHub Pages(要先裝好 `gh` 並登入,跟四國那次一樣);之後每次改完再跑一次就會更新。沒有 `gh` 的話,照畫面上的黃字先到 GitHub 建 repo,再到 Settings > Pages 選 main / (root)。

iPhone 用 Safari 打開網址 → 分享 → **加入主畫面**,就會像 App 一樣。

### 注意:公開 repo 誰都看得到

免費的 GitHub Pages 要用公開 repo,所以 `data.js` 裡的航班、住宿名稱、旅伴名字都是公開的。**訂位代號、保單號碼、Visit Japan Web QR code 和訂房截圖不要放進資料夾**,用網站「預約資料」頁的私人備註和「加截圖」,那些只存在自己的手機。

## 沒有網路也能看

- 上架後,用 Safari 打開網址一次(有網路時),再按分享 → **加入主畫面**。之後沒網路也能打開整個網站,包括行程、地圖和停車指引圖。每次重新上架,下次有網路打開時會自動換成新版。
- 訂房確認信 PDF、Visit Japan Web QR code 這類有個人資料的檔案,不要放進資料夾。在「預約資料」那張卡按「📎 加截圖或 PDF」,檔案會存在那支手機裡,沒網路也能點開看。每個人要在自己的手機各加一次。
- `img/` 裡的停車指引圖是公開的(沒有個資),跟著網站一起上架。

## 讓 4 個人看到同一份記帳和待辦(選用)

沒設定時,記帳和待辦只存在各自的手機。想讓大家共用,可以開一個免費的 Firebase Realtime Database:

1. 到 Firebase 主控台(console.firebase.google.com)用 Google 帳號登入,**新增專案**,Google Analytics 可以關掉。
2. 左邊 **建構 → Realtime Database → 建立資料庫**,位置選 **新加坡(asia-southeast1)**,先選「鎖定模式」。
3. 到 **規則** 分頁,改成下面這樣後按 **發布**:

```json
{
  "rules": {
    "kbk-trip": { ".read": true, ".write": true }
  }
}
```

4. 複製資料庫網址(像 `https://專案名稱-default-rtdb.asia-southeast1.firebasedatabase.app`)。
5. 每個人在網站的 **設定 → 大家一起看同一份** 貼上同一個網址,按「儲存並同步」。

這個規則代表知道網址的人都能讀寫,網址只給旅伴。預約備註和截圖不會同步。

## 提醒大家

- **待辦 → 📅**:下載行事曆檔,iPhone 打開就能加到行事曆,期限前一天和當天早上 9 點會通知。也可以按「📅 某某 的全部」一次加入那個人負責的事。
- **待辦 → 複製提醒訊息**:整理好「什麼事、什麼時候前、誰負責」,貼到 LINE 或 iMessage 群組。

## 穩定性設計

- 不嵌入 Google 地圖、不載入外部套件,路線圖是靜態 SVG。
- 只用一個很簡單的 Service Worker 讓網站離線可用,沒有自動重新整理。
- 時鐘每秒只更新那幾個數字;手機切到背景就暫停。
