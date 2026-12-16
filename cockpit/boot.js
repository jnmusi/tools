// 星星駕駛艙（平板）的啟動：只要「讀設定試算表」與「兩台同步檔」兩個範圍（include_granted_scopes=false，
// 權杖不帶日曆等別的權限）→ 讀設定 → window.STAR → window.SYNC → 載入 ../tablet.js。
// 不載入 app.js、兌換庫、提醒或任何日曆模組；engine.js 只用來算圖卡（哪幾步可選、已好幾顆）。權杖只在 shared/auth.js 的記憶體裡。
// v12.4.0：畫面上的字都帶注音（window.ZY，../zhuyin.js）；錯誤只顯示「打不開，請找爸爸媽媽」與代碼，原文只寫到主控台。
// 代碼：E1 沒設定 CLIENT_ID、E2 登入沒有完成、E3 設定試算表讀不到、E4 設定試算表缺欄或寫錯、E5 程式檔載入失敗、E9 其他。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, getToken, AuthError } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_READONLY } from '../shared/settings.js';
import { buildStar, deepFreeze, fillText, TABS, SettingsMapError, VERSION } from '../star/settings-map.js';
import { makeSync, APPDATA_SCOPE, KID_NAME } from '../star/sync.js';
import { makeMusicFile } from '../star/music-file.js';

const SCOPES = [SHEETS_READONLY, APPDATA_SCOPE];
const ONLY = { includeGrantedScopes: false };
const $ = id => document.getElementById(id);
const isAuthLost = e => !!e && (e.name === 'AuthError' || e.status === 401 || e.code === 'needs_reauth' || e.code === 'not_signed_in');

const ZY = window.ZY;
function gateMsg(text, code) {
  const m = $('gate-msg'); m.className = 'gmsg' + (code ? ' gerr' : '');
  m.innerHTML = text ? ZY.fixed(text) + (code ? '<span class="gcode">（' + code + '）</span>' : '') : '';
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.async = false;
    s.onload = resolve; s.onerror = () => { const e = new Error('載入 ' + src + ' 失敗'); e.kidCode = 'E5'; reject(e); };
    document.body.appendChild(s);
  });
}
async function start() {
  if (!isConfigured()) { console.error('尚未設定 CLIENT_ID（shared/config.js）。'); gateMsg('打不開，請找爸爸媽媽', 'E1'); return; }
  const btn = $('gate-signin'); btn.disabled = true;
  try {
    gateMsg('正在登入…');
    await signIn(SCOPES, ONLY);
    gateMsg('正在準備…');
    const S = deepFreeze(buildStar(await loadSettings(TABS, STAR_SETTINGS_SHEET_ID)));
    window.STAR = S;
    window.STAR_TEXT = fillText;
    window.SYNC = makeSync({ googleFetch }); // live.json：只讀
    window.KIDFILE = makeSync({ googleFetch, name: KID_NAME }); // kid.json：駕駛艙只寫這個
    window.KIDMUSICFILE = makeMusicFile({ googleFetch, getToken }); // v12.4.1：大人頁上傳的等待音樂（只讀）
    window.STAR_AUTH = Object.freeze({ relogin: () => signIn(SCOPES, ONLY), isAuthLost, getState, onChange });
    $('gate').hidden = true;
    document.body.classList.add('tablet-mode');
    $('tablet').hidden = false;
    await loadScript('../star/engine.js?v=' + VERSION);
    await loadScript('../star/tablet.js?v=' + VERSION);
  } catch (e) {
    const code = e && e.kidCode ? e.kidCode : e instanceof AuthError ? 'E2' : e instanceof SettingsMapError ? 'E4' : (e instanceof SettingsError || (e && e.name === 'ApiError')) ? 'E3' : 'E9';
    console.error('星星駕駛艙啟動失敗（' + code + '）', e);
    $('gate').hidden = false; $('tablet').hidden = true; document.body.classList.remove('tablet-mode');
    gateMsg('打不開，請找爸爸媽媽', code);
  } finally { btn.disabled = false; }
}
$('gate-signin').addEventListener('click', start);
// v12.9.0：長按不跳瀏覽器選單、圖不能拖（點到「檢視圖片」會離開頁面）；一般點擊與捲動不受影響。之後動態產生的圖也設 draggable=false
document.addEventListener('contextmenu', e => e.preventDefault(), true);
document.addEventListener('dragstart', e => e.preventDefault(), true);
const noDrag = root => { if (root && root.querySelectorAll) root.querySelectorAll('img').forEach(i => { i.draggable = false; }); if (root && root.tagName === 'IMG') root.draggable = false; };
noDrag(document);
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(noDrag))).observe(document.documentElement, { childList: true, subtree: true });
ZY.apply(document);
$('gate-ver').textContent = 'v' + VERSION;
$('kid-ver').textContent = 'v' + VERSION;
$('btn-signout').addEventListener('click', async e => { e.stopPropagation(); await signOut(); location.reload(); });
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {}); }
