// 星星駕駛艙（平板）的啟動：只要「讀設定試算表」與「兩台同步檔」兩個範圍（include_granted_scopes=false，
// 權杖不帶日曆等別的權限）→ 讀設定 → window.STAR → window.SYNC → 載入 ../tablet.js。
// 不載入 app.js、兌換庫、提醒或任何日曆模組；engine.js 只用來算圖卡（哪幾步可選、已好幾顆）。權杖只在 shared/auth.js 的記憶體裡。
// v12.4.0：畫面上的字都帶注音（window.ZY，../zhuyin.js）；錯誤只顯示「打不開，請找爸爸媽媽」與代碼，原文只寫到主控台。
// 代碼：E1 沒設定 CLIENT_ID、E2 登入沒有完成、E3 設定試算表讀不到、E4 設定試算表缺欄或寫錯、E5 程式檔載入失敗、E9 其他。
// v12.22.0 登入頁照管理端 v13.2.0：整個啟動成功後只把帳號 email 記在這台（localStorage ck-last-account，不存權杖），下次打開顯示「歡迎回來」：
//          繼續＝用那個帳號當 login hint、這一次要求 prompt ''（不跳選帳號畫面）；換一個帳號＝忘掉、prompt 'select_account'。
//          E7（帳號不對）、記住的帳號登不進去、按登出時忘掉。登入後把 email 設成 login hint，之後「點一下繼續」與背景續期都帶著（不跳選帳號）。
//          不改 shared/auth.js；小函式從 manage/boot.js 複製一份（不動管理端）。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, getToken, AuthError, setLoginHint } from '../shared/auth.js';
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
/* ---------- v12.22.0 記住帳號、歡迎回來（同 manage/boot.js v13.2.0） ---------- */
const LAST_KEY = 'ck-last-account';
function lastAccount() { try { const v = String(localStorage.getItem(LAST_KEY) || '').trim(); return /^[^@\s]+@[^@\s]+$/.test(v) ? v : ''; } catch (e) { return ''; } }
function rememberAccount(em) { try { if (em) localStorage.setItem(LAST_KEY, String(em).trim()); } catch (e) { /* 存不了就下次再請大人選 */ } }
function forgetAccount() { try { localStorage.removeItem(LAST_KEY); } catch (e) { /* 無妨 */ } }
function gateState(st) { $('gate').dataset.st = st; if (st === 'back') $('gate-email').textContent = lastAccount(); }
function gateHome() { gateState(lastAccount() ? 'back' : 'first'); }
/* Google 登入元件（同 shared/auth.js 載入的那一個）：先載好，包一層讓這一次要求指定 prompt；GIS_MODE＝null 時照 shared/auth.js 原本的 */
const GIS_SRC = 'https://accounts.google.com/gsi/client';
let GIS_MODE = null, gisP = null;
function gisReady() {
  if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
  if (!gisP) gisP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = GIS_SRC; sc.async = true;
    sc.onload = () => (window.google && window.google.accounts && window.google.accounts.oauth2 ? res() : (gisP = null, rej(new AuthError('Google 登入元件載入後找不到 oauth2', 'gis_load')))); sc.onerror = () => { gisP = null; rej(new AuthError('無法載入 Google 登入元件（網路或被擋）', 'gis_load')); }; document.head.appendChild(sc); });
  return gisP;
}
async function gisPatch() {
  await gisReady();
  const o = window.google.accounts.oauth2; if (o.__ckPrompt) return;
  const init = o.initTokenClient.bind(o);
  o.initTokenClient = cfg => { const c = init(cfg), req = c.requestAccessToken.bind(c), mode = GIS_MODE;
    if (mode) c.requestAccessToken = ov => req(Object.assign({}, ov || {}, { prompt: mode === 'quiet' ? '' : 'select_account' }));
    return c; };
  o.__ckPrompt = true;
}
async function doSignIn(how) {
  if (how === 'switch' && getState().signedIn) await signOut(); /* 換帳號：先放掉這一頁拿到的權杖，才會跳選帳號 */
  if (getState().signedIn) return;
  if (how === 'back') setLoginHint(lastAccount()); else if (how === 'switch') setLoginHint('');
  if (how === 'back' || how === 'switch') await gisPatch(); /* 第一次登入照 shared/auth.js 原本的，不必包 */
  GIS_MODE = how === 'back' ? 'quiet' : how === 'switch' ? 'choose' : null;
  try { await signIn(SCOPES, ONLY); } finally { GIS_MODE = null; }
}
const GATE_BTNS = ['gate-signin', 'gate-cont', 'gate-switch'];
const KEEP_ON = ['popup_closed', 'popup_failed_to_open', 'gis_load']; /* 這幾種不是帳號的問題，記住的帳號保留 */
async function start(how) {
  if (!isConfigured()) { console.error('尚未設定 CLIENT_ID（shared/config.js）。'); gateMsg('打不開，請找爸爸媽媽', 'E1'); return; }
  if (start.busy) return; start.busy = true;
  const usedSaved = how === 'back';
  GATE_BTNS.forEach(id => { $(id).disabled = true; });
  try {
    gateMsg('正在登入…');
    await doSignIn(how);
    gateMsg('正在準備…');
    const S = deepFreeze(buildStar(await loadSettings(TABS, STAR_SETTINGS_SHEET_ID)));
    window.STAR = S;
    window.STAR_TEXT = fillText;
    const F = S.files || {}, stop = (code, msg) => { const e = new Error(msg); e.kidCode = code; return e; };
    let em = '';
    if (S.accounts && S.accounts.kid) {
      em = await accountEmail(googleFetch, FILE_SCOPE);
      if (!accountAllowed(em, [S.accounts.kid])) { forgetAccount(); await signOut(); throw stop('E7', '登入的不是 meta kid_account 指定的帳號，已登出'); }
    } else { try { em = await accountEmail(googleFetch, FILE_SCOPE); } catch (e) { if (e instanceof AuthError) throw e; em = ''; } } /* 沒設 kid_account：讀不到 email 也照常開，只是不記 */
    setLoginHint(em); /* v12.22.0 之後「點一下繼續」與背景續期都帶這個帳號，不跳選帳號畫面 */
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
    if (em) rememberAccount(em); /* v12.22.0 整個啟動成功（含 kid_account）才記，只記 email */
  } catch (e) {
    const code = e && e.kidCode ? e.kidCode : e instanceof AuthError ? 'E2' : e instanceof SettingsMapError ? 'E4' : (e instanceof SettingsError || (e && e.name === 'ApiError')) ? 'E3' : 'E9';
    console.error('星星駕駛艙啟動失敗（' + code + '）', e);
    if (usedSaved && e instanceof AuthError && !KEEP_ON.includes(e.type)) forgetAccount(); /* 記住的帳號真的登不進去才忘掉，回第一次登入；大人自己關掉視窗、視窗被擋、元件載不到時保留（v12.22.0） */
    $('gate').hidden = false; $('tablet').hidden = true; document.body.classList.remove('tablet-mode');
    gateHome(); gateMsg('打不開，請找爸爸媽媽', code);
  } finally { GATE_BTNS.forEach(id => { $(id).disabled = false; }); start.busy = false; }
}
$('gate-signin').addEventListener('click', () => start('first'));
$('gate-cont').addEventListener('click', () => start('back'));
$('gate-switch').addEventListener('click', () => { forgetAccount(); setLoginHint(''); gateState('first'); start('switch'); });
// v12.9.0：長按不跳瀏覽器選單、圖不能拖（點到「檢視圖片」會離開頁面）；一般點擊與捲動不受影響。之後動態產生的圖也設 draggable=false
document.addEventListener('contextmenu', e => e.preventDefault(), true);
document.addEventListener('dragstart', e => e.preventDefault(), true);
const noDrag = root => { if (root && root.querySelectorAll) root.querySelectorAll('img').forEach(i => { i.draggable = false; }); if (root && root.tagName === 'IMG') root.draggable = false; };
noDrag(document);
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(noDrag))).observe(document.documentElement, { childList: true, subtree: true });
ZY.apply(document);
gateHome(); gisPatch().catch(() => { /* 按登入時再載一次 */ });
$('gate-ver').textContent = 'v' + VERSION;
$('kid-ver').textContent = 'v' + VERSION;
$('btn-signout').addEventListener('click', async e => { e.stopPropagation(); forgetAccount(); await signOut(); location.reload(); }); // v12.22.0 登出也忘掉記住的帳號
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {}); }
