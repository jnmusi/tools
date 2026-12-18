// 星星管理室 GitHub 版的啟動：登入 → 讀設定試算表（驗 schema_version）→ 整理成 window.STAR（凍結）
// → 接上 Google 日曆轉接層 window.GAPI、兩台同步 window.SYNC、兌換庫 window.LIBRARY → 才載入頁面程式。
// 平板畫面已獨立成「星星駕駛艙」（v12.4.3 起在 /tools/cockpit/）；舊網址 star/#tablet 顯示一行說明後轉過去。
// 權杖只在 shared/auth.js 的記憶體裡；這裡與頁面程式都不把權杖寫進任何 storage。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, getToken, AuthError } from '../shared/auth.js';
import { loadSettings, SettingsError } from '../shared/settings.js';
import { mountRenew } from '../shared/renew.js?v=2';
import { buildStar, deepFreeze, fillText, TABS, SettingsMapError, VERSION, SPEC_VERSION } from './settings-map.js';
import { makeGapi, CAL_SCOPE, SHEETS_SCOPE } from '../schedule/gapi.js';
import { makeSync, APPDATA_SCOPE, KID_NAME, accountEmail, accountAllowed, probeFiles } from './sync.js';
import { makeLibrary, DRIVE_FILE_SCOPE } from './library.js';
import { makeMusicFile } from './music-file.js';

// 6-4：drive.appdata 留著（meta 還沒填 sync_live_id 時照舊用應用程式資料區），drive.file 讀寫固定 id 的同步檔、音樂格子、兌換庫
const SCOPES = [CAL_SCOPE, SHEETS_SCOPE, APPDATA_SCOPE, DRIVE_FILE_SCOPE];
// 6-4：帳號不在 meta allowed_admins、或固定 id 的同步檔這個帳號還讀不到：停在登入頁，不建同步、不寫任何檔
class GateError extends Error { constructor(m) { super(m); this.name = 'GateError'; } }
// 只拿本頁要的權限（include_granted_scopes=false），不帶同一用戶端在別頁同意過的範圍（會議頁的可寫試算表、星星的雲端硬碟等）
const ONLY = { includeGrantedScopes: false };
const V = '?v=' + VERSION;
const $ = id => document.getElementById(id);
const MOVED = location.hash === '#tablet';
if (MOVED) { $('gate-msg').textContent = '平板畫面已搬到「星星駕駛艙」，正在轉過去…'; $('gate-signin').hidden = true; location.replace('../cockpit/'); }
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
    await signIn(SCOPES, ONLY);
    gateMsg('讀取設定試算表…');
    const raw = await loadSettings(TABS, STAR_SETTINGS_SHEET_ID);
    const S = deepFreeze(buildStar(raw));
    window.STAR = S;
    window.STAR_TEXT = fillText;
    const F = S.files || {};
    if (S.accounts && S.accounts.admins.length) {
      gateMsg('確認登入帳號…');
      const em = await accountEmail(googleFetch, DRIVE_FILE_SCOPE);
      if (!accountAllowed(em, S.accounts.admins)) { await signOut(); throw new GateError('這個帳號（' + (em || '讀不到 email') + '）不是設定表允許的管理帳號；已登出，請換帳號再登入。'); }
    }
    if (F.live) {
      gateMsg('確認同步檔…');
      const pr = await probeFiles(googleFetch, { live: F.live, kid: F.kid });
      if (!pr.ok) throw new GateError('這個帳號還不能使用同步檔（' + pr.missing.join('、') + '）：請先開設定頁（../setup/）選檔，或請建立者分享給這個帳號。');
    }
    window.GAPI = makeGapi({ googleFetch, tz: S.tz, onAuthLost: () => showRelogin('Google 登入已失效，按這裡重新登入後再按「重新掃描」') });
    // v12.8.0：寫 live.json 前先讀檔合併（readFirst）；權杖失效或剩不到 1 分鐘就不寫、記成待補（canWrite），不在沒有手勢時跳登入視窗
    window.SYNC = makeSync({ googleFetch, readFirst: true, fileId: F.live || undefined,
      canWrite: () => { const st = getState(); return st.signedIn && st.minutesLeft >= 1; },
      onWritten: b => { if (window.STAR_ON_SYNC_OK) window.STAR_ON_SYNC_OK(b); },
      onError: e => { if (window.STAR_ON_SYNC_ERROR) window.STAR_ON_SYNC_ERROR(e); } });
    window.KIDFILE = makeSync({ googleFetch, name: KID_NAME, fileId: F.kid || undefined }); // 大人頁只讀：駕駛艙上他選的下一步
    window.LIBRARY = makeLibrary({ googleFetch, seed: S.library, owner: S.libraryOwner, fileId: F.library || undefined });
    window.MUSICFILE = makeMusicFile({ googleFetch, getToken, ids: F.music, ids2: F.music2 }); // v12.4.1：平板等待音樂（應用程式資料區；6-4 起 meta music_ids 有填就用固定格子）
    window.STAR_AUTH = Object.freeze({ relogin: () => signIn(SCOPES, ONLY), isAuthLost, getState, onChange });
    $('gate').hidden = true;
    fillLinks(S);
    $('wrap').classList.remove('pre-auth');
    await loadScript('./engine.js' + V);
    await loadScript('./app.js' + V);
    appLoaded = true;
  } catch (e) {
    let msg;
    if (e instanceof SettingsError || e instanceof SettingsMapError || e instanceof GateError) msg = e.message;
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

if (!MOVED) $('gate-signin').addEventListener('click', start);
$('gate-ver').textContent = 'v' + VERSION + '｜規格 v' + SPEC_VERSION;
// ⋯ 選單最後一行的版本：跟著同一組常數，不另寫一份
if ($('menu-ver')) $('menu-ver').textContent = '星星管理室 v' + VERSION + '｜規格 v' + SPEC_VERSION;

// 重新登入：權杖過期或 401 後，背景續期沒有使用者點擊會被瀏覽器擋，改請使用者點一下
$('relogin-btn').addEventListener('click', async () => {
  try {
    await signIn(SCOPES, ONLY);
    $('relogin').hidden = true;
    const b = $('btn-reload'); if (b && !b.disabled) b.click();
    if (window.STAR_ON_RENEWED) window.STAR_ON_RENEWED(); // 補寫還沒同步的草稿
  } catch (e) {
    showRelogin(e && e.message ? e.message : '重新登入沒有完成');
  }
});
const so = $('btn-signout');
if (so) so.addEventListener('click', async () => { await signOut(); location.reload(); });

// 續登（會議網頁版第 3 步）：剩 10 分鐘頁首出黃色「續期」小鈕，過期頁首整條黃底，點一下就續期、不用重新登入；
// 續期後自動重新讀取。原本底部的快到期／已過期提示改由這裡顯示，底部那條只留給讀寫時發現登入失效（onAuthLost）。
// v12.8.0：兩台同步因登入失效沒寫成時，黃條寫「有 N 筆還沒同步」（app.js 的 STAR_SYNC_PENDING）；續期成功後自動補寫 live.json。
const renewUi = mountRenew({ scopes: SCOPES, opts: ONLY, pillHost: document.querySelector('#pin .hdr-r'), barHost: $('pin'),
  pending: () => (appLoaded && window.STAR_SYNC_PENDING ? window.STAR_SYNC_PENDING() : 0),
  pendingText: n => (n ? '有 ' + n + ' 筆還沒同步・點這裡續期' : '登入已過期・點這裡續期'),
  onRenewed: () => { $('relogin').hidden = true; const b = $('btn-reload'); if (appLoaded && b && !b.disabled) b.click(); if (appLoaded && window.STAR_ON_RENEWED) window.STAR_ON_RENEWED(); } });
window.STAR_RENEW = renewUi;
function watch() {
  if (getState().signedIn) $('relogin').hidden = true;
  renewUi.refresh();
}
onChange(watch);

// 可安裝到主畫面（sw.js 不快取）
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {}); }
