// 星星駕駛艙（平板）的啟動：只要「讀設定試算表」與「兩台同步檔」兩個範圍（include_granted_scopes=false，
// 權杖不帶日曆等別的權限）→ 讀設定 → window.STAR → window.SYNC → 載入 ../tablet.js。
// 不載入 app.js、兌換庫、提醒或任何日曆模組；engine.js 只用來算圖卡（哪幾步可選、已好幾顆）。權杖只在 shared/auth.js 的記憶體裡。
// v12.4.0：畫面上的字都帶注音（window.ZY，../zhuyin.js）；錯誤只顯示「打不開，請找爸爸媽媽」與代碼，原文只寫到主控台。
// 代碼：E1 沒設定 CLIENT_ID、E2 登入沒有完成、E3 設定試算表讀不到、E4 設定試算表缺欄或寫錯、E5 程式檔載入失敗、E9 其他。
// v12.22.0 登入頁照管理端 v13.2.0：整個啟動成功後只把帳號 email 記在這台（localStorage ck-last-account，不存權杖），下次打開顯示「歡迎回來」：
//          繼續＝用那個帳號當 login hint、這一次要求 prompt ''（不跳選帳號畫面）；換一個帳號＝忘掉、prompt 'select_account'。
//          E7（帳號不對）、記住的帳號登不進去、按登出時忘掉。登入後把 email 設成 login hint，之後「點一下繼續」與背景續期都帶著（不跳選帳號）。
//          不改 shared/auth.js；小函式從 manage/boot.js 複製一份（不動管理端）。
// v12.22.2 ① 讀到 email、過了 kid_account 檢查就馬上記（不再等 engine.js／tablet.js 載完；之後 E6、E5、頁面被關都不會害它沒記到）。
//          ② 只有「帳號本身」的錯（FORGET_ON：Google 回 login_required／interaction_required／account_selection_required）才忘掉；
//             關掉視窗、視窗被擋、元件載不到、權限沒勾、其他不明錯誤一律保留。
//          ③ 有記住的帳號時，打開頁面先自己試著「繼續」（不必按）；沒有手勢的彈出視窗多半會被瀏覽器擋，擋了就停在「歡迎回來」、
//             不顯示錯誤代碼、不忘帳號，整個畫面點一下任何地方就繼續。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, getToken, AuthError, setLoginHint } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_READONLY } from '../shared/settings.js';
import { buildStar, deepFreeze, fillText, TABS, SettingsMapError, VERSION } from '../star/settings-map.js';
import { makeSync, APPDATA_SCOPE, FILE_SCOPE, KID_NAME, accountEmail, accountAllowed, probeFiles } from '../star/sync.js';
import { makeMusicFile, makeSfx } from '../star/music-file.js';
import * as NEWS from '../star/news.js';
import * as WEAR from '../star/wear.js';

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
async function doSignIn(how, auto) {
  if (how === 'switch' && getState().signedIn) await signOut(); /* 換帳號：先放掉這一頁拿到的權杖，才會跳選帳號 */
  if (getState().signedIn) return;
  if (how === 'back') setLoginHint(lastAccount()); else if (how === 'switch') setLoginHint('');
  if (how === 'back' || how === 'switch') await gisPatch(); /* 第一次登入照 shared/auth.js 原本的，不必包 */
  GIS_MODE = how === 'back' ? 'quiet' : how === 'switch' ? 'choose' : null;
  const p = signIn(SCOPES, ONLY); /* v12.22.2 自動繼續 8 秒沒結果就當被擋，退回點一下繼續（帳號保留） */
  try { await (auto ? Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new AuthError('自動繼續逾時', 'auto_timeout')), 8000))]) : p); } finally { GIS_MODE = null; }
}
const GATE_BTNS = ['gate-signin', 'gate-cont', 'gate-switch'];
/* v12.22.2 改成只列「帳號真的登不進去」的 Google 錯誤（原本的 KEEP_ON 反過來列，漏列的 unknown、access_denied、scope_missing 等都會誤忘） */
const FORGET_ON = ['login_required', 'interaction_required', 'account_selection_required'];
const isAccountErr = e => e instanceof AuthError && FORGET_ON.includes(e.type);
async function start(how, auto) {
  if (!isConfigured()) { console.error('尚未設定 CLIENT_ID（shared/config.js）。'); gateMsg('打不開，請找爸爸媽媽', 'E1'); return; }
  if (start.busy) return; start.busy = true;
  let signedIn = false; /* v12.22.2 自動繼續只在「登入那一步」沒成時安靜退回；登入後的錯照常顯示代碼 */
  const usedSaved = how === 'back';
  GATE_BTNS.forEach(id => { $(id).disabled = true; });
  try {
    gateMsg('正在登入…');
    await doSignIn(how, auto);
    signedIn = true;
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
    if (em) rememberAccount(em); /* v12.22.2 帳號確定是對的就馬上記（原本等 tablet.js 載完才記） */
    setLoginHint(em); /* v12.22.0 之後「點一下繼續」與背景續期都帶這個帳號，不跳選帳號畫面 */
    if (F.live && !(await probeFiles(googleFetch, { live: F.live, kid: F.kid })).ok) throw stop('E6', '固定 id 的同步檔這個帳號讀不到：到設定頁（../setup/）選檔，或請建立者分享');
    window.SYNC = makeSync({ googleFetch, fileId: F.live || undefined }); // live.json：只讀
    window.KIDFILE = makeSync({ googleFetch, name: KID_NAME, fileId: F.kid || undefined }); // kid.json：駕駛艙只寫這個
    window.KIDMUSICFILE = makeMusicFile({ googleFetch, getToken, ids: F.music, ids2: F.music2 }); // v12.4.1：大人頁上傳的等待音樂（只讀；6-4 起 meta music_ids 有填就用固定格子）
    window.KIDSFX = makeSfx({ googleFetch, getToken, ids: F.sfx }); // v12.24.0 音效檔（只讀；沒填 sfx_ids＝null，播合成音）
    // v12.19.0 等候新聞：設定表 news 分頁（只讀，沒有這個分頁＝照舊放 texts news_1–news_3）與 live.json news 決定等候步驟放哪三則（../star/news.js）
    window.STAR_NEWS = Object.freeze(Object.assign({}, NEWS, { conf: NEWS.cfg(S.meta), read: () => NEWS.readAll(googleFetch, STAR_SETTINGS_SHEET_ID, SHEETS_READONLY) }));
    // v12.29.0 天氣與衣服：設定表 wear 分頁（只讀，沒有＝不啟用）與 Open-Meteo 的氣溫（一般 fetch，不帶權杖）；都由 tablet.js 之後再讀，不擋啟動（../star/wear.js）
    const wp = [], wc = WEAR.cfg(S.meta, wp); if (wp.length) console.error('天氣與衣服的設定不對（W0）：' + wp.join('；'));
    window.STAR_WEAR = Object.freeze(Object.assign({}, WEAR, { conf: wc, read: () => NEWS.readTab(googleFetch, STAR_SETTINGS_SHEET_ID, WEAR.WEAR_TAB, SHEETS_READONLY), load: () => WEAR.fetchTemps(wc) }));
    window.STAR_AUTH = Object.freeze({ relogin: () => signIn(SCOPES, ONLY), isAuthLost, getState, onChange });
    $('gate').hidden = true;
    document.body.classList.add('tablet-mode');
    $('tablet').hidden = false;
    await loadScript('../star/engine.js?v=' + VERSION);
    await loadScript('./stories.js?v=' + VERSION); await loadScript('./scene.js?v=' + VERSION); /* v12.23.0 場景要在 tablet.js 之前 */
    await loadScript('../star/tablet.js?v=' + VERSION);
    tapAny(false);
  } catch (e) {
    const code = e && e.kidCode ? e.kidCode : e instanceof AuthError ? 'E2' : e instanceof SettingsMapError ? 'E4' : (e instanceof SettingsError || (e && e.name === 'ApiError')) ? 'E3' : 'E9';
    console.error('星星駕駛艙啟動失敗（' + code + '）', e);
    if (usedSaved && isAccountErr(e)) forgetAccount(); /* v12.22.2 記住的帳號真的登不進去才忘掉；其他錯誤一律保留 */
    $('gate').hidden = false; $('tablet').hidden = true; document.body.classList.remove('tablet-mode');
    gateHome();
    if (auto && !signedIn && lastAccount()) gateMsg('點一下繼續'); /* v12.22.2 自動繼續被擋（多半是沒有手勢的彈出視窗）：不算錯、不顯示代碼 */
    else gateMsg('打不開，請找爸爸媽媽', code);
    tapAny($('gate').dataset.st === 'back');
  } finally { GATE_BTNS.forEach(id => { $(id).disabled = false; }); start.busy = false; }
}
$('gate-signin').addEventListener('click', () => start('first'));
$('gate-cont').addEventListener('click', () => start('back'));
$('gate-switch').addEventListener('click', () => { forgetAccount(); setLoginHint(''); tapAny(false); gateState('first'); start('switch'); });
/* v12.22.2 「歡迎回來」時整個畫面都是「繼續」：點任何地方（換一個帳號除外）都繼續。iPad 的 Safari 點空白處要 cursor:pointer 才有 click，所以一起設 */
let tapOn = false;
function tapAny(on) { tapOn = !!on; document.body.style.cursor = on ? 'pointer' : ''; document.body.style.minHeight = on ? '100vh' : ''; }
document.addEventListener('click', e => {
  if (!tapOn || $('gate').hidden || $('gate').dataset.st !== 'back' || start.busy) return;
  if (e.target && e.target.closest && e.target.closest('#gate-switch, #gate-cont')) return; /* 這兩顆有自己的處理 */
  start('back');
});
// v12.9.0：長按不跳瀏覽器選單、圖不能拖（點到「檢視圖片」會離開頁面）；一般點擊與捲動不受影響。之後動態產生的圖也設 draggable=false
document.addEventListener('contextmenu', e => e.preventDefault(), true);
document.addEventListener('dragstart', e => e.preventDefault(), true);
const noDrag = root => { if (root && root.querySelectorAll) root.querySelectorAll('img').forEach(i => { i.draggable = false; }); if (root && root.tagName === 'IMG') root.draggable = false; };
noDrag(document);
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(noDrag))).observe(document.documentElement, { childList: true, subtree: true });
ZY.apply(document);
gateHome();
/* v12.22.2 有記住的帳號：打開就自己試著繼續（不必按）。瀏覽器允許這個網站彈出視窗時會直接進去；被擋就停在「歡迎回來」，點一下任何地方繼續 */
if (lastAccount() && isConfigured()) { tapAny(true); start('back', true); }
else gisPatch().catch(() => { /* 按登入時再載一次 */ });
$('gate-ver').textContent = 'v' + VERSION;
$('kid-ver').textContent = 'v' + VERSION;
$('btn-signout').addEventListener('click', async e => { e.stopPropagation(); forgetAccount(); await signOut(); location.reload(); }); // v12.22.0 登出也忘掉記住的帳號
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {}); }
