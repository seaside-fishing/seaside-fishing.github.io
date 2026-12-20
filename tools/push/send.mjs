// 漁港海產店・推播通知排程
// GitHub Actions 每小時跑一次：讀 saves（有開通知的玩家）和 board（排行榜），
// 決定要發哪些通知，用 Firebase Cloud Messaging 送出，並把「已經發過」記在 push_state/{uid}。
// 需要 GitHub secret：FIREBASE_SERVICE_ACCOUNT（Firebase 專案的服務帳戶金鑰 JSON 全文）。
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

process.env.TZ = "UTC";
const HERE = path.dirname(fileURLToPath(import.meta.url));

// ---------- 活動日曆：直接從遊戲的 index.html 取出 DATES / FEST / ev()，跟遊戲永遠一致 ----------
export function loadEv(html = readFileSync(path.join(HERE, "../../index.html"), "utf8")) {
  const a = html.indexOf("const DATES="), b = html.indexOf("function nextEv(");
  if (a < 0 || b < 0 || b < a) throw new Error("index.html 裡找不到活動日曆");
  return new Function(html.slice(a, b) + "\nreturn ev;")();
}

// ---------- 時區工具 ----------
const okTz = tz => { try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz } catch (e) { return "Asia/Taipei" } };
export function parts(tz, t) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: okTz(tz || "Asia/Taipei"), year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23" });
  const o = {}; for (const p of f.formatToParts(new Date(t))) if (p.type !== "literal") o[p.type] = +p.value;
  return { y: o.year, m: o.month, d: o.day, h: o.hour % 24 };
}
const dstr = (y, m, d) => { const x = new Date(y, m - 1, d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}` };

// ---------- 活動：開始日、結束日、天數 ----------
export function eventInfo(ev, y, m, d) {
  const E = ev(new Date(y, m - 1, d)); if (!E) return null;
  let s = 0; while (s < 30) { const p = ev(new Date(y, m - 1, d - s - 1)); if (!p || p.k !== E.k) break; s++ }
  let e = 0; while (e < 30) { const n = ev(new Date(y, m - 1, d + e + 1)); if (!n || n.k !== E.k) break; e++ }
  const st = new Date(y, m - 1, d - s), en = new Date(y, m - 1, d + e);
  return { ...E, startsToday: s === 0, id: `${E.k}-${st.getFullYear()}-${st.getMonth() + 1}-${st.getDate()}`, end: `${en.getMonth() + 1}/${en.getDate()}`, len: s + e + 1, left: e + 1 };
}

// 排行榜改成每週歸零的榜（board/{uid}.look.wk），這裡只比對其中兩個
const BOARDS = [["big", "本週最大的魚"], ["leg", "本週傳說魚數量"]];
const curWeek = (t = Date.now()) => { const d = new Date(t); let at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - d.getUTCDay(), 14); if (at > t) at -= 7 * 864e5; const tw = new Date(at + 8 * 36e5); return `${tw.getUTCFullYear()}-${String(tw.getUTCMonth() + 1).padStart(2, "0")}-${String(tw.getUTCDate()).padStart(2, "0")}` };
const TOP = 50, KEEP = 60, LB_GAP = 3 * 3600e3;

// ---------- 核心：決定要發什麼（純函式，方便測試） ----------
// players: [{uid, push:{on,t,p,tz}, data:{login:{d,streak}}, name}]
// board:   [{uid, name, big, leg}]（本週成績）
// states:  {uid: {ci, ev, rk:{fish:{r,a:[uid]}}, lbAt:{fish:ms}, dead}}
export function plan({ players, board, states, now, ev }) {
  const sends = [], updates = {};
  const ranks = {};
  for (const [k] of BOARDS) {
    const list = board.filter(b => (b[k] | 0) > 0).sort((a, b) => (b[k] | 0) - (a[k] | 0));
    const pos = new Map(); list.forEach((b, i) => pos.set(b.uid, i));
    ranks[k] = { list, pos };
  }
  const nameOf = uid => (board.find(b => b.uid === uid)?.name || "某位漁夫").slice(0, 12);

  for (const pl of players) {
    const pu = pl.push || {};
    if (!pu.on || !pu.t) continue;
    const st = states[pl.uid] || {};
    if (st.dead && st.dead === pu.t) continue;
    const pref = { ev: 1, lb: 1, ci: 1, ...(pu.p || {}) };
    const tz = okTz(pu.tz || "Asia/Taipei");
    const P = parts(tz, now), today = dstr(P.y, P.m, P.d), yest = dstr(P.y, P.m, P.d - 1);
    const up = {};
    const day = P.h >= 9 && P.h < 22; // 晚上 10 點到早上 9 點不打擾

    // 1. 限定活動開始（當地早上 10 點後、活動第一天）
    if (pref.ev && P.h >= 10 && P.h < 22) {
      const E = eventInfo(ev, P.y, P.m, P.d);
      if (E && E.startsToday && st.ev !== E.id) {
        sends.push({ uid: pl.uid, token: pu.t, kind: "ev", title: `🎉 ${E.n}開始了！`, body: `${E.d}，活動到 ${E.end}（共 ${E.len} 天），快回漁港看看。`, tag: "ev" });
        up.ev = E.id;
      }
    }

    // 2. 今天還沒簽到（當地晚上 8 點後）
    const L = (pl.data && pl.data.login) || {};
    if (pref.ci && P.h >= 20 && P.h < 23 && L.d && L.d !== today && st.ci !== today) {
      const keep = L.d === yest && (L.streak | 0) >= 2;
      sends.push({ uid: pl.uid, token: pu.t, kind: "ci", title: "📅 今天還沒簽到喔", body: keep ? `你已經連續簽到 ${L.streak} 天，今天打開遊戲就能接下去，別讓紀錄斷掉！` : "打開遊戲就會自動簽到，今天的獎勵還在等你。", tag: "ci" });
      up.ci = today;
    }

    // 3. 排行榜名次被超越（只看前 50 名；夜間不比對，早上再一起算）
    if (day) {
      const rk = { ...(st.rk || {}) }, lbAt = { ...(st.lbAt || {}) };
      let changed = false;
      for (const [k, label] of BOARDS) {
        const R = ranks[k], i = R.pos.get(pl.uid);
        if (i === undefined || i >= KEEP) { if (rk[k]) { delete rk[k]; changed = true } continue }
        const above = R.list.slice(0, i).map(b => b.uid);
        const prev = rk[k];
        if (pref.lb && prev && prev.r <= TOP && i + 1 > prev.r) {
          const fresh = above.filter(u => !prev.a.includes(u));
          if (fresh.length && now - (lbAt[k] || 0) >= LB_GAP) {
            const near = fresh[fresh.length - 1];
            const who = fresh.length > 1 ? `「${nameOf(near)}」等 ${fresh.length} 人` : `「${nameOf(near)}」`;
            sends.push({ uid: pl.uid, token: pu.t, kind: "lb", title: "🏆 排行榜名次被超越了", body: `${who}的${label}超過你了，你現在是第 ${i + 1} 名，回去追回來吧！`, tag: "lb-" + k });
            lbAt[k] = now;
          }
        }
        if (!prev || prev.r !== i + 1 || prev.a.length !== above.length || above.some((u, j) => prev.a[j] !== u)) changed = true;
        rk[k] = { r: i + 1, a: above };
      }
      if (changed || sends.some(s => s.uid === pl.uid && s.kind === "lb")) { up.rk = rk; up.lbAt = lbAt }
    }
    if (Object.keys(up).length) updates[pl.uid] = up;
  }
  return { sends, updates };
}

// ---------- 主程式：讀 Firestore、發 FCM ----------
async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) { console.log("::notice::還沒設定 FIREBASE_SERVICE_ACCOUNT，跳過推播（請照 README 設定）"); return }
  const DRY = /^(1|true|yes)$/i.test(process.env.DRY_RUN || ""), TEST = (process.env.TEST_NAME || "").trim();
  const { initializeApp, cert } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const { getMessaging } = await import("firebase-admin/messaging");
  initializeApp({ credential: cert(JSON.parse(raw)) });
  const db = getFirestore(), fcm = getMessaging();

  const [sv, bd] = await Promise.all([db.collection("saves").where("push.on", "==", true).get(), db.collection("board").get()]);
  const wkNow = curWeek(), wkOf = d => { const L = d.get("look"), w = L && typeof L === "object" ? L.wk : null; return w && w.w === wkNow ? w : {} };
  const board = bd.docs.map(d => { const w = wkOf(d); return { uid: d.id, name: String(d.get("name") || ""), big: w.big | 0, leg: w.leg | 0 } });
  const players = sv.docs.map(d => { let data = {}; try { data = JSON.parse(d.get("data") || "{}") } catch (e) {} return { uid: d.id, push: d.get("push") || {}, data: { login: data.login || {} } } });
  const stSnaps = players.length ? await db.getAll(...players.map(p => db.collection("push_state").doc(p.uid))) : [];
  const states = {}; stSnaps.forEach(s => { if (s.exists) states[s.id] = s.data() });
  console.log(`有開通知的玩家 ${players.length} 位，排行榜 ${board.length} 位`);
  if (DRY) console.log("有開通知的暱稱：" + (players.map(p => board.find(b => b.uid === p.uid)?.name || "（未上榜）").join("、") || "（無）"));

  let sends, updates;
  if (TEST) {
    const ids = board.filter(b => b.name === TEST).map(b => b.uid);
    const ps = players.filter(p => ids.includes(p.uid));
    if (!ps.length) { console.log(`::warning::找不到暱稱「${TEST}」且有開通知的玩家`); return }
    sends = ps.map(p => ({ uid: p.uid, token: p.push.t, kind: "test", title: "🎣 漁港海產店", body: "測試通知：收到這則就代表推播設定好了！", tag: "test" }));
    updates = {};
  } else ({ sends, updates } = plan({ players, board, states, now: Date.now(), ev: loadEv() }));

  const dead = {};
  for (const s of sends) {
    if (DRY) { console.log(`[不發送] ${s.uid} ${s.kind}：${s.title}／${s.body}`); continue }
    try {
      await fcm.send({ token: s.token, data: { title: s.title, body: s.body, tag: s.tag, url: "./" }, webpush: { headers: { TTL: "43200", Urgency: "normal" } } });
      console.log(`已發送 ${s.kind} → ${s.uid.slice(0, 6)}…`);
    } catch (e) {
      const c = e && (e.code || e.errorInfo?.code) || "";
      console.log(`::warning::發送失敗 ${s.kind} → ${s.uid.slice(0, 6)}…：${c || e}`);
      if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(c)) dead[s.uid] = s.token;
    }
  }
  if (DRY) return;
  const all = { ...updates }; for (const [u, t] of Object.entries(dead)) all[u] = { ...(all[u] || {}), dead: t };
  const batch = db.batch(); let n = 0;
  for (const [u, v] of Object.entries(all)) { batch.set(db.collection("push_state").doc(u), v, { merge: true }); n++ }
  if (n) await batch.commit();
  console.log(`發送 ${sends.length} 則，更新 ${n} 位玩家的紀錄`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e); process.exit(1) });
