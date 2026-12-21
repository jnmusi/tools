// 等候新聞（星星駕駛艙 v12.20.0、星星管理室 v13.6.0 共用）：等候步驟（steps news=1）輪流放的新聞，最多三則。
// 資料兩處：
//   1. 設定試算表 news、news_cats 兩個分頁（排程任務寫；管理室與駕駛艙只讀，讀不到或沒有這兩個分頁＝沒有資料，不擋啟動）
//      news：id, kind(paste|cand), week(候選所屬的週一 YYYY-MM-DD), req_id, cat, src_url, src_name, src_date, text, zhuyin, art, warn, fail, rank, at
//      news_cats：id, name, note（興趣類別；名稱與說明只放試算表）
//   2. live.json 的 news 鍵（管理室寫，合併寫入只蓋這個鍵）：
//      {v:1, req:[{id,at,by,url?,raw?,cat?,note?,edit?}], ok:[{id,at,by}], off:[{id,at,by}], picks:{<週一 YYYY-MM-DD>:{ids[],at,by}}, pick:{week,ids[],at,by}, cats:[類別 id], cats_at, kw:[關鍵字], kw_at}
//      兩台手機各寫各的也不會互蓋：req／ok／off 按 id 聯集（同一個 id 取 at 新的），picks 按週聯集（同一週取 at 新的），cats 取 cats_at 新的、kw 取 kw_at 新的（mergeNews）。
//      v12.20.0 搜尋關鍵字（kw）取代勾類別：大人在管理室新增、改字、刪除；排程每週照 kw 找候選。kw 沒存過（null）時＝照勾著的類別換算（kwSeed），
//        cats 只剩換算用，不再改。舊版管理室（v13.5.1 以前）寫 news 時會丟掉 kw，新版讀到再合併補回（kw 取 kw_at 新的，沒有的一方不算）。
//      v12.19.1 勾選按週存（picks）：v12.19.0 只存一份 pick，勾了下週候選，這週重播就當沒勾、改成自動前三。picks 只留週一日期最新的 PICK_WEEKS 週（trimPicks）。
//        pick 是舊格式：讀到時當作 picks[pick.week]（比同一週已有的新才算）；寫出時照舊附一份＝picks 裡 at 最新的那週，給還沒更新的 v13.5.0 管理室與 v12.19.0 駕駛艙看。
// 平板上那三格（timeline）：照時間先後重播「上架」與「下架」——核可（ok.at）、勾好的候選（該週一 auto 時刻與 picks[週一].at 取晚的）、
//   沒勾的候選（該週一 auto 時刻自動上 rank 前三則；有沒有勾看該週自己的 picks[週一]）都放到最前面，超過三格最舊的掉出去（掉出去就不會再回來）；下架（off）就拿掉、不補。
//   重貼（req.edit＝原本那則的 id）改寫好再核可時，換在原本那一格。
// 純函式、不碰畫面（readTab／readAll 例外，要傳入 googleFetch），node 可測。程式不含任何家庭資料。
export const SLOTS = 3;
export const PICK_N = 3;
export const KEEP = 150; // live.json news 每個清單最多留幾筆（舊的先丟）
export const PICK_WEEKS = 8; // live.json news.picks 最多留幾週（週一日期最新的幾週；理由見 trimPicks）
export const RAW_MAX = 8000; // 貼的原文最多存幾個字（live.json 平板每幾秒讀一次，不要太大）
export const RAW_KEEP_MS = 2 * 24 * 3600 * 1000; // 排程轉過（或刪掉）的原文留兩天後從 live.json 拿掉（compact）
export const NEWS_TAB = 'news';
export const CATS_TAB = 'news_cats';
export const KW_MAX = 30; // 關鍵字最多幾個
export const KW_LEN = 20; // 一個關鍵字最多幾個字
export const DEF_CONF = Object.freeze({ autoHm: '06:00', remindHm: '20:00' });
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const enc = encodeURIComponent;
const s = v => String(v ?? '').trim();
const ms = v => Date.parse(v || '') || 0;

/** 第一列當欄名，其餘列轉物件（同 shared/settings.js 的 rowsToObjects，這裡自己帶一份，node 測試不必載入登入模組） */
export function rowsToObjects(values) {
  const rows = values || [];
  if (!rows.length) return [];
  const head = rows[0].map(h => s(h));
  return rows.slice(1).filter(r => r.some(c => s(c) !== ''))
    .map(r => Object.fromEntries(head.filter(Boolean).map(h => [h, s(r[head.indexOf(h)])])));
}

/** 讀一個分頁；分頁不存在（400）回 null，其他錯誤丟出 */
export async function readTab(gf, sheetId, tab, scope) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${enc(sheetId)}/values/${enc("'" + tab + "'")}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`;
  try { const r = await gf(url, [scope]); return rowsToObjects(r && r.values); }
  catch (e) { if (e && e.status === 400) return null; throw e; }
}
/** 讀 news 與 news_cats：{items, cats, has:{news, cats}, at} */
export async function readAll(gf, sheetId, scope) {
  const [n, c] = await Promise.all([readTab(gf, sheetId, NEWS_TAB, scope), readTab(gf, sheetId, CATS_TAB, scope)]);
  return { items: parseItems(n || []), cats: parseCats(c || []), has: { news: n != null, cats: c != null }, at: Date.now() };
}

/** news 分頁的列 → [{id, kind, week, reqId, cat, srcUrl, srcName, srcDate, text, zhuyin, art, warn, fail, rank, at}]；沒有 id 或 id 重複的略過 */
export function parseItems(rows) {
  const out = [], seen = {};
  (rows || []).forEach(r => {
    const id = s(r.id); if (!id || seen[id]) return; seen[id] = 1;
    const rk = s(r.rank);
    out.push({ id, kind: s(r.kind) === 'cand' ? 'cand' : 'paste', week: DATE_RE.test(s(r.week)) ? s(r.week) : '', reqId: s(r.req_id), cat: s(r.cat),
      srcUrl: s(r.src_url), srcName: s(r.src_name), srcDate: s(r.src_date), text: s(r.text), zhuyin: s(r.zhuyin).replace(/\s+/g, ' '), art: s(r.art),
      warn: s(r.warn), fail: s(r.fail), rank: /^\d+(\.\d+)?$/.test(rk) ? +rk : null, at: s(r.at) });
  });
  return out;
}
/** news_cats 分頁的列 → [{id, name, note}] */
export function parseCats(rows) {
  const out = [], seen = {};
  (rows || []).forEach(r => { const id = s(r.id), name = s(r.name); if (!id || !name || seen[id]) return; seen[id] = 1; out.push({ id, name, note: s(r.note) }); });
  return out;
}
/** 改寫成功（有字、沒有讀不到的原因）才能上平板 */
export function usable(it) { return !!(it && it.text && !it.fail); }

/** meta 選填：news_auto_at（沒勾的候選該週一幾點自動上，預設 06:00）、news_remind_at（前一天幾點起提醒，預設 20:00） */
export function cfg(meta) {
  const t = v => { const m = s(v).match(/^(\d{1,2})[:：](\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? String(+m[1]).padStart(2, '0') + ':' + m[2] : null; };
  return { autoHm: t((meta || {}).news_auto_at) || DEF_CONF.autoHm, remindHm: t((meta || {}).news_remind_at) || DEF_CONF.remindHm };
}

/* ---------- 台北時間 ---------- */
export function tp(t) {
  const p = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(t == null ? Date.now() : t)).forEach(x => { p[x.type] = x.value; });
  return { date: p.year + '-' + p.month + '-' + p.day, hm: p.hour + ':' + p.minute };
}
export function addDays(d, n) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
/** 台北某天某時刻的毫秒 */
export function atMs(date, hm) { return Date.parse(date + 'T' + hm + ':00+08:00'); }
/** 那一天所在那週的週一 */
export function mondayOf(date) { const w = new Date(date + 'T00:00:00Z').getUTCDay(); return addDays(date, -((w + 6) % 7)); }
/** 新的 id：前綴＋時間戳＋亂數 */
export function newId(prefix) { return (prefix || 'n') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* ---------- live.json news ---------- */
function list(a) { return Array.isArray(a) ? a.filter(x => x && typeof x === 'object' && s(x.id)).map(x => Object.assign({}, x, { id: s(x.id) })) : []; }
/* ---------- 候選的勾選（按週） ---------- */
function onePick(p) { return p && typeof p === 'object' && Array.isArray(p.ids) ? { ids: p.ids.map(s).filter(Boolean), at: s(p.at), by: s(p.by) } : null; }
/** 同一週兩份勾選：at 新的贏；一樣新時照內容排（兩台合併的結果跟順序無關） */
function newer(a, b) { return ms(b.at) > ms(a.at) || (ms(b.at) === ms(a.at) && JSON.stringify(b) > JSON.stringify(a)); }
function putPick(P, w, p) { if (!p || !DATE_RE.test(w)) return; if (!P[w] || newer(P[w], p)) P[w] = p; }
/** 只留週一日期最新的 PICK_WEEKS 週（鍵照日期排好）。
 *  裁掉的週不影響平板現況：管理室只能勾最新一週的候選，所以每一週的上架都比它之後各週的上架早；
 *  被裁的週後面至少還有 PICK_WEEKS 個勾過的週，各自一次上三則、把三格整個換掉，舊的掉出去就不會再回來。
 *  （例外：後面那些週的候選列都從設定表 news 分頁刪掉了，或候選不到三則。） */
export function trimPicks(P) { const o = {}; Object.keys(P || {}).sort().slice(-PICK_WEEKS).forEach(w => { o[w] = P[w]; }); return o; }
/** 舊格式 pick（給還沒更新的管理室與駕駛艙）：picks 裡 at 最新的那週（一樣新取週一日期晚的） */
function mirror(P) {
  let w0 = ''; Object.keys(P).forEach(w => { if (!w0 || ms(P[w].at) > ms(P[w0].at) || (ms(P[w].at) === ms(P[w0].at) && w > w0)) w0 = w; });
  return w0 ? { week: w0, ids: P[w0].ids.slice(), at: P[w0].at, by: P[w0].by } : null;
}
/** 勾某一週的候選（就地改 n，n 要先 normNews）：寫 picks[週一]，重算舊格式 pick、照上限裁 */
export function setPick(n, week, ids, at, by) {
  const P = Object.assign({}, n.picks); P[s(week)] = { ids: (ids || []).map(s).filter(Boolean), at: s(at), by: s(by) };
  n.picks = trimPicks(P); n.pick = mirror(n.picks); return n;
}
/** 某一週的勾選（沒勾 null） */
export function pickOf(news, week) { const P = news && news.picks; return P && Object.prototype.hasOwnProperty.call(P, week) ? P[week] : null; }

/** 整理成固定形狀（缺的補空）；不認得的鍵不留。舊格式 pick 併進 picks */
export function normNews(n) {
  n = n && typeof n === 'object' ? n : {};
  const P = {};
  if (n.picks && typeof n.picks === 'object' && !Array.isArray(n.picks)) Object.keys(n.picks).forEach(w => putPick(P, w, onePick(n.picks[w])));
  if (n.pick && typeof n.pick === 'object') putPick(P, s(n.pick.week), onePick(n.pick));
  const picks = trimPicks(P);
  return { v: 1, req: list(n.req), ok: list(n.ok), off: list(n.off), picks, pick: mirror(picks), cats: Array.isArray(n.cats) ? n.cats.map(s).filter(Boolean) : null, cats_at: s(n.cats_at), kw: Array.isArray(n.kw) ? kwClean(n.kw) : null, kw_at: s(n.kw_at) };
}
function uni(a, b) {
  const m = new Map();
  a.concat(b).forEach(e => { const c = m.get(e.id); if (!c || ms(e.at) > ms(c.at) || (ms(e.at) === ms(c.at) && e.cut && !c.cut)) m.set(e.id, e); }); /* 同一筆：at 新的；一樣新時拿掉原文的（cut）那份 */
  return [...m.values()].sort((p, q) => ms(p.at) - ms(q.at)).slice(-KEEP);
}
/** 兩份 news 合併（可交換、重複合併結果不變）；兩份都沒有回 null */
export function mergeNews(a, b) {
  if (!a && !b) return null;
  const A = normNews(a), B = normNews(b);
  const P = {}; [A.picks, B.picks].forEach(X => Object.keys(X).forEach(w => putPick(P, w, X[w])));
  const picks = trimPicks(P), cb = B.cats && (!A.cats || ms(B.cats_at) > ms(A.cats_at)), kb = B.kw && (!A.kw || ms(B.kw_at) > ms(A.kw_at) || (ms(B.kw_at) === ms(A.kw_at) && JSON.stringify(B.kw) > JSON.stringify(A.kw)));
  return { v: 1, req: uni(A.req, B.req), ok: uni(A.ok, B.ok), off: uni(A.off, B.off), picks, pick: mirror(picks), cats: cb ? B.cats : A.cats, cats_at: cb ? B.cats_at : A.cats_at, kw: kb ? B.kw : A.kw, kw_at: kb ? B.kw_at : A.kw_at };
}
/** 排程轉過（news 分頁有 req_id 指到它）或刪掉、而且超過 RAW_KEEP_MS 的 req：拿掉原文（raw），記 cut:true（就地改 n） */
export function compact(n, items, now) {
  now = now == null ? Date.now() : now; const done = {}, off = idSet(n.off || []);
  (items || []).forEach(it => { if (it.reqId) done[it.reqId] = 1; });
  (n.req || []).forEach(r => { if (r.raw && !r.cut && (done[r.id] || off[r.id]) && now - ms(r.at) > RAW_KEEP_MS) { delete r.raw; r.cut = true; } });
  return n;
}
function idSet(L) { const o = {}; L.forEach(e => { o[e.id] = e; }); return o; }

/* ---------- 候選 ---------- */
/** 有候選的週（排好） */
export function weeks(items) { return [...new Set((items || []).filter(it => it.kind === 'cand' && it.week && usable(it)).map(it => it.week))].sort(); }
/** 某一週的候選，照 rank 排（沒有 rank 的排後面） */
export function candList(items, week) {
  return (items || []).filter(it => it.kind === 'cand' && it.week === week && usable(it))
    .sort((a, b) => (a.rank == null ? 1e9 : a.rank) - (b.rank == null ? 1e9 : b.rank) || (a.id < b.id ? -1 : 1));
}
/** 最新一週候選的狀態：{week, list, found(找好的日期), need(要勾幾則), picked(這一週已勾的 id，沒勾 null), top(沒勾會自動上的), mon(自動上的毫秒), live(已過自動上的時刻), remind(提醒時段內這一週還沒勾)} */
export function cand(items, news, now, conf) {
  conf = conf || DEF_CONF; now = now == null ? Date.now() : now; news = normNews(news);
  const w = weeks(items).pop(); if (!w) return null;
  const L = candList(items, w), P = pickOf(news, w), pk = P ? P.ids.filter(id => L.some(x => x.id === id)) : null;
  const mon = atMs(w, conf.autoHm), rem = atMs(addDays(w, -1), conf.remindHm);
  const fa = L.map(x => ms(x.at)).filter(Boolean).sort((a, b) => a - b)[0];
  return { week: w, list: L, found: fa ? tp(fa).date : addDays(w, -2), need: Math.min(PICK_N, L.length), picked: pk && pk.length ? pk : null, top: L.slice(0, PICK_N),
    mon, live: now >= mon, remind: !(pk && pk.length) && now >= rem && now < mon };
}

/* ---------- 平板上的三格 ---------- */
/** 現在平板上的新聞（最多 SLOTS 則，第一則最新）：[{id, item, on(上架毫秒), from:'paste'|'cand', week?, auto?}] */
export function timeline(items, news, now, conf) {
  conf = conf || DEF_CONF; now = now == null ? Date.now() : now; news = normNews(news);
  const byId = idSet(items || []), reqs = idSet(news.req), ev = [];
  news.ok.forEach(o => { const it = byId[o.id]; if (!usable(it)) return; const rq = it.reqId && reqs[it.reqId];
    ev.push({ t: ms(o.at), k: 0, ids: [o.id], from: it.kind, rep: rq && rq.edit ? s(rq.edit) : '' }); });
  weeks(items).forEach(w => {
    const L = candList(items, w), mon = atMs(w, conf.autoHm), pk = pickOf(news, w); /* 看這一週自己的勾選（v12.19.0 只看最後一次勾的那週，勾了下週這週就變沒勾） */
    const ids = pk ? pk.ids.filter(id => L.some(x => x.id === id)) : L.slice(0, PICK_N).map(x => x.id);
    if (ids.length) ev.push({ t: pk ? Math.max(mon, ms(pk.at)) : mon, k: 0, ids, from: 'cand', week: w, auto: !pk });
  });
  news.off.forEach(o => ev.push({ t: ms(o.at), k: 1, ids: [o.id] }));
  ev.sort((a, b) => a.t - b.t || a.k - b.k);
  let S = [];
  ev.forEach(e => {
    if (e.t > now) return;
    if (e.k === 1) { S = S.filter(x => x.id !== e.ids[0]); return; }
    if (e.ids.length === 1 && e.rep && S.some(x => x.id === e.rep)) { /* 重貼的換在原本那一格 */
      S = S.filter(x => x.id !== e.ids[0]); S[S.findIndex(x => x.id === e.rep)] = { id: e.ids[0], on: e.t, from: e.from }; return; }
    e.ids.slice().reverse().forEach(id => { S = S.filter(x => x.id !== id); S.unshift({ id, on: e.t, from: e.from, week: e.week, auto: e.auto }); });
    S = S.slice(0, SLOTS);
  });
  return S.map(x => Object.assign({}, x, { item: byId[x.id] }));
}

/* ---------- 待核可 ---------- */
/** {ready:改寫好還沒核可的, fail:讀不到或沒寫出字的, queue:排程還沒轉的 req}；核可過、下架或不要的都不算 */
export function pending(items, news) {
  news = normNews(news);
  const ok = idSet(news.ok), off = idSet(news.off), done = {};
  (items || []).forEach(it => { if (it.reqId) done[it.reqId] = 1; });
  const p = (items || []).filter(it => it.kind === 'paste' && !ok[it.id] && !off[it.id]);
  return { ready: p.filter(usable), fail: p.filter(it => !usable(it)), queue: news.req.filter(r => !done[r.id] && !off[r.id]) };
}

/* ---------- 興趣類別 ---------- */
/** 勾著的類別 id：live.json 沒存過＝全勾；存過的照存的（試算表已經沒有的略過） */
export function catsOn(cats, news) {
  const all = (cats || []).map(c => c.id), n = normNews(news);
  return n.cats ? n.cats.filter(id => all.indexOf(id) >= 0) : all;
}

/* ---------- 搜尋關鍵字（v12.20.0） ---------- */
/** 一個關鍵字：去頭尾空白、連續空白併成一個、最多 KW_LEN 個字 */
export function kwOne(v) { return Array.from(s(v).replace(/\s+/g, ' ')).slice(0, KW_LEN).join(''); }
/** 關鍵字清單：整理每個、去空、去重（不分大小寫）、最多 KW_MAX 個 */
export function kwClean(a) {
  const seen = {}, o = [];
  (a || []).forEach(v => { const k = kwOne(v), key = k.toLowerCase(); if (k && !seen[key]) { seen[key] = 1; o.push(k); } });
  return o.slice(0, KW_MAX);
}
/** 還沒存過關鍵字時的第一批：勾著的類別照順序，有說明（note）的拆說明（「、」「,」「，」分隔），沒有的用類別名稱 */
export function kwSeed(cats, news) {
  const on = catsOn(cats, news), out = [];
  (cats || []).filter(c => on.indexOf(c.id) >= 0).forEach(c => { const parts = s(c.note).split(/[、,，]/).map(s).filter(Boolean); (parts.length ? parts : [c.name]).forEach(x => out.push(x)); });
  return kwClean(out);
}
/** 現在的關鍵字：存過就照存的，沒存過照 kwSeed */
export function kwOn(cats, news) { const n = normNews(news); return n.kw ? n.kw : kwSeed(cats, n); }

/** 插圖：只收單純的 SVG 或 png／webp／jpeg 的 data: 網址（同 tablet.js 的 safeArt）；只當 <img src> 用 */
export function safeArt(a) {
  a = s(a);
  if (/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(a)) return a;
  if (!/^<svg[\s>]/i.test(a)) return '';
  if (/<script|<foreignObject|\son\w+\s*=|javascript:/i.test(a)) return '';
  if (/(?:xlink:)?href\s*=\s*["']?(?!#)/i.test(a)) return '';
  return a;
}
export function artSrc(a) { return /^data:image\//.test(a) ? a : 'data:image/svg+xml;charset=utf-8,' + enc(a); }
