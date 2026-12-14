// 會議頁唯一的試算表寫入出口。
// 會議頁的權杖有「可寫全部試算表」（Google 無法限定單一檔案），所以由程式擋：
// 只有 spreadsheetId 等於設定試算表 urls 分頁 meeting_sheet_id 的寫入才送出，其他一律拒絕並記錯誤。
// 規則：會議頁任何寫入（values.update、values.append、batchUpdate）只准經過本檔的 sheetWrite；
// 提交前檢查：Sheets 的寫入網址（:append、:batchUpdate、values PUT）只准出現在本檔。
// 寫入方式用 USER_ENTERED（照使用者輸入），與 Claude 版連接器相同：頁面程式在文字前加單引號，讓「12/5」這類字存成文字而不是日期
// （依據：試算表裡日期、時刻欄讀回沒有單引號）。
// 加列用 insertDataOption=INSERT_ROWS：Google 從範圍起點找到第一段連續有值的列當表格，遇到整列空白就停；
// 預設的 OVERWRITE 會寫進空白列並蓋掉下面別場的列，INSERT_ROWS 則插入新列、把下面的列往下推，
// 與 Claude 版連接器相同（規格第七節第 30 條、U04 測試副本實測，2026-12-14 第 2 步重做）。
import { googleFetch } from '../shared/auth.js';
import { SHEETS_RW } from '../shared/settings.js?v=0.1.1';

const API = 'https://sheets.googleapis.com/v4/spreadsheets/';
const INPUT = 'USER_ENTERED';
const INSERT = 'INSERT_ROWS';
let allowedId = null;
const errors = [];

export class WriteBlockedError extends Error {
  constructor(message) { super(message); this.name = 'WriteBlockedError'; this.code = 'gh_blocked'; }
}

/** 讀設定後設定寫入對象。同一個 id 再設一次不算錯（重新登入時會再呼叫）；要換成別的 id 一律拒絕。 */
export function setAllowedSheet(id) {
  if (!/^[A-Za-z0-9_-]{20,}$/.test(String(id || ''))) throw new WriteBlockedError('設定試算表 urls 分頁的 meeting_sheet_id 格式不對');
  if (allowedId !== null && allowedId !== String(id)) throw new WriteBlockedError('寫入對象已設定，不可改成別份試算表');
  allowedId = String(id);
}

export function writeErrors() { return errors.slice(); }

/**
 * 唯一寫入出口。
 * @param {'update'|'append'|'batchUpdate'} op
 * @param {string} spreadsheetId
 * @param {object} body  Sheets API 要的 JSON
 * @param {string} [range]  update / append 用的 A1 範圍
 */
export async function sheetWrite(op, spreadsheetId, body, range) {
  if (allowedId === null || spreadsheetId !== allowedId) {
    const e = new WriteBlockedError('擋下寫入：對象不是「會議筆記｜資料」（' + (allowedId === null ? '尚未設定寫入對象' : '試算表 id 不符') + '）');
    errors.push({ at: new Date().toISOString(), op, msg: e.message });
    console.error(e);
    throw e;
  }
  const base = API + encodeURIComponent(spreadsheetId);
  let url, method;
  if (op === 'update') { url = base + '/values/' + encodeURIComponent(range) + '?valueInputOption=' + INPUT; method = 'PUT'; }
  else if (op === 'append') { url = base + '/values/' + encodeURIComponent(range) + ':append?valueInputOption=' + INPUT + '&insertDataOption=' + INSERT; method = 'POST'; }
  else if (op === 'batchUpdate') { url = base + ':batchUpdate'; method = 'POST'; }
  else throw new WriteBlockedError('不認得的寫入種類：' + op);
  return googleFetch(url, [SHEETS_RW], { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}
