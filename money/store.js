// 投資模擬的資料：設定表（rules、moves、meta）與兩個雲端檔。小孩頁與星星管理室「錢」分頁共用。
// money-live.json 只有大人寫：{v, run:{id,seed,startYmd,need,home,give,invest,want}, weeks:{'週六日期':{c:{50,10,5,1}}|{skip:true}}, adjusts:[{id,bucket,to,at,by}], music:{off,quiet,n,rev,where}}
// money-kid.json 只有小孩頁寫：{v, state:<engine.js 的狀態>}
// 兩邊各寫各的，不會互相蓋掉。範圍 drive.file：每個帳號第一次要在檔案選擇器選過這兩個檔。權杖由 shared/auth.js 管，這裡不碰。
import { MONEY_SETTINGS_SHEET_ID } from '../shared/config.js';
import { loadSettings, SettingsError } from '../shared/settings.js';
import { getToken } from '../shared/auth.js';
import { makeMusicFile } from '../star/music-file.js';

export const VERSION = '1.3.0';
export const RULEBOOK = '0.6'; // 這版程式照規則書的哪一版做；設定表 meta rulebook_version 不同時管理室會提醒
export const FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DRIVE = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const enc = encodeURIComponent;

/** 讀設定表並套進規則引擎。規則寫錯會丟 RulesError（訊息列出哪幾格）。 */
export async function loadMoney(Engine) {
  const raw = await loadSettings(['rules', 'moves'], MONEY_SETTINGS_SHEET_ID);
  const kv = {}; raw.rules.forEach(r => { if (r.key) kv[r.key] = r.value; });
  Engine.setRules(kv, raw.moves);
  const ids = { live: String(raw.meta.live_id || '').trim(), kid: String(raw.meta.kid_id || '').trim(), music: String(raw.meta.music_ids || '').split(',').map(x => x.trim()).filter(Boolean) };
  if (!ids.live || !ids.kid) throw new SettingsError('投資模擬設定表的 meta 分頁少了 live_id 或 kid_id。');
  return { ids, rulebook: String(raw.meta.rulebook_version || '').trim() };
}
export async function readJson(googleFetch, id) {
  const r = await googleFetch(`${DRIVE}/${enc(id)}?alt=media`, [FILE_SCOPE]);
  return r && typeof r === 'object' ? r : {};
}
export async function writeJson(googleFetch, id, obj) {
  await googleFetch(`${UPLOAD}/${enc(id)}?uploadType=media`, [FILE_SCOPE], { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
}
/** 背景音樂的歌單：設定表 music_ids 那幾格（做法同星星駕駛艙的音樂格子）；沒填回 null */
export const musicFile = (googleFetch, ids) => (ids.music.length ? makeMusicFile({ googleFetch, getToken, ids: ids.music, emptyMax: 64 }) : null);
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
