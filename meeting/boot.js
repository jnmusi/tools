// 會議筆記 GitHub 版：登入、讀設定、把頁面程式（app.js，由 Claude 版轉換）接到 Google API。
// 登入只拿本頁要的兩個範圍：spreadsheets（可寫）與 calendar.events，include_granted_scopes=false，
// 不帶同一用戶端在別頁同意過的範圍。權杖只在 shared/auth.js 的記憶體裡。
// 頁面程式原本呼叫 Claude 連接器 mcp.callTool(伺服器, 工具, 參數)；這裡提供同介面的轉接層：
//   get_values → Sheets values.get；update_values／append_values → write.js 的 sheetWrite（唯一寫入出口）；
//   create_event → Calendar events.insert；list_events → Calendar events.list（建議題討論事件前比對今天有沒有同一筆，
//   會議網頁版第 2-1 步）。其他工具一律拒絕。
// 個人資料（試算表 id、日曆 id、專案 id、擁有者名字、連結）全部從設定試算表讀，程式碼不放。
import { isConfigured } from '../shared/config.js';
import { signIn, signOut, onChange, getState, googleFetch, AuthError, ApiError } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_RW } from '../shared/settings.js?v=0.1.1';
import { sheetWrite, setAllowedSheet, WriteBlockedError } from './write.js?v=2.80-2';

export const VERSION = '2.81';
// GitHub 版手寫檔（boot.js、write.js）與轉換工具的修正次數；頁面程式版本仍跟 Claude 版（VERSION）。
export const BUILD = '3';
const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const SCOPES = [SHEETS_RW, CAL_SCOPE];
const ONLY = { includeGrantedScopes: false };
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets/';
const CAL = 'https://www.googleapis.com/calendar/v3/calendars/';
// 頁面程式用的日曆標籤 → 設定試算表 calendars 分頁的 role（決策「寫死資料清單照十二項搬」(1)）
const CAL_LABEL_ROLE = { '個人': 'personal', 'CTX': 'ctx', 'NDESS': 'ndess', '家庭': 'family' };
const $ = id => document.getElementById(id);
let started = false;

function gateMsg(text, bad) { const el = $('gh-msg'); el.textContent = text; el.className = 'gh-msg' + (bad ? ' bad' : ''); }

// 轉接層丟出的錯誤帶 code，讓頁面程式的 why() 說得出原因
// retryable：伺服器忙或暫時錯誤（5xx、429）與斷網，頁面程式會自動再試一次（同 Claude 版連接器）；401 當登入過期
function tag(e) {
  if (e instanceof AuthError) { e.code = 'gh_auth'; return e; }
  if (e instanceof ApiError) {
    if (e.status === 401) { e.code = 'gh_auth'; return e; }
    e.code = 'http_' + e.status;
    if (e.status >= 500 || e.status === 429) e.retryable = true;
    return e;
  }
  if (e instanceof WriteBlockedError) return e;
  if (e instanceof TypeError) { e.code = 'gh_network'; e.retryable = true; return e; } // fetch 斷網
  if (e && !e.code) e.code = 'gh_unknown';
  return e;
}

/** 設定試算表 → 頁面程式要的設定。缺什麼就丟出 SettingsError，列出缺哪些。 */
export function buildCfg(raw) {
  const miss = [];
  const url = {}; (raw.urls || []).forEach(r => { if (r.key) url[r.key] = r.url_or_id || ''; });
  const cal = {}; (raw.calendars || []).forEach(r => { if (r.role) cal[r.role] = r.calendar_id || ''; });
  const projIds = {}; let fix = null;
  (raw.projects || []).forEach(r => {
    if (!r.name || !r.project_id) return;
    projIds[r.name] = r.project_id;
    if (String(r.use_for || '').split(/[、,，]/).map(s => s.trim()).includes('fix')) fix = r;
  });
  const calIds = {};
  Object.entries(CAL_LABEL_ROLE).forEach(([label, role]) => { if (cal[role]) calIds[label] = cal[role]; else miss.push(`calendars 分頁缺 ${role}`); });
  ['meeting_sheet_id', 'meeting_spec_doc_id'].forEach(k => { if (!url[k]) miss.push(`urls 分頁缺 ${k}`); });
  if (!fix) miss.push('projects 分頁沒有一列的 use_for 含 fix');
  if (!Object.keys(projIds).length) miss.push('projects 分頁沒有專案');
  const owner = (raw.meta || {}).owner_name || '';
  if (!owner) miss.push('meta 分頁沒有 owner_name');
  if (miss.length) throw new SettingsError('設定試算表缺少：' + miss.join('；'));
  return {
    sid: url.meeting_sheet_id, specId: url.meeting_spec_doc_id, schedUrl: url.url_self_page || '',
    links: { dashboard: url.url_dashboard || '', schedule: url.url_self_page || '', star: url.url_star_room || '' },
    fixProj: fix.name, fixProjId: fix.project_id, owner, projIds, calIds,
  };
}

/** Claude 連接器同介面的轉接層。回傳形狀照頁面程式讀的欄位：{ payload: { values } }、{ payload: { id } }、{ payload: { events } }。 */
export function makeMcp(fetcher = googleFetch, writer = sheetWrite) {
  return {
    async callTool(server, tool, a = {}) {
      try {
        if (server === 'Google Sheets' && tool === 'get_values') {
          // 不吃瀏覽器快取：寫前比對要拿試算表現值（同 Claude 版連接器的 {cache:false}，對照表 P02、F105）
          const r = await fetcher(SHEETS + encodeURIComponent(a.spreadsheetId) + '/values/' + encodeURIComponent(a.range), [SHEETS_RW], { cache: 'no-store' });
          return { payload: { range: r.range, values: r.values || [] } };
        }
        if (server === 'Google Sheets' && (tool === 'update_values' || tool === 'append_values')) {
          const r = await writer(tool === 'update_values' ? 'update' : 'append', a.spreadsheetId, { values: a.values }, a.range);
          return { payload: r };
        }
        if (server === 'Google Calendar' && tool === 'create_event') {
          const body = { summary: a.summary || '', description: a.description || '' };
          if (a.allDay) { body.start = { date: String(a.startTime).slice(0, 10) }; body.end = { date: String(a.endTime).slice(0, 10) }; }
          else { body.start = { dateTime: a.startTime, timeZone: 'Asia/Taipei' }; body.end = { dateTime: a.endTime, timeZone: 'Asia/Taipei' }; }
          if (a.useDefaultReminders === false) body.reminders = { useDefault: false };
          const r = await fetcher(CAL + encodeURIComponent(a.calendarId) + '/events?sendUpdates=none', [CAL_SCOPE],
            { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          return { payload: { id: r.id, htmlLink: r.htmlLink } };
        }
        if (server === 'Google Calendar' && tool === 'list_events') {
          // 只讀：建議題討論事件前比對今天有沒有同標題的一筆（規格第四節第 14 條）。連接器的時間不帶時區時照使用者時區，
          // API 要 RFC 3339，補 +08:00；權限仍是 calendar.events。不吃瀏覽器快取。
          const tz = t => /(Z|[+-]\d\d:\d\d)$/.test(String(t)) ? String(t) : String(t) + '+08:00';
          const qs = new URLSearchParams({ timeMin: tz(a.startTime), timeMax: tz(a.endTime), singleEvents: 'true', maxResults: String(a.pageSize || 50) });
          if (a.fullText) qs.set('q', a.fullText);
          const r = await fetcher(CAL + encodeURIComponent(a.calendarId) + '/events?' + qs.toString(), [CAL_SCOPE], { cache: 'no-store' });
          return { payload: { events: r.items || [] } };
        }
      } catch (e) { throw tag(e); }
      throw Object.assign(new Error('GitHub 版沒有這個工具：' + server + '／' + tool), { code: 'gh_no_tool' });
    },
  };
}

function setLinks(links) {
  document.querySelectorAll('[data-gh-url]').forEach(a => {
    const u = links[a.dataset.ghUrl];
    if (u) a.href = u; else a.hidden = true;
  });
}

async function start() {
  if (!isConfigured()) { gateMsg('尚未設定 CLIENT_ID 或設定試算表 id（shared/config.js）。', true); return; }
  $('gh-signin').disabled = true;
  try {
    gateMsg('開啟 Google 登入…');
    await signIn(SCOPES, ONLY);
    if (started) { $('gh-gate').hidden = true; window.__mtgRetry && window.__mtgRetry(); return; }
    gateMsg('讀取設定試算表…');
    const raw = await loadSettings(['urls', 'calendars', 'projects'], undefined, SHEETS_RW);
    const cfg = buildCfg(raw);
    setAllowedSheet(cfg.sid);
    setLinks(cfg.links);
    started = true;
    $('gh-gate').hidden = true;
    window.__mtgInit(cfg, makeMcp());
  } catch (e) {
    // 還沒進主畫面前的錯誤都留在登入畫面，按鈕可再按（第 1 步審查另記：錯誤不再落到已隱藏的區塊）
    gateMsg(e instanceof AuthError || e instanceof SettingsError || e instanceof WriteBlockedError ? e.message : '登入或讀設定失敗：' + (e && e.message || e), true);
  } finally {
    $('gh-signin').disabled = false;
  }
}

async function relogin() {
  try { await signIn(SCOPES, ONLY); window.__mtgRetry && window.__mtgRetry(); }
  catch (e) { const n = $('notice'); if (n) n.innerHTML = '<p class="note bad">重新登入沒有完成：' + String(e.message || e).replace(/[<>&]/g, '') + '</p>'; }
}

if (typeof document !== 'undefined' && $('gh-gate')) {
  $('gh-signin').addEventListener('click', start);
  $('gh-relogin').addEventListener('click', relogin);
  $('gh-out').addEventListener('click', async () => { await signOut(); location.reload(); });
  $('gh-ver').textContent = 'GitHub 版 v' + VERSION + '-' + BUILD;
  onChange(() => { /* 第 3 步接「續期」提示；這裡先不動畫面 */ void getState(); });
}
