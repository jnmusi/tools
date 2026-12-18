// 星星管理室（新管理端）的啟動：登入 → 讀設定試算表（驗 schema_version）→ 整理成 window.STAR（凍結，同現行管理室）
// → 接上日曆轉接層 window.GAPI、兩台同步 window.SYNC、讀平板 window.KIDFILE、兌換庫 window.LIBRARY、音樂 window.MUSICFILE → 才載入頁面程式。
// 共用 ../star/ 的設定整理、引擎、同步、兌換庫、音樂檔模組，不改它們；新設定鍵（steps 的 short 欄、meta 的新鍵）在這裡從原始列讀。
// 權杖只在 shared/auth.js 的記憶體裡；這裡與頁面程式都不把權杖寫進任何 storage。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, getToken, AuthError } from '../shared/auth.js';
import { loadSettings, SettingsError } from '../shared/settings.js';
import { mountRenew } from '../shared/renew.js?v=2';
import { buildStar, deepFreeze, fillText, TABS, SettingsMapError, VERSION as STAR_VERSION, SPEC_VERSION } from '../star/settings-map.js';
import { makeGapi, CAL_SCOPE, SHEETS_SCOPE } from '../schedule/gapi.js';
import * as SM from '../star/sync.js';
const { makeSync, APPDATA_SCOPE, KID_NAME } = SM;
import { makeLibrary, DRIVE_FILE_SCOPE } from '../star/library.js';
import { makeMusicFile } from '../star/music-file.js';

export const VERSION = '13.1.0';
const SCOPES = [CAL_SCOPE, SHEETS_SCOPE, APPDATA_SCOPE, DRIVE_FILE_SCOPE];
const ONLY = { includeGrantedScopes: false };
// 帳號不在 meta allowed_admins、或固定 id 的同步檔這個帳號還讀不到：停在登入頁，不建同步、不寫任何檔（同 6-4 的 star/boot.js）
// v13.1.0：pick＝true 表示是同步檔讀不到，登入頁多一個「去選檔」（到 ../setup/ 選檔）
class GateError extends Error { constructor(m, pick) { super(m); this.name = 'GateError'; this.pick = !!pick; } }
const V = '?v=' + VERSION;
const $ = id => document.getElementById(id);
let appLoaded = false;

function gateMsg(text, isErr) { const m = $('gate-msg'); m.textContent = text || ''; m.className = 'gmsg' + (isErr ? ' gerr' : ''); }
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.async = false;
    s.onload = resolve; s.onerror = () => reject(new Error('載入 ' + src + ' 失敗'));
    document.body.appendChild(s);
  });
}
function showRelogin(text) { $('relogin-msg').textContent = text; $('relogin').hidden = false; }
const isAuthLost = e => !!e && (e.name === 'AuthError' || e.status === 401 || e.code === 'needs_reauth' || e.code === 'not_signed_in');

/** steps 分頁的 short 欄（選填，兩字短名）：{M:{名稱:短名}, N:{...}}；沒填的由畫面取名稱前兩字。只看新制。 */
function shortMap(rows) {
  const out = { M: {}, N: {} };
  (rows || []).forEach(r => { const sl = String(r.slot || '').trim().toUpperCase(), nm = String(r.name || '').trim(), sh = String(r.short || '').trim();
    if (String(r.mode || '').trim() === 'new' && out[sl] && nm && sh) out[sl][nm] = sh; });
  return out;
}

/* 檔案授權（drive.file）：方案 A 的同步檔、工單表等，每個帳號第一次要用 Google Picker 選一次（../shared/picker.js，由 6-4 同步那邊提供）。
   只在使用者按下時才載入選擇器；設定表沒有 picker_api_key／picker_app_id 時回 null。 */
async function pickIds(S, ids, title) {
  const P = S.picker || {}; if (!P.apiKey || !P.appId || !ids.filter(Boolean).length) return null;
  const m = await import('../shared/picker.js' + V);
  return m.pickFiles({ fileIds: ids.filter(Boolean), apiKey: P.apiKey, appId: P.appId, title });
}
async function start() {
  if (!isConfigured()) { gateMsg('尚未設定 CLIENT_ID（shared/config.js）。', true); return; }
  const btn = $('gate-signin'); btn.disabled = true; $('gate-pick').hidden = true;
  try {
    gateMsg('開啟 Google 登入…');
    await signIn(SCOPES, ONLY);
    gateMsg('讀取設定試算表…');
    const raw = await loadSettings(TABS, STAR_SETTINGS_SHEET_ID);
    const S = deepFreeze(buildStar(raw));
    window.STAR = S;
    window.STAR_TEXT = fillText;
    const F = S.files || {};
    if (S.accounts && S.accounts.admins && S.accounts.admins.length && SM.accountEmail) {
      gateMsg('確認登入帳號…');
      const em = await SM.accountEmail(googleFetch, DRIVE_FILE_SCOPE);
      if (!SM.accountAllowed(em, S.accounts.admins)) { await signOut(); throw new GateError('這個帳號（' + (em || '讀不到 email') + '）不是設定表允許的管理帳號；已登出，請換帳號再登入。'); }
    }
    if (F.live && SM.probeFiles) {
      gateMsg('確認同步檔…');
      const pr = await SM.probeFiles(googleFetch, { live: F.live, kid: F.kid });
      if (!pr.ok) throw new GateError('這個帳號還不能使用同步檔（' + pr.missing.join('、') + '）：按「去選檔」選一次，或請建立者分享給這個帳號。', true);
    }
    window.MANAGE_ENV = Object.freeze({ version: VERSION, starVersion: STAR_VERSION, specVersion: SPEC_VERSION, short: shortMap(raw.steps), googleFetch, DRIVE_FILE_SCOPE, signOut: () => signOut(),
      ticketId: F.ticket || String((S.meta || {}).ticket_sheet_id || '').trim(), pick: (ids, title) => pickIds(S, ids, title) });
    window.GAPI = makeGapi({ googleFetch, tz: S.tz, onAuthLost: () => showRelogin('Google 登入已失效，按這裡重新登入') });
    window.SYNC = makeSync({ googleFetch, readFirst: true, fileId: F.live || undefined,
      canWrite: () => { const st = getState(); return st.signedIn && st.minutesLeft >= 1; },
      onWritten: b => { if (window.STAR_ON_SYNC_OK) window.STAR_ON_SYNC_OK(b); },
      onError: e => { if (window.STAR_ON_SYNC_ERROR) window.STAR_ON_SYNC_ERROR(e); } });
    window.KIDFILE = makeSync({ googleFetch, name: KID_NAME, fileId: F.kid || undefined });
    window.LIBRARY = makeLibrary({ googleFetch, seed: S.library, owner: S.libraryOwner, fileId: F.library || undefined });
    window.MUSICFILE = makeMusicFile({ googleFetch, getToken, ids: F.music, ids2: F.music2 });
    window.STAR_AUTH = Object.freeze({ relogin: () => signIn(SCOPES, ONLY), isAuthLost, getState, onChange });
    $('gate').hidden = true;
    $('app').classList.remove('pre-auth');
    await loadScript('../star/engine.js' + V);
    await loadScript('./core.js' + V);
    await loadScript('./ticket.js' + V);
    await loadScript('./app.js' + V);
    appLoaded = true;
  } catch (e) {
    let msg;
    if (e instanceof SettingsError || e instanceof SettingsMapError || e instanceof GateError) msg = e.message;
    else if (e instanceof AuthError) msg = e.message;
    else if (e && e.name === 'ApiError') msg = `設定試算表讀取失敗（${e.status}）：${e.message}`;
    else msg = '啟動失敗：' + (e && e.message ? e.message : String(e));
    console.error(e);
    $('gate').hidden = false; $('app').classList.add('pre-auth');
    gateMsg(msg, true);
    if (e instanceof GateError && e.pick) $('gate-pick').hidden = false;
    if (appLoaded) showRelogin(msg);
  } finally { btn.disabled = false; }
}

$('gate-signin').addEventListener('click', start);
$('gate-ver').textContent = '星星管理室 v' + VERSION;
$('relogin-btn').addEventListener('click', async () => {
  try { await signIn(SCOPES, ONLY); $('relogin').hidden = true; if (window.MG) window.MG.load(); if (window.STAR_ON_RENEWED) window.STAR_ON_RENEWED(); }
  catch (e) { showRelogin(e && e.message ? e.message : '重新登入沒有完成'); }
});
const renewUi = mountRenew({ scopes: SCOPES, opts: ONLY, pillHost: $('renewhost'), barHost: $('renewbar'),
  pending: () => (appLoaded && window.STAR_SYNC_PENDING ? window.STAR_SYNC_PENDING() : 0),
  pendingText: n => (n ? '有 ' + n + ' 筆還沒同步・點這裡續期' : '登入已過期・點這裡續期'),
  onRenewed: () => { $('relogin').hidden = true; if (appLoaded && window.MG) window.MG.load(); if (appLoaded && window.STAR_ON_RENEWED) window.STAR_ON_RENEWED(); } });
window.STAR_RENEW = renewUi;
onChange(() => { if (getState().signedIn) $('relogin').hidden = true; renewUi.refresh(); });
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {}); }
