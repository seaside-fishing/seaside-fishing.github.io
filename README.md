# 漁港海產店

像素風「出海釣魚＋經營海產店」網頁遊戲。直接開 `index.html` 就能玩，放到 GitHub Pages 就是一個公開網站。

## 開啟排行榜（Firebase）
1. 到 Firebase 主控台建立專案，新增一個「網頁應用程式」，複製 `firebaseConfig`。
2. Authentication → 登入方式 → 開啟「匿名」。
3. Firestore Database → 建立資料庫（正式版模式），規則貼上：

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /board/{uid} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == uid
        && request.resource.data.name is string && request.resource.data.name.size() <= 12
        && request.resource.data.fish is int && request.resource.data.earned is int
        && request.resource.data.lv is int && request.resource.data.lv <= 200;
    }
  }
}
```
4. 把 `firebase-config.js` 改成 `window.SEASIDE_FB = { ...你的 firebaseConfig... };`
