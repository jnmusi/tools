// 成長管理室（v14.0.0 改名，原星星管理室新管理端）的啟動：登入 → 讀設定試算表（驗 schema_version）→ 整理成 window.STAR（凍結，同現行管理室）
// → 接上日曆轉接層 window.GAPI、兩台同步 window.SYNC、讀平板 window.KIDFILE、兌換庫 window.LIBRARY、音樂 window.MUSICFILE → 才載入頁面程式。
// 共用 ../star/ 的設定整理、引擎、同步、兌換庫、音樂檔模組，不改它們；meta 的新鍵在頁面程式從 STAR.meta 讀（steps 的 short 欄 v14.1.0 起在 ../star/settings-map.js 讀，跟著那一列的日期走）。
// 權杖只在 shared/auth.js 的記憶體裡；這裡與頁面程式都不把權杖寫進任何 storage。
// v13.2.0 登入頁：第一次登入（first）→ 三步準備（load：確認帳號＝登入與讀帳號 email、讀取設定＝設定試算表與 allowed_admins 比對、連上平板同步＝檢查兩台同步檔與載入頁面）
//          → 讀不到同步檔時「還差一步」（nosync：去選檔、已經選過了再試一次）。整個啟動成功後只把帳號 email 記在這台（localStorage mg-last-account，不存權杖），
//          下次打開顯示「歡迎回來」（back）：繼續＝用那個帳號當 login hint、不跳選帳號畫面；換一個帳號＝忘掉、跳選帳號畫面。
//          不改 shared/auth.js：先載入 Google 登入元件，包一層 initTokenClient，這一次要求時把 prompt 換成 ''（不跳選帳號）或 'select_account'（選帳號）。
// v13.5.0 等候新聞：window.STAR_NEWS（../star/news.js 的函式＋read＝讀設定表 news、news_cats 分頁，沒有這兩個分頁不擋啟動）、
//          MANAGE_ENV.email（這台登入的帳號，新聞的 by 用）；載入 ../star/zhuyin.js（預覽的注音）與 ./news.js（畫面）。
// v13.7.1 續期不跳選帳號：整個啟動成功後也把 email 設成 login hint（shared/auth.js 記在記憶體，登出才清），第一次登入之後的續期、重新登入鈕、背景續期都帶著。
// v13.7.3 用記住的帳號繼續卻登入失敗時：只有帳號真的登不進去才忘掉；自己關掉登入視窗、視窗被擋、元件載不到（KEEP_ON）保留，下次仍是「歡迎回來」。
// v13.7.4 晚歸找得到了（畫面在 app.js／core.js）：開始今晚時一起選晚歸、過了提問時刻先問「今天晚歸嗎？」、記錄中的今晚主卡下面有晚歸開關。
// v13.9.1 「錢」分頁（投資模擬的大人這一邊，./money.js）：最後才載入，載不到不擋啟動；用到時才讀投資模擬的設定表與兩個檔。
// v14.5.0 電腦版（視窗寬 1024 以上）：畫面在 ./pc.js、樣式 ./pc.css；字體 Noto Sans TC 從 Google Fonts 載入，只有電腦版寬度才下載，載不到就用原本的字體。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, getToken, AuthError, setLoginHint } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_RW } from '../shared/settings.js';
import { mountRenew } from '../shared/renew.js?v=2';
import { buildStar, deepFreeze, fillText, TABS, SettingsMapError, VERSION as STAR_VERSION, SPEC_VERSION } from '../star/settings-map.js';
import { makeGapi, CAL_SCOPE, SHEETS_SCOPE } from '../schedule/gapi.js';
import * as SM from '../star/sync.js';
const { makeSync, APPDATA_SCOPE, KID_NAME } = SM;
import { makeLibrary, DRIVE_FILE_SCOPE } from '../star/library.js';
import { makeMusicFile, makeSfx, PLACES, placeOf } from '../star/music-file.js';
import * as NEWS from '../star/news.js';

export const VERSION = '14.11.1';
const SCOPES = [CAL_SCOPE, SHEETS_SCOPE, APPDATA_SCOPE, DRIVE_FILE_SCOPE];
const ONLY = { includeGrantedScopes: false };
// v13.11.0「錢」分頁要寫試算表：這個帳號在「錢」分頁按過同意（MONEY_KEY 記帳號）之後，用記住的帳號繼續時一起要，就不用每次再按。沒按過的人不會多看到這項權限
const MONEY_KEY = 'mg-money-account', moneyOK = () => { try { const v = localStorage.getItem(MONEY_KEY); return !!v && v === lastAccount(); } catch (e) { return false; } };
// 帳號不在 meta allowed_admins、或固定 id 的同步檔這個帳號還讀不到：停在登入頁，不建同步、不寫任何檔（同 6-4 的 star/boot.js）
// v13.1.0：pick＝true 表示是同步檔讀不到（v13.2.0 起換成「還差一步」畫面）；v13.2.0：account＝true 表示帳號不在允許清單（忘掉記住的帳號）
class GateError extends Error { constructor(m, pick, account) { super(m); this.name = 'GateError'; this.pick = !!pick; this.account = !!account; } }
const V = '?v=' + VERSION;
const $ = id => document.getElementById(id);
let appLoaded = false;
/* v14.5.0 電腦版的字體：手機連樣式檔都不抓（link 的 media 只管套不套用，不合條件還是會下載，所以寬度到了才放進頁面） */
const WIDE = window.matchMedia('(min-width:1024px)');
function pcFont() {
  if (!WIDE.matches || document.getElementById('pc-font')) return;
  const l = document.createElement('link'); l.id = 'pc-font'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&display=swap'; document.head.appendChild(l);
}
const DEV = () => (WIDE.matches ? '這台電腦' : '這支手機');
function gateWords() { document.querySelectorAll('#gate [data-dev]').forEach(n => { n.textContent = n.dataset.dev.replace('{dev}', DEV()); }); if ($('gate').dataset.st === 'nosync') $('gate-tag').textContent = GATE_TXT.nosync[1].replace('這支手機', DEV()); }
WIDE.addEventListener('change', () => { pcFont(); gateWords(); });
pcFont();

/* v14.9.0 深色模式：這台自己記（localStorage mg-theme：auto 跟手機或電腦一樣、dark、light；沒記過＝auto），畫面顏色在 style.css 的 data-theme */
const THEME_KEY = 'mg-theme', DARK = window.matchMedia('(prefers-color-scheme:dark)');
function themeGet() { try { const v = localStorage.getItem(THEME_KEY); return v === 'dark' || v === 'light' ? v : 'auto'; } catch (e) { return 'auto'; } }
function themeApply() { const v = themeGet(), on = v === 'dark' || (v === 'auto' && DARK.matches); document.documentElement.dataset.theme = on ? 'dark' : 'light'; document.querySelector('meta[name="theme-color"]').content = on ? '#15181c' : '#0b5d63'; }
window.MG_THEME = { get: themeGet, set: v => { try { localStorage.setItem(THEME_KEY, v); } catch (e) { /* 存不了就照系統 */ } themeApply(); } };
DARK.addEventListener('change', themeApply);
themeApply();

function gateMsg(text, isErr) { const m = $('gate-msg'); m.textContent = text || ''; m.className = 'gmsg' + (isErr ? ' gerr' : ''); }

/* ---------- v13.2.0 登入頁狀態、記住帳號、三步準備 ---------- */
const LAST_KEY = 'mg-last-account';
/* v13.7.3 這幾種登入失敗不是帳號的問題，記住的帳號保留（不回「用 Google 登入」）：
   popup_closed／popup_failed_to_open／unknown＝GIS error_callback 的 err.type；popup＝shared/auth.js 在 err.type 空的時候給的；gis_load＝登入元件載不到 */
const KEEP_ON = ['popup_closed', 'popup_failed_to_open', 'unknown', 'popup', 'gis_load'];
const GATE_TXT = { first: ['成長管理室', '星星、存錢，一個地方看完'], back: ['歡迎回來', '點一下就接著看'], load: ['準備中', '大約兩三秒'], nosync: ['還差一步', '這支手機還沒連上平板的同步檔'] };
function lastAccount() { try { const v = String(localStorage.getItem(LAST_KEY) || '').trim(); return /^[^@\s]+@[^@\s]+$/.test(v) ? v : ''; } catch (e) { return ''; } }
function rememberAccount(em) { try { if (em) localStorage.setItem(LAST_KEY, String(em).trim()); } catch (e) { /* 存不了就下次再選 */ } }
function forgetAccount() { try { localStorage.removeItem(LAST_KEY); } catch (e) { /* 無妨 */ } }
function gateState(st) {
  const g = $('gate'); g.dataset.st = st; $('gate-title').textContent = GATE_TXT[st][0]; $('gate-tag').textContent = GATE_TXT[st][1]; gateWords();
  if (st === 'back') { const em = lastAccount(); $('gate-email').textContent = em; $('gate-av').textContent = (em.charAt(0) || '?').toUpperCase(); }
}
function gateHome() { gateState(lastAccount() ? 'back' : 'first'); }
/** 三步準備：i 之前的打勾、i 那一步轉圈（i＝3 全部打勾） */
function gateStep(i) { [...$('gate-steps').children].forEach((li, k) => { li.className = k < i ? 'ok' : k === i ? 'now' : ''; li.querySelector('.gdot').textContent = k < i ? '✓' : ''; }); }
function drawStars() { const sv = $('gate-stars'); let h = ''; for (let i = 0; i < 34; i++) { const x = Math.random() * 100, y = Math.random() * 100, r = Math.random() * 1.4 + 0.4; h += `<circle class="tw" style="animation-delay:${(Math.random() * 3).toFixed(2)}s" cx="${x.toFixed(1)}%" cy="${y.toFixed(1)}%" r="${r.toFixed(2)}" fill="#fff" opacity=".8"/>`; } sv.innerHTML = h; }
/* Google 登入元件（同 shared/auth.js 載入的那一個）：先載好，包一層讓這一次要求指定 prompt；GIS_MODE＝null 時照 shared/auth.js 原本的 */
const GIS_SRC = 'https://accounts.google.com/gsi/client';
let GIS_MODE = null, gisP = null;
function gisReady() {
  if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
  if (!gisP) gisP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = GIS_SRC; sc.async = true; sc.onload = () => res(); sc.onerror = () => { gisP = null; rej(new AuthError('無法載入 Google 登入元件（網路或被擋）', 'gis_load')); }; document.head.appendChild(sc); });
  return gisP;
}
async function gisPatch() {
  await gisReady();
  const o = window.google.accounts.oauth2; if (o.__mgPrompt) return;
  const init = o.initTokenClient.bind(o);
  o.initTokenClient = cfg => { const c = init(cfg), req = c.requestAccessToken.bind(c), mode = GIS_MODE;
    if (mode) c.requestAccessToken = ov => req(Object.assign({}, ov || {}, { prompt: mode === 'quiet' ? '' : 'select_account' }));
    return c; };
  o.__mgPrompt = true;
}
async function doSignIn(how) {
  if (how === 'switch' && getState().signedIn) await signOut(); /* 換帳號：先放掉這一頁拿到的權杖，才會跳選帳號 */
  if (getState().signedIn) return;
  if (how === 'back') setLoginHint(lastAccount()); else if (how === 'switch') setLoginHint('');
  await gisPatch();
  GIS_MODE = how === 'back' ? 'quiet' : how === 'switch' ? 'choose' : null;
  const extra = how === 'back' && moneyOK();
  try { await signIn(extra ? SCOPES.concat(SHEETS_RW) : SCOPES, ONLY); }
  catch (e) { if (extra && e && e.type === 'scope_missing') { try { localStorage.removeItem(MONEY_KEY); } catch (x) { /* 無妨 */ } } throw e; } // 不同意「錢」那項：下次就不一起要，星星照常能用
  finally { GIS_MODE = null; }
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.async = false;
    s.onload = resolve; s.onerror = () => reject(new Error('載入 ' + src + ' 失敗'));
    document.body.appendChild(s);
  });
}
function showRelogin(text) { $('relogin-msg').textContent = text; $('relogin').hidden = false; }
const isAuthLost = e => !!e && (e.name === 'AuthError' || e.status === 401 || e.code === 'needs_reauth' || e.code === 'not_signed_in');

/* 檔案授權（drive.file）：方案 A 的同步檔、工單表等，每個帳號第一次要用 Google Picker 選一次（../shared/picker.js，由 6-4 同步那邊提供）。
   只在使用者按下時才載入選擇器；設定表沒有 picker_api_key／picker_app_id 時回 null。 */
async function pickIds(S, ids, title) {
  const P = S.picker || {}; if (!P.apiKey || !P.appId || !ids.filter(Boolean).length) return null;
  const m = await import('../shared/picker.js' + V);
  return m.pickFiles({ fileIds: ids.filter(Boolean), apiKey: P.apiKey, appId: P.appId, title });
}
let lastS = null;
async function start(how) {
  if (!isConfigured()) { gateMsg('尚未設定 CLIENT_ID（shared/config.js）。', true); return; }
  if (start.busy) return; start.busy = true;
  const usedSaved = how === 'back';
  gateMsg(''); gateState('load'); gateStep(0);
  try {
    await doSignIn(how);
    let em = '';
    if (SM.accountEmail) { try { em = await SM.accountEmail(googleFetch, DRIVE_FILE_SCOPE); } catch (e) { if (AuthError && e instanceof AuthError) throw e; em = ''; } }
    gateStep(1);
    const raw = await loadSettings(TABS, STAR_SETTINGS_SHEET_ID);
    const S = deepFreeze(buildStar(raw));
    lastS = S;
    window.STAR = S;
    window.STAR_TEXT = fillText;
    const F = S.files || {};
    if (S.accounts && S.accounts.admins && S.accounts.admins.length && SM.accountEmail) {
      if (!em) em = await SM.accountEmail(googleFetch, DRIVE_FILE_SCOPE);
      if (!SM.accountAllowed(em, S.accounts.admins)) { await signOut(); throw new GateError('這個帳號（' + (em || '讀不到 email') + '）不是設定表允許的管理帳號；已登出，請換帳號再登入。', false, true); }
    }
    gateStep(2);
    if (F.live && SM.probeFiles) {
      const pr = await SM.probeFiles(googleFetch, { live: F.live, kid: F.kid });
      if (!pr.ok) throw new GateError('這個帳號還不能使用同步檔（' + pr.missing.join('、') + '）', true);
    }
    window.STAR_NEWS = Object.freeze(Object.assign({}, NEWS, { conf: NEWS.cfg(S.meta), read: () => NEWS.readAll(googleFetch, STAR_SETTINGS_SHEET_ID, SHEETS_SCOPE) })); // v13.5.0 等候新聞
    window.MANAGE_ENV = Object.freeze({ version: VERSION, starVersion: STAR_VERSION, specVersion: SPEC_VERSION, googleFetch, DRIVE_FILE_SCOPE, email: em, getToken, owner: S.libraryOwner || '', places: PLACES, placeOf, signOut: () => { forgetAccount(); return signOut(); },
      ticketId: F.ticket || String((S.meta || {}).ticket_sheet_id || '').trim(), pick: (ids, title) => pickIds(S, ids, title), moneyOn: () => { try { if (em) localStorage.setItem(MONEY_KEY, em); } catch (e) { /* 下次再按一次 */ } } });
    window.GAPI = makeGapi({ googleFetch, tz: S.tz, onAuthLost: () => showRelogin('Google 登入已失效，按這裡重新登入') });
    window.SYNC = makeSync({ googleFetch, readFirst: true, fileId: F.live || undefined,
      canWrite: () => { const st = getState(); return st.signedIn && st.minutesLeft >= 1; },
      onWritten: b => { if (window.STAR_ON_SYNC_OK) window.STAR_ON_SYNC_OK(b); },
      onError: e => { if (window.STAR_ON_SYNC_ERROR) window.STAR_ON_SYNC_ERROR(e); } });
    window.KIDFILE = makeSync({ googleFetch, name: KID_NAME, fileId: F.kid || undefined });
    window.LIBRARY = makeLibrary({ googleFetch, seed: S.library, owner: S.libraryOwner, fileId: F.library || undefined });
    window.MUSICFILE = makeMusicFile({ googleFetch, getToken, ids: F.music, ids2: F.music2 });
    window.SFXFILE = makeSfx({ googleFetch, getToken, ids: F.sfx }); // v13.12.0 駕駛艙音效
    window.STAR_AUTH = Object.freeze({ relogin: () => signIn(SCOPES, ONLY), isAuthLost, getState, onChange });
    $('app').classList.remove('pre-auth');
    await loadScript('../star/engine.js' + V);
    await loadScript('./core.js' + V);
    await loadScript('./ticket.js' + V);
    await loadScript('./pc.js' + V); // v14.5.0 電腦版排法（app.js 啟動時接上）
    await loadScript('./app.js' + V);
    await loadScript('../star/zhuyin.js' + V); // v13.5.0 等候新聞預覽的注音
    await loadScript('./pages.js' + V); // v14.0.0「設定」分頁：背景音樂、獎勵、問題回報
    await loadScript('./news.js' + V); // v13.5.0 等候新聞
    appLoaded = true;
    loadScript('./money.js' + V).catch(e => console.error('理財儲蓄分頁沒載到', e)); // v13.9.1 不擋啟動
    gateStep(3);
    if (em) { rememberAccount(em); setLoginHint(em); } /* 整個啟動成功（含 allowed_admins）才記，只記 email；v13.7.1 也當之後續期的 login hint */
    $('gate').hidden = true;
  } catch (e) {
    let msg;
    if (e instanceof SettingsError || e instanceof SettingsMapError || e instanceof GateError) msg = e.message;
    else if (e instanceof AuthError) msg = e.message;
    else if (e && e.name === 'ApiError') msg = `設定試算表讀取失敗（${e.status}）：${e.message}`;
    else msg = '啟動失敗：' + (e && e.message ? e.message : String(e));
    console.error(e);
    /* 記住的帳號登不進去或不在允許清單：忘掉，回第一次登入 */
    if ((e instanceof GateError && e.account) || (usedSaved && e instanceof AuthError && !KEEP_ON.includes(e.type))) forgetAccount(); /* v13.7.3 同駕駛艙 v12.22.0：自己關掉視窗、視窗被擋、元件載不到時保留記住的帳號 */
    $('gate').hidden = false; if (!appLoaded) $('app').classList.add('pre-auth');
    if (e instanceof GateError && e.pick) { gateState('nosync'); gateMsg(''); }
    else { gateHome(); gateMsg(msg, true); }
    if (appLoaded) showRelogin(msg);
  } finally { start.busy = false; }
}
/* 讀不到同步檔：去選檔（設定表有選擇器金鑰就在這裡開選擇器，選好自動再試；沒有就到 ../setup/） */
async function gatePick() {
  const S = lastS, F = (S && S.files) || {}, go = () => { location.href = '../setup/'; };
  try { const r = S ? await pickIds(S, [F.live, F.kid], '選取兩台同步檔') : null; if (!r) { go(); return; } if (r.action === 'picked') start('retry'); }
  catch (e) { gateMsg('選檔沒有完成：' + (e && e.message ? e.message : String(e)) + '，改到設定頁選檔', true); setTimeout(go, 1500); }
}

$('gate-signin').addEventListener('click', () => start('first'));
$('gate-cont').addEventListener('click', () => start('back'));
$('gate-switch').addEventListener('click', () => { forgetAccount(); setLoginHint(''); gateState('first'); start('switch'); });
$('gate-pick').addEventListener('click', gatePick);
$('gate-retry').addEventListener('click', () => start('retry'));
drawStars(); gateHome(); gisPatch().catch(() => { /* 按登入時再載一次 */ });
$('gate-ver').textContent = '成長管理室 v' + VERSION;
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
