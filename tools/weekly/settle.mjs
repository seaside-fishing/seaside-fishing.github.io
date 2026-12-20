// 漁港海產店・每週排行榜結算
// GitHub Actions 每週日 22:00（台北時間）跑：從 board 找出 6 個「本週」榜的第一名，寫進 board/_weekly。
// 玩家端把本週成績存在 board/{uid}.look.wk（上一週在 look.pw），每週日 22:00 歸零。
// 遊戲打開時讀 board/_weekly，第一名的玩家自己領獎（都只能用一週）：
//   連續完美收線 → 漁船「鯨鯊來襲」、完美收線率 → 釣竿「單單漢堡」、上菜速度 → 造型「榮華富貴」、客人滿意率 → 店面「七海航海圖」
//   訂單準時率 → 稱號「準時達人」、特餐熱賣率 → 稱號「特餐之王」
// 需要 GitHub secret：FIREBASE_SERVICE_ACCOUNT（和推播通知共用）。
process.env.TZ = "UTC";
const WEEK = 7 * 864e5;
// [榜, 欄位, 上榜門檻欄位, 最少]；同分時比門檻欄位（次數）多的
export const CATS = [["hit", "hit", "tr", 30], ["run", "run", "tr", 1], ["ot", "ot", "on", 5], ["sat", "sat", "cn", 30], ["spd", "spd", "sv", 30], ["sp", "sp", "sv", 20]];
export const weekOf = at => { const tw = new Date(at + 8 * 36e5); return `${tw.getUTCFullYear()}-${String(tw.getUTCMonth() + 1).padStart(2, "0")}-${String(tw.getUTCDate()).padStart(2, "0")}` };

// 最近一次「週日 22:00 台北」（= 週日 14:00 UTC），回傳 {id: "2026-12-20", at, until}
export function settleSlot(now = Date.now()) {
  const d = new Date(now);
  let at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - d.getUTCDay(), 14);
  if (at > now) at -= WEEK;
  const tw = new Date(at + 8 * 36e5);
  const id = `${tw.getUTCFullYear()}-${String(tw.getUTCMonth() + 1).padStart(2, "0")}-${String(tw.getUTCDate()).padStart(2, "0")}`;
  return { id, at, until: at + WEEK };
}

// 取出某位玩家「week 那一週」的成績：look.wk 或 look.pw（結算排程晚到時，玩家可能已經換到新的一週）
export function weekStats(data, week) {
  const L = data && data.look && typeof data.look === "object" ? data.look : null;
  if (!L) return null;
  for (const x of [L.wk, L.pw]) if (x && typeof x === "object" && x.w === week) return x;
  return null;
}
// rows: [{uid, data}]；每個榜取數值最高、大於 0、過門檻的玩家（同分比次數，再同分取先出現的）
export function winners(rows, week) {
  const win = {};
  for (const [c, field, thf, thn] of CATS) {
    let best = null;
    for (const r of rows) {
      if (!r || !r.uid || r.uid.startsWith("_")) continue;
      const w = weekStats(r.data, week); if (!w) continue;
      const v = Number(w[field]) || 0, t = thf ? Number(w[thf]) || 0 : 0;
      if (v <= 0 || (thf && t < thn)) continue;
      if (!best || v > best.v || (v === best.v && t > best.t)) best = { u: r.uid, n: String(r.data.name || "漁夫").slice(0, 12), v, t };
    }
    if (best) { delete best.t; win[c] = best }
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
  // 結算剛結束的那一週（本次結算時間往前一週開始的那週）
  const week = weekOf(slot.at - WEEK), rows = [];
  (await db.collection("board").get()).forEach(d => rows.push({ uid: d.id, data: d.data() }));
  const win = winners(rows, week);
  console.log(`結算週：${week}（${rows.length} 位玩家）`);
  const doc = nextDoc(prev, slot, win);
  for (const [c] of CATS) console.log(`${c}: ${win[c] ? `${win[c].n}（${win[c].v}）` : "沒有人上榜"}`);
  if (DRY) { console.log("只試算，不寫入。", JSON.stringify(doc)); return }
  await ref.set({ ...doc, at: FieldValue.serverTimestamp() });
  console.log(`已寫入 board/_weekly（${slot.id}，獎勵到 ${new Date(slot.until).toISOString()}）`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1) });
