// 漁港海產店・每週排行榜結算
// GitHub Actions 每週日 22:00（台北時間）跑一次：從 board 找出四個榜的第一名，寫進 board/_weekly。
// 遊戲打開時讀 board/_weekly（board 本來就公開可讀，不用改規則），第一名的玩家自己領獎：
//   釣魚數 → 稱號「我最多餘」（一週）、等級 → 漁船「鯨鯊來襲」、總收入 → 造型「榮華富貴」、接單數 → 釣竿「單單漢堡」
// 需要 GitHub secret：FIREBASE_SERVICE_ACCOUNT（和推播通知共用）。
process.env.TZ = "UTC";
const WEEK = 7 * 864e5;
export const CATS = [["fish", "fish"], ["lv", "lv"], ["earned", "earned"], ["ord", "look.ord"]];

// 最近一次「週日 22:00 台北」（= 週日 14:00 UTC），回傳 {id: "2026-12-20", at, until}
export function settleSlot(now = Date.now()) {
  const d = new Date(now);
  let at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - d.getUTCDay(), 14);
  if (at > now) at -= WEEK;
  const tw = new Date(at + 8 * 36e5);
  const id = `${tw.getUTCFullYear()}-${String(tw.getUTCMonth() + 1).padStart(2, "0")}-${String(tw.getUTCDate()).padStart(2, "0")}`;
  return { id, at, until: at + WEEK };
}

const get = (o, path) => path.split(".").reduce((x, k) => (x && typeof x === "object" ? x[k] : undefined), o);
// rows: [{uid, data}]；每個榜取數值最高、大於 0 的玩家（同分取名單裡先出現的）
export function winners(rows) {
  const win = {};
  for (const [c, field] of CATS) {
    let best = null;
    for (const r of rows) {
      if (!r || !r.uid || r.uid.startsWith("_")) continue;
      const v = Number(get(r.data, field)) || 0;
      if (v > 0 && (!best || v > best.v)) best = { u: r.uid, n: String(r.data.name || "漁夫").slice(0, 12), v };
    }
    if (best) win[c] = best;
  }
  return win;
}

export function nextDoc(prev, slot, win) {
  const entry = { w: slot.id, until: slot.until, win };
  const hist = [entry, ...((prev && Array.isArray(prev.hist) ? prev.hist : []).filter(h => h && h.w !== slot.id))].slice(0, 8);
  return { w: slot.id, until: slot.until, win, hist };
}

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) { console.log("::notice::還沒設定 GitHub secret FIREBASE_SERVICE_ACCOUNT，這次先不結算。"); return }
  const DRY = process.env.DRY_RUN === "true", FORCE = process.env.FORCE === "true";
  const { initializeApp, cert } = await import("firebase-admin/app");
  const { getFirestore, FieldValue } = await import("firebase-admin/firestore");
  initializeApp({ credential: cert(JSON.parse(raw)) });
  const db = getFirestore();
  const slot = settleSlot();
  const ref = db.collection("board").doc("_weekly");
  const prev = (await ref.get()).data() || null;
  if (prev && prev.w === slot.id && !FORCE) { console.log(`${slot.id} 這週已經結算過了，略過。`); return }
  // 每個榜各查前 5 名（排序由 Firestore 做），合併後選出第一名
  const seen = new Map();
  for (const [, field] of CATS) {
    const snap = await db.collection("board").orderBy(field, "desc").limit(5).get();
    snap.forEach(d => seen.set(d.id, { uid: d.id, data: d.data() }));
  }
  const win = winners([...seen.values()]);
  const doc = nextDoc(prev, slot, win);
  for (const [c] of CATS) console.log(`${c}: ${win[c] ? `${win[c].n}（${win[c].v}）` : "沒有人上榜"}`);
  if (DRY) { console.log("只試算，不寫入。", JSON.stringify(doc)); return }
  await ref.set({ ...doc, at: FieldValue.serverTimestamp() });
  console.log(`已寫入 board/_weekly（${slot.id}，獎勵到 ${new Date(slot.until).toISOString()}）`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1) });
