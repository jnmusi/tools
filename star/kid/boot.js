// 星星駕駛艙（平板）的啟動：只要「讀設定試算表」與「兩台同步檔」兩個範圍（include_granted_scopes=false，
// 權杖不帶日曆等別的權限）→ 讀設定 → window.STAR → window.SYNC → 載入 ../tablet.js。
// 不載入 app.js、兌換庫、提醒或任何日曆模組；engine.js 只用來算圖卡（哪幾步可選、已好幾顆）。權杖只在 shared/auth.js 的記憶體裡。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, AuthError } from '../../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_READONLY } from '../../shared/settings.js';
import { buildStar, deepFreeze, fillText, TABS, SettingsMapError, VERSION } from '../settings-map.js';
import { makeSync, APPDATA_SCOPE, KID_NAME } from '../sync.js';

const SCOPES = [SHEETS_READONLY, APPDATA_SCOPE];
const ONLY = { includeGrantedScopes: false };
const $ = id => document.getElementById(id);
const isAuthLost = e => !!e && (e.name === 'AuthError' || e.status === 401 || e.code === 'needs_reauth' || e.code === 'not_signed_in');

function gateMsg(text, isErr) { const m = $('gate-msg'); m.textContent = text || ''; m.className = 'gmsg' + (isErr ? ' gerr' : ''); }
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.async = false;
    s.onload = resolve; s.onerror = () => reject(new Error('載入 ' + src + ' 失敗'));
    document.body.appendChild(s);
  });
}
async function start() {
  if (!isConfigured()) { gateMsg('尚未設定 CLIENT_ID（shared/config.js）。', true); return; }
  const btn = $('gate-signin'); btn.disabled = true;
  try {
    gateMsg('開啟 Google 登入…');
    await signIn(SCOPES, ONLY);
    gateMsg('讀取設定試算表…');
    const S = deepFreeze(buildStar(await loadSettings(TABS, STAR_SETTINGS_SHEET_ID)));
    window.STAR = S;
    window.STAR_TEXT = fillText;
    window.SYNC = makeSync({ googleFetch }); // live.json：只讀
    window.KIDFILE = makeSync({ googleFetch, name: KID_NAME }); // kid.json：駕駛艙只寫這個
    window.STAR_AUTH = Object.freeze({ relogin: () => signIn(SCOPES, ONLY), isAuthLost, getState, onChange });
    $('gate').hidden = true;
    document.body.classList.add('tablet-mode');
    $('tablet').hidden = false;
    await loadScript('../engine.js?v=' + VERSION);
    await loadScript('../tablet.js?v=' + VERSION);
  } catch (e) {
    let msg;
    if (e instanceof SettingsError || e instanceof SettingsMapError || e instanceof AuthError) msg = e.message;
    else if (e && e.name === 'ApiError') msg = `設定試算表讀取失敗（${e.status}）：${e.message}`;
    else msg = '啟動失敗：' + (e && e.message ? e.message : String(e));
    console.error(e);
    $('gate').hidden = false; $('tablet').hidden = true; document.body.classList.remove('tablet-mode');
    gateMsg(msg, true);
  } finally { btn.disabled = false; }
}
$('gate-signin').addEventListener('click', start);
$('gate-ver').textContent = 'v' + VERSION;
$('kid-ver').textContent = '星星駕駛艙 v' + VERSION;
$('btn-signout').addEventListener('click', async e => { e.stopPropagation(); await signOut(); location.reload(); });
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {}); }
