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
- 排行榜名次被超越：總漁獲、總收入前 50 名，同一榜 3 小時內最多一則，晚上 10 點到早上 9 點不發
- 今天還沒簽到：當地晚上 8 點後

發過的紀錄存在 `push_state/{uid}`（只有伺服器讀寫，玩家端碰不到，規則不用改）。

設定一次：Firebase 主控台 → 專案設定 → 服務帳戶 → 產生新的私密金鑰，把下載的 JSON 全文存成 GitHub secret `FIREBASE_SERVICE_ACCOUNT`。
測試：Actions → 推播通知 → Run workflow，填自己的暱稱，會只發一則測試通知給你。

## 每週排行榜結算

排行榜有四個榜：釣魚數、總收入、等級、接單數（完成的預訂訂單張數，存在 `board/{uid}.look.ord`，所以規則不用改）。
GitHub Actions（`.github/workflows/weekly.yml` → `tools/weekly/settle.mjs`）每週日 22:00（台北時間）結算一次，
把四個榜的第一名寫進 `board/_weekly`（board 本來就公開可讀，玩家打開遊戲時自己領獎）：

- 釣魚數第一：稱號「我最多餘」，戴到下次結算（一週）
- 等級第一：漁船「鯨鯊來襲」（永久）
- 總收入第一：造型「榮華富貴」（永久）
- 接單數第一：釣竿「單單漢堡」（永久）

這週沒上線的冠軍，之後 8 週內打開遊戲還是領得到造型、漁船、釣竿（稱號過期就沒有了）。
和推播通知共用同一個 secret `FIREBASE_SERVICE_ACCOUNT`；沒設定前排程會跑但直接略過。
試算：Actions → 每週排行榜結算 → Run workflow（預設只試算不寫入）。
