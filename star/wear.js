// 天氣與衣服（星星駕駛艙 v12.29.0）：設定表標了 wear 的步驟，平板照公開天氣預報的氣溫，從設定試算表的 wear 分頁挑好「一套」衣服顯示與唸出。
// 資料三處：
//   1. 設定試算表 wear 分頁（只讀；沒有這個分頁＝功能不啟用，不列在 settings-map 的 TABS，讀不到也不擋啟動）
//      欄：low_from, high_from, top, top_zhuyin, bottom, bottom_zhuyin, say, icon。由上往下找第一列「最低溫 >= low_from 而且最高溫 >= high_from」（留白＝不限）
//      注音與 icon 可以留白；其他欄寫錯＝整張表不用（不猜），都不符合＝不顯示
//   2. meta 選填：wear_lat、wear_lon（座標）、wear_from、wear_to（看哪幾個整點，H:MM，頭尾都算）缺一個或寫錯＝不啟用；wear_keep_diff（度，沒填或寫錯＝3）
//   3. Open-Meteo 的逐時氣溫（公開資料，不用金鑰）：平板直接抓，不帶憑證、不帶來源網址
// 同一天的衣服要一致：某個穿著日期第一次正式顯示時記成「選定」。之後新預報的最低、最高跟選定時都差不到 wear_keep_diff 度，衣服照選定的、溫度顯示新的；
//   任一個差到了就用新溫度重新對表、更新選定。rec.first＝第一次選定的那套，只有現在這套跟它不同時才有（today 步驟改唸「換了」那一句）；換回原本那套就不算換。
// 純函式、不碰畫面（fetchTemps 例外），node 可測。程式不含任何衣服名稱、度數對照或座標。
export const WEAR_TAB = 'wear';
export const API = 'https://api.open-meteo.com/v1/forecast';
export const DEF_KEEP = 3;
export const STALE_MS = 12 * 3600 * 1000; // 抓到超過這麼久的預報不用
export const TIMEOUT_MS = 15000;
export const PICK_BACK = 2; // 選定留到幾天前
const NEED = ['low_from', 'high_from', 'top', 'bottom', 'say'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/, NUM_RE = /^-?\d+(\.\d+)?$/;
const s = v => String(v ?? '').trim();
const isNum = v => typeof v === 'number' && Number.isFinite(v);
/** 四捨五入成整數；負數照絕對值進位（-2.5 → -3），不會出現 -0 */
export function round(n) { return Math.sign(n) * Math.round(Math.abs(n)) + 0; }
export function addDays(d, n) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
/** steps wear 欄 → 看哪一天：today＝那一格當天、tomorrow＝那一格的隔天 */
export function dateOf(wear, date) { return wear === 'tomorrow' ? addDays(date, 1) : date; }

/** meta 的設定 → {lat, lon, from, to（整點 0–23）, keep}；缺或寫錯回 null（不啟用）。problems 有給就寫進問題（四個都沒填＝本來就沒要用，不算問題） */
export function cfg(meta, problems) {
  const P = problems || [], g = k => s((meta || {})[k]), keys = ['wear_lat', 'wear_lon', 'wear_from', 'wear_to'];
  if (keys.every(k => !g(k))) return null;
  const deg = (k, max) => { const t = g(k); if (NUM_RE.test(t) && Math.abs(+t) <= max) return +t; P.push(`meta 分頁 ${k} 要是 -${max} 到 ${max} 的數字`); return null; };
  const hour = k => { const m = g(k).match(/^(\d{1,2})[:：]00$/); if (m && +m[1] < 24) return +m[1]; P.push(`meta 分頁 ${k}「${g(k)}」要是整點的 H:MM 時刻`); return null; };
  const lat = deg('wear_lat', 90), lon = deg('wear_lon', 180), from = hour('wear_from'), to = hour('wear_to'), d = g('wear_keep_diff');
  if (from != null && to != null && from > to) { P.push('meta 分頁 wear_from 不能晚於 wear_to'); return null; }
  if ([lat, lon, from, to].some(v => v == null)) return null;
  const ok = /^\d+(\.\d+)?$/.test(d) && +d > 0; if (d && !ok) P.push(`meta 分頁 wear_keep_diff「${d}」要是大於 0 的數字，先用 ${DEF_KEEP}`);
  return { lat, lon, from, to, keep: ok ? +d : DEF_KEEP };
}

/** wear 分頁的列（rowsToObjects 的結果）→ {list:[{low, high（null＝不限）, set}], problems}；有任何一列寫錯，list 是空的 */
export function parseTable(rows) {
  const problems = [], list = [], zy = v => s(v).replace(/\s+/g, ' ');
  const miss = rows && rows.length ? NEED.filter(k => !(k in rows[0])) : [];
  if (miss.length) return { list, problems: ['沒有這些欄：' + miss.join('、')] };
  (rows || []).forEach((r, i) => {
    const at = `第 ${i + 1} 筆`, deg = k => { const t = s(r[k]); if (!t) return null; if (!NUM_RE.test(t)) problems.push(`${at} ${k}「${t}」不是數字，或留白`); return +t; };
    const low = deg('low_from'), high = deg('high_from');
    ['top', 'bottom', 'say'].forEach(k => { if (!s(r[k])) problems.push(`${at}沒有 ${k}`); });
    list.push({ low, high, set: { top: s(r.top), topZy: zy(r.top_zhuyin), bottom: s(r.bottom), bottomZy: zy(r.bottom_zhuyin), say: s(r.say), icon: s(r.icon) } });
  });
  return { list: problems.length ? [] : list, problems };
}
/** 照最低、最高溫對表：第一列符合的那一套；都不符合回 null */
export function pickSet(list, lo, hi) { const x = (list || []).find(r => (r.low == null || lo >= r.low) && (r.high == null || hi >= r.high)); return x ? x.set : null; }

/* ---------- 氣溫 ---------- */
/** 這份預報是照哪個地點抓的（設定換了地點，存著的舊預報就不用） */
function place(conf) { return conf.lat + ',' + conf.lon; }
export function apiUrl(conf) { return API + '?' + new URLSearchParams({ latitude: conf.lat, longitude: conf.lon, hourly: 'temperature_2m', timezone: 'Asia/Taipei', forecast_days: 3 }); }
/** 抓一次預報 → {place, at（抓到的毫秒）, time[], temp[]}；逾時、連不上、內容不對都丟出錯誤 */
export async function fetchTemps(conf, opt) {
  const o = opt || {}, f = o.fetch || ((u, i) => fetch(u, i)), ac = new AbortController(), t = setTimeout(() => ac.abort(), o.timeoutMs || TIMEOUT_MS);
  try {
    const r = await f(apiUrl(conf), { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: ac.signal });
    if (!r.ok) throw new Error('天氣預報 HTTP ' + r.status);
    const h = ((await r.json()) || {}).hourly || {}, d = { place: place(conf), at: o.now == null ? Date.now() : o.now, time: h.time, temp: h.temperature_2m };
    if (!goodData(d)) throw new Error('天氣預報的內容不對');
    return d;
  } catch (e) { throw ac.signal.aborted ? new Error('天氣預報逾時') : e; } finally { clearTimeout(t); }
}
function goodData(d) { return !!d && isNum(d.at) && Array.isArray(d.time) && Array.isArray(d.temp) && d.time.length > 0 && d.time.length === d.temp.length; }
/** 存在平板的預報（JSON 字串）→ 物件；壞掉或不是這個地點的回 null */
export function parseData(json, conf) { try { const d = JSON.parse(json || 'null'); return goodData(d) && d.place === place(conf) ? d : null; } catch (e) { return null; } }
/** 某一天 from～to 各整點的最低、最高溫（四捨五入）；缺任何一個整點、或預報抓到超過 12 小時，回 null */
export function dayTemps(data, date, conf, now) {
  if (!goodData(data) || !DATE_RE.test(s(date)) || Math.abs((now == null ? Date.now() : now) - data.at) > STALE_MS) return null;
  const v = []; for (let h = conf.from; h <= conf.to; h++) { const i = data.time.indexOf(date + 'T' + String(h).padStart(2, '0') + ':00'); if (i < 0 || !isNum(data.temp[i])) return null; v.push(data.temp[i]); }
  return { lo: round(Math.min(...v)), hi: round(Math.max(...v)) };
}

/* ---------- 選定 ---------- */
const same = (a, b) => a.top === b.top && a.bottom === b.bottom;
/**
 * 這一天要顯示什麼。date＝穿的那一天、temps＝dayTemps 的結果、saved＝那一天的選定（沒有 null）、list＝對照表（還沒讀到 null）、keep＝差幾度以上才重新對表、today＝是不是 today 步驟
 * 回傳 {lo, hi, set, changed（現在這套跟第一次選定的不同）, save（要存的新選定；不用存 null）}；不該顯示回 null
 * 沒有預報時：today 步驟可以用同一天的選定，tomorrow 步驟不顯示
 */
export function decide({ date, temps, saved, list, keep, today }) {
  const out = (rec, t, save) => ({ lo: t.lo, hi: t.hi, set: rec.set, changed: !!rec.first, save });
  if (!temps) return today && saved ? out(saved, saved, null) : null;
  if (saved && Math.abs(temps.lo - saved.lo) < keep && Math.abs(temps.hi - saved.hi) < keep) return out(saved, temps, null);
  const set = pickSet(list, temps.lo, temps.hi); if (!set) return null;
  const rec = { date, lo: temps.lo, hi: temps.hi, set }, first = saved ? saved.first || saved.set : null;
  if (first && !same(first, set)) rec.first = first;
  return out(rec, temps, rec);
}
/** 存在平板的選定（JSON 字串）→ {日期: {date, lo, hi, set, first?}}；格式不對的與太舊的略過 */
export function parsePicks(json, today) {
  let o = null; try { o = JSON.parse(json || 'null'); } catch (e) { /* 壞掉當沒有 */ }
  const good = x => !!x && typeof x === 'object' && ['top', 'bottom', 'say'].every(k => typeof x[k] === 'string' && x[k]), out = {};
  Object.keys(o && typeof o === 'object' ? o : {}).forEach(d => { const r = o[d]; if (DATE_RE.test(d) && r && r.date === d && isNum(r.lo) && isNum(r.hi) && good(r.set) && (!r.first || good(r.first))) out[d] = r; });
  return trimPicks(out, today);
}
/** 只留 PICK_BACK 天前以後的 */
export function trimPicks(P, today) { const o = {}, from = addDays(today, -PICK_BACK); Object.keys(P || {}).sort().forEach(d => { if (d >= from) o[d] = P[d]; }); return o; }
export function putPick(P, rec, today) { return trimPicks(Object.assign({}, P, { [rec.date]: rec }), today); }
