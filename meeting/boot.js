// 會議筆記 GitHub 版（第 1 步：登入與權限骨架；功能移植是第 2 步）。
// 共用模組加 ?v= 版本參數：瀏覽器可能快取舊版 shared/settings.js（缺 SHEETS_RW），改版時一併換號
// 登入只拿本頁要的兩個範圍：spreadsheets（可寫）與 calendar.events，include_granted_scopes=false，
// 不帶同一用戶端在別頁同意過的範圍。權杖只在 shared/auth.js 的記憶體裡。
import { isConfigured } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, AuthError } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_RW } from '../shared/settings.js?v=0.1.1';
import { sheetWrite, setAllowedSheet } from './write.js?v=0.1.1';

export const VERSION = '0.1.1';
const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const SCOPES = [SHEETS_RW, CAL_SCOPE];
const ONLY = { includeGrantedScopes: false };
const TABS = ['設定', '會議', '議題', '議程與決策', '登記', '聯絡人', '轉文字稿'];
const TEST_CELL = "'設定'!A1"; // 寫入測試：把這格原值原樣寫回，不改任何資料
const $ = id => document.getElementById(id);
let sheetId = null;

function msg(id, text, bad) { const el = $(id); el.textContent = text; el.className = 'msg' + (bad ? ' bad' : ''); }
function errText(e) { return e instanceof AuthError || e instanceof SettingsError ? e.message : (e && e.status ? 'HTTP ' + e.status + '：' : '') + (e && e.message || String(e)); }
const short = s => s.replace('https://www.googleapis.com/auth/', '');

function showScopes() {
  const st = getState();
  $('scopes').textContent = st.signedIn ? st.scopes.map(short).sort().join('、') + `（剩 ${st.minutesLeft} 分）` : '未登入';
}

async function start() {
  if (!isConfigured()) { msg('gate-msg', '尚未設定 CLIENT_ID 或設定試算表 id（shared/config.js）。', true); return; }
  $('gate-signin').disabled = true;
  try {
    msg('gate-msg', '開啟 Google 登入…');
    await signIn(SCOPES, ONLY);
    msg('gate-msg', '讀取設定試算表…');
    const raw = await loadSettings(['urls'], undefined, SHEETS_RW);
    const row = (raw.urls || []).find(r => r.key === 'meeting_sheet_id');
    if (!row || !row.url_or_id) throw new SettingsError('設定試算表 urls 分頁缺 meeting_sheet_id');
    sheetId = row.url_or_id;
    setAllowedSheet(sheetId);
    $('gate').hidden = true; $('main').hidden = false;
    showScopes();
    await readTabs();
  } catch (e) {
    msg('gate-msg', errText(e), true);
    $('gate-signin').disabled = false;
  }
}

async function readTabs() {
  msg('tabs-msg', '讀取「會議筆記｜資料」…');
  const meta = await googleFetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}?fields=properties.title,sheets.properties.title`, [SHEETS_RW]);
  const have = (meta.sheets || []).map(s => s.properties.title);
  const q = TABS.map(t => 'ranges=' + encodeURIComponent(`'${t}'!A:A`)).join('&');
  const vals = await googleFetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values:batchGet?${q}`, [SHEETS_RW]);
  const ul = $('tabs'); ul.innerHTML = '';
  TABS.forEach((t, i) => {
    const li = document.createElement('li');
    const n = Math.max(0, ((vals.valueRanges?.[i]?.values) || []).length - 1);
    li.textContent = (have.includes(t) ? '✓ ' : '✗ ') + t + (have.includes(t) ? `（${n} 列）` : '（找不到）');
    ul.appendChild(li);
  });
  const ok = TABS.every(t => have.includes(t));
  msg('tabs-msg', `試算表：${meta.properties?.title || ''}｜七個分頁${ok ? '都讀到' : '有缺'}`, !ok);
}

async function writeTest() {
  $('btn-write').disabled = true;
  try {
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(TEST_CELL)}`;
    const before = (await googleFetch(base, [SHEETS_RW])).values?.[0]?.[0] ?? '';
    const res = await sheetWrite('update', sheetId, { values: [[before]] }, TEST_CELL);
    const after = (await googleFetch(base, [SHEETS_RW])).values?.[0]?.[0] ?? '';
    const good = res.updatedCells === 1 && after === before;
    msg('write-msg', `${good ? '✓ 寫入成功並讀回一致' : '✗ 不一致'}｜寫回「${before}」，Google 回報更新 ${res.updatedCells ?? 0} 格，讀回「${after}」｜${new Date().toLocaleTimeString()}`, !good);
  } catch (e) { msg('write-msg', '✗ ' + errText(e), true); }
  $('btn-write').disabled = false;
}

async function blockTest() {
  try { await sheetWrite('update', 'x'.repeat(44), { values: [['x']] }, 'A1'); msg('block-msg', '✗ 沒有擋下', true); }
  catch (e) { msg('block-msg', e.name === 'WriteBlockedError' ? '✓ ' + e.message : '✗ ' + errText(e), e.name !== 'WriteBlockedError'); }
}

$('gate-signin').addEventListener('click', start);
$('btn-write').addEventListener('click', writeTest);
$('btn-block').addEventListener('click', blockTest);
$('btn-relogin').addEventListener('click', async () => { try { await signIn(SCOPES, ONLY); showScopes(); } catch (e) { msg('tabs-msg', errText(e), true); } });
$('btn-out').addEventListener('click', async () => { await signOut(); location.reload(); });
onChange(showScopes);
setInterval(showScopes, 30000);
$('ver').textContent = 'v' + VERSION;
