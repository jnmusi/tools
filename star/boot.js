// 星星管理室 GitHub 版的啟動：登入 → 讀設定試算表（驗 schema_version）→ 整理成 window.STAR（凍結）
// → 接上 Google 日曆轉接層 window.GAPI、兩台同步 window.SYNC、兌換庫 window.LIBRARY → 才載入頁面程式。
// 網址帶 #tablet 時載入平板畫面（tablet.js），否則載入手機／大人畫面（app.js）。
// 權杖只在 shared/auth.js 的記憶體裡；這裡與頁面程式都不把權杖寫進任何 storage。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, AuthError } from '../shared/auth.js';
import { loadSettings, SettingsError } from '../shared/settings.js';
import { buildStar, deepFreeze, fillText, TABS, SettingsMapError, VERSION, SPEC_VERSION } from './settings-map.js';
import { makeGapi, CAL_SCOPE, SHEETS_SCOPE } from '../schedule/gapi.js';
import { makeSync, APPDATA_SCOPE } from './sync.js';
import { makeLibrary, DRIVE_FILE_SCOPE } from './library.js';

const SCOPES = [CAL_SCOPE, SHEETS_SCOPE, APPDATA_SCOPE, DRIVE_FILE_SCOPE];
const V = '?v=' + VERSION;
const $ = id => document.getElementById(id);
const TABLET = location.hash === '#tablet';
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
  const u = { dashboard: S.urls.dashboard, schedule: S.urls.schedule, spec: 'https://docs.google.com/document/d/' + encodeURIComponent(S.specDocId) + '/edit' };
  document.querySelectorAll('[data-url]').forEach(a => {
    const v = u[a.dataset.url];
    if (v && /^https:\/\//.test(v)) { a.href = v; a.hidden = false; } else a.hidden = true;
  });
}
function showRelogin(text) {
  if (TABLET) return; // 平板用全螢幕「點一下繼續」（tablet.js）
  $('relogin-msg').textContent = text;
  $('relogin').hidden = false;
}
const isAuthLost = e => !!e && (e.name === 'AuthError' || e.status === 401 || e.code === 'needs_reauth' || e.code === 'not_signed_in');

async function start() {
  if (!isConfigured()) { gateMsg('尚未設定 CLIENT_ID（shared/config.js）。', true); return; }
  const btn = $('gate-signin');
  btn.disabled = true;
  try {
    gateMsg('開啟 Google 登入…');
    await signIn(SCOPES);
    gateMsg('讀取設定試算表…');
    const raw = await loadSettings(TABS, STAR_SETTINGS_SHEET_ID);
    const S = deepFreeze(buildStar(raw));
    window.STAR = S;
    window.STAR_TEXT = fillText;
    window.GAPI = makeGapi({ googleFetch, tz: S.tz, onAuthLost: () => showRelogin('Google 登入已失效，按這裡重新登入後再按「重新掃描」') });
    window.SYNC = makeSync({ googleFetch, onError: e => { if (window.STAR_ON_SYNC_ERROR) window.STAR_ON_SYNC_ERROR(e); } });
    window.LIBRARY = makeLibrary({ googleFetch, seed: S.library, owner: S.libraryOwner });
    window.STAR_AUTH = Object.freeze({ relogin: () => signIn(SCOPES), isAuthLost, getState, onChange });
    $('gate').hidden = true;
    if (TABLET) {
      document.body.classList.add('tablet-mode');
      $('tablet').hidden = false;
      await loadScript('./tablet.js' + V);
    } else {
      fillLinks(S);
      $('wrap').classList.remove('pre-auth');
      await loadScript('./engine.js' + V);
      await loadScript('./app.js' + V);
    }
    appLoaded = true;
  } catch (e) {
    let msg;
    if (e instanceof SettingsError || e instanceof SettingsMapError) msg = e.message;
    else if (e instanceof AuthError) msg = e.message;
    else if (e && e.name === 'ApiError') msg = `設定試算表讀取失敗（${e.status}）：${e.message}`;
    else msg = '啟動失敗：' + (e && e.message ? e.message : String(e));
    console.error(e);
    $('gate').hidden = false;
    if (!TABLET) $('wrap').classList.add('pre-auth');
    gateMsg(msg, true);
    if (appLoaded) showRelogin(msg);
  } finally {
    btn.disabled = false;
  }
}

$('gate-signin').addEventListener('click', start);
$('gate-ver').textContent = 'v' + VERSION + '｜規格 v' + SPEC_VERSION + (TABLET ? '｜平板' : '');

// 重新登入：權杖過期或 401 後，背景續期沒有使用者點擊會被瀏覽器擋，改請使用者點一下
$('relogin-btn').addEventListener('click', async () => {
  try {
    await signIn(SCOPES);
    $('relogin').hidden = true;
    const b = $('btn-reload'); if (b && !b.disabled) b.click();
  } catch (e) {
    showRelogin(e && e.message ? e.message : '重新登入沒有完成');
  }
});
const so = $('btn-signout');
if (so) so.addEventListener('click', async () => { await signOut(); location.reload(); });

let was = false;
function watch() {
  const st = getState();
  if (appLoaded && !TABLET) {
    if (was && !st.signedIn) showRelogin('Google 登入已過期，按這裡重新登入');
    else if (st.signedIn && st.minutesLeft <= 4) showRelogin('登入快到期（剩 ' + st.minutesLeft + ' 分），按這裡續期，不必重新整理');
    else if (st.signedIn) $('relogin').hidden = true;
  }
  was = st.signedIn;
}
onChange(watch);
setInterval(watch, 30_000);

// 可安裝到主畫面（sw.js 不快取）
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {}); }
