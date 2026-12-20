# 漁港海產店

像素風「出海釣魚＋經營海產店」網頁遊戲：https://seaside-fishing.github.io

- 要先安裝成 App（PWA）才能玩，接著綁定帳號（Google 或 Email）。
- 進度存在 Firebase（雲端存檔 `saves/{uid}`），排行榜在 `board/{uid}`。

Firestore 規則：
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /saves/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
    match /board/{uid} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['name','fish','earned','lv','day','look','ts'])
        && request.resource.data.name is string && request.resource.data.name.size() <= 12
        && request.resource.data.fish is int && request.resource.data.earned is int
        && request.resource.data.lv is int && request.resource.data.lv <= 200;
    }
  }
}
```

## 推播通知

玩家在遊戲裡同意通知後，裝置的推播代碼會跟著雲端存檔存在 `saves/{uid}.push`。
GitHub Actions（`.github/workflows/push.yml` → `tools/push/send.mjs`）每小時檢查一次，用 Firebase Cloud Messaging 發送：

- 限定活動開始：活動第一天、玩家當地早上 10 點後（活動日曆直接讀 `index.html`）
- 排行榜名次被超越：本週連續完美收線前 50 名，同一榜 3 小時內最多一則，晚上 10 點到早上 9 點不發
- 今天還沒簽到：當地晚上 8 點後

發過的紀錄存在 `push_state/{uid}`（只有伺服器讀寫，玩家端碰不到，規則不用改）。

設定一次：Firebase 主控台 → 專案設定 → 服務帳戶 → 產生新的私密金鑰，把下載的 JSON 全文存成 GitHub secret `FIREBASE_SERVICE_ACCOUNT`。
測試：Actions → 推播通知 → Run workflow，填自己的暱稱，會只發一則測試通知給你。

## 每週排行榜結算

排行榜有 6 個榜，只看比例和技巧（不會因為玩比較久、解鎖比較多就贏），最難的 4 個榜各給一種外觀，其餘給稱號；全部只算「這一週」，每週日 22:00（台北時間）結算後歸零（玩家的本週成績存在 `board/{uid}.look.wk`，上一週在 `look.pw`）：

- 完美收線率（拉竿打在綠色區的比例，至少 30 竿）→ 釣竿「單單漢堡」
- 連續完美收線（最多連續幾竿都打在綠色區）→ 漁船「鯨鯊來襲」
- 訂單準時率（預訂訂單期限內完成的比例，至少 5 張）→ 稱號「準時達人」
- 客人滿意率（沒有生氣離開的比例，至少 30 位）→ 店面「七海航海圖」
- 上菜速度（上菜時客人平均剩下的耐心，滿分 100，至少 30 位）→ 造型「榮華富貴」
- 特餐熱賣率（上的菜裡今日特餐的比例，至少 20 位）→ 稱號「特餐之王」

GitHub Actions（`.github/workflows/weekly.yml` → `tools/weekly/settle.mjs`）結算，把第一名寫進 `board/_weekly`，玩家打開遊戲時自己領獎。
GitHub 排程常晚到或漏跑，所以週日晚上到週一凌晨排了多次備援，推播通知的每小時排程也會補跑；已結算過會自動略過。
每種獎勵都只能用一週，到下次結算就收回並換回原本的裝備；那一週沒上線的冠軍就領不到。
和推播通知共用同一個 secret `FIREBASE_SERVICE_ACCOUNT`；沒設定前排程會跑但直接略過。
試算：Actions → 每週排行榜結算 → Run workflow（預設只試算不寫入）。
