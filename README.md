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
