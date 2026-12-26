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
// v12.25.0 每天三則：候選的 week 欄改放「哪一天要用」（YYYY-MM-DD；欄名沿用，以前放週一的照讀），排程每晚找隔天的 6 則。
//   某一天 auto 時刻（預設 06:00）起整批換新：大人排給那一天的貼文（ok.day）先占位 → 大人挑的候選（picks[那一天]）→ 不夠三則由排名最前、沒標類型的補上；找不滿就少幾則，不拿前一天的補。
//   那一天完全沒有候選也沒有貼文（例如排程沒跑成）：留著最近一天的那一批。
//   沒有 day 的核可＝馬上上（重貼、按「現在就上」）：放最前面，隔天跟著換掉。上面「照時間先後重播」那段是 v12.24 以前的算法，已不用。
//   news 分頁一天多 6 列，readAll 只讀最後 KEEP_ROWS 列的全文；更早的列只讀 id 與 req_id（old:true），用來認得「這筆貼文轉過了」。
// 純函式、不碰畫面（readTab／readAll 例外，要傳入 googleFetch），node 可測。程式不含任何家庭資料。
export const SLOTS = 3;
export const PICK_N = 3;
export const KEEP = 150; // live.json news 每個清單最多留幾筆（舊的先丟）
export const PICK_WEEKS = 14; // live.json news.picks 最多留幾天（日期最新的幾天）
export const KEEP_ROWS = 90; // news 分頁讀全文的列數（從最後往前）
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
/** 讀 news 分頁：列數不多就整張讀；多了先讀前四欄（id、kind、week、req_id），再讀表頭與最後 KEEP_ROWS 列。沒有這個分頁回 null */
export async function readNews(gf, sheetId, scope) {
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${enc(sheetId)}/`, tail = 'majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE';
  let head;
  try { head = await gf(`${base}values/${enc("'" + NEWS_TAB + "'!A:D")}?${tail}`, [scope]); } catch (e) { if (e && e.status === 400) return null; throw e; }
  const rows = (head && head.values) || [];
  if (rows.length <= KEEP_ROWS + 30) return parseItems((await readTab(gf, sheetId, NEWS_TAB, scope)) || []);
  const from = rows.length - KEEP_ROWS + 1, r = await gf(`${base}values:batchGet?ranges=${enc(`'${NEWS_TAB}'!1:1`)}&ranges=${enc(`'${NEWS_TAB}'!A${from}:Z`)}&${tail}`, [scope]);
  const v = (r && r.valueRanges) || [], old = parseItems(rowsToObjects(rows.slice(0, from - 1)));
  old.forEach(it => { it.old = true; });
  const cur = parseItems(rowsToObjects([((v[0] || {}).values || [])[0] || []].concat((v[1] || {}).values || []))), has = {};
  cur.forEach(it => { has[it.id] = 1; });
  return old.filter(it => !has[it.id]).concat(cur);
}
/** 讀 news 與 news_cats：{items, cats, has:{news, cats}, at} */
export async function readAll(gf, sheetId, scope) {
  const [n, c] = await Promise.all([readNews(gf, sheetId, scope), readTab(gf, sheetId, CATS_TAB, scope)]);
  return { items: n || [], cats: parseCats(c || []), has: { news: n != null, cats: c != null }, at: Date.now() };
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
/** 只留日期最新的 PICK_WEEKS 天（鍵照日期排好）；每天整批換新，舊的那幾天不影響平板現況 */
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
/* ---------- 每天三則（v12.25.0） ---------- */
/** 這則在 since 之後被下架或不要 */
function offAfter(off, id, since) { const o = off[id]; return !!o && ms(o.at) >= since; }
/** 某一天的安排（只看 upto 以前做的決定）：{day, start, list(那天的候選), pastes(排給那天的貼文 id), picked(大人挑的 id), plan:[{id, from:'paste'|'cand', auto, off}]} */
export function dayPlan(items, news, day, upto, conf) {
  conf = conf || DEF_CONF; news = normNews(news);
  const byId = idSet(items || []), off = idSet(news.off), L = candList(items, day), end = upto == null ? Infinity : upto;
  const pastes = news.ok.filter(o => o.day === day && usable(byId[o.id]) && ms(o.at) <= end && !offAfter(off, o.id, ms(o.at))).sort((a, b) => ms(b.at) - ms(a.at)).map(o => o.id).slice(0, SLOTS);
  const pk = pickOf(news, day), use = pk && ms(pk.at) <= end ? pk : null, room = SLOTS - pastes.length;
  const picked = use ? use.ids.filter((id, i, a) => a.indexOf(id) === i && L.some(x => x.id === id)) : [], ids = picked.slice(0, room);
  const start = atMs(day, conf.autoHm), gone = id => off[id] && ms(off[id].at) < start; /* 上架前就按「不要」的：不自動上，由下一名補；上架後才下架的不補 */
  const auto = L.filter(x => !x.warn && picked.indexOf(x.id) < 0 && !gone(x.id)).slice(0, Math.max(0, room - ids.length)).map(x => x.id);
  return { day, start, list: L, pastes, picked, plan: pastes.map(id => ({ id, from: 'paste', auto: false, off: false }))
    .concat(ids.map(id => ({ id, from: 'cand', auto: false, off: offAfter(off, id, ms(use.at)) })), auto.map(id => ({ id, from: 'cand', auto: true, off: offAfter(off, id, 0) }))) };
}
/** 有安排的日子（候選的日期、排給某天的貼文），排好 */
export function days(items, news) { return [...new Set(weeks(items).concat(normNews(news).ok.filter(o => DATE_RE.test(s(o.day))).map(o => s(o.day))))].sort(); }
/** 現在該挑哪一天：今天的自動時刻以前挑今天，過了挑明天 */
export function nextDay(now, conf) { conf = conf || DEF_CONF; now = now == null ? Date.now() : now; const d = tp(now).date; return now < atMs(d, conf.autoHm) ? d : addDays(d, 1); }

/* ---------- 平板上的三格 ---------- */
/** 現在平板上的新聞（最多 SLOTS 則）：[{id, item, on(上架毫秒), from:'paste'|'cand', day, auto}] */
export function timeline(items, news, now, conf) {
  conf = conf || DEF_CONF; now = now == null ? Date.now() : now; news = normNews(news);
  const byId = idSet(items || []), reqs = idSet(news.req), off = idSet(news.off);
  const D = days(items, news).filter(d => atMs(d, conf.autoHm) <= now && dayPlan(items, news, d, now, conf).plan.length).pop();
  const P = D ? dayPlan(items, news, D, now, conf) : null, from = P ? P.start : 0;
  let S = P ? P.plan.map(x => Object.assign({ on: P.start, day: D }, x)) : [];
  news.ok.filter(o => !DATE_RE.test(s(o.day)) && ms(o.at) >= from && ms(o.at) <= now && usable(byId[o.id])).sort((a, b) => ms(a.at) - ms(b.at)).forEach(o => {
    const it = byId[o.id], rq = it.reqId && reqs[it.reqId], rep = rq && rq.edit ? s(rq.edit) : '', x = { id: o.id, on: ms(o.at), from: it.kind, auto: false, off: offAfter(off, o.id, ms(o.at)) };
    S = S.filter(y => y.id !== o.id); const i = rep ? S.findIndex(y => y.id === rep) : -1;
    if (i >= 0) S[i] = x; else { S.unshift(x); S = S.slice(0, SLOTS); } /* 重貼的換在原本那一格 */
  });
  return S.filter(x => !x.off).map(x => Object.assign({}, x, { item: byId[x.id] }));
}

/* ---------- 待核可 ---------- */
/** {ready:改寫好還沒核可的, fail:讀不到或沒寫出字的, queue:排程還沒轉的 req}；核可過、下架或不要的都不算 */
export function pending(items, news) {
  news = normNews(news);
  const ok = idSet(news.ok), off = idSet(news.off), done = {};
  (items || []).forEach(it => { if (it.reqId) done[it.reqId] = 1; });
  const p = (items || []).filter(it => !it.old && it.kind === 'paste' && !ok[it.id] && !off[it.id]);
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
