// 星星駕駛艙（平板）的啟動：只要「讀設定試算表」與「兩台同步檔」兩個範圍（include_granted_scopes=false，
// 權杖不帶日曆等別的權限）→ 讀設定 → window.STAR → window.SYNC → 載入 ../tablet.js。
// 不載入 app.js、兌換庫、提醒或任何日曆模組；engine.js 只用來算圖卡（哪幾步可選、已好幾顆）。權杖只在 shared/auth.js 的記憶體裡。
// v12.4.0：畫面上的字都帶注音（window.ZY，../zhuyin.js）；錯誤只顯示「打不開，請找爸爸媽媽」與代碼，原文只寫到主控台。
// 代碼：E1 沒設定 CLIENT_ID、E2 登入沒有完成、E3 設定試算表讀不到、E4 設定試算表缺欄或寫錯、E5 程式檔載入失敗、E9 其他。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, getToken, AuthError } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_READONLY } from '../shared/settings.js';
import { buildStar, deepFreeze, fillText, TABS, SettingsMapError, VERSION } from '../star/settings-map.js';
import { makeSync, APPDATA_SCOPE, FILE_SCOPE, KID_NAME, accountEmail, accountAllowed, probeFiles } from '../star/sync.js';
import { makeMusicFile } from '../star/music-file.js';
import * as NEWS from '../star/news.js';

// 6-4：加 drive.file（meta 有 sync_live_id 時讀寫固定 id 的同步檔與音樂格子）；drive.appdata 留到大家都換成固定 id 為止
// 代碼另加：E6 固定 id 的同步檔這個帳號讀不到（還沒在設定頁選檔或沒分享）、E7 登入的不是 meta kid_account 那個帳號（已登出，不寫任何檔）
const SCOPES = [SHEETS_READONLY, APPDATA_SCOPE, FILE_SCOPE];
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
    const F = S.files || {}, stop = (code, msg) => { const e = new Error(msg); e.kidCode = code; return e; };
    if (S.accounts && S.accounts.kid && !accountAllowed(await accountEmail(googleFetch, FILE_SCOPE), [S.accounts.kid])) { await signOut(); throw stop('E7', '登入的不是 meta kid_account 指定的帳號，已登出'); }
    if (F.live && !(await probeFiles(googleFetch, { live: F.live, kid: F.kid })).ok) throw stop('E6', '固定 id 的同步檔這個帳號讀不到：到設定頁（../setup/）選檔，或請建立者分享');
    window.SYNC = makeSync({ googleFetch, fileId: F.live || undefined }); // live.json：只讀
    window.KIDFILE = makeSync({ googleFetch, name: KID_NAME, fileId: F.kid || undefined }); // kid.json：駕駛艙只寫這個
    window.KIDMUSICFILE = makeMusicFile({ googleFetch, getToken, ids: F.music, ids2: F.music2 }); // v12.4.1：大人頁上傳的等待音樂（只讀；6-4 起 meta music_ids 有填就用固定格子）
    // v12.19.0 早餐新聞：設定表 news 分頁（只讀，沒有這個分頁＝照舊放 texts news_1–news_3）與 live.json news 決定等候步驟放哪三則（../star/news.js）
    window.STAR_NEWS = Object.freeze(Object.assign({}, NEWS, { conf: NEWS.cfg(S.meta), read: () => NEWS.readAll(googleFetch, STAR_SETTINGS_SHEET_ID, SHEETS_READONLY) }));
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
