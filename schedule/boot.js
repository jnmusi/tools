// 行程管理器 GitHub 版的啟動：登入 → 讀設定試算表（驗 schema_version）→ 整理成 SETTINGS → 接上 Google API 轉接層 → 才載入頁面程式。
// 權杖只在 shared/auth.js 的記憶體裡；這裡與頁面程式都不把權杖寫進任何 storage。
import { isConfigured } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, AuthError } from '../shared/auth.js';
import { loadSettings, SettingsError } from '../shared/settings.js';
import { buildSettings, TABS, SettingsMapError } from './settings-map.js';
import { makeGapi, CAL_SCOPE, SHEETS_SCOPE } from './gapi.js';

const SCOPES = [CAL_SCOPE, SHEETS_SCOPE];
// 只拿本頁要的權限（include_granted_scopes=false），不帶同一用戶端在別頁同意過的範圍（會議頁的可寫試算表、星星的雲端硬碟等）
const ONLY = { includeGrantedScopes: false };
const $ = id => document.getElementById(id);
let appLoaded = false;

function gateMsg(text, isErr) {
  const m = $('gate-msg');
  m.textContent = text || '';
  m.className = 'gmsg' + (isErr ? ' gerr' : '');
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = resolve;
    s.onerror = () => reject(new Error('載入 ' + src + ' 失敗'));
    document.body.appendChild(s);
  });
}

function fillLinks(S) {
  const u = { dashboard: S.urls.dashboard, meeting: S.urls.meeting, star: S.urls.star, spec: S.urls.specDoc ? 'https://docs.google.com/document/d/' + encodeURIComponent(S.urls.specDoc) + '/edit' : '' };
  document.querySelectorAll('[data-url]').forEach(a => {
    const v = u[a.dataset.url];
    if (v && /^https:\/\//.test(v)) { a.href = v; a.hidden = false; } else if (a.dataset.url !== 'spec') a.hidden = true;
  });
}

function showRelogin(text) {
  $('relogin-msg').textContent = text;
  $('relogin').hidden = false;
}

async function start() {
  if (!isConfigured()) { gateMsg('尚未設定 CLIENT_ID 或設定試算表 id（shared/config.js）。', true); return; }
  const btn = $('gate-signin');
  btn.disabled = true;
  try {
    gateMsg('開啟 Google 登入…');
    await signIn(SCOPES, ONLY);
    gateMsg('讀取設定試算表…');
    const raw = await loadSettings(TABS);
    const S = buildSettings(raw);
    window.SETTINGS = Object.freeze(S);
    window.GAPI = makeGapi({ googleFetch, tz: S.tz, onAuthLost: () => showRelogin('Google 登入已失效，按這裡重新登入後再按「重新讀取」') });
    fillLinks(S);
    $('gate').hidden = true;
    $('wrap').classList.remove('pre-auth');
    await loadScript('./sm.js?v=1.1.3');
    await loadScript('./app.js?v=1.1.3');
    appLoaded = true;
  } catch (e) {
    let msg;
    if (e instanceof SettingsError || e instanceof SettingsMapError) msg = e.message;
    else if (e instanceof AuthError) msg = e.message;
    else if (e && e.name === 'ApiError') msg = `設定試算表讀取失敗（${e.status}）：${e.message}`;
    else msg = '啟動失敗：' + (e && e.message ? e.message : String(e));
    console.error(e);
    $('gate').hidden = false;
    $('wrap').classList.add('pre-auth');
    gateMsg(msg, true);
    if (appLoaded) showRelogin(msg);
  } finally {
    btn.disabled = false;
  }
}

$('gate-signin').addEventListener('click', start);

// 重新登入：權杖過期或 401 後，背景續期沒有使用者點擊會被瀏覽器擋，改請使用者點一下
$('relogin-btn').addEventListener('click', async () => {
  try {
    await signIn(SCOPES, ONLY);
    $('relogin').hidden = true;
    const b = $('btn-rescan'); if (b && !b.disabled) b.click();
  } catch (e) {
    showRelogin(e && e.message ? e.message : '重新登入沒有完成');
  }
});
const so = $('btn-signout');
if (so) so.addEventListener('click', async () => { await signOut(); location.reload(); });

let was = false;
function watch() {
  const st = getState();
  if (appLoaded) {
    if (was && !st.signedIn) showRelogin('Google 登入已過期，按這裡重新登入');
    else if (st.signedIn && st.minutesLeft <= 4) showRelogin('登入快到期（剩 ' + st.minutesLeft + ' 分），按這裡續期，不必重新整理');
    else if (st.signedIn) $('relogin').hidden = true;
  }
  was = st.signedIn;
}
onChange(watch);
setInterval(watch, 30_000);

// 第 3 步：註冊 service worker，讓瀏覽器可把本頁安裝到主畫面（sw.js 不快取）
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function(){}); }
