/* 漁港海產店・排行榜（Firebase Firestore + 匿名登入） */
(() => {
  const cfg = window.SEASIDE_FB;
  if (!cfg || !cfg.apiKey) return; // 尚未設定 Firebase：不顯示排行榜
  const V = "10.12.2", base = `https://www.gstatic.com/firebasejs/${V}/`;
  let fb = null, uid = null, lastPush = 0, pending = null, tab = "fish";
  const NICK = "seaside-nick";
  const getNick = () => { try { return localStorage.getItem(NICK) || "" } catch (e) { return "" } };
  const setNick = v => { try { localStorage.setItem(NICK, v) } catch (e) {} };

  async function boot() {
    if (fb) return fb;
    const [app, auth, fs] = await Promise.all([
      import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
    const a = app.initializeApp(cfg), au = auth.getAuth(a), db = fs.getFirestore(a);
    const cred = await auth.signInAnonymously(au);
    uid = cred.user.uid;
    fb = { fs, db };
    return fb;
  }

  const clean = s => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12);
  const myName = () => clean(getNick()) || ("漁夫" + (uid || "????").slice(0, 4));

  async function push(force) {
    const now = Date.now();
    if (!force && now - lastPush < 30000) { if (!pending) pending = setTimeout(() => { pending = null; push(true) }, 30000 - (now - lastPush)); return }
    lastPush = now;
    try {
      const { fs, db } = await boot(), st = window.__seaside?.stats?.();
      if (!st) return;
      await fs.setDoc(fs.doc(db, "board", uid), {
        name: myName(), fish: st.fish | 0, earned: st.earned | 0, lv: st.lv | 0, day: st.day | 0,
        look: String(st.look || "straw").slice(0, 20), ts: fs.serverTimestamp()
      });
    } catch (e) { console.warn("board push", e) }
  }

  const css = `
#lbModal{position:fixed;inset:0;z-index:8000;display:grid;place-items:center;background:#10303f99;padding:12px}
#lbModal[hidden]{display:none}
#lbModal .lb{background:#fffaf0;border:3px solid #3a2a20;border-radius:18px;width:min(460px,100%);max-height:min(640px,100%);display:flex;flex-direction:column;overflow:hidden;font-family:inherit;color:#3a2a20;box-shadow:0 10px 30px #0005}
#lbModal header{display:flex;align-items:center;gap:8px;padding:12px 14px 6px}
#lbModal h2{margin:0;font-size:18px;flex:1}
#lbModal .x{border:2px solid #3a2a20;background:#fff;border-radius:10px;width:34px;height:34px;font-size:16px;cursor:pointer}
#lbModal .tabs{display:flex;gap:6px;padding:4px 14px 8px}
#lbModal .tabs button{flex:1;border:2px solid #3a2a20;background:#fff;border-radius:999px;padding:6px 4px;font-weight:700;cursor:pointer;font-size:13px;color:#3a2a20}
#lbModal .tabs button[aria-pressed=true]{background:#ffd34d}
#lbModal ol{list-style:none;margin:0;padding:0 14px;overflow:auto;flex:1}
#lbModal li{display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:8px;padding:7px 10px;border-radius:12px;margin-bottom:5px;background:#fff;border:1.5px solid #ead9b8;font-size:14px}
#lbModal li.me{background:#dff3ff;border-color:#59a5ff}
#lbModal li .rk{font-weight:800;text-align:center}
#lbModal li .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lbModal li .vl{font-weight:800;font-variant-numeric:tabular-nums}
#lbModal .msg{padding:18px 14px;text-align:center;color:#7a6a5a;font-size:14px}
#lbModal footer{display:flex;gap:6px;padding:10px 14px 14px;border-top:1.5px dashed #ead9b8;align-items:center}
#lbModal footer label{font-size:12px;color:#7a6a5a;white-space:nowrap}
#lbModal footer input{flex:1;min-width:0;border:2px solid #3a2a20;border-radius:10px;padding:7px 9px;font-size:14px;font-family:inherit}
#lbModal footer button{border:2px solid #3a2a20;background:#ffd34d;border-radius:10px;padding:7px 12px;font-weight:800;cursor:pointer;color:#3a2a20}
@media (max-height:480px){#lbModal .lb{max-height:100%}#lbModal header{padding-top:8px}#lbModal li{padding:4px 10px}}`;
  const TABS = [["fish", "釣魚數", v => v + " 條"], ["earned", "總收入", v => "$" + v.toLocaleString()], ["lv", "等級", v => "Lv" + v]];

  let root = null;
  function ui() {
    if (root) return root;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    root = document.createElement("div"); root.id = "lbModal"; root.hidden = true;
    root.innerHTML = `<div class="lb" role="dialog" aria-modal="true" aria-label="排行榜"><header><h2>🏆 排行榜</h2><button class="x" aria-label="關閉">✕</button></header>
<div class="tabs">${TABS.map(([k, n]) => `<button data-t="${k}" aria-pressed="${k === tab}">${n}</button>`).join("")}</div>
<ol></ol><footer><label for="lbNick">我的暱稱</label><input id="lbNick" maxlength="12" placeholder="最多 12 字"><button class="sv">儲存</button></footer></div>`;
    document.body.appendChild(root);
    root.addEventListener("click", e => {
      if (e.target === root || e.target.closest(".x")) { root.hidden = true; return }
      const t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; root.querySelectorAll("[data-t]").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === tab)); load() }
      if (e.target.closest(".sv")) { setNick(clean(root.querySelector("#lbNick").value)); push(true).then(load); window.__seaside?.toast?.("暱稱已更新") }
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && root && !root.hidden) root.hidden = true });
    return root;
  }

  async function load() {
    const r = ui(), ol = r.querySelector("ol");
    ol.innerHTML = `<div class="msg">讀取中…</div>`;
    try {
      const { fs, db } = await boot();
      const snap = await fs.getDocs(fs.query(fs.collection(db, "board"), fs.orderBy(tab, "desc"), fs.limit(50)));
      ol.textContent = "";
      const fmt = TABS.find(t => t[0] === tab)[2];
      if (snap.empty) { ol.innerHTML = `<div class="msg">還沒有人上榜，快去釣魚吧！</div>`; return }
      let i = 0;
      snap.forEach(d => {
        i++; const v = d.data(), li = document.createElement("li");
        if (d.id === uid) li.className = "me";
        const rk = document.createElement("span"); rk.className = "rk"; rk.textContent = i <= 3 ? ["🥇", "🥈", "🥉"][i - 1] : i;
        const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = clean(v.name) || "漁夫";
        const vl = document.createElement("span"); vl.className = "vl"; vl.textContent = fmt(Number(v[tab]) || 0);
        li.append(rk, nm, vl); ol.appendChild(li);
      });
    } catch (e) { console.warn(e); ol.innerHTML = `<div class="msg">排行榜暫時連不上，稍後再試</div>` }
  }

  window.SEASIDE_BOARD = {
    async open() { const r = ui(); r.hidden = false; await push(true); r.querySelector("#lbNick").value = getNick() || myName(); load() },
    push: () => push(false)
  };
})();
