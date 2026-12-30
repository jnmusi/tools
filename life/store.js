// 生活節奏的讀寫模組：整個 life/ 只有這一支碰試算表（tests/checks/static.mjs 會查）。
// 對資料只有三類動作：add 新增、read 讀取、correct 更正（作廢也是更正的一種）。
// 其餘是連線（openSource、pickSource）與送出狀況（status、onStatus、flush）。之後換後端，只改這一支。
//
// 只附加、不改不刪：更正與作廢都是新的一列，用 corrects_id 指向最初那一列。清單與設定改內容＝同代號再新增一列。
// 每一筆先存進這台裝置才送。用 localStorage：存檔是同步的，按下去當場就存好，馬上關掉頁面也不會掉；
// 一筆只有幾百個位元組，離線一整天也用不到上限；一筆一個鍵，兩個分頁同時寫不會互相蓋掉。
import { LIFE_SHEET_ID, STAR_SETTINGS_SHEET_ID, WATCH_SHEET_ID } from '../shared/config.js';
import { googleFetch, getState, signIn } from '../shared/auth.js';
import { loadSettings, SHEETS_READONLY } from '../shared/settings.js';
import { pickFiles, PICKER_SCOPE } from '../shared/picker.js';

export const SOURCE = 'life_page';
// 分頁與欄位寫在 tables.js；跟著本檔的版本號一起換新，免得拿到舊的
const { DEFS } = await import('./tables.js' + new URL(import.meta.url).search);
const COMMON = ['id', 'op', 'corrects_id', 'occurred_at', 'local_date', 'source', 'written_at'];
export const TABLES = Object.fromEntries(Object.entries(DEFS).map(([name, d]) => [name, { ...d, cols: Object.fromEntries(d.cols.split(' ').map(x => {
  const [, col, req, type, rule] = x.match(/^(\w+)(\*?):(\w+)(?:=(.+))?$/), c = { type, req: !!req };
  if (rule && rule.includes('~')) { const [a, b] = rule.split('~'); if (a) c.min = +a; if (b) c.max = +b; } else if (rule) c.oneOf = rule.split('|');
  return [col, c];
})) }]));

export class StoreError extends Error { constructor(message, code) { super(message); this.name = 'StoreError'; this.code = code || 'store'; } }

// ---------- 時間 ----------
const p2 = n => String(n).padStart(2, '0');
/** 帶時區的標準寫法，用這台裝置的時區：2027-01-05T10:15:00+08:00 */
export function iso(t) {
  const d = new Date(t), z = -d.getTimezoneOffset(), a = Math.abs(z);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}${z < 0 ? '-' : '+'}${p2(Math.floor(a / 60))}:${p2(a % 60)}`;
}
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?([+-]\d\d:\d\d|Z)$/;
function toIso(v, col) {
  if (typeof v === 'string') { if (ISO.test(v) && !isNaN(Date.parse(v))) return /Z$/.test(v) ? iso(Date.parse(v)) : v; }
  else if ((v instanceof Date || typeof v === 'number') && !isNaN(+v)) return iso(+v);
  throw new StoreError(`${col} 要是時間（Date、毫秒，或帶時區的標準寫法）`, 'field');
}
const ms = s => Date.parse(s) || 0;

// ---------- 值的檢查與轉型 ----------
const empty = v => v === null || v === undefined || v === '';
function toCell(v, c, name) { // 要寫進去的值
  if (empty(v)) return '';
  const no = why => { throw new StoreError(`${name} ${why}`, 'field'); };
  if (c.type === 'dt') return toIso(v, name);
  if (c.type === 'b') return typeof v === 'boolean' ? v : no('要是 true 或 false');
  if (c.type === 'i' || c.type === 'n') {
    if (typeof v !== 'number' || !isFinite(v)) no('要是數字');
    if (c.type === 'i' && !Number.isInteger(v)) no('要是整數');
    if (c.min !== undefined && v < c.min) no('不能小於 ' + c.min);
    if (c.max !== undefined && v > c.max) no('不能大於 ' + c.max);
    return v;
  }
  const s = String(v).trim();
  if (c.oneOf && !c.oneOf.includes(s)) no('只能是 ' + c.oneOf.join('、'));
  if (c.type === 'hm' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) no('要像 08:05');
  if (c.type === 'd' && !/^\d{4}-\d\d-\d\d$/.test(s)) no('要像 2027-01-05');
  return s;
}
function fromCell(v, type) { // 讀出來的值：空格是 null，人手填的文字數字也認
  if (empty(v)) return null;
  if (type === 'i' || type === 'n') { const n = typeof v === 'number' ? v : Number(String(v).trim()); return isFinite(n) ? n : null; }
  if (type === 'b') return typeof v === 'boolean' ? v : /^true$/i.test(String(v).trim()) ? true : /^false$/i.test(String(v).trim()) ? false : null;
  return String(v).trim();
}

// ---------- 哪些列有效（規格書第四節） ----------
/**
 * 原始列 → 有效的紀錄。紀錄表：同編號只留第一列；同來源的更正與作廢取寫入時間最晚的一列，一樣晚取較下面的；作廢的不出現。
 * 清單與設定：去掉被作廢的，每個代號取寫入時間最晚的一列，停用的不出現。
 * 多帶三個欄：_created_at 最初那一列的寫入時間、_edited 改過、_pending 還沒送出。
 */
export function effective(table, rows) {
  const T = TABLES[table], seen = new Set(), list = [];
  rows.forEach((r, i) => { const id = String(r.id || ''); if (!id || seen.has(id)) return; seen.add(id); list.push({ r, i }); });
  const later = (a, b) => ms(a.r.written_at) - ms(b.r.written_at) || a.i - b.i;
  const fixes = new Map();
  list.forEach(x => { if (x.r.op === 'create' || !x.r.corrects_id) return; const k = String(x.r.corrects_id); if (!fixes.has(k)) fixes.set(k, []); fixes.get(k).push(x); });
  const shape = (x, src) => { const o = {}; COMMON.forEach(k => { o[k] = empty(src.r[k]) ? null : String(src.r[k]); }); Object.entries(T.cols).forEach(([k, c]) => { o[k] = fromCell(src.r[k], c.type); });
    o.id = String(x.r.id); o._created_at = String(x.r.written_at || ''); o._edited = src !== x; o._pending = !!(x.r._pending || src.r._pending); return o; };
  const out = [];
  if (T.kind === 'event') {
    for (const x of list) {
      if (x.r.op !== 'create') continue;
      const f = (fixes.get(String(x.r.id)) || []).filter(y => y.r.source === x.r.source).sort(later).pop();
      if (f && f.r.op === 'void') continue;
      out.push(shape(x, f || x));
    }
    return out.sort((a, b) => ms(a.occurred_at) - ms(b.occurred_at));
  }
  const best = new Map();
  for (const x of list) {
    if (x.r.op !== 'create' || (fixes.get(String(x.r.id)) || []).some(y => y.r.op === 'void' && y.r.source === x.r.source)) continue;
    const k = T.key.map(c => String(x.r[c] ?? '')).join('\n');
    if (!best.has(k) || later(x, best.get(k)) > 0) best.set(k, x);
  }
  return [...best.values()].map(x => shape(x, x)).filter(o => o.is_active !== false).sort((a, b) => (a.sort_order ?? 1e9) - (b.sort_order ?? 1e9));
}

// ---------- 這台裝置的待送清單 ----------
const QKEY = 'life-queue-v1:';
function makeQueue(storage, space) {
  const pre = QKEY + space + ':', me = Math.random().toString(36).slice(2, 6), mem = new Map();
  let n = 0;
  return {
    /** 存不進裝置時放記憶體並回 false，由畫面提醒不要關掉 */
    push(item, t) { const k = pre + String(t).padStart(14, '0') + '-' + String(++n).padStart(5, '0') + '-' + me; try { storage.setItem(k, JSON.stringify(item)); return true; } catch { mem.set(k, item); return false; } },
    list() {
      const out = [...mem].map(([key, x]) => ({ ...x, key }));
      for (let i = 0; i < storage.length; i++) { const key = storage.key(i); if (!key || !key.startsWith(pre)) continue; try { const x = JSON.parse(storage.getItem(key)); if (x && TABLES[x.table] && x.row && x.row.id) out.push({ ...x, key }); } catch { /* 壞掉的鍵不送 */ } }
      return out.sort((a, b) => (a.key < b.key ? -1 : 1));
    },
    mark(x, bad) { const v = { table: x.table, row: x.row, bad }; if (mem.has(x.key)) mem.set(x.key, v); else try { storage.setItem(x.key, JSON.stringify(v)); } catch { /* 下次再標 */ } },
    drop(x) { mem.delete(x.key); storage.removeItem(x.key); },
    owns: key => !!key && key.startsWith(pre),
    volatile: () => mem.size > 0,
  };
}

/**
 * @param {object} o
 * @param {{read:(tables:string[])=>Promise<object>, ids:(table:string)=>Promise<Set<string>>, append:(table:string, rows:object[])=>Promise<void>}} o.backend
 * @param {Storage} o.storage 待送清單放哪；假資料模式給記憶體的，和正式的完全分開
 * @param {string}  o.space   待送清單的名字（正式用試算表 id）
 */
export function makeStore({ backend, storage, space, now = () => Date.now(), online = () => typeof navigator === 'undefined' || navigator.onLine !== false, locks = typeof navigator !== 'undefined' ? navigator.locks : null, win = typeof window !== 'undefined' ? window : null }) {
  const Q = makeQueue(storage, space), raw = new Map(), sent = new Map(), seen = new Map(), subs = new Set();
  let state = 'ok', note = '', running = null, again = false, timer = null, fails = 0, hold = 0, retry = true; // hold：上次送出逾時，這個時刻以前不自動再送。 retry：把被拒過的也再試一次。開頁後第一次補送、按「現在送」時是 true

  // ---- 狀況 ----
  function status() { const q = Q.list(), bad = q.filter(x => x.bad); return { pending: q.length, stuck: bad.length, state, note, volatile: Q.volatile(), items: q.map(x => ({ table: x.table, id: x.row.id, op: x.row.op, occurred_at: x.row.occurred_at, why: x.bad || '' })) }; }
  function emit() { seen.clear(); const s = status(); subs.forEach(fn => { try { fn(s); } catch (e) { console.error(e); } }); }
  function onStatus(fn) { subs.add(fn); return () => subs.delete(fn); }

  // ---- 讀 ----
  const known = t => { // 試算表讀到的＋這次送成功但還沒重讀到的＋還沒送出的
    const base = raw.get(t) || [], have = new Set(base.map(r => String(r.id)));
    return [...base, ...(sent.get(t) || []).filter(r => !have.has(r.id)), ...Q.list().filter(x => x.table === t).map(x => ({ ...x.row, _pending: true }))];
  };
  function need(t) { if (!TABLES[t]) throw new StoreError('沒有這張表：' + t, 'table'); return TABLES[t]; }
  /**
   * 讀有效的紀錄。回 { 表名: [...], stale, at }；stale＝這次沒讀到新的，給的是上次讀到的加上這台還沒送出的。
   * @param {string[]|string} tables
   * @param {{from?:string, to?:string, fresh?:boolean}} [o] from／to 是當地日期（含），只對紀錄表有用；fresh 重新向試算表讀
   */
  async function read(tables, o = {}) {
    const want = [].concat(tables); want.forEach(need);
    const all = [...new Set(want.flatMap(t => (TABLES[t].follow ? [t, TABLES[t].follow] : [t])))], miss = all.filter(t => o.fresh || !raw.has(t));
    let stale = false;
    if (miss.length) {
      try { const got = await backend.read(miss); seen.clear(); miss.forEach(t => { raw.set(t, got[t] || []); read.at.set(t, now()); const ids = new Set(raw.get(t).map(r => String(r.id))); sent.set(t, (sent.get(t) || []).filter(r => !ids.has(r.id))); }); }
      catch (e) { if (miss.some(t => !raw.has(t))) throw e; stale = true; }
    }
    const out = { stale, at: Math.min(...all.map(t => read.at.get(t) || 0)) };
    for (const t of want) {
      let L = effective(t, known(t));
      const up = TABLES[t].follow, by = TABLES[t].parent;
      if (up) { // 例：品項的日期以所屬餐點為準；餐點作廢，品項跟著作廢
        const made = new Set(known(up).filter(r => r.op === 'create').map(r => String(r.id))), live = new Map(effective(up, known(up)).map(m => [m.id, m]));
        L = L.filter(r => live.has(r[by]) || !made.has(r[by])).map(r => (live.has(r[by]) ? { ...r, occurred_at: live.get(r[by]).occurred_at, local_date: live.get(r[by]).local_date } : r));
      }
      if (TABLES[t].kind === 'event') L = L.filter(r => (!o.from || r.local_date >= o.from) && (!o.to || r.local_date <= o.to));
      out[t] = L;
    }
    return out;
  }
  read.at = new Map();
  /** 不等網路，看這台現在知道的有效紀錄（和 read 同一份）。loaded＝這張表從試算表讀成功過；沒有的話 rows 只有這台剛記的。跟著別張表走的（follow）請用 read */
  function peek(table) { // 整理一次就留著，有新讀到、新記、送出才重算；給出去的是各自一份，改到不影響別人
    need(table); if (!seen.has(table)) seen.set(table, effective(table, known(table)));
    return { rows: seen.get(table).map(r => ({ ...r })), loaded: raw.has(table) };
  }

  // ---- 寫 ----
  const rnd = () => { const a = new Uint32Array(8); crypto.getRandomValues(a); return [...a].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join(''); };
  function put(table, op, target, at, date, fields, own = {}) { // own：手錶那張表自己帶編號與來源
    const T = need(table), t = now(), id = own.id || `${T.prefix}_${at.slice(0, 10).replace(/-/g, '')}_${at.slice(11, 19).replace(/:/g, '')}_${rnd()}`;
    const row = { id, op, corrects_id: target || '', occurred_at: at, local_date: date, source: own.source || SOURCE, written_at: iso(t) };
    const extra = Object.keys(fields).filter(k => !T.cols[k]); if (extra.length) throw new StoreError(`${table} 沒有這個欄位：${extra.join('、')}`, 'field');
    if (op === 'create') { // 自己這一列的編號就是代號或同次編號
      if (T.cols.session_id && empty(fields.session_id)) fields.session_id = id;
      if (table === 'foods' && empty(fields.food_code)) fields.food_code = id;
      if (T.kind === 'state') { if (empty(fields.is_active)) fields.is_active = true; if (empty(fields.confirm_status)) fields.confirm_status = 'confirmed'; }
    }
    for (const [k, c] of Object.entries(T.cols)) { row[k] = toCell(fields[k], c, k); if (op !== 'void' && c.req && row[k] === '') throw new StoreError(`${k} 沒有填`, 'field'); }
    Q.push({ table, row }, t); state = state === 'ok' ? 'sending' : state; emit();
    setTimeout(flush, 0); // 同一個動作連著寫的幾筆（餐點加品項）合在一起送
    return id;
  }
  const one = (table, id) => effective(table, known(table)).find(r => r.id === id);
  /** 新增一筆。先存進這台裝置才回來，不等網路；回傳這一筆（含編號）。occurred_at 不給就是現在。設定與清單的修改也走這裡（同代號再新增）。 */
  function add(table, fields = {}) {
    const T = need(table), { occurred_at, ...f } = fields, up = T.follow && one(T.follow, f[T.parent]);
    const at = toIso(empty(occurred_at) ? (up ? up.occurred_at : now()) : occurred_at, 'occurred_at'), id = put(table, 'create', '', at, at.slice(0, 10), f);
    return effective(table, known(table).filter(r => String(r.id) === id))[0];
  }
  /** 更正自己這個入口寫的一筆：只給要改的欄，其餘照原樣重寫。作廢：correct(表, 編號, { void: true, note: '原因' })。 */
  function correct(table, id, change = {}) {
    const T = need(table), gone = change.void === true;
    if (T.kind === 'state' && !gone) throw new StoreError('清單與設定不用更正，改內容請用 add 新增同代號的一列', 'kind');
    const src = T.kind === 'state' ? known(table).find(r => String(r.id) === id && r.op === 'create') : one(table, id);
    if (!src) throw new StoreError('找不到這一筆，或已經作廢', 'missing');
    if (src.source !== SOURCE) throw new StoreError('別的入口記的只能看，不能在這裡改', 'source');
    if (gone) { put(table, 'void', id, String(src.occurred_at), String(src.local_date), change.note ? { note: change.note } : {}); return null; }
    const { occurred_at, ...f } = change, at = toIso(empty(occurred_at) ? src.occurred_at : occurred_at, 'occurred_at');
    put(table, 'correct', id, at, at.slice(0, 10), { ...Object.fromEntries(Object.keys(T.cols).map(k => [k, src[k]])), ...f });
    return one(table, id);
  }

  // ---- 手錶（規格書第五節）：舊表只讀，算法在 watch.js ----
  /** 舊表最後兩百列，加上 watch_daily 的全部原始列（含還沒送出的）。讀不到就丟錯；code 是 access 表示這個帳號還沒選過舊表 */
  async function watchRead() {
    if (!backend.watchOld) throw new StoreError('試用資料沒有舊表', 'none');
    let old; try { old = await backend.watchOld(); } catch (e) { throw new StoreError(e.message, kindOf(e)); }
    let mine; try { mine = await read('watch_daily', { fresh: true }); } catch (e) { throw new StoreError(e.message, 'net'); } // 這是「生活數據」的問題，不是舊表的
    if (mine.stale) throw new StoreError('沒有連上「生活數據」', 'net');
    return { ...old, rows: known('watch_daily').map(r => ({ ...r })) };
  }
  /** 加一列手錶數據。編號由日期與「第幾列」推得出：兩台裝置、頁面與 Apps Script 同時算到同一列，編號也相同，只會留一列。已經有這個編號就不加，回 false */
  function watchAdd({ id, op, corrects_id, occurred_at, local_date, ...fields }) {
    if (!/^watch_\d{8}_sync_\d\d$/.test(id) || !['create', 'correct'].includes(op) || (op === 'correct') !== !!corrects_id) throw new StoreError('手錶數據的列不對', 'field');
    if (known('watch_daily').some(r => String(r.id) === id)) return false;
    put('watch_daily', op, corrects_id, toIso(occurred_at, 'occurred_at'), local_date, fields, { id, source: 'watch_script' }); return true;
  }

  // ---- 送 ----
  const LEASE = QKEY + 'lock:' + space;
  /* 同一時間只有一個分頁在送。回 false＝別的分頁正在送，等一下再來。fn 拿到 mine()：每送一批前問一次，順便把使用期限往後延 */
  async function alone(fn) {
    if (locks && locks.request) { await locks.request(LEASE, () => fn(() => true)); return true; }
    const me = rnd(), cur = () => { try { return JSON.parse(storage.getItem(LEASE)) || {}; } catch { return {}; } };
    if (cur().until > now()) { wait(5000); return false; }
    const hold = () => { try { storage.setItem(LEASE, JSON.stringify({ me, until: now() + 60_000 })); } catch { /* 存不進去：這台裝置滿了，靠編號比對擋 */ } };
    hold(); await new Promise(r => setTimeout(r, 50));
    if (cur().me && cur().me !== me) { wait(5000); return false; }
    try { await fn(() => { if (cur().me && cur().me !== me) { wait(5000); return false; } hold(); return true; }); return true; } finally { if (cur().me === me) storage.removeItem(LEASE); }
  }
  function wait(t) { clearTimeout(timer); timer = setTimeout(flush, t); }
  /** 把還沒送出的照順序送。隨時可以叫，重複叫不會重複送。{ retry: true }＝試算表拒絕過的也再試一次（按「現在送」用） */
  function flush(o) {
    if (o && o.retry) retry = true;
    if (running) { again = true; return running; }
    clearTimeout(timer);
    running = (async () => { let ran; do { again = false; ran = await alone(drain); } while (ran && (retry || (again && state === 'ok'))); })().catch(e => { console.error(e); state = 'net'; wait(30_000); }).finally(() => { running = null; emit(); });
    return running;
  }
  async function drain(mine) {
    if (retry) { retry = false; hold = 0; Q.list().filter(x => x.bad).forEach(x => Q.mark(x)); }
    if (hold > now()) { wait(hold - now()); return; }
    for (;;) {
      if (!mine()) return;
      const q = Q.list(), stuck = new Set(q.filter(x => x.bad).map(x => x.row.id)); // 前面那一筆還卡著，指向它的先不送
      const go = q.filter(x => !x.bad && !stuck.has(x.row.corrects_id) && !stuck.has(x.row[TABLES[x.table].parent]));
      if (!go.length) { state = 'ok'; note = ''; fails = hold = 0; return; }
      if (!online()) { state = 'offline'; note = ''; return; }
      const t = go[0].table, end = go.findIndex(x => x.table !== t), group = go.slice(0, end < 0 ? 100 : Math.min(end, 100));
      const arrive = L => { L.forEach(x => { Q.drop(x); if (!sent.has(t)) sent.set(t, []); sent.get(t).push(x.row); }); if (L.length) emit(); };
      state = 'sending'; let wrote = false; // wrote：已經發出寫入，結果還不知道
      try {
        // 每一批送之前一律先看試算表有沒有這些編號：可能上次已經寫進去、只是回應沒收到，也可能別的分頁替這邊送過了
        let ids;
        try { ids = await backend.ids(t); }
        catch (e) { if (kindOf(e) !== 'bad') throw e; group.forEach(x => Q.mark(x, `找不到分頁「${t}」或它的 id 欄`)); emit(); continue; } // 這張表先放著，別張表照送
        // 兩個分頁會各自算出同一編號（手錶那張表），待送清單就有兩筆：已經寫進去的（試算表有，或這邊剛送成功）直接拿掉，同一批裡的只送第一筆，送成功時雙胞胎一起拿掉
        const did = new Set((sent.get(t) || []).map(r => String(r.id))), there = x => ids.has(x.row.id) || did.has(x.row.id), seen = new Set();
        const left = group.filter(x => !there(x)), todo = left.filter(x => !seen.has(x.row.id) && seen.add(x.row.id)), twins = x => left.filter(y => y.row.id === x.row.id);
        arrive(group.filter(there));
        if (!todo.length) continue;
        wrote = true;
        try { await backend.append(t, todo.map(x => x.row)); arrive(left); }
        catch (e) {
          if (kindOf(e) !== 'bad') throw e;
          // 試算表說內容不對：一筆一筆送，找出是哪一筆，標起來，其他的照送
          for (const x of todo) {
            if (!mine()) return;
            try { await backend.append(t, [x.row]); arrive(twins(x)); } catch (e2) { if (kindOf(e2) !== 'bad') throw e2; Q.mark(x, '試算表不接受：' + (e2.message || '沒有說明原因')); emit(); }
          }
        }
      } catch (e) {
        state = kindOf(e); note = e && e.message ? e.message : '';
        // 寫入逾時：試算表可能其實還在寫，太快再送會多一列，所以等久一點；按「現在送」或重新開頁不用等
        const slow = wrote && e && e.name === 'AbortError', ms = (slow ? [60_000, 120_000, 300_000] : [10_000, 30_000, 60_000])[Math.min(fails, 2)];
        if (state === 'net') { fails++; if (slow) hold = now() + ms; wait(ms); }
        return;
      }
    }
  }
  if (win) {
    win.addEventListener('online', () => { flush(); });
    win.addEventListener('offline', () => { if (Q.list().length) { state = 'offline'; emit(); } });
    win.addEventListener('storage', e => { // 別的分頁存了或送掉了一筆；不見了就是送成功了，這邊也留著看得到
      if (!Q.owns(e.key)) return;
      if (e.newValue === null && e.oldValue) try { const x = JSON.parse(e.oldValue); if (!sent.has(x.table)) sent.set(x.table, []); sent.get(x.table).push(x.row); } catch { /* 下次讀取就有 */ }
      emit();
    });
    win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden && Q.list().length) flush(); });
  }
  return { add, read, peek, correct, flush, status, onStatus, watchRead, watchAdd };
}
// net 沒送到（等一下再試）、auth 登入過期、access 沒有這個檔的權限、bad 內容不被接受
function kindOf(e) {
  if (e && e.name === 'AuthError') return 'auth';
  const s = e && e.status; return s === 401 ? 'auth' : s === 403 || s === 404 ? 'access' : s === 400 ? 'bad' : 'net';
}

// ---------- 後端：Google 試算表 ----------
const SCOPE = [PICKER_SCOPE], API = 'https://sheets.googleapis.com/v4/spreadsheets/' + LIFE_SHEET_ID;
const letter = i => (i > 25 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
async function call(url, init = {}) {
  if (!getState().signedIn) { const e = new Error('登入已過期'); e.name = 'AuthError'; throw e; } // 背景補送不跳登入視窗，等使用者點續期
  if (url.includes(WATCH_SHEET_ID) && (init.method || init.body)) throw new StoreError('舊表只能讀', 'readonly');
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20_000);
  try { return await googleFetch(url, SCOPE, { ...init, signal: c.signal }); } finally { clearTimeout(t); }
}
const ranges = L => L.map(r => 'ranges=' + encodeURIComponent(r)).join('&') + '&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE';
// 舊表：只有這一個函式碰得到，只會用 GET 讀。call 另外擋住任何帶方法或內容的請求（static.mjs 也查）
const OLD_BOOK = 'https://sheets.googleapis.com/v4/spreadsheets/' + WATCH_SHEET_ID, OLD_TAB = '恢復摘要', OLD_ROWS = 200;
async function readOldBook() {
  const get = async L => (await call(`${OLD_BOOK}/values:batchGet?${L.map(a => 'ranges=' + encodeURIComponent(`'${OLD_TAB}'!${a}`)).join('&')}&majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`)).valueRanges || [];
  let [h, d] = await get(['1:1', 'A:A']); const head = (h?.values?.[0] || []).map(x => String(x).trim()), at = head.indexOf('日期');
  if (at > 0) [d] = await get([`${letter(at)}:${letter(at)}`]); // 日期欄被搬走了：照欄名再找一次，才知道最後一列在哪
  const last = (d?.values || []).length, first = Math.max(2, last - OLD_ROWS + 1);
  if (at < 0 || last < 2) return { head, first, old: [] };
  const [v] = await get([`A${first}:${letter(head.length - 1)}${last}`]); return { head, first, old: v?.values || [] };
}
function sheetBackend() { // 不對外匯出：別的檔拿不到直接寫試算表的方法
  const heads = new Map();
  const get = async L => (await call(`${API}/values:batchGet?${ranges(L)}`)).valueRanges || [], clean = v => (v?.values?.[0] || []).map(h => String(h).trim());
  return {
    watchOld: readOldBook,
    async read(tables) {
      const r = await call(`${API}/values:batchGet?${ranges(tables.map(t => `'${t}'`))}`), out = {};
      tables.forEach((t, i) => {
        const [h = [], ...rows] = r.valueRanges?.[i]?.values || [], head = h.map(x => String(x).trim()); heads.set(t, head);
        out[t] = rows.map(v => Object.fromEntries(head.map((k, j) => [k, v[j] ?? '']).filter(x => x[0])));
      });
      return out;
    },
    async ids(t) {
      // 欄名每次都重讀（和編號同一個請求）：有人剛改過欄名或搬過欄位，也會寫進對的欄
      let c = letter(Math.max(0, (heads.get(t) || []).indexOf('id'))), [h, v] = await get([`'${t}'!1:1`, `'${t}'!${c}:${c}`]);
      const head = clean(h), at = head.indexOf('id'); heads.set(t, head);
      if (at < 0) { const e = new StoreError(`分頁 ${t} 沒有 id 欄`, 'sheet'); e.status = 400; throw e; }
      if (letter(at) !== c) { c = letter(at); [v] = await get([`'${t}'!${c}:${c}`]); }
      return new Set((v?.values || []).map(x => String(x[0] ?? '')));
    },
    async append(t, rows) { // 一定先叫過 ids，欄名是剛讀的
      const head = heads.get(t) || [], lost = [...new Set(rows.flatMap(r => Object.keys(r).filter(k => r[k] !== '' && !head.includes(k))))];
      if (lost.length) { const e = new StoreError(`分頁 ${t} 少了欄位 ${lost.join('、')}`, 'sheet'); e.status = 400; throw e; }
      const values = rows.map(r => head.map(k => r[k] ?? ''));
      await call(`${API}/values/${encodeURIComponent(`'${t}'!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ majorDimension: 'ROWS', values }) });
    },
  };
}

// ---------- 連線：權限只要 drive.file（只碰得到使用者選過的檔） ----------
export const scopes = SCOPE;
export const openStore = () => makeStore({ backend: sheetBackend(), storage: window.localStorage, space: LIFE_SHEET_ID });
/** 登入的是哪個帳號（用同一個 drive.file 權限問得到），只拿來記在這台、下次不用再選 */
export async function account() {
  try { return String((await googleFetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', SCOPE))?.user?.emailAddress || ''); } catch { return ''; }
}
/** 讀不讀得到「生活數據」。false＝這個帳號還沒選過，要叫 pickSource */
export async function canOpen() {
  try { await call(`${API}?fields=spreadsheetId`); return true; }
  catch (e) { if (kindOf(e) === 'access') return false; throw e; }
}
/**
 * 開檔案選擇器選一次「生活數據」（要在點擊裡呼叫）。選擇器的金鑰與專案編號在設定試算表 meta，
 * 所以只有這一次多要「試算表唯讀」；選過以後登入只要 drive.file。回傳有沒有選到。
 */
export const pickSource = () => pickOne(LIFE_SHEET_ID, '選取「生活數據」');
/** 選一次手錶的舊表。選過以後，每次打開頁面只用 drive.file 讀它 */
export const pickWatch = () => pickOne(WATCH_SHEET_ID, '選取手錶數據的舊表');
async function pickOne(id, title) {
  await signIn([SHEETS_READONLY, ...SCOPE], { includeGrantedScopes: false });
  const { meta } = await loadSettings([], STAR_SETTINGS_SHEET_ID);
  const r = await pickFiles({ fileIds: [id], apiKey: meta.picker_api_key, appId: meta.picker_app_id, title, mimeTypes: ['application/vnd.google-apps.spreadsheet'] });
  return r.action === 'picked' && r.docs.some(d => d.id === id);
}
