/* 漁港海產店・推播通知（Firebase Cloud Messaging）
   玩家同意後取得這台裝置的推播代碼，跟著雲端存檔一起存到 saves/{uid}.push；
   GitHub Actions（tools/push/send.mjs）每小時檢查一次，決定要不要發通知。 */
(() => {
  if (!window.SEASIDE_GATE) return;
  const PK = "seaside-push", ASK = "seaside-push-ask", KEY = "seaside-v3";
  const V = "10.12.2", base = `https://www.gstatic.com/firebasejs/${V}/`;
  const DEF = { ev: 1, lb: 1, ci: 1 };
  const KINDS = [["ev", "限定活動開始"], ["lb", "排行榜名次被超越"], ["ci", "今天還沒簽到（晚上 8 點提醒）"]];
  const ls = { get(k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch (e) {} } };
  const get = () => { try { return JSON.parse(ls.get(PK) || "null") || {} } catch (e) { return {} } };
  const put = o => ls.set(PK, JSON.stringify(o));
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const hasAPI = () => "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
  const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Taipei" } catch (e) { return "Asia/Taipei" } };
  const A = () => window.SEASIDE_ACCOUNT;
  const toast = t => window.__seaside?.toast?.(t);

  // ---------- FCM ----------
  let mod = null, messaging = null;
  async function getTok() {
    if (!messaging) {
      const app = await A().app();
      mod = await import(base + "firebase-messaging.js");
      if (!(await mod.isSupported())) throw Object.assign(new Error("unsupported"), { code: "unsupported" });
      messaging = mod.getMessaging(app);
    }
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) reg = await navigator.serviceWorker.register("sw.js");
    reg = await navigator.serviceWorker.ready;
    return mod.getToken(messaging, { serviceWorkerRegistration: reg });
  }

  const state = () => !hasAPI() ? "unsupported" : Notification.permission === "denied" ? "denied" : (get().on && Notification.permission === "granted") ? "on" : "off";

  async function enable() {
    if (!hasAPI()) { render(); return false }
    // iPhone 要在按鈕的點擊當下直接詢問，不能先做別的事
    let perm = Notification.permission;
    if (perm !== "granted") perm = await Notification.requestPermission();
    if (perm !== "granted") { put({ ...get(), on: false }); render(); A()?.saveNow?.(); return false }
    busy = true; render();
    try {
      const t = await getTok();
      if (!t) throw new Error("no token");
      const o = get(); put({ ...o, on: true, t, p: o.p || { ...DEF }, tz: tz() });
      await A()?.saveNow?.();
      toast("通知開好了，有活動或名次變動會通知你");
      return true;
    } catch (e) {
      console.warn("push enable", e);
      toast(e && e.code === "unsupported" ? "這個瀏覽器不支援通知" : "通知開啟失敗，請稍後再試一次");
      return false;
    } finally { busy = false; render() }
  }
  async function disable() { put({ ...get(), on: false }); render(); await A()?.saveNow?.(); toast("通知已關閉") }
  async function setPref(k, v) { const o = get(); o.p = { ...DEF, ...(o.p || {}), [k]: v ? 1 : 0 }; put(o); await A()?.saveNow?.() }

  // 跟著雲端存檔一起寫進 saves/{uid}
  function field() {
    const o = get();
    if (!o.t) return null;
    return { on: !!(o.on && hasAPI() && Notification.permission === "granted"), t: String(o.t).slice(0, 400), p: { ...DEF, ...(o.p || {}) }, tz: String(o.tz || tz()).slice(0, 40) };
  }

  // 每次進遊戲確認代碼還有效、權限沒被關掉
  async function refresh() {
    const o = get();
    if (!o.t && !o.on) return;
    if (!hasAPI() || Notification.permission !== "granted") { if (o.on) { put({ ...o, on: false }); A()?.saveNow?.() } return }
    if (!o.on) return;
    try { const t = await getTok(); if (t && (t !== o.t || o.tz !== tz())) { put({ ...o, t, tz: tz() }); A()?.saveNow?.() } } catch (e) { console.warn("push refresh", e) }
  }

  // ---------- 設定頁的「推播通知」區塊 ----------
  let busy = false, box = null;
  function mount() {
    if (box && document.body.contains(box)) return box;
    const host = document.getElementById("set-gen"); if (!host) return null;
    box = document.createElement("div"); box.className = "cloud"; box.id = "pushBox";
    const dc = host.querySelector("a.dc"); host.insertBefore(box, dc || null);
    return box;
  }
  let lastSig = "";
  const sig = () => state() + JSON.stringify(get().p || {}) + busy;
  function render() {
    const b = mount(); if (!b) return;
    lastSig = sig();
    const s = state(), p = { ...DEF, ...(get().p || {}) };
    let html = `<b>推播通知</b>`;
    if (s === "unsupported") {
      html += `<p>${isIOS ? "這台 iPhone／iPad 的系統版本不支援通知，更新到 iOS 16.4 以上，再從主畫面的圖示打開遊戲就能開啟。" : "這個瀏覽器不支援通知，請改用 Chrome、Edge 或 Safari。"}</p>`;
    } else if (s === "denied") {
      html += `<p>通知被系統關掉了。想開啟的話：${isIOS ? "到 iPhone 的「設定」→「通知」→「漁港海產店」，打開「允許通知」。" : "Android 長按「漁港海產店」圖示 →「應用程式資訊」→「通知」打開；電腦版點網址列左邊的圖示，把通知改成允許。"}改好後回到這裡再按一次開啟。</p><div class="cloudBtns"><button class="sb" type="button" id="pushOn">重新檢查</button></div>`;
    } else if (s === "on") {
      html += `<p>已開啟，以下情況會通知你：</p>${KINDS.map(([k, n]) => `<label class="tog">${n}<input type="checkbox" data-pk="${k}"${p[k] ? " checked" : ""}></label>`).join("")}<div class="cloudBtns"><button class="sb" type="button" id="pushOff">關閉所有通知</button></div>`;
    } else {
      html += `<p>限定活動開始、排行榜名次被超越、今天還沒簽到時，用手機通知提醒你。</p><div class="cloudBtns"><button class="sb" type="button" id="pushOn"${busy ? " disabled" : ""}>${busy ? "開啟中…" : "開啟通知"}</button></div>`;
    }
    b.innerHTML = html;
    const on = b.querySelector("#pushOn"); if (on) on.onclick = () => enable();
    const off = b.querySelector("#pushOff"); if (off) off.onclick = () => disable();
    b.querySelectorAll("[data-pk]").forEach(i => i.onchange = () => setPref(i.dataset.pk, i.checked));
  }

  // ---------- 第一次詢問：玩到第 2 天、教學結束後才問，按「之後再說」7 天後最多再問一次 ----------
  function askable() {
    if (!hasAPI() || Notification.permission !== "default" || get().on) return false;
    let a = {}; try { a = JSON.parse(ls.get(ASK) || "{}") } catch (e) {}
    if ((a.n || 0) >= 2) return false;
    if (a.at && Date.now() - a.at < 7 * 864e5) return false;
    let s = null; try { s = JSON.parse(ls.get(KEY) || "null") } catch (e) {}
    if (!s || !s.tut || (s.day || 1) < 2) return false;
    const m = document.getElementById("modal"); if (m && !m.hidden) return false;
    if (document.body.classList.contains("tutting") || document.getElementById("gate")?.hidden === false) return false;
    return true;
  }
  function ask() {
    let a = {}; try { a = JSON.parse(ls.get(ASK) || "{}") } catch (e) {}
    ls.set(ASK, JSON.stringify({ n: (a.n || 0) + 1, at: Date.now() }));
    const st = document.createElement("style");
    st.textContent = `#pushAsk{position:fixed;inset:0;z-index:8200;display:grid;place-items:center;background:#10303f99;padding:12px;font-family:system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif}#pushAsk .lb{background:#fffaf0;border:3px solid #3a2a20;border-radius:18px;width:min(380px,100%);padding:16px 18px;color:#3a2a20;box-shadow:0 10px 30px #0005;text-align:center}#pushAsk .ic{font-size:40px;line-height:1}#pushAsk h2{font-size:18px;margin:6px 0}#pushAsk ul{text-align:left;font-size:14px;line-height:1.7;margin:6px 0 10px;padding-left:20px}#pushAsk p{font-size:12px;color:#8a7a6a;margin:0 0 10px}#pushAsk button{display:block;width:100%;min-height:44px;border:3px solid #3a2a20;border-radius:12px;font-size:16px;font-weight:800;cursor:pointer;margin:6px 0;font-family:inherit;color:#3a2a20;background:#fff}#pushAsk button.pri{background:#ff6f59;color:#fff}`;
    const w = document.createElement("div"); w.id = "pushAsk";
    w.innerHTML = `<div class="lb" role="dialog" aria-modal="true" aria-label="開啟通知"><div class="ic">🔔</div><h2>要開啟遊戲通知嗎？</h2><ul><li>限定活動開始時通知你</li><li>排行榜名次被超越時通知你</li><li>晚上 8 點還沒簽到時提醒你</li></ul><p>之後可以在「更多 → 設定」裡逐項關掉。</p><button class="pri" id="paYes">開啟通知</button><button id="paNo">之後再說</button></div>`;
    document.head.appendChild(st); document.body.appendChild(w);
    const close = () => { w.remove(); st.remove() };
    w.querySelector("#paYes").onclick = () => { const pr = enable(); close(); return pr };
    w.querySelector("#paNo").onclick = close;
  }

  let started = false;
  function start() {
    if (started) return; started = true;
    render(); refresh();
    setInterval(() => { if (sig() !== lastSig || !document.getElementById("pushBox")) render(); if (askable()) ask() }, 45000);
  }
  window.SEASIDE_PUSH = { field, start, render, enable, disable, state };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => render()); else render();
})();
