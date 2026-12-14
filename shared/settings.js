// 讀「設定試算表」：所有個人設定（日曆 id、名稱等）都在擁有者私人的試算表，登入後才讀。
// 先讀 meta 分頁驗 schema_version，不符就丟出可讀的錯誤，不默默用錯的欄位算。
import { SETTINGS_SHEET_ID, SCHEMA_VERSION } from './config.js';
import { googleFetch } from './auth.js';

export const SHEETS_READONLY = 'https://www.googleapis.com/auth/spreadsheets.readonly';
// 可寫試算表：只有會議頁使用（寫入一律經 meeting/write.js 的單一出口）
export const SHEETS_RW = 'https://www.googleapis.com/auth/spreadsheets';

export class SettingsError extends Error {
  constructor(message) { super(message); this.name = 'SettingsError'; }
}

function batchGetUrl(sheetId, tabs) {
  const q = tabs.map(t => 'ranges=' + encodeURIComponent(`'${t.replace(/'/g, "''")}'`)).join('&');
  return `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values:batchGet?${q}&majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`;
}

/** 第一列當欄名，其餘列轉物件；整列空白略過，欄名前後空白去掉。 */
export function rowsToObjects(values) {
  const rows = values || [];
  if (!rows.length) return [];
  const head = rows[0].map(h => String(h ?? '').trim());
  return rows.slice(1)
    .filter(r => r.some(c => String(c ?? '').trim() !== ''))
    .map(r => Object.fromEntries(head.filter(Boolean).map(h => [h, String(r[head.indexOf(h)] ?? '').trim()])));
}

/** meta 分頁（key,value）轉 { key: value }。 */
export function metaToObject(values) {
  const out = {};
  rowsToObjects(values).forEach(r => { if (r.key) out[r.key] = r.value; });
  return out;
}

/** 試算表的 TRUE/是/1 之類轉布林。 */
export function toBool(v) {
  return /^(true|yes|y|1|是|v|✓)$/i.test(String(v ?? '').trim());
}

/**
 * 讀設定試算表。
 * @param {string[]} tabs 要讀的分頁（meta 一定會先讀）
 * @returns {Promise<{meta:object, schemaVersion:number, [tab]:object[]}>}
 */
// scope：讀設定用的權限；預設唯讀。會議頁的權杖只有 spreadsheets（可寫），傳 SHEETS_RW 才不會為了唯讀範圍再跳授權。
export async function loadSettings(tabs = [], sheetId = SETTINGS_SHEET_ID, scope = SHEETS_READONLY) {
  const metaRes = await googleFetch(batchGetUrl(sheetId, ['meta']), [scope]);
  const meta = metaToObject(metaRes.valueRanges?.[0]?.values);
  const raw = meta.schema_version;
  if (raw === undefined || raw === '') {
    throw new SettingsError('設定試算表的 meta 分頁沒有 schema_version，無法確認欄位格式，先停下來。');
  }
  if (Number(raw) !== SCHEMA_VERSION) {
    throw new SettingsError(`設定試算表 schema_version 是 ${raw}，這版程式只認得 ${SCHEMA_VERSION}。請更新程式或試算表後再試，為避免算錯已停止。`);
  }
  const out = { meta, schemaVersion: Number(raw) };
  const rest = tabs.filter(t => t !== 'meta');
  if (rest.length) {
    const res = await googleFetch(batchGetUrl(sheetId, rest), [scope]);
    rest.forEach((t, i) => { out[t] = rowsToObjects(res.valueRanges?.[i]?.values); });
  }
  return out;
}
