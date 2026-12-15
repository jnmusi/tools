// 星星駕駛艙 v12.4.1 自己的等待音樂：存在 Google 雲端硬碟「應用程式資料」區（drive.appdata；只有這個帳號、這個網站讀得到，
// 不會出現在雲端硬碟清單，也不在公開的 repo 裡）。大人頁上傳／移除；平板登入後下載一次、在記憶體裡播。沒有檔就播合成版。
// v12.8.0：第二首（某些步驟計時時放，設定 steps 的 music 欄填 2）另存一個檔 music2.audio，用 makeMusicFile(...).song2 操作；沒有檔就播合成的第二首。
import { APPDATA_SCOPE } from './sync.js';

export const MUSIC_NAME = 'music.audio';
export const MUSIC2_NAME = 'music2.audio';
export const MUSIC_MAX_BYTES = 30 * 1024 * 1024;
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const enc = encodeURIComponent;

/** @param {{googleFetch:Function, getToken:Function}} deps  @param {string} [name] 檔名，預設 music.audio */
export function makeMusicFile(deps, name) {
  const gf = deps.googleFetch, S = [APPDATA_SCOPE], NAME = name || MUSIC_NAME;
  async function list() {
    const q = `name='${NAME}'`;
    const r = await gf(`${DRIVE}?spaces=appDataFolder&q=${enc(q)}&orderBy=modifiedTime desc&fields=${enc('files(id,size,modifiedTime,mimeType,appProperties)')}&pageSize=10`, S);
    return r.files || [];
  }
  /** 目前的檔：{id, size, modifiedTime, mimeType, orig} 或 null */
  async function info() {
    const f = (await list())[0];
    return f ? { id: f.id, size: +f.size || 0, modifiedTime: f.modifiedTime || '', mimeType: f.mimeType || '', orig: (f.appProperties && f.appProperties.orig) || '' } : null;
  }
  /** 上傳（可續傳上傳，大檔也行）；成功後才刪掉舊的，失敗時舊檔還在 */
  async function upload(file) {
    if (!file) throw new Error('沒有選檔案');
    if (!/^audio\//.test(file.type || '') && !/\.(mp3|m4a|aac|ogg|oga|wav)$/i.test(file.name || '')) throw new Error('只能上傳音樂檔（mp3、m4a、ogg、wav）');
    if (file.size > MUSIC_MAX_BYTES) throw new Error('檔案超過 30 MB');
    const old = await list();
    const token = await deps.getToken(S), type = file.type || 'audio/mpeg';
    const meta = { name: NAME, parents: ['appDataFolder'], mimeType: type, appProperties: { orig: String(file.name || '').slice(0, 100) } };
    const r1 = await fetch(`${UPLOAD}?uploadType=resumable&fields=id`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(file.size) }, body: JSON.stringify(meta) });
    const loc = r1.ok ? r1.headers.get('Location') : null;
    if (!loc) throw new Error(`上傳開不了頭（${r1.status}）`);
    const r2 = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': type }, body: file });
    if (!r2.ok) throw new Error(`上傳沒有完成（${r2.status}）`);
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
  const api = { name: NAME, info, upload, remove, loadUrl };
  if (NAME === MUSIC_NAME) api.song2 = makeMusicFile(deps, MUSIC2_NAME);
  return api;
}
