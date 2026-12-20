/* 漁港海產店・安裝 App → 綁定帳號 → 開始遊戲；雲端存檔與排行榜（Firebase） */
(() => {
  window.SEASIDE_GATE = true;
  const cfg = window.SEASIDE_FB;
  const KEY = "seaside-v3", OWNER = "seaside-owner";
  const V = "10.12.2", base = `https://www.gstatic.com/firebasejs/${V}/`;
  const ls = { get(k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch (e) {} }, del(k) { try { localStorage.removeItem(k) } catch (e) {} } };
  const params = new URLSearchParams(location.search);
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const inApp = /Line\/|FBAN|FBAV|Instagram|MicroMessenger|; wv\)/i.test(ua);
  const isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(ua);

  // ---------- styles & shell ----------
  const css = `
#gate{position:fixed;inset:0;z-index:9500;display:grid;place-items:center;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));background:linear-gradient(#7fcef2,#bfe8f6 55%,#2878aa 55%,#1f5f88);font-family:system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif;color:#3a2a20;overflow:auto}
#gate[hidden]{display:none}
#gate .card{width:min(420px,100%);background:#fffaf0;border:3px solid #3a2a20;border-radius:20px;padding:20px 18px;box-shadow:0 10px 0 #0003;text-align:center}
#gate img.logo{width:84px;height:84px;border-radius:20px;border:3px solid #3a2a20;image-rendering:pixelated;display:block;margin:0 auto 8px}
#gate h1{font-size:24px;margin:4px 0 2px;letter-spacing:.04em}
#gate .sub{color:#7a6a5a;font-size:14px;margin:0 0 14px}
#gate .steps{display:flex;justify-content:center;gap:6px;margin:0 0 14px;font-size:12px;font-weight:700}
#gate .steps span{padding:3px 10px;border-radius:999px;background:#efe4cc;color:#8a7a6a}
#gate .steps span.on{background:#ffd34d;color:#3a2a20}
#gate .steps span.ok{background:#cdeccd;color:#2f6a3a}
#gate button.b{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;border:3px solid #3a2a20;border-radius:14px;font-size:16px;font-weight:800;cursor:pointer;margin:8px 0;background:#fff;color:#3a2a20;font-family:inherit;box-shadow:0 4px 0 #0002}
#gate button.b.pri{background:#ff6f59;color:#fff}
#gate button.b.yel{background:#ffd34d}
#gate button.b:disabled{opacity:.55;cursor:default}
#gate .or{display:flex;align-items:center;gap:8px;color:#9a8a7a;font-size:12px;margin:10px 0}
#gate .or:before,#gate .or:after{content:"";flex:1;height:1.5px;background:#e6d6b6}
#gate input{width:100%;box-sizing:border-box;min-height:46px;border:2.5px solid #3a2a20;border-radius:12px;padding:8px 12px;font-size:16px;margin:5px 0;font-family:inherit;background:#fff}
#gate .row{display:flex;gap:8px}#gate .row button{flex:1}
#gate .link{background:none;border:0;color:#1f6f9f;font-size:13px;text-decoration:underline;cursor:pointer;padding:6px;font-family:inherit}
#gate .msg{min-height:18px;font-size:13px;color:#c0392b;margin:6px 0 0}
#gate .msg.ok{color:#2f8a4a}
#gate ol{text-align:left;font-size:15px;line-height:1.6;padding-left:22px;margin:6px 0 10px}
#gate ol b{color:#c0392b}
#gate .note{font-size:12px;color:#8a7a6a;margin-top:10px}
#gate .spin{width:34px;height:34px;border:4px solid #e6d6b6;border-top-color:#ff6f59;border-radius:50%;margin:16px auto;animation:gs 1s linear infinite}
@keyframes gs{to{transform:rotate(1turn)}}
@media (max-height:520px) and (orientation:landscape){#gate .card{padding:12px 16px;width:min(560px,100%)}#gate img.logo{width:54px;height:54px;margin-bottom:4px}#gate h1{font-size:19px}#gate .sub{margin-bottom:8px}#gate button.b{min-height:42px;margin:5px 0}#gate input{min-height:40px}#gate .steps{margin-bottom:8px}}
`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  let gate;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function show(stepIdx, inner) {
    if (!gate) { gate = document.createElement("div"); gate.id = "gate"; document.body.appendChild(gate) }
    const S = ["安裝 App", "綁定帳號", "開始玩"];
    gate.hidden = false;
    gate.innerHTML = `<div class="card"><img class="logo" src="icons/icon-192.png" alt=""><h1>漁港海產店</h1><p class="sub">出海釣魚，經營自己的海產店</p>
<div class="steps">${S.map((s, i) => `<span class="${i < stepIdx ? "ok" : i === stepIdx ? "on" : ""}">${i < stepIdx ? "✓ " : ""}${s}</span>`).join("")}</div>${inner}</div>`;
  }
  const hide = () => { if (gate) gate.hidden = true };

  // ---------- step 1: install ----------
  let deferred = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; if (stage === "install") renderInstall() });
  window.addEventListener("appinstalled", () => { if (stage === "install") renderInstalled() });
  let stage = "";
  function renderInstall() {
    stage = "install";
    let body;
    if (inApp) {
      body = `<p>你現在是在 LINE、Facebook 等 App 裡面開啟的，沒辦法安裝。</p><ol><li>點右上角的 <b>⋯</b> 或分享按鈕</li><li>選 <b>用瀏覽器開啟</b>（iPhone 選 Safari，Android 選 Chrome）</li></ol><button class="b yel" id="gCopy">複製遊戲網址</button>`;
    } else if (isIOS) {
      body = isSafari
        ? `<p>這個遊戲要先安裝到主畫面才能玩：</p><ol><li>點下方工具列的 <b>分享</b> 按鈕（方框加向上箭頭）</li><li>往下滑，選 <b>加入主畫面</b></li><li>按右上角 <b>新增</b>，再從主畫面的「漁港海產店」圖示打開</li></ol>`
        : `<p>iPhone／iPad 請用 <b>Safari</b> 開啟這個網址，才能安裝到主畫面。</p><button class="b yel" id="gCopy">複製遊戲網址</button>`;
    } else if (deferred) {
      body = `<p>這個遊戲要先安裝成 App 才能玩，安裝後可以從桌面或主畫面直接打開。</p><button class="b pri" id="gInstall">📲 安裝遊戲 App</button>`;
    } else {
      body = `<p>這個遊戲要先安裝成 App 才能玩。</p><ol><li>Android：用 <b>Chrome</b> 開啟，點右上角 <b>⋮</b> → <b>安裝應用程式</b>（或「加到主畫面」）</li><li>電腦：用 <b>Chrome</b> 或 <b>Edge</b> 開啟，點網址列右邊的 <b>安裝</b> 圖示</li><li>Mac Safari：選單 <b>檔案</b> → <b>加入 Dock</b></li></ol><p class="note">安裝完成後，從桌面或主畫面的「漁港海產店」圖示打開。</p>`;
    }
    show(0, body);
    const ins = document.getElementById("gInstall");
    if (ins) ins.onclick = async () => { ins.disabled = true; deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; if (r && r.outcome === "accepted") renderInstalled(); else renderInstall() };
    const cp = document.getElementById("gCopy");
    if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(location.origin + location.pathname); cp.textContent = "已複製，貼到瀏覽器打開" } catch (e) { cp.textContent = location.origin + location.pathname } };
  }
  function renderInstalled() {
    stage = "installed";
    show(1, `<p>✅ 安裝好了！</p><p>請到桌面或主畫面，點 <b>漁港海產店</b> 圖示打開遊戲，接著綁定帳號就能開始玩。</p><p class="note">可以關掉這個瀏覽器分頁了。</p>`);
  }

  // ---------- Firebase ----------
  let fb = null, user = null;
  async function boot() {
    if (fb) return fb;
    const [app, auth, fs] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
    const a = app.initializeApp(cfg);
    const au = auth.getAuth(a); au.languageCode = "zh-TW";
    fb = { app: a, auth, fs, au, db: fs.getFirestore(a) };
    return fb;
  }

  // ---------- step 2: sign in ----------
  const ERR = {
    "auth/invalid-email": "Email 格式不正確", "auth/missing-password": "請輸入密碼", "auth/weak-password": "密碼至少要 6 個字元",
    "auth/email-already-in-use": "這個 Email 已經註冊過了，請直接登入", "auth/invalid-credential": "Email 或密碼不正確",
    "auth/wrong-password": "Email 或密碼不正確", "auth/user-not-found": "找不到這個帳號，請先註冊", "auth/too-many-requests": "嘗試太多次了，請稍後再試",
    "auth/popup-closed-by-user": "登入視窗被關掉了，請再試一次", "auth/cancelled-popup-request": "請再按一次", "auth/network-request-failed": "網路連線有問題，請檢查網路",
    "auth/popup-blocked": "登入視窗被擋住了，請改用 Email 登入", "auth/operation-not-supported-in-this-environment": "這裡不支援 Google 登入，請改用 Email"
  };
  const errMsg = e => ERR[e && e.code] || ("登入失敗：" + ((e && e.code) || "請再試一次"));
  function renderLogin(msg) {
    stage = "login";
    show(1, `<p style="margin:0 0 6px">先綁定帳號，換手機也能接著玩，還能上排行榜。</p>
<button class="b" id="gGoogle"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>用 Google 帳號綁定</button>
<div class="or">或用 Email</div>
<input id="gEmail" type="email" autocomplete="email" placeholder="Email" inputmode="email">
<input id="gPass" type="password" autocomplete="current-password" placeholder="密碼（至少 6 個字元）">
<div class="row"><button class="b pri" id="gIn">登入</button><button class="b yel" id="gUp">註冊新帳號</button></div>
<button class="link" id="gForgot">忘記密碼？</button>
<p class="msg" id="gMsg">${esc(msg || "")}</p>`);
    const M = (t, ok) => { const m = document.getElementById("gMsg"); m.textContent = t; m.className = "msg" + (ok ? " ok" : "") };
    const busy = b => gate.querySelectorAll("button").forEach(x => x.disabled = b);
    document.getElementById("gGoogle").onclick = async () => {
      busy(true); M("");
      try { const { auth, au } = await boot(); const p = new auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); await auth.signInWithPopup(au, p) }
      catch (e) {
        if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) {
          try { const { auth, au } = await boot(); await auth.signInWithRedirect(au, new auth.GoogleAuthProvider()); return } catch (e2) { M(errMsg(e2)) }
        } else M(errMsg(e));
        busy(false);
      }
    };
    const creds = () => [document.getElementById("gEmail").value.trim(), document.getElementById("gPass").value];
    document.getElementById("gIn").onclick = async () => { const [em, pw] = creds(); busy(true); M(""); try { const { auth, au } = await boot(); await auth.signInWithEmailAndPassword(au, em, pw) } catch (e) { M(errMsg(e)); busy(false) } };
    document.getElementById("gUp").onclick = async () => { const [em, pw] = creds(); busy(true); M(""); try { const { auth, au } = await boot(); await auth.createUserWithEmailAndPassword(au, em, pw) } catch (e) { M(errMsg(e)); busy(false) } };
    document.getElementById("gForgot").onclick = async () => { const [em] = creds(); if (!em) { M("請先在上面輸入你的 Email"); return } try { const { auth, au } = await boot(); await auth.sendPasswordResetEmail(au, em); M("已寄出重設密碼的信，請到信箱查看", true) } catch (e) { M(errMsg(e)) } };
  }

  // ---------- step 3: load save & start ----------
  let started = false, lastSave = 0, saveTimer = null, lastBoard = 0, boardTimer = null, nick = "", nickSure = false;
  const NK = "seaside_nick_"; // 本機記住暱稱；排行榜資料讀不到時，不會把暱稱蓋回信箱名稱
  const clean = s => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12);
  const defaultNick = u => clean((u.displayName || (u.email || "").split("@")[0] || "漁夫" + u.uid.slice(0, 4)));

  async function startFor(u) {
    stage = "loading";
    show(2, `<div class="spin"></div><p>正在讀取你的雲端存檔…</p>`);
    const { fs, db } = await boot();
    let cloud = null, boardDoc = null;
    const [s, b] = await Promise.all([
      fs.getDoc(fs.doc(db, "saves", u.uid)).catch(e => { console.warn(e); return null }),
      fs.getDoc(fs.doc(db, "board", u.uid)).catch(e => { console.warn("board read", e); return false })]);
    if (s && s.exists()) cloud = s.data();
    if (b && b.exists()) boardDoc = b.data();
    nickSure = b !== false;
    nick = clean(boardDoc && boardDoc.name) || clean(ls.get(NK + u.uid)) || defaultNick(u);
    if (nickSure && boardDoc && clean(boardDoc.name)) ls.set(NK + u.uid, nick);
    if (!nickSure) setTimeout(() => nickCheck(u.uid), 5000);
    const owner = ls.get(OWNER);
    let local = null; try { local = JSON.parse(ls.get(KEY) || "null") } catch (e) {}
    if (owner !== u.uid) local = null; // 別人的本機進度不沿用
    let cs = null; try { cs = cloud && cloud.data ? JSON.parse(cloud.data) : null } catch (e) {}
    const pick = (cs && (!local || (cs.savedAt || 0) >= (local.savedAt || 0))) ? cs : local;
    if (pick) ls.set(KEY, JSON.stringify(pick)); else ls.del(KEY);
    ls.set(OWNER, u.uid);
    hide();
    window.SEASIDE_UID = u.uid;
    if (!started) { started = true; window.SEASIDE_START && window.SEASIDE_START() }
    setTimeout(() => weekly(true), 6000);
    setTimeout(() => pushAll(true), 4000);
    setTimeout(() => prefetch(), 2500);
    setTimeout(() => { try { window.SEASIDE_PUSH?.start?.() } catch (e) { console.warn(e) } }, 3000);
  }

  async function pushSave(force) {
    if (!user) return;
    const now = Date.now();
    if (!force && now - lastSave < 15000) { if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; pushSave(true) }, 15000 - (now - lastSave)); return }
    lastSave = now;
    try { const raw = ls.get(KEY); if (!raw) return; const { fs, db } = await boot(); const doc = { data: raw, at: fs.serverTimestamp() }; const pf = window.SEASIDE_PUSH?.field?.(); if (pf) doc.push = pf; await fs.setDoc(fs.doc(db, "saves", user.uid), doc); synced = Date.now(); window.__seaside?.renderCloud?.() } catch (e) { console.warn("save push", e) }
  }
  // 排行榜資料沒讀到時再讀一次，確認雲端暱稱後才允許寫入排行榜
  async function nickCheck(uid) {
    if (nickSure || !user || user.uid !== uid) return nickSure;
    try {
      const { fs, db } = await boot(); const d = await fs.getDoc(fs.doc(db, "board", uid));
      const n = d.exists() ? clean(d.data().name) : "";
      if (n) { nick = n; ls.set(NK + uid, n) }
      nickSure = true;
    } catch (e) { console.warn("nick check", e); setTimeout(() => nickCheck(uid), 30000) }
    return nickSure;
  }
  async function pushBoard(force) {
    if (!user) return;
    if (!nickSure && !(await nickCheck(user.uid))) return;
    const now = Date.now();
    if (!force && now - lastBoard < 30000) { if (!boardTimer) boardTimer = setTimeout(() => { boardTimer = null; pushBoard(true) }, 30000 - (now - lastBoard)); return }
    lastBoard = now;
    try {
      const st = window.__seaside?.stats?.(); if (!st) return;
      const { fs, db } = await boot();
      // look 欄位改存玩家資料（造型、釣竿、漁船、稱號、圖鑑、成就），排行榜點名字時顯示；若資料庫規則不接受就退回只存造型
      const pf = st.prof || {}, s20 = v => String(v || "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 20);
      const plainLook = String(st.look || "straw").slice(0, 20);
      const wkm = x => x && typeof x === "object" ? { w: s20(x.w), big: x.big | 0, leg: x.leg | 0, hit: +x.hit || 0, tr: x.tr | 0, dbl: x.dbl | 0, sp: x.sp | 0, st: x.st | 0, ot: +x.ot || 0, on: x.on | 0 } : null;
      const richLook = { wk: wkm(st.wk), pw: wkm(st.pw), k: s20(pf.k || st.look || "straw"), boat: s20(pf.boat), rod: s20(pf.rod), title: s20(pf.title).slice(0, 16), dex: pf.dex | 0, dexAll: pf.dexAll | 0, ach: pf.ach | 0, served: pf.served | 0, ord: pf.ord | 0 };
      const doc = { name: nick || "漁夫", fish: st.fish | 0, earned: st.earned | 0, lv: Math.min(200, st.lv | 0), day: st.day | 0, look: lookPlain ? plainLook : richLook, ts: fs.serverTimestamp() };
      try { await fs.setDoc(fs.doc(db, "board", user.uid), doc) }
      catch (e) { if (lookPlain || !/permission/i.test(String(e && (e.code || e.message)))) throw e; lookPlain = true; doc.look = plainLook; await fs.setDoc(fs.doc(db, "board", user.uid), doc) }
    } catch (e) { console.warn("board push", e) }
  }
  let synced = 0, lookPlain = false;
  const PROV = { "google.com": "Google", "password": "Email", "facebook.com": "Facebook", "oidc.line": "LINE" };
  const linked = () => user ? user.providerData.map(p => p.providerId) : [];
  window.SEASIDE_ACCOUNT = {
    label: () => user ? `已綁定 ${user.email || "帳號"}（${linked().map(k => PROV[k] || k).join("、") || "—"}），進度會自動存到雲端` + (synced ? `，${new Date(synced).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })} 已同步` : "") : "未登入",
    manage: () => manage(),
    update: m => checkUpdate(m),
    app: async () => (await boot()).app,
    saveNow: () => pushSave(true)
  };

  // ---------- account manager: link more sign-in methods ----------
  let mg = null;
  function manage() {
    if (!mg) {
      mg = document.createElement("div"); mg.id = "acModal";
      const s3 = document.createElement("style");
      s3.textContent = `#acModal{position:fixed;inset:0;z-index:8100;display:grid;place-items:center;background:#10303f99;padding:12px}#acModal[hidden]{display:none}#acModal .lb{background:#fffaf0;border:3px solid #3a2a20;border-radius:18px;width:min(440px,100%);max-height:100%;overflow:auto;padding:14px 16px;color:#3a2a20;box-shadow:0 10px 30px #0005}#acModal h2{margin:0 0 4px;font-size:18px;display:flex;justify-content:space-between;align-items:center}#acModal .x{border:2px solid #3a2a20;background:#fff;border-radius:10px;width:34px;height:34px;cursor:pointer}#acModal .who{font-size:13px;color:#7a6a5a;margin:0 0 10px;word-break:break-all}#acModal .pv{display:flex;align-items:center;gap:8px;border:2px solid #ead9b8;background:#fff;border-radius:12px;padding:8px 10px;margin:6px 0}#acModal .pv b{flex:1}#acModal .pv .ok{color:#2f8a4a;font-weight:800;font-size:13px}#acModal .pv button,#acModal .row button{border:2px solid #3a2a20;background:#ffd34d;border-radius:10px;padding:6px 12px;font-weight:800;cursor:pointer;color:#3a2a20;font-family:inherit}#acModal .pv button:disabled{background:#eee;color:#999;border-color:#ccc;cursor:default}#acModal input{width:100%;box-sizing:border-box;border:2px solid #3a2a20;border-radius:10px;padding:8px 10px;font-size:15px;margin:4px 0;font-family:inherit}#acModal .row{display:flex;gap:8px;margin-top:12px}#acModal .row button{flex:1;background:#fff}#acModal .msg{font-size:13px;min-height:18px;color:#c0392b;margin:6px 0 0}#acModal .msg.ok{color:#2f8a4a}#acModal .em{display:none}#acModal .em.on{display:block}`;
      document.head.appendChild(s3); document.body.appendChild(mg);
      mg.addEventListener("click", e => { if (e.target === mg || e.target.closest(".x")) mg.hidden = true });
    }
    const has = linked();
    const row = (k, name, btn) => `<div class="pv"><b>${name}</b>${has.includes(k) ? '<span class="ok">✓ 已綁定</span>' : btn}</div>`;
    mg.innerHTML = `<div class="lb" role="dialog" aria-modal="true" aria-label="帳號管理"><h2>帳號管理<button class="x" aria-label="關閉">✕</button></h2>
<p class="who">${esc(user ? (user.email || "已登入") : "未登入")}</p>
<div class="pv nk"><b>暱稱</b><input id="acNick" maxlength="12" value="${esc(nick || "")}" placeholder="最多 12 字" style="flex:1;margin:0"><button data-l="nick">儲存</button></div>
<p style="font-size:12px;color:#8a7a6a;margin:0 0 10px">暱稱會顯示在排行榜上。</p>
<p style="font-size:13px;margin:0 0 4px">同一個遊戲進度可以綁定多種登入方式，之後用哪一種登入都會是同一份存檔。</p>
${row("google.com", "Google", '<button data-l="google">綁定</button>')}
${row("password", "Email ＋ 密碼", '<button data-l="email">設定</button>')}
<div class="em" id="acEm"><input id="acE" type="email" placeholder="Email" value="${esc(user && user.email || "")}"><input id="acP" type="password" placeholder="設定密碼（至少 6 個字元）"><div class="row" style="margin-top:4px"><button data-l="emailgo" style="background:#ffd34d">確認綁定</button></div></div>
${row("facebook.com", "Facebook", '<button disabled>準備中</button>')}
${row("oidc.line", "LINE", '<button disabled>準備中</button>')}
<p class="msg" id="acMsg"></p>
<div class="row"><button data-l="upd">檢查更新</button><button data-l="out">登出</button></div></div>`;
    mg.hidden = false;
    const M = (t, ok) => { const m = mg.querySelector("#acMsg"); m.textContent = t; m.className = "msg" + (ok ? " ok" : "") };
    mg.querySelectorAll("[data-l]").forEach(b => b.onclick = async () => {
      const k = b.dataset.l; const { auth, au } = await boot();
      try {
        if (k === "google") { await auth.linkWithPopup(au.currentUser, new auth.GoogleAuthProvider()); await au.currentUser.reload(); user = au.currentUser; manage(); M("Google 綁定好了", true) }
        else if (k === "email") mg.querySelector("#acEm").classList.add("on");
        else if (k === "emailgo") { const em = mg.querySelector("#acE").value.trim(), pw = mg.querySelector("#acP").value; await auth.linkWithCredential(au.currentUser, auth.EmailAuthProvider.credential(em, pw)); await au.currentUser.reload(); user = au.currentUser; manage(); M("Email 登入設定好了", true) }
        else if (k === "nick") { const v = clean(mg.querySelector("#acNick").value); if (!v) { M("暱稱不能是空的"); return } nick = v; nickSure = true; ls.set(NK + user.uid, v); await pushBoard(true); M("暱稱已更新", true) }
        else if (k === "upd") checkUpdate(true);
        else if (k === "out") { await pushSave(true); await auth.signOut(au); ls.del(KEY); location.reload() }
        window.__seaside?.renderCloud?.();
      } catch (e) {
        const c = e && e.code;
        M(c === "auth/credential-already-in-use" || c === "auth/email-already-in-use" ? "這個帳號已經綁在另一份進度上了，不能重複綁定" : c === "auth/provider-already-linked" ? "已經綁定過了" : c === "auth/requires-recent-login" ? "為了安全，請先登出再登入一次後再綁定" : errMsg(e));
      }
    });
  }

  // ---------- force update ----------
  let lastChk = 0;
  async function checkUpdate(manual) {
    if (!manual && Date.now() - lastChk < 60000) return; lastChk = Date.now();
    try {
      const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }); const j = await r.json();
      let tried = null; try { tried = sessionStorage.getItem("seaside-upd") } catch (e) {}
      if (String(j.v) !== String(window.SEASIDE_BUILD) && (manual || tried !== String(j.v))) {
        try { sessionStorage.setItem("seaside-upd", String(j.v)) } catch (e) {}
        try { if (user) await pushSave(true) } catch (e) {}
        const tip = document.createElement("div"); tip.textContent = "有新版本，正在更新…";
        tip.style.cssText = "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:9999;background:#1f3b4d;color:#fff;padding:8px 14px;border-radius:999px;font-weight:700";
        document.body.appendChild(tip);
        try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update() } catch (e) {}
        try { for (const k of await caches.keys()) if (!/media/.test(k)) await caches.delete(k) } catch (e) {}
        setTimeout(() => location.replace(location.pathname + "?v=" + j.v), 600);
      } else if (manual) window.__seaside?.toast?.("已經是最新版本");
    } catch (e) { if (manual) window.__seaside?.toast?.("檢查更新失敗，請確認網路") }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkUpdate(false) });
  const pushAll = force => { pushSave(force); pushBoard(force) };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { pushSave(true) } });

  // ---------- leaderboard UI ----------
  const lcss = `
#lbModal{position:fixed;inset:0;z-index:8000;display:grid;place-items:center;background:#10303f99;padding:12px}
#lbModal[hidden]{display:none}
#lbModal .lb{background:#fffaf0;border:3px solid #3a2a20;border-radius:18px;width:min(460px,100%);max-height:min(640px,100%);display:flex;flex-direction:column;overflow:hidden;color:#3a2a20;box-shadow:0 10px 30px #0005}
#lbModal header{display:flex;align-items:center;gap:8px;padding:12px 14px 6px}
#lbModal h2{margin:0;font-size:18px;flex:1}
#lbModal .x{border:2px solid #3a2a20;background:#fff;border-radius:10px;width:34px;height:34px;font-size:16px;cursor:pointer}
#lbModal .tabs{display:flex;flex-wrap:wrap;gap:6px;padding:4px 14px 8px}
#lbModal .wk{margin:0 14px 8px;padding:7px 10px;border-radius:12px;background:#e8f4fb;border:1.5px solid #9ccbe6;font-size:12.5px;line-height:1.45;color:#1f4a66;cursor:pointer}#lbModal .wk b{color:#16384f}#lbModal .wk small{display:block;color:#4a6f86;font-size:11.5px}
#lbModal li .cw{flex:none;font-size:12px}
#lbModal .tabs button{flex:1 1 22%;white-space:nowrap;border:2px solid #3a2a20;background:#fff;border-radius:999px;padding:6px 4px;font-weight:700;cursor:pointer;font-size:13px;color:#3a2a20}
#lbModal .tabs button[aria-pressed=true]{background:#ffd34d}
#lbModal ol{list-style:none;margin:0;padding:0 14px;overflow:auto;flex:1}
#lbModal li{display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:8px;padding:7px 10px;border-radius:12px;margin-bottom:5px;background:#fff;border:1.5px solid #ead9b8;font-size:14px}
#lbModal li.me{background:#dff3ff;border-color:#59a5ff}
#lbModal li .rk{font-weight:800;text-align:center}
#lbModal li .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lbModal li .vl{font-weight:800;font-variant-numeric:tabular-nums}
#lbModal .msg{padding:18px 14px;text-align:center;color:#7a6a5a;font-size:14px}
#lbModal footer{display:flex;gap:8px;padding:10px 14px 12px;border-top:1.5px dashed #ead9b8;align-items:center;justify-content:space-between;font-size:13px;color:#7a6a5a}#lbModal footer span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#lbModal footer span{flex:1;min-width:0}#lbModal .dcl{background:#5865f2;color:#fff;text-decoration:none;border-radius:999px;padding:6px 10px;font-size:13px;white-space:nowrap}
#lbModal footer label{font-size:12px;color:#7a6a5a;white-space:nowrap}
#lbModal footer input{flex:1;min-width:0;border:2px solid #3a2a20;border-radius:10px;padding:7px 9px;font-size:14px;font-family:inherit}
#lbModal footer button{border:2px solid #3a2a20;background:#ffd34d;border-radius:10px;padding:7px 12px;font-weight:800;cursor:pointer;color:#3a2a20;font-family:inherit}
#lbModal .acct{width:100%;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#7a6a5a;gap:8px}
#lbModal .acct span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lbModal .acct button{background:#fff;font-size:12px;padding:4px 10px}
#lbModal li{cursor:pointer}#lbModal li:hover{border-color:#c9a86a}
#lbModal li .nm{display:flex;align-items:center;gap:6px;min-width:0}#lbModal li .nm .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
#lbModal .tt{flex:none;max-width:48%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:800;color:#5a3a00;background:#ffd34d;border:1.5px solid #b07a10;border-radius:999px;padding:1px 7px;line-height:1.4}
#lbModal .pf{flex:1;overflow:auto;padding:0 14px 6px}#lbModal .pf[hidden]{display:none}
#lbModal .pf .back{border:2px solid #3a2a20;background:#fff;border-radius:10px;padding:4px 10px;font-weight:700;cursor:pointer;color:#3a2a20;font-family:inherit;font-size:13px;margin-bottom:8px}
#lbModal .pf .who{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}#lbModal .pf .who b{font-size:18px;word-break:break-all}
#lbModal .pf .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:10px}
#lbModal .pf .grid div{background:#fff;border:1.5px solid #ead9b8;border-radius:12px;padding:6px 4px;text-align:center}#lbModal .pf .grid small{display:block;font-size:11px;color:#7a6a5a}#lbModal .pf .grid b{font-size:15px;font-variant-numeric:tabular-nums}
#lbModal .pf h3{font-size:14px;margin:4px 0 6px}#lbModal .pf .gear{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}#lbModal .pf .gear.g4{grid-template-columns:repeat(2,minmax(0,1fr))}@media (min-width:420px),(max-height:480px){#lbModal .pf .gear.g4{grid-template-columns:repeat(4,minmax(0,1fr))}}
#lbModal .pf .gear div{background:#fff;border:1.5px solid #ead9b8;border-radius:12px;padding:6px 4px;text-align:center;font-size:12px}#lbModal .pf .gear svg{width:100%;height:52px;display:block}#lbModal .pf .gear small{display:block;color:#7a6a5a;font-size:11px}
#lbModal .pf .note{font-size:12px;color:#7a6a5a;margin:8px 0 0}
@media (max-height:480px){#lbModal .lb{max-height:100%}#lbModal li{padding:4px 10px}#lbModal .pf .grid{grid-template-columns:repeat(8,minmax(0,1fr))}#lbModal .pf .gear svg{height:40px}}`;
  // 每週歸零的 7 個榜：[欄位, 分頁名稱, 顯示格式, 上榜門檻（次數欄位, 最少）]
  const TABS = [["look.wk.big", "最大魚", v => v + " 公分"], ["look.wk.leg", "傳說魚", v => v + " 條"], ["look.wk.hit", "收線率", v => v + "%", ["tr", 30]], ["look.wk.dbl", "一網打盡", v => v + " 次"], ["look.wk.sp", "跑釣場", v => v + " 個"], ["look.wk.st", "暴風雨", v => v + " 條"], ["look.wk.ot", "準時率", v => v + "%", ["on", 5]]];
  const val = (v, k) => k.split(".").reduce((o, x) => o && typeof o === "object" ? o[x] : undefined, v);
  // 每週日 22:00（台北）結算：GitHub Actions 把冠軍寫進 board/_weekly
  const WK = { "look.wk.big": ["big", "鯨鯊來襲", "漁船"], "look.wk.leg": ["leg", "榮華富貴", "造型"], "look.wk.hit": ["hit", "神準釣手", "稱號"], "look.wk.dbl": ["dbl", "我最多餘", "稱號"], "look.wk.sp": ["spot", "七海航海圖", "店面"], "look.wk.st": ["storm", "破浪雷霆號", "漁船"], "look.wk.ot": ["ot", "單單漢堡", "釣竿"] };
  const WKDESC = { big: "本週釣到最長的一條魚", leg: "本週釣到的傳說魚數量", hit: "本週拉竿打在綠色區的比例（至少 30 竿）", dbl: "本週一次釣到兩條以上的次數", spot: "本週有漁獲的不同釣場數", storm: "本週在暴風雨天釣到的魚", ot: "預訂訂單在期限內完成的比例（至少 5 張）" };
  const curWeek = () => { const d = new Date(nextSettle() - 7 * 864e5 + 8 * 36e5); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}` };
  let WDOC = null, wAt = 0;
  async function weekly(claim) {
    try {
      if (Date.now() - wAt > 60000) { const { fs, db } = await boot(); const d = await fs.getDoc(fs.doc(db, "board", "_weekly")); WDOC = d.exists() ? d.data() : null; wAt = Date.now() }
      if (claim && WDOC) window.__seaside?.weekly?.(WDOC);
    } catch (e) { console.warn("weekly", e) }
    return WDOC;
  }
  // 結算時間過了但還沒拿到新結果（GitHub 排程常晚到），每 3 分鐘、回到遊戲時再查一次
  const wkStale = () => !WDOC || (+WDOC.until || 0) < nextSettle();
  setInterval(() => { if (user && wkStale()) { wAt = 0; weekly(true).then(() => { if (root && !root.hidden) wkBar() }) } }, 180000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && user && wkStale() && Date.now() - wAt > 60000) weekly(true) });
  const nextSettle = (t = Date.now()) => { const d = new Date(t), sun = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - d.getUTCDay(), 14); return sun > t ? sun : sun + 7 * 864e5 };
  const twWhen = t => { const d = new Date(t + 8 * 36e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${"日一二三四五六"[d.getUTCDay()]}）` };
  const curWin = () => WDOC && WDOC.win && Date.now() < (+WDOC.until || 0) ? WDOC.win : null;
  let root = null, tab = "look.wk.big";
  function ui() {
    if (root) return root;
    const s2 = document.createElement("style"); s2.textContent = lcss; document.head.appendChild(s2);
    root = document.createElement("div"); root.id = "lbModal"; root.hidden = true;
    root.innerHTML = `<div class="lb" role="dialog" aria-modal="true" aria-label="排行榜"><header><h2>🏆 排行榜</h2><button class="x" aria-label="關閉">✕</button></header>
<div class="tabs">${TABS.map(([k, n]) => `<button data-t="${k}" aria-pressed="${k === tab}">${n}</button>`).join("")}</div>
<div class="wk" role="button" tabindex="0"></div><ol></ol><div class="pf" hidden></div><footer><span id="lbMe"></span><a class="dcl" href="https://discord.gg/rFUxkZKt99" target="_blank" rel="noopener">💬 Discord</a><button class="nk">改暱稱</button></footer></div>`;
    document.body.appendChild(root);
    root.addEventListener("click", async e => {
      if (e.target === root || e.target.closest(".x")) { root.hidden = true; return }
      const t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; showList(); root.querySelectorAll("[data-t]").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === tab)); load() }
      if (e.target.closest(".nk")) { root.hidden = true; manage() }
      if (e.target.closest(".rt")) load(true);
      if (e.target.closest(".back")) { showList(); return }
      if (e.target.closest(".wk")) { rewards(); return }
      const li = e.target.closest("li[data-id]"); if (li) profile(li.dataset.id);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && root && !root.hidden) root.hidden = true });
    return root;
  }
  const CACHE = {}, INFLIGHT = {};
  function fetchTab(k) {
    if (INFLIGHT[k]) return INFLIGHT[k];
    return INFLIGHT[k] = (async () => {
      try {
        const { fs, db } = await boot();
        const snap = await fs.getDocs(fs.query(fs.collection(db, "board"), fs.orderBy(k, "desc"), fs.limit(100)));
        const T = TABS.find(t => t[0] === k), th = T && T[3], wk = curWeek(), rows = [];
        snap.forEach(d => { const v = d.data(), w = v.look && v.look.wk; if (!w || w.w !== wk || !(Number(val(v, k)) > 0)) return; if (th && (w[th[0]] | 0) < th[1]) return; rows.push([d.id, v]) });
        rows.sort((a, b) => (Number(val(b[1], k)) || 0) - (Number(val(a[1], k)) || 0) || (th ? (b[1].look.wk[th[0]] | 0) - (a[1].look.wk[th[0]] | 0) : 0)); rows.splice(50);
        CACHE[k] = { rows, at: Date.now() }; return CACHE[k];
      } finally { INFLIGHT[k] = null }
    })();
  }
  function render(k) {
    const r = ui(), ol = r.querySelector("ol"), c = CACHE[k];
    if (!c) { ol.innerHTML = `<div class="msg">讀取中…</div>`; return }
    ol.textContent = "";
    if (!c.rows.length) { ol.innerHTML = `<div class="msg">本週還沒有人上榜，快去搶第一！</div>`; return }
    const fmt = TABS.find(t => t[0] === k)[2], frag = document.createDocumentFragment(), cw = curWin(), wkey = WK[k] && WK[k][0];
    c.rows.forEach(([id, v], j) => {
      const i = j + 1, li = document.createElement("li");
      if (user && id === user.uid) li.className = "me";
      const rk = document.createElement("span"); rk.className = "rk"; rk.textContent = i <= 3 ? ["🥇", "🥈", "🥉"][i - 1] : i;
      const nm = document.createElement("span"); nm.className = "nm"; const nn = document.createElement("span"); nn.className = "n"; nn.textContent = clean(v.name) || "漁夫"; nm.appendChild(nn);
      if (cw && cw[wkey] && cw[wkey].u === id) { const c = document.createElement("span"); c.className = "cw"; c.textContent = "👑"; c.title = "本週冠軍"; nm.appendChild(c) }
      const tt = titleOf(v, id); if (tt) { const b = document.createElement("span"); b.className = "tt"; b.textContent = tt; nm.appendChild(b) }
      li.dataset.id = id;
      const vl = document.createElement("span"); vl.className = "vl"; vl.textContent = fmt(Number(val(v, k)) || 0);
      li.append(rk, nm, vl); frag.appendChild(li);
    });
    ol.appendChild(frag);
  }
  const WKT = { hit: "神準釣手", dbl: "我最多餘", fish: "我最多餘" }, WKTN = Object.values(WKT);
  const titleOf = (v, id) => { const t = v && v.look && typeof v.look === "object" ? clean(v.look.title).slice(0, 16) : ""; if (!WKTN.includes(t)) return t; const cw = curWin(); return cw && Object.keys(WKT).some(c => WKT[c] === t && cw[c] && cw[c].u === id) ? t : "" };
  // 排行榜上方：這個榜的週冠軍獎勵與本週冠軍
  function wkBar() {
    const r = ui(), el = r.querySelector(".wk"), w = WK[tab]; if (!el || !w) return;
    const cw = curWin(), c = cw && cw[w[0]];
    el.textContent = "";
    const b = document.createElement("b"); b.textContent = `🏆 ${WKDESC[w[0]]}・第一名得${w[2]}「${w[1]}」`; el.appendChild(b);
    const sm = document.createElement("small"); sm.textContent = (wAt && wkStale() ? "本週結算中，結果出來會自動發獎・" : c ? `本週冠軍：${clean(c.n) || "漁夫"}・` : "") + `每週日 22:00 歸零結算（下次 ${twWhen(nextSettle())}）・點這裡看獎勵`; el.appendChild(sm);
  }
  function rewards() {
    const r = ui(), pf = r.querySelector(".pf"), el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
    pf.textContent = ""; pf.appendChild(el("button", "back", "← 回排行榜"));
    pf.appendChild(el("h3", "", "🏆 每週排行榜獎勵"));
    pf.appendChild(el("p", "note", `每週日晚上 10 點（台北時間）結算，七個榜都是只算這一週，結算後歸零重來。每個榜的第一名各得一份獎勵，只能用一週，到下次結算就收回。下次結算：${twWhen(nextSettle())} 22:00`));
    let gear = {}; try { gear = window.__seaside?.gear?.({ k: "wk_rich", boat: "wk_whaleshark", rod: "wk_burger", decor: "wk_chart" }) || {}; gear.boat2 = (window.__seaside?.gear?.({ boat: "wk_thunder" }) || {}).boat } catch (e) {}
    const cw = curWin(), gd = el("div", "gear g4");
    const box = (lab, it, name, who, svg) => { const d = el("div"); const w = el("div"); w.innerHTML = svg || (it && it.svg) || ""; const s = w.querySelector("svg"); if (s) d.appendChild(s); d.appendChild(el("small", "", lab)); d.appendChild(el("span", "", name)); d.appendChild(el("small", "", who ? "本週：" + who : "")); gd.appendChild(d) };
    const tsvg = n => `<svg viewBox="0 0 100 56"><rect x="6" y="14" width="88" height="28" rx="14" fill="#ffd34d" stroke="#b07a10" stroke-width="3"/><text x="50" y="33" font-size="13" text-anchor="middle" fill="#5a3a00">${n}</text></svg>`;
    const wn = c => cw && cw[c] ? clean(cw[c].n) || "漁夫" : "";
    TABS.forEach(([k, lab]) => { const [c, n, ty] = WK[k]; box(lab + "第一", ty === "漁船" ? (c === "storm" ? gear.boat2 : gear.boat) : ty === "店面" ? gear.decor : ty === "造型" ? gear.look : ty === "釣竿" ? gear.rod : null, `${ty}「${n}」`, wn(c), ty === "稱號" ? tsvg(n) : "") });
    pf.appendChild(gd);
    pf.appendChild(el("p", "note", "收線率要本週至少拉 30 竿、準時率要至少 5 張訂單才會上榜；同分時比次數多的。"));
    r.querySelector("ol").hidden = true; r.querySelector(".tabs").hidden = true; r.querySelector(".wk").hidden = true; pf.hidden = false; pf.scrollTop = 0;
  }
  function findRow(id) { for (const k of Object.keys(CACHE)) { const hit = CACHE[k] && CACHE[k].rows.find(x => x[0] === id); if (hit) return hit[1] } return null }
  function showList() { const r = ui(); r.querySelector(".pf").hidden = true; r.querySelector("ol").hidden = false; r.querySelector(".tabs").hidden = false; r.querySelector(".wk").hidden = false; wkBar() }
  // 點排行榜上的玩家：顯示稱號、等級、釣魚天數、圖鑑、裝備（只用 textContent 放別人的資料；圖示由遊戲自己依代號畫）
  function profile(id) {
    const v = findRow(id); if (!v) return;
    const r = ui(), pf = r.querySelector(".pf"), L = v.look && typeof v.look === "object" ? v.look : { k: typeof v.look === "string" ? v.look : "" };
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
    pf.textContent = "";
    pf.appendChild(el("button", "back", "← 回排行榜"));
    const who = el("div", "who"); who.appendChild(el("b", "", clean(v.name) || "漁夫")); const tt = titleOf(v, id); if (tt) who.appendChild(el("span", "tt", tt)); if (user && id === user.uid) who.appendChild(el("small", "", "（你）")); pf.appendChild(who);
    const n = x => (Number(x) || 0), g = el("div", "grid");
    const cell = (k, val) => { const d = el("div"); d.appendChild(el("small", "", k)); d.appendChild(el("b", "", val)); g.appendChild(d) };
    cell("等級", "Lv" + n(v.lv)); cell("釣魚天數", n(v.day) + " 天"); cell("圖鑑", L.dexAll ? `${n(L.dex)}/${n(L.dexAll)} 種` : "—"); cell("成就", L.dexAll ? n(L.ach) + " 個" : "—");
    cell("總釣魚數", n(v.fish).toLocaleString() + " 條"); cell("總收入", "$" + n(v.earned).toLocaleString()); cell("接單數", L.ord != null ? n(L.ord) + " 張" : "—"); cell("服務客人", L.dexAll ? n(L.served).toLocaleString() + " 位" : "—");
    pf.appendChild(g);
    const W = L.wk && L.wk.w === curWeek() ? L.wk : null;
    if (W) { pf.appendChild(el("h3", "", "本週成績")); const g2 = el("div", "grid"); const c2 = (k, x) => { const d = el("div"); d.appendChild(el("small", "", k)); d.appendChild(el("b", "", x)); g2.appendChild(d) };
      c2("最大魚", n(W.big) + " 公分"); c2("傳說魚", n(W.leg) + " 條"); c2("收線率", W.tr ? n(W.hit) + "%" : "—"); c2("一網打盡", n(W.dbl) + " 次"); c2("跑釣場", n(W.sp) + " 個"); c2("暴風雨", n(W.st) + " 條"); c2("準時率", W.on ? n(W.ot) + "%" : "—"); c2("拉竿", n(W.tr) + " 次"); pf.appendChild(g2) }
    pf.appendChild(el("h3", "", "目前裝備"));
    let gear = {}; try { gear = window.__seaside?.gear?.({ k: String(L.k || ""), boat: String(L.boat || ""), rod: String(L.rod || "") }) || {} } catch (e) {}
    const gd = el("div", "gear");
    [["look", "造型"], ["rod", "釣竿"], ["boat", "漁船"]].forEach(([k, lab]) => { const d = el("div"), it = gear[k]; if (it && it.svg) { const w = el("div"); w.innerHTML = it.svg; const s = w.querySelector("svg"); if (s) d.appendChild(s) } d.appendChild(el("small", "", lab)); d.appendChild(el("span", "", it ? it.n : "—")); gd.appendChild(d) });
    pf.appendChild(gd);
    if (!L.dexAll) pf.appendChild(el("p", "note", "這位玩家還沒更新到新版，圖鑑、成就和部分裝備要等對方下次上線才會顯示。"));
    r.querySelector("ol").hidden = true; r.querySelector(".tabs").hidden = true; r.querySelector(".wk").hidden = true; pf.hidden = false; pf.scrollTop = 0;
  }
  async function load(fresh) {
    const k = tab; render(k);
    if (CACHE[k] && !fresh && Date.now() - CACHE[k].at < 20000) return;
    try { await fetchTab(k); if (tab === k) render(k) }
    catch (e) { console.warn(e); if (tab === k && !CACHE[k]) ui().querySelector("ol").innerHTML = `<div class="msg">排行榜暫時連不上，<button class="rt" style="border:0;background:none;color:#2a7fd4;font:inherit;cursor:pointer;text-decoration:underline">點這裡重試</button></div>` }
  }
  function prefetch() { TABS.forEach(([k]) => { if (!CACHE[k] || Date.now() - CACHE[k].at > 20000) fetchTab(k).catch(() => {}) }) }
  window.SEASIDE_BOARD = {
    open() {
      const r = ui(); showList(); r.hidden = false; r.querySelector("#lbMe").textContent = "我的暱稱：" + (nick || "漁夫");
      load(); prefetch(); weekly(true).then(() => { if (!r.hidden) { wkBar(); render(tab) } });
      pushBoard(true).then(() => { TABS.forEach(([k]) => { if (CACHE[k]) CACHE[k].at = 0 }); if (!r.hidden) load(true) });
    },
    prefetch,
    push: () => pushAll(false)
  };

  // ---------- flow ----------
  async function run() {
    checkUpdate(false);
    if (!cfg || !cfg.apiKey) { window.SEASIDE_START && window.SEASIDE_START(); return }
    if (!isStandalone()) { renderInstall(); return }
    show(1, `<div class="spin"></div><p>連線中…</p>`);
    try {
      const { auth, au } = await boot();
      try { await auth.getRedirectResult(au) } catch (e) { if (e && e.code) renderLogin(errMsg(e)) }
      auth.onAuthStateChanged(au, u => {
        user = u;
        if (u) { if (!started) startFor(u) }
        else if (!started) renderLogin();
        else location.reload();
      });
    } catch (e) {
      show(1, `<p>連不上伺服器，請檢查網路後再試一次。</p><button class="b pri" onclick="location.reload()">重新連線</button>`);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
