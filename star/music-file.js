// 星星駕駛艙 v12.4.1 自己的等待音樂：存在 Google 雲端硬碟「應用程式資料」區（drive.appdata；只有這個帳號、這個網站讀得到，
// 不會出現在雲端硬碟清單，也不在公開的 repo 裡）。大人頁上傳／移除；平板登入後下載一次、在記憶體裡播。沒有檔就播合成版。
// v12.8.0：第二首（某些步驟計時時放，設定 steps 的 music 欄填 2）另存一個檔 music2.audio，用 makeMusicFile(...).song2 操作；沒有檔就播合成的第二首。
// v12.12.0：每組（等待音樂、第二首）改成歌單，最多 MAX_TRACKS 首。新加的歌一首一個檔，檔名 music-list.audio／music2-list.audio（同名多檔），
//   舊的 music.audio／music2.audio（舊版頁面上傳的那一個）照樣讀，算成那一組的第一首；舊版頁面只看舊檔名，不受影響。
//   tracks() 列清單、addTrack(file) 加一首、removeTrack(id) 刪一首、trackUrl(id) 平板下載一首成 blob: 網址（平板一次只抓一首）。
// 6-4 帳號與同步：設定試算表 meta 有 music_ids／music2_ids（「,」分隔的檔案 id）時，每組改用那幾個固定的檔當歌單的「格子」：
//   每格是雲端硬碟裡一個普通檔（建立者的資料夾，範圍 drive.file）；加一首＝把音樂蓋進第一個空格，刪一首＝把那格內容清空（0 位元組）。
//   檔案的 mimeType 固定 application/octet-stream（檔案選擇器只要認一種），真正的音樂格式記在 appProperties.type，下載時照它還原。
//   格數＝id 個數（最多 MAX_TRACKS）。沒填就照舊用應用程式資料區（同 v12.14.1）。介面不變：deps 多收 ids（這一組的格子）與 ids2（第二首那組）。
// v12.25.0 主題曲：駕駛艙三個地方（c 走上山、a 山上的天文台、b 平穩航行）各一首，放在同一批格子裡，用 appProperties.place 認。
//   有 place 的不算進歌單（tracks 不列）；placed() 列出來、setPlace(地方, 檔) 找空格放進去再清掉舊的、clearPlace(地方) 拿掉、placeUrl(id) 平板下載。
// v12.27.0 步驟專用音樂也放同一批格子：place＝'s|M或N|步驟名稱'，一步一首，用法同主題曲（格子要有空的；滿了就在設定表 meta music2_ids 多填檔案 id，每組最多 10 個）。
// v12.28.0 步驟的歌單：同一個 place 可以放好幾格，最多 STEP_MAX 首；placed() 的步驟那幾項改回清單（照上傳先後），舊的那一首就是清單第一首。
//   addSong(place, 檔) 找空格放一首、removeSong(id) 拿掉一首、free() 上次讀到時還有幾個空格。排的順序不在這裡（live.json bgm，見 engine.js songList）。
//   檔名記進 appProperties 前照位元組數截短（雲端硬碟一個屬性連名稱最多 124 位元組，中文長檔名原本會整個傳不上去）。
import { APPDATA_SCOPE, FILE_SCOPE } from './sync.js';

export const MUSIC_NAME = 'music.audio';
export const MUSIC2_NAME = 'music2.audio';
export const MUSIC_MAX_BYTES = 30 * 1024 * 1024;
export const MAX_TRACKS = 10, STEP_MAX = 5;
const LIST_NAMES = { [MUSIC_NAME]: 'music-list.audio', [MUSIC2_NAME]: 'music2-list.audio' };
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const enc = encodeURIComponent;

/** @param {{googleFetch:Function, getToken:Function, ids?:string[], ids2?:string[]}} deps  @param {string} [name] 檔名，預設 music.audio */
export function makeMusicFile(deps, name) {
  if (deps && Array.isArray(deps.ids) && deps.ids.length) return makeSlots(deps, name);
  const gf = deps.googleFetch, S = [APPDATA_SCOPE], NAME = name || MUSIC_NAME, LIST = LIST_NAMES[NAME] || NAME.replace(/\.audio$/, '') + '-list.audio';
  async function list(nm) {
    const q = `name='${nm || NAME}'`;
    const r = await gf(`${DRIVE}?spaces=appDataFolder&q=${enc(q)}&orderBy=modifiedTime desc&fields=${enc('files(id,size,modifiedTime,createdTime,mimeType,appProperties)')}&pageSize=${nm ? 30 : 10}`, S);
    return r.files || [];
  }
  const one = (f, legacy) => ({ id: f.id, size: +f.size || 0, modifiedTime: f.modifiedTime || '', createdTime: f.createdTime || '', mimeType: f.mimeType || '', orig: (f.appProperties && f.appProperties.orig) || '', legacy: !!legacy });
  /** v12.12.0 歌單：舊檔（有的話）排第一，其他照上傳先後 */
  async function tracks() {
    const old = (await list())[0], add = (await list(LIST)).map(f => one(f, false));
    add.sort((a, b) => String(a.createdTime || a.modifiedTime).localeCompare(String(b.createdTime || b.modifiedTime)));
    return (old ? [one(old, true)] : []).concat(add);
  }
  function check(file) {
    if (!file) throw new Error('沒有選檔案');
    if (!/^audio\//.test(file.type || '') && !/\.(mp3|m4a|aac|ogg|oga|wav)$/i.test(file.name || '')) throw new Error('只能上傳音樂檔（mp3、m4a、ogg、wav）');
    if (file.size > MUSIC_MAX_BYTES) throw new Error('檔案超過 30 MB');
  }
  async function put(file, nm) {
    const token = await deps.getToken(S), type = file.type || 'audio/mpeg';
    const meta = { name: nm, parents: ['appDataFolder'], mimeType: type, appProperties: { orig: String(file.name || '').slice(0, 100) } };
    const r1 = await fetch(`${UPLOAD}?uploadType=resumable&fields=id`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(file.size) }, body: JSON.stringify(meta) });
    const loc = r1.ok ? r1.headers.get('Location') : null;
    if (!loc) throw new Error(`上傳開不了頭（${r1.status}）`);
    const r2 = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': type }, body: file });
    if (!r2.ok) throw new Error(`上傳沒有完成（${r2.status}）`);
  }
  /** v12.12.0 加一首（滿 MAX_TRACKS 首就不收） */
  async function addTrack(file) {
    check(file);
    if ((await tracks()).length >= MAX_TRACKS) throw new Error(`一組最多 ${MAX_TRACKS} 首，先刪一首再加`);
    await put(file, LIST);
    return tracks();
  }
  /** v12.12.0 刪一首（舊檔那一首：同舊版的「移除」，刪掉所有舊檔名的檔） */
  async function removeTrack(id) {
    const old = await list();
    if (old.some(f => f.id === id)) { for (const f of old) await gf(`${DRIVE}/${enc(f.id)}`, S, { method: 'DELETE' }); }
    else await gf(`${DRIVE}/${enc(id)}`, S, { method: 'DELETE' });
    return tracks();
  }
  /** v12.12.0 平板用：下載一首成 blob: 網址 */
  async function trackUrl(id) {
    const token = await deps.getToken(S);
    const r = await fetch(`${DRIVE}/${enc(id)}?alt=media`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`下載音樂失敗（${r.status}）`);
    return URL.createObjectURL(await r.blob());
  }
  /** 目前的檔：{id, size, modifiedTime, mimeType, orig} 或 null */
  async function info() {
    const f = (await list())[0];
    return f ? { id: f.id, size: +f.size || 0, modifiedTime: f.modifiedTime || '', mimeType: f.mimeType || '', orig: (f.appProperties && f.appProperties.orig) || '' } : null;
  }
  /** 上傳（可續傳上傳，大檔也行）；成功後才刪掉舊的，失敗時舊檔還在 */
  async function upload(file) {
    check(file);
    const old = await list();
    await put(file, NAME);
    for (const f of old) { try { await gf(`${DRIVE}/${enc(f.id)}`, S, { method: 'DELETE' }); } catch (e) { /* 舊檔刪不掉不影響：讀的時候取最新的 */ } }
    return info();
  }
  /** 移除：平板改回合成版 */
  async function remove() { for (const f of await list()) await gf(`${DRIVE}/${enc(f.id)}`, S, { method: 'DELETE' }); }
  /** 平板用：下載成 blob: 網址；沒有檔回 null */
  async function loadUrl() {
    const f = await info(); if (!f) return null;
    const token = await deps.getToken(S);
    const r = await fetch(`${DRIVE}/${enc(f.id)}?alt=media`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`下載等待音樂失敗（${r.status}）`);
    return URL.createObjectURL(await r.blob());
  }
  const api = { name: NAME, listName: LIST, info, upload, remove, loadUrl, tracks, addTrack, removeTrack, trackUrl, maxTracks: MAX_TRACKS };
  if (NAME === MUSIC_NAME) api.song2 = makeMusicFile(deps, MUSIC2_NAME);
  return api;
}

/** v12.25.0 駕駛艙的三個主題；週次的算法與順序要跟 ../cockpit/scene.js 的 BASE、ORDER 一樣（tests/checks/static.mjs 會比對） */
export const PLACE_BASE = '2026-12-28', PLACE_ORDER = ['c', 'a', 'b'];
export const PLACES = Object.freeze([['c', '走上山'], ['a', '山上的天文台'], ['b', '平穩航行']]);
export function placeOf(date) { const n = Math.floor((Date.parse(date + 'T00:00:00Z') - Date.parse(PLACE_BASE + 'T00:00:00Z')) / 864e5 / 7); return PLACE_ORDER[((n % 3) + 3) % 3]; }

export const SLOT_MIME = 'application/octet-stream';
function clip(s, max) { const e = new TextEncoder(); let n = 0, out = ''; for (const c of String(s || '')) { n += e.encode(c).length; if (n > max) break; out += c; } return out; }
/** 6-4 固定格子的歌單（見檔頭）。介面同上。 */
function makeSlots(deps, name) {
  const gf = deps.googleFetch, S = [FILE_SCOPE], NAME = name || MUSIC_NAME, IDS = deps.ids.map(String).slice(0, MAX_TRACKS);
  const types = {};
  async function slot(id) {
    try { return await gf(`${DRIVE}/${enc(id)}?fields=${enc('id,size,modifiedTime,createdTime,mimeType,appProperties')}`, S); }
    catch (e) { if (e && (e.status === 404 || e.status === 403)) return null; throw e; }
  }
  /** 全部格子：[{id, file|null}]；一格都讀不到丟出 file_not_granted */
  async function slots() {
    const out = [];
    for (const id of IDS) out.push({ id, file: await slot(id) });
    if (!out.some(x => x.file)) { const e = new Error('這個帳號還不能使用音樂檔：請先到設定頁選檔'); e.name = 'FileAccessError'; e.code = 'file_not_granted'; throw e; }
    return out;
  }
  const full = f => !!f && (+f.size || 0) > 0;
  const one = f => { const ap = f.appProperties || {}; types[f.id] = ap.type || ''; return { id: f.id, size: +f.size || 0, modifiedTime: f.modifiedTime || '', createdTime: ap.at || f.createdTime || '', mimeType: ap.type || f.mimeType || '', orig: ap.orig || '', legacy: false }; };
  /** 歌單：有內容的格子，照加入先後（appProperties.at） */
  async function tracks() {
    const t = (await slots()).filter(x => full(x.file) && !(x.file.appProperties || {}).place).map(x => one(x.file));
    t.sort((a, b) => String(a.createdTime).localeCompare(String(b.createdTime)));
    return t;
  }
  function check(file) {
    if (!file) throw new Error('沒有選檔案');
    if (!/^audio\//.test(file.type || '') && !/\.(mp3|m4a|aac|ogg|oga|wav)$/i.test(file.name || '')) throw new Error('只能上傳音樂檔（mp3、m4a、ogg、wav）');
    if (file.size > MUSIC_MAX_BYTES) throw new Error('檔案超過 30 MB');
  }
  /** v12.24.0 音效用：原始內容（場景自己解碼；不走 blob: 網址） */
  async function trackBytes(id) {
    const token = await deps.getToken(S);
    const r = await fetch(`${DRIVE}/${enc(id)}?alt=media`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`下載音效失敗（${r.status}）`);
    return r.arrayBuffer();
  }
  /** 把音樂蓋進一格（可續傳上傳；內容與 appProperties 一起換） */
  async function put(id, file, place) {
    const token = await deps.getToken(S), type = file.type || 'audio/mpeg';
    const meta = { mimeType: SLOT_MIME, appProperties: { orig: clip(file.name, 110), type, at: new Date().toISOString(), place: place || null } };
    const r1 = await fetch(`${UPLOAD}/${enc(id)}?uploadType=resumable&fields=id`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': SLOT_MIME, 'X-Upload-Content-Length': String(file.size) }, body: JSON.stringify(meta) });
    const loc = r1.ok ? r1.headers.get('Location') : null;
    if (!loc) throw new Error(`上傳開不了頭（${r1.status}）`);
    const r2 = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': SLOT_MIME }, body: file });
    if (!r2.ok) throw new Error(`上傳沒有完成（${r2.status}）`);
  }
  /** 清空一格（內容 0 位元組、appProperties 清掉） */
  async function clear(id) {
    const b = 'star' + Math.random().toString(36).slice(2);
    const meta = { mimeType: SLOT_MIME, appProperties: { orig: null, type: null, at: null, place: null } };
    const payload = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${SLOT_MIME}\r\n\r\n\r\n--${b}--`;
    await gf(`${UPLOAD}/${enc(id)}?uploadType=multipart&fields=id`, S, { method: 'PATCH', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: payload });
    delete types[id];
  }
  async function addTrack(file) {
    check(file);
    const free = (await slots()).find(x => x.file && !full(x.file));
    if (!free) throw new Error('沒有空的位置了，先刪一首再加');
    await put(free.id, file);
    return tracks();
  }
  async function removeTrack(id) {
    if (IDS.indexOf(String(id)) < 0) throw new Error('這一首不在歌單裡，請重新整理');
    await clear(String(id));
    return tracks();
  }
  async function trackUrl(id) {
    const token = await deps.getToken(S);
    const r = await fetch(`${DRIVE}/${enc(id)}?alt=media`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`下載音樂失敗（${r.status}）`);
    const b = await r.blob(), t = types[id];
    return URL.createObjectURL(t ? new Blob([b], { type: t }) : b);
  }
  async function info() { const t = (await tracks())[0]; return t ? { id: t.id, size: t.size, modifiedTime: t.modifiedTime, mimeType: t.mimeType, orig: t.orig } : null; }
  /** 舊介面「換一首」：全部清空後放進第一格 */
  async function upload(file) { check(file); await remove(); await put(IDS[0], file); return info(); }
  async function remove() { for (const x of await slots()) if (full(x.file)) await clear(x.id); }
  async function loadUrl() { const f = await info(); return f ? trackUrl(f.id) : null; }
  const api = { name: NAME, listName: NAME, info, upload, remove, loadUrl, tracks, addTrack, removeTrack, trackUrl, trackBytes, maxTracks: IDS.length, mode: 'file', ids: IDS.slice() };
  api._slot = { list: slots, free: x => x.file && !full(x.file), full: x => full(x.file), put, clear, one, check };
  if (NAME === MUSIC_NAME) {
    const d2 = Object.assign({}, deps, { ids: deps.ids2 || [] });
    api.song2 = makeMusicFile(d2, MUSIC2_NAME);
    /* v12.25.0 主題曲：兩組格子一起看，先用第二組的空格 */
    const G = [api.song2, api].filter(o => o && o._slot), own = {};
    let empty = null; const isStep = p => String(p).startsWith('s|');
    const every = async () => { const r = await Promise.all(G.map(o => o._slot.list().catch(e => { if (e && e.code === 'file_not_granted') return []; throw e; }))); const L = r.flatMap((l, i) => l.map(x => Object.assign({ g: G[i] }, x))); empty = L.filter(x => x.g._slot.free(x)).length; return L; };
    const placeOf = x => (x.g._slot.full(x) && (x.file.appProperties || {}).place) || '';
    api.placed = async () => { const o = {}; (await every()).filter(placeOf).forEach(x => { const t = Object.assign(x.g._slot.one(x.file), { place: placeOf(x) }), c = o[t.place]; own[t.id] = x.g; if (isStep(t.place)) (c || (o[t.place] = [])).push(t); else if (!c || String(t.createdTime) > String(c.createdTime)) o[t.place] = t; }); Object.keys(o).filter(isStep).forEach(p => o[p].sort((a, b) => String(a.createdTime).localeCompare(String(b.createdTime)))); return o; };
    api.free = () => empty;
    api.addSong = async (place, file) => {
      api._slot.check(file);
      const all = await every(), n = all.filter(x => placeOf(x) === place).length, free = all.find(x => x.g._slot.free(x));
      if (n >= STEP_MAX) throw new Error(`一個步驟最多 ${STEP_MAX} 首`);
      if (!free) { const e = new Error('音樂格子滿了'); e.code = 'no_slot'; throw e; }
      await free.g._slot.put(free.id, file, place);
      return api.placed();
    };
    api.removeSong = async id => { const x = (await every()).find(y => y.id === String(id) && isStep(placeOf(y))); if (x) await x.g._slot.clear(x.id); return api.placed(); };
    api.setPlace = async (place, file) => {
      api._slot.check(file);
      const all = await every(), old = all.filter(x => placeOf(x) === place), free = all.find(x => x.g._slot.free(x));
      if (!free) throw new Error('沒有空的位置了，先拿掉一首或到歌單刪一首再換');
      await free.g._slot.put(free.id, file, place);
      for (const x of old) { try { await x.g._slot.clear(x.id); } catch (e) { console.warn('舊的那首還沒清掉，下次換歌時再清', e); } } /* placed() 取最新的，舊的留著不影響 */
      return api.placed();
    };
    api.clearPlace = async place => { for (const x of (await every()).filter(y => placeOf(y) === place)) await x.g._slot.clear(x.id); return api.placed(); };
    api.placeUrl = id => (own[id] || api).trackUrl(id);
  }
  return api;
}

/** v12.24.0 駕駛艙音效：meta sfx_ids 的十個格子，順序固定（第 1 格就是第 1 個音）。沒放檔的格子，駕駛艙播程式合成的音。 */
export const SFX = Object.freeze([['step-c', '走上山 做完一步'], ['step-a', '天文台 做完一步'], ['step-b', '平穩航行 做完一步'], ['end-cM', '走上山 早上做完'], ['end-cN', '走上山 晚上做完'],
  ['end-aM', '天文台 早上做完'], ['end-aN', '天文台 晚上做完'], ['end-bM', '平穩航行 早上做完'], ['end-bN', '平穩航行 晚上做完'], ['bright', '每一步的亮音']]);
export function makeSfx(deps) {
  const ids = (deps.ids || []).slice(0, SFX.length); if (!ids.length) return null;
  const one = ids.map(id => makeSlots(Object.assign({}, deps, { ids: [id], ids2: undefined }), 'sfx.audio')), at = k => one[SFX.findIndex(x => x[0] === k)];
  return {
    keys: SFX.slice(0, ids.length).map(x => x[0]), names: SFX.slice(0, ids.length).map(x => x[1]),
    /** 每一格現在的檔（沒放＝null） */
    list: () => Promise.all(one.map(o => o.info())),
    put: (i, file) => one[i].upload(file), clear: i => one[i].remove(),
    /** 檔名開頭的號碼 1–10 對到哪一格；認不出來回 -1 */
    slotOf: name => { const m = /^\s*0?(\d{1,2})(?!\d)/.exec(String(name || '')), i = m ? +m[1] - 1 : -1; return i >= 0 && i < ids.length ? i : -1; },
    async load(k) { const o = at(k), f = o ? await o.info() : null; return f ? o.trackBytes(f.id) : null; },
  };
}
