// 星星駕駛艙 v12.4.1 自己的等待音樂：存在 Google 雲端硬碟「應用程式資料」區（drive.appdata；只有這個帳號、這個網站讀得到，
// 不會出現在雲端硬碟清單，也不在公開的 repo 裡）。大人頁上傳／移除；平板登入後下載一次、在記憶體裡播。沒有檔就播合成版。
// v12.8.0：第二首（某些步驟計時時放，設定 steps 的 music 欄填 2）另存一個檔 music2.audio，用 makeMusicFile(...).song2 操作；沒有檔就播合成的第二首。
// v12.12.0：每組（等待音樂、第二首）改成歌單，最多 MAX_TRACKS 首。新加的歌一首一個檔，檔名 music-list.audio／music2-list.audio（同名多檔），
//   舊的 music.audio／music2.audio（舊版頁面上傳的那一個）照樣讀，算成那一組的第一首；舊版頁面只看舊檔名，不受影響。
//   tracks() 列清單、addTrack(file) 加一首、removeTrack(id) 刪一首、trackUrl(id) 平板下載一首成 blob: 網址（平板一次只抓一首）。
import { APPDATA_SCOPE } from './sync.js';

export const MUSIC_NAME = 'music.audio';
export const MUSIC2_NAME = 'music2.audio';
export const MUSIC_MAX_BYTES = 30 * 1024 * 1024;
export const MAX_TRACKS = 10;
const LIST_NAMES = { [MUSIC_NAME]: 'music-list.audio', [MUSIC2_NAME]: 'music2-list.audio' };
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const enc = encodeURIComponent;

/** @param {{googleFetch:Function, getToken:Function}} deps  @param {string} [name] 檔名，預設 music.audio */
export function makeMusicFile(deps, name) {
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
