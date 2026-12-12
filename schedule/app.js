// 行程管理器 第 1 步「登入打樣」：登入 → 讀設定試算表 calendars 分頁 → 六個日曆各讀未來 7 天事件。
// 程式碼不含任何個人資料；日曆 id 與名稱全部來自登入後讀到的設定試算表。
import { isConfigured } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, AuthError } from '../shared/auth.js';
import { loadSettings, SHEETS_READONLY, toBool } from '../shared/settings.js';

const CAL_EVENTS = 'https://www.googleapis.com/auth/calendar.events';
const SCOPES = [CAL_EVENTS, SHEETS_READONLY];
const ROLES = ['personal', 'ctx', 'ndess', 'family', 'kid', 'archive'];
const SHOW_N = 3;
const DAYS = 7;

const $ = id => document.getElementById(id);
let schemaVersion = null;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text; // 一律 textContent，事件標題不當 HTML
  return e;
}

function setMsg(text, isErr) {
  const m = $('msg');
  m.textContent = text;
  m.className = 'msg' + (isErr ? ' err' : '');
  m.hidden = !text;
}

function renderStatus() {
  const st = getState();
  const parts = [st.signedIn ? `已登入｜權杖剩 ${st.minutesLeft} 分鐘` : '未登入'];
  parts.push(`schema_version ${schemaVersion ?? '—'}`);
  $('status').textContent = parts.join('　｜　');
  $('signin').hidden = st.signedIn;
  $('signout').hidden = !st.signedIn;
  $('reload').hidden = !st.signedIn;
}

const pad = n => String(n).padStart(2, '0');
function fmtWhen(ev) {
  if (ev.start?.date) { const [, m, d] = ev.start.date.split('-'); return `${m}/${d} 全天`; }
  const t = new Date(ev.start?.dateTime);
  if (isNaN(t)) return '';
  return `${pad(t.getMonth() + 1)}/${pad(t.getDate())} ${pad(t.getHours())}:${pad(t.getMinutes())}`;
}

function errText(e) {
  if (e?.name === 'ApiError') {
    const hint = { 401: '權杖失效，請重新登入', 403: '權限不足或 API 未啟用', 404: '找不到日曆：可能沒分享給這個帳號，或 id 填錯' }[e.status];
    return `錯誤 ${e.status}：${e.message || ''}${hint ? '（' + hint + '）' : ''}`;
  }
  return e?.message || String(e);
}

function calCard(row) {
  const card = el('article', 'cal');
  card.dataset.role = row.role;
  const h = el('header');
  const left = el('div');
  left.append(el('span', 'name', row.label || '（未命名）'), el('span', 'role', row.role + (toBool(row.read_only) ? '・唯讀' : '')));
  const count = el('span', 'count', '讀取中…');
  h.append(left, count);
  card.append(h);
  return { card, count };
}

async function loadCalendar(row, timeMin, timeMax) {
  const { card, count } = calCard(row);
  $('cals').append(card);
  if (!row.calendar_id) {
    card.classList.add('err'); count.textContent = '未設定';
    card.append(el('div', 'error', '設定試算表這列沒有 calendar_id'));
    return;
  }
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(row.calendar_id)}/events?` +
    new URLSearchParams({ timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '100' });
  try {
    const data = await googleFetch(url, [CAL_EVENTS]);
    const items = data.items || [];
    count.textContent = `${items.length}${data.nextPageToken ? '+' : ''} 件`;
    if (items.length) {
      const ul = el('ul');
      items.slice(0, SHOW_N).forEach(ev => {
        const li = el('li');
        li.append(el('span', 'when', fmtWhen(ev)), el('span', 'title', ev.summary || '（無標題）'));
        ul.append(li);
      });
      card.append(ul);
    }
  } catch (e) {
    card.classList.add('err');
    count.textContent = e?.status ? `錯誤 ${e.status}` : '錯誤';
    card.append(el('div', 'error', errText(e)));
  }
}

async function run() {
  $('cals').replaceChildren();
  setMsg('讀取設定試算表…');
  let settings;
  try {
    settings = await loadSettings(['calendars']);
  } catch (e) {
    schemaVersion = null; renderStatus();
    setMsg('設定試算表讀取失敗：' + errText(e), true);
    return;
  }
  schemaVersion = settings.schemaVersion;
  renderStatus();
  const rows = settings.calendars || [];
  const now = new Date();
  const timeMin = now.toISOString();
  const timeMax = new Date(now.getTime() + DAYS * 864e5).toISOString();
  const missing = ROLES.filter(r => !rows.some(x => x.role === r));
  setMsg(missing.length ? `設定試算表 calendars 分頁缺少 role：${missing.join('、')}` : '', missing.length > 0);
  const jobs = [];
  ROLES.forEach(role => {
    const hit = rows.filter(x => x.role === role);
    if (!hit.length) {
      const { card, count } = calCard({ role, label: role });
      card.classList.add('err'); count.textContent = '未設定';
      card.append(el('div', 'error', '設定試算表沒有這個 role'));
      $('cals').append(card);
    }
    hit.forEach(row => jobs.push(loadCalendar(row, timeMin, timeMax)));
  });
  await Promise.all(jobs);
}

$('signin').addEventListener('click', async () => {
  if (!isConfigured()) { setMsg('尚未設定 CLIENT_ID 或設定試算表 id（shared/config.js）。', true); return; }
  try {
    setMsg('開啟 Google 登入…');
    await signIn(SCOPES);
    await run();
  } catch (e) {
    setMsg(e instanceof AuthError ? e.message : '登入失敗：' + errText(e), true);
  }
});
$('reload').addEventListener('click', () => run().catch(e => setMsg(errText(e), true)));
$('signout').addEventListener('click', async () => {
  await signOut();
  schemaVersion = null;
  $('cals').replaceChildren();
  setMsg('已登出。');
  renderStatus();
});

// 權杖過期（靜默續期失敗、沒有使用者手勢被擋）時提示點一下重新登入
let wasSignedIn = false;
function tick() {
  const st = getState();
  if (wasSignedIn && !st.signedIn && st.scopes.length) setMsg('權杖已過期且沒能自動續期，請按「用 Google 登入」。', true);
  wasSignedIn = st.signedIn;
  renderStatus();
}
onChange(tick);
setInterval(tick, 30_000);
renderStatus();
