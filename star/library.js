// 兌換庫：頁面自己建立的試算表「星星管理室｜兌換庫」（drive.file 範圍：只看得到本網站建立的檔案）。
// 設定試算表的 library 分頁只當「種子」：兌換庫還沒建立時顯示種子並提供「建立兌換庫」鈕（只在使用者按下時才建立，絕不自動建）；
// 建立之後一律只讀寫兌換庫。app.js 只透過這裡的介面讀寫，之後要換存放位置只改這個檔。
// 欄位：id, tier, name, detail, who, screen, on_shelf, status, added_at, updated_at
//   id：種子＝tier-no（例 home-3）；新增＝tier-<時間戳 36 進位>；status：空（庫存）、已兌換、刪除；on_shelf、screen：是／空
// v12.18.0（選填欄）：J 欄右邊（K 欄起）可以加表頭 icon（一個表情符號，駕駛艙目標圓窗用）、zhuyin（名稱的注音，一字一音節、空白分隔）；
//   照表頭名稱找欄；沒有這兩欄就照舊。v12.25.0 起管理端可以編輯：這兩格有改才寫，其他欄不動。

export const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const LIB_TITLE = '星星管理室｜兌換庫';
export const LIB_TAB = 'library';
export const COLS = ['id', 'tier', 'name', 'detail', 'who', 'screen', 'on_shelf', 'status', 'added_at', 'updated_at'];
export const STATUS = { stock: '', redeemed: '已兌換', deleted: '刪除' };
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const ABOUT = 'https://www.googleapis.com/drive/v3/about?fields=' + encodeURIComponent('user(emailAddress)');
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const enc = encodeURIComponent;
const LAST_COL = String.fromCharCode(64 + COLS.length); // J

/** 台北時間到分：2026-12-13T15:30+08:00 */
export function taipeiMinute(ms) {
  const p = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(ms == null ? Date.now() : ms)).forEach(x => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}+08:00`;
}
const yes = v => /^(是|true|yes|1|v|✓)$/i.test(String(v ?? '').trim());

export function itemToRow(it) {
  return [it.id, it.tier, it.name, it.detail || '', it.who || '', it.screen ? '是' : '', it.onShelf ? '是' : '', it.status || '', it.addedAt || '', it.updatedAt || ''];
}
export function rowToItem(r, ext) {
  const g = i => String((r || [])[i] ?? '').trim();
  const it = { id: g(0), tier: g(1), name: g(2), detail: g(3), who: g(4), screen: yes(g(5)), onShelf: yes(g(6)), status: g(7), addedAt: g(8), updatedAt: g(9) };
  if (ext) { if (ext.icon >= 0) it.icon = g(ext.icon); if (ext.zhuyin >= 0) it.zhuyin = g(ext.zhuyin).replace(/\s+/g, ' '); }
  return it;
}
/** v12.18.0 表頭 → 選填欄的位置（只認 J 欄右邊的 icon、zhuyin） */
export function extCols(head) {
  const h = (head || []).map(x => String(x ?? '').trim().toLowerCase()), at = k => { const i = h.indexOf(k); return i >= COLS.length ? i : -1; };
  return { icon: at('icon'), zhuyin: at('zhuyin') };
}
/** 種子（設定試算表 library 分頁，已由 settings-map 整理）→ 兌換庫項目 */
export function seedItems(seed, at) {
  return (seed || []).map(s => ({ id: s.id, tier: s.tier, name: s.name, detail: s.detail || '', who: s.who || '', screen: !!s.screen, onShelf: !!s.onShelf, status: s.status || '', addedAt: at, updatedAt: at, icon: s.icon || '', zhuyin: s.zhuyin || '' }));
}
export function newId(tier, ms) { return tier + '-' + (ms == null ? Date.now() : ms).toString(36); }

export class LibraryError extends Error { constructor(m) { super(m); this.name = 'LibraryError'; } }

/**
 * @param {{googleFetch:Function, seed:object[], owner?:string, now?:Function, fileId?:string}} deps  owner＝設定試算表 library_owner（只有這個帳號能建立兌換庫）
 *   fileId（6-4，meta library_id）：兌換庫試算表的 id；有給就直接用這份（別的大人帳號選過檔就讀得到），不再照檔名找；沒給同 v12.14.1
 */
export function makeLibrary(deps) {
  const gf = deps.googleFetch, now = deps.now || (() => Date.now());
  const S = [DRIVE_FILE_SCOPE];
  const state = { loaded: false, exists: false, fileId: null, items: [], warn: '', seedCount: (deps.seed || []).length, source: 'seed', email: '' };
  /** 登入帳號的 email（Drive about.get；drive.appdata／drive.file 範圍就能讀，不另要權限）。 */
  async function whoAmI() { const r = await gf(ABOUT, S); state.email = String((r.user && r.user.emailAddress) || ''); return state.email; }
  const isOwner = () => !!deps.owner && state.email.toLowerCase() === String(deps.owner).toLowerCase();
  const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  async function find() {
    if (deps.fileId) return { file: { id: String(deps.fileId) }, count: 1 };
    const q = `name='${LIB_TITLE}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
    const r = await gf(`${DRIVE}?q=${enc(q)}&fields=${enc('files(id,name,createdTime)')}&orderBy=createdTime&pageSize=20`, S);
    const files = (r.files || []).slice().sort((a, b) => String(a.createdTime).localeCompare(String(b.createdTime)));
    return { file: files[0] || null, count: files.length };
  }
  async function readRows(id) {
    const r = await gf(`${SHEETS}/${enc(id)}/values/${enc(LIB_TAB + '!A1:Z')}?majorDimension=ROWS`, S); // v12.18.0 讀到 Z：J 欄右邊的選填欄（icon、zhuyin）
    const rows = r.values || [];
    state.ext = extCols(rows[0]);
    return rows.slice(1).filter(x => String((x || [])[0] ?? '').trim());
  }
  async function load() {
    const f = await find();
    state.warn = f.count > 1 ? `雲端硬碟裡有 ${f.count} 份「${LIB_TITLE}」，用最早建立的那份；其餘請到雲端硬碟確認後刪除` : '';
    if (!f.file) {
      try { await whoAmI(); } catch (e) { state.email = ''; }
      Object.assign(state, { loaded: true, exists: false, fileId: null, source: 'seed', items: seedItems(deps.seed, '') });
      return state;
    }
    const rows = await readRows(f.file.id);
    Object.assign(state, { loaded: true, exists: true, fileId: f.file.id, source: 'sheet', items: rows.map(x => rowToItem(x, state.ext)) });
    return state;
  }
  /** 只在使用者按「建立兌換庫」時呼叫：建檔、寫表頭與種子。 */
  async function create() {
    if (!deps.owner) throw new LibraryError('設定試算表沒有 library_owner，不能建立兌換庫');
    await whoAmI();
    if (!isOwner()) throw new LibraryError('兌換庫要由設定試算表指定的帳號建立；這個帳號看不到兌換庫');
    const f = await find();
    if (f.file) throw new LibraryError('兌換庫已經存在，請重新整理');
    const r = await gf(SHEETS, S, json('POST', { properties: { title: LIB_TITLE }, sheets: [{ properties: { title: LIB_TAB } }] }));
    if (!r.spreadsheetId) throw new LibraryError('建立兌換庫失敗：Google 沒有回傳試算表 id');
    const at = taipeiMinute(now());
    const items = seedItems(deps.seed, at);
    const values = [COLS].concat(items.map(itemToRow));
    await gf(`${SHEETS}/${enc(r.spreadsheetId)}/values/${enc(LIB_TAB + '!A1:' + LAST_COL + values.length)}?valueInputOption=RAW`, S, json('PUT', { range: `${LIB_TAB}!A1:${LAST_COL}${values.length}`, majorDimension: 'ROWS', values }));
    Object.assign(state, { loaded: true, exists: true, fileId: r.spreadsheetId, source: 'sheet', items, warn: '' });
    return state;
  }
  function need() { if (!state.exists || !state.fileId) throw new LibraryError('兌換庫還沒建立'); }
  /** v12.25.0 選填欄（icon、zhuyin）有改的那幾格 */
  function extRanges(old, it, rowNo) {
    return ['icon', 'zhuyin'].filter(k => state.ext && state.ext[k] >= 0 && String(it[k] || '') !== String(old[k] || ''))
      .map(k => ({ range: `${LIB_TAB}!${String.fromCharCode(65 + state.ext[k])}${rowNo}`, majorDimension: 'ROWS', values: [[String(it[k] || '')]] }));
  }
  /** 依 id 找列：寫入前重讀整張表，只改這一列，避免蓋掉別處的修改。 */
  async function patchRow(id, fn) {
    need();
    const rows = await readRows(state.fileId);
    const idx = rows.findIndex(x => String(x[0]).trim() === id);
    if (idx < 0) throw new LibraryError(`兌換庫裡找不到 ${id}（可能被別處改過），請重新整理`);
    const fresh = rowToItem(rows[idx], state.ext);
    const next = fn(Object.assign({}, fresh));
    next.updatedAt = taipeiMinute(now());
    const rowNo = idx + 2;
    const range = `${LIB_TAB}!A${rowNo}:${LAST_COL}${rowNo}`;
    const ex = extRanges(fresh, next, rowNo);
    if (ex.length) await gf(`${SHEETS}/${enc(state.fileId)}/values:batchUpdate`, S, json('POST', { valueInputOption: 'RAW', data: [{ range, majorDimension: 'ROWS', values: [itemToRow(next)] }].concat(ex) }));
    else await gf(`${SHEETS}/${enc(state.fileId)}/values/${enc(range)}?valueInputOption=RAW`, S, json('PUT', { range, majorDimension: 'ROWS', values: [itemToRow(next)] }));
    const li = state.items.findIndex(x => x.id === id);
    if (li >= 0) state.items[li] = next; else state.items.push(next);
    return next;
  }
  /** 新增（沒有 id 或 id 不在庫裡）或整筆更新。 */
  async function saveItem(item) {
    need();
    if (!item.name || !String(item.name).trim()) throw new LibraryError('名稱必填');
    if (item.id && state.items.some(x => x.id === item.id)) return patchRow(item.id, cur => Object.assign(cur, item, { id: cur.id }));
    const at = taipeiMinute(now());
    const it = { id: item.id || newId(item.tier, now()), tier: item.tier, name: String(item.name).trim(), detail: item.detail || '', who: item.who || '', screen: !!item.screen, onShelf: !!item.onShelf, status: item.status || '', addedAt: at, updatedAt: at, icon: item.icon || '', zhuyin: item.zhuyin || '' };
    const ar = await gf(`${SHEETS}/${enc(state.fileId)}/values/${enc(LIB_TAB + '!A1:' + LAST_COL)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, S, json('POST', { majorDimension: 'ROWS', values: [itemToRow(it)] }));
    const mr = /![A-Z]+(\d+)/.exec(String((ar && ar.updates && ar.updates.updatedRange) || '')), ex = mr ? extRanges({}, it, +mr[1]) : [];
    state.items.push(it);
    if (ex.length) { try { await gf(`${SHEETS}/${enc(state.fileId)}/values:batchUpdate`, S, json('POST', { valueInputOption: 'RAW', data: ex })); } catch (e) { const er = new LibraryError('項目加進去了，但圖示或注音沒寫成，請打開它再存一次'); er.saved = true; throw er; } }
    return it;
  }
  const setShelf = (id, on) => patchRow(id, it => Object.assign(it, { onShelf: !!on }));
  const markStatus = (id, status) => patchRow(id, it => Object.assign(it, { status: status || '', onShelf: status ? false : it.onShelf }));
  async function markRedeemed(ids) { for (const id of ids || []) await markStatus(id, STATUS.redeemed); }

  return { state, isOwner, whoAmI, load, loadLibrary: load, create, saveItem, setShelf, markStatus, markRedeemed, newId: t => newId(t, now()) };
}
