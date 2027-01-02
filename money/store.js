// 投資模擬的資料：設定表（rules、moves、meta）與兩張資料表。小孩頁與星星管理室「理財儲蓄」分頁共用。
// v1.4.0：改存在兩張 Google 試算表，用「可寫試算表」的權限（同會議頁），只要那張表有分享給這個帳號就能用，不必在檔案選擇器選檔。
//   大人的表（meta live_sheet）只有大人寫：data 分頁＝{v, run:{id,seed,startYmd,need,home,give,invest,want}, weeks:{'週六日期':{c:{50,10,5,1}, ok:大人跟他清點好了}|{skip:true}}, ends:{'週六日期':{sig:按「結束」時的買賣}}, spends:[{id,bucket,amount,what,icon,by,at,off:刪掉的時間}], adjusts:[{id,bucket,to,at,by}], music:{off,quiet,n,rev,where}}；m1～m6 分頁＝背景音樂，一頁一首
//   孩子的表（meta kid_sheet）只有小孩頁寫：data 分頁＝{v, state:<engine.js 的狀態>}
// data 分頁的 A 欄：A1＝「v1 字數 段數」，A2 起＝JSON 切段（每段前面加 ~）。一次寫整欄，讀到的字數或段數不合就當沒讀到（丟錯），不會拿半份去用。
// 兩邊各寫各的，不會互相蓋掉。權杖由 shared/auth.js 管，這裡不碰。
import { MONEY_SETTINGS_SHEET_ID } from '../shared/config.js';
import { loadSettings, SettingsError, SHEETS_RW } from '../shared/settings.js';
import { getToken, getState } from '../shared/auth.js';

export const VERSION = '2.5.0';
export const RULEBOOK = '0.9.8'; // 這版程式照規則書的哪一版做；設定表 meta rulebook_version 不同時管理室會提醒
export const SCOPE = SHEETS_RW;
const API = 'https://sheets.googleapis.com/v4/spreadsheets', enc = encodeURIComponent;
const PART = 45000, ROWS = 50;

/** 這次登入有沒有拿到寫試算表的權限；沒有就要在使用者按下的時候呼叫 connect() */
export const connected = () => getState().scopes.indexOf(SCOPE) >= 0;
export const connect = () => getToken([SCOPE]);

/** 讀設定表並套進規則引擎。規則寫錯會丟 RulesError（訊息列出哪幾格）。 */
export async function loadMoney(Engine) {
  const raw = await loadSettings(['rules', 'moves'], MONEY_SETTINGS_SHEET_ID, SCOPE);
  const kv = {}; raw.rules.forEach(r => { if (r.key) kv[r.key] = r.value; });
  Engine.setRules(kv, raw.moves);
  const g = k => String(raw.meta[k] || '').trim(), ids = { live: g('live_sheet'), kid: g('kid_sheet') };
  if (!ids.live || !ids.kid) throw new SettingsError('投資模擬設定表的 meta 分頁少了 live_sheet 或 kid_sheet。');
  return { ids, rulebook: g('rulebook_version'), start: g('start_default') };
}

/* ---------- JSON 切段 ---------- */
export function pack(obj) {
  // 全部寫成 ASCII（中文與表情符號寫成 \uXXXX），切段時才不會把一個字切成兩半
  const s = JSON.stringify(obj).replace(/[\u007f-\uffff]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4)), rows = [];
  for (let i = 0; i < s.length; i += PART) rows.push('~' + s.slice(i, i + PART));
  if (rows.length > ROWS - 1) throw new Error('資料太大，存不下');
  const out = [`v1 ${s.length} ${rows.length}`].concat(rows); while (out.length < ROWS) out.push('');
  return out.map(x => [x]);
}
export function unpack(values) {
  const v = (values || []).map(r => String((r && r[0]) == null ? '' : r[0])), m = /^v1 (\d+) (\d+)$/.exec(v[0] || '');
  if (!m) { if (v.every(x => !x)) return {}; throw new Error('資料表的格式不對，先不動它'); }
  const p = v.slice(1, 1 + +m[2]), s = p.map(x => x.slice(1)).join('');
  if (p.length !== +m[2] || s.length !== +m[1] || p.some(x => x[0] !== '~')) throw new Error('資料表沒有讀完整，再試一次');
  return JSON.parse(s);
}
const jsonInit = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
export async function readJson(googleFetch, id) {
  const r = await googleFetch(`${API}/${enc(id)}/values/${enc('data!A1:A' + ROWS)}?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`, [SCOPE], { cache: 'no-store' });
  return unpack(r.values);
}
export async function writeJson(googleFetch, id, obj) {
  const rg = 'data!A1:A' + ROWS;
  await googleFetch(`${API}/${enc(id)}/values/${enc(rg)}?valueInputOption=RAW`, [SCOPE], jsonInit('PUT', { range: rg, majorDimension: 'ROWS', values: pack(obj) }));
}

/* ---------- 背景音樂：大人的表 m1～m6 分頁，一頁一首。A1＝這首的說明（最後才寫，沒寫就算沒有這首），A2 起＝音樂檔（base64 切段） ---------- */
const TABS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'], MROWS = 400, BATCH = 30, TAKE = 60;
export const SONG_MAX = 8 * 1024 * 1024;
const b64 = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('這個檔讀不出來')); r.readAsDataURL(file); });
export function musicBox(googleFetch, id) {
  const val = rg => `${API}/${enc(id)}/values/${enc(rg)}`, put = (rg, values) => googleFetch(`${val(rg)}?valueInputOption=RAW`, [SCOPE], jsonInit('PUT', { range: rg, majorDimension: 'ROWS', values }));
  const clear = rg => googleFetch(`${val(rg)}:clear`, [SCOPE], jsonInit('POST', {})), parts = {};
  async function tracks() {
    const r = await googleFetch(`${API}/${enc(id)}/values:batchGet?${TABS.map(t => 'ranges=' + enc(t + '!A1')).join('&')}&valueRenderOption=UNFORMATTED_VALUE`, [SCOPE], { cache: 'no-store' }), out = [];
    (r.valueRanges || []).forEach((x, i) => { let m = null; try { m = JSON.parse(x.values[0][0]); } catch (e) { return; } if (!m || !m.n) return; parts[TABS[i]] = m; out.push({ id: TABS[i], orig: String(m.name || ''), size: +m.size || 0, modifiedTime: String(m.at || ''), mimeType: String(m.type || '') }); });
    return out.sort((a, b) => a.modifiedTime.localeCompare(b.modifiedTime));
  }
  async function addTrack(file, onStep) {
    if (!/^audio\//.test(file.type || '') && !/\.(mp3|m4a|aac|ogg|oga|wav)$/i.test(file.name || '')) throw new Error('只能上傳音樂檔（mp3、m4a、ogg、wav）');
    if (file.size > SONG_MAX) throw new Error('要 8 MB 以內，太大的請先轉成 mp3');
    const used = (await tracks()).map(t => t.id), tab = TABS.find(t => used.indexOf(t) < 0); if (!tab) throw new Error(`最多 ${TABS.length} 首，先刪一首再加`);
    const s = await b64(file), rows = []; for (let i = 0; i < s.length; i += PART) rows.push(['~' + s.slice(i, i + PART)]);
    if (!rows.length) throw new Error('這個檔是空的');
    await clear(`${tab}!A1:A${MROWS}`);
    for (let i = 0; i < rows.length; i += BATCH) { const g = rows.slice(i, i + BATCH); await put(`${tab}!A${i + 2}:A${i + 1 + g.length}`, g); if (onStep) onStep(Math.min(99, Math.round((i + g.length) / rows.length * 100))); }
    await put(`${tab}!A1`, [[JSON.stringify({ name: String(file.name || '').slice(0, 100), type: file.type || 'audio/mpeg', size: file.size, at: new Date().toISOString(), n: rows.length, len: s.length })]]);
    return tracks();
  }
  async function removeTrack(tab) { if (TABS.indexOf(tab) < 0) throw new Error('沒有這一首'); await clear(`${tab}!A1:A${MROWS}`); return tracks(); }
  /** 整首讀回來。一次讀 TAKE 段，平板比較不會卡；每一段的字數都是 4 的倍數，可以各自解開再接起來 */
  async function trackBlob(tab) {
    const m = parts[tab], out = []; let len = 0; if (!m) throw new Error('沒有這一首');
    for (let a = 2; a <= m.n + 1; a += TAKE) {
      const r = await googleFetch(`${val(`${tab}!A${a}:A${Math.min(m.n + 1, a + TAKE - 1)}`)}?majorDimension=COLUMNS&valueRenderOption=UNFORMATTED_VALUE`, [SCOPE]);
      ((r.values || [[]])[0] || []).forEach(x => { const s = String(x).slice(1), bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); out.push(u); len += s.length; });
    }
    if (len !== m.len) throw new Error('這首沒有讀完整');
    return new Blob(out, { type: m.type || 'audio/mpeg' });
  }
  return { tracks, addTrack, removeTrack, trackBlob, max: TABS.length };
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
