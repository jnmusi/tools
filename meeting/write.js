// 會議頁唯一的試算表寫入出口。
// 會議頁的權杖有「可寫全部試算表」（Google 無法限定單一檔案），所以由程式擋：
// 只有 spreadsheetId 等於設定試算表 urls 分頁 meeting_sheet_id 的寫入才送出，其他一律拒絕並記錯誤。
// 規則：會議頁任何寫入（values.update、values.append、batchUpdate）只准經過本檔的 sheetWrite；
// 提交前檢查：Sheets 的寫入網址（:append、:batchUpdate、values PUT）只准出現在本檔。
import { googleFetch } from '../shared/auth.js';
import { SHEETS_RW } from '../shared/settings.js?v=0.1.1';

const API = 'https://sheets.googleapis.com/v4/spreadsheets/';
let allowedId = null;
const errors = [];

export class WriteBlockedError extends Error {
  constructor(message) { super(message); this.name = 'WriteBlockedError'; }
}

/** 啟動時設一次（讀設定後），之後不可改。 */
export function setAllowedSheet(id) {
  if (allowedId !== null) throw new WriteBlockedError('寫入對象已設定，不可再改');
  if (!/^[A-Za-z0-9_-]{20,}$/.test(String(id || ''))) throw new WriteBlockedError('設定試算表 urls 分頁的 meeting_sheet_id 格式不對');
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
  if (op === 'update') { url = base + '/values/' + encodeURIComponent(range) + '?valueInputOption=RAW'; method = 'PUT'; }
  else if (op === 'append') { url = base + '/values/' + encodeURIComponent(range) + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS'; method = 'POST'; }
  else if (op === 'batchUpdate') { url = base + ':batchUpdate'; method = 'POST'; }
  else throw new WriteBlockedError('不認得的寫入種類：' + op);
  return googleFetch(url, [SHEETS_RW], { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}
