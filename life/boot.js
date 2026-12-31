// 生活節奏（life/）的啟動：登入 → 看得到「生活數據」嗎（看不到就請使用者選一次）→ 接上讀寫模組 → 才載入頁面程式。
// 登入沿用 shared/auth.js，權杖只在它的記憶體裡。網址加 ?demo=1 是假資料模式：不登入、不連線，資料只在這個分頁的記憶體。
import { isConfigured } from '../shared/config.js';
import { signIn, signOut, getState, AuthError, setLoginHint } from '../shared/auth.js';
import { mountRenew } from '../shared/renew.js?v=1';

const VERSION = window.LIFE_VERSION, DEMO = new URLSearchParams(location.search).get('demo') === '1';
// 載入順序有意義：共用的在前、app.js 最後。吃飯節奏改 eat 開頭的檔，首頁與日常紀錄改 home.js、photo.js 和 log 開頭的檔。
const FILES = ['base.js', 'rules.js', 'ui.js', 'timer.js', 'voice-lines.js', 'voice.js', 'fig.js', 'fig3d.js', 'art.js', 'photo.js', 'eat.js', 'eat-report.js', 'eat-write.js', 'eat-plan.js', 'eat-pick.js', 'eat-ask.js', 'eat-food.js', 'eat-ready.js', 'eat-run.js', 'eat-set.js', 'watch.js', 'home-room-data.js', 'home-room.js', 'home.js', 'log-money.js', 'log-meal.js', 'log-supp.js', 'log-water.js', 'log-body.js', 'log-stretch.js', 'nap-sound.js', 'nap-check.js', 'log-nap.js', 'app.js'];
const DEMO_FILES = ['demo.js', 'kit.js']; // 只有假資料模式才載入
const ONLY = { includeGrantedScopes: false }; // 只拿本頁要的權限，不帶同一用戶端在別頁同意過的範圍
const $ = id => document.getElementById(id);
const S = await import('./store.js?v=' + VERSION);
let store = null, loaded = false;

// ---------- 記住帳號、歡迎回來（做法同 day/boot.js，不改 shared/auth.js） ----------
// 只把帳號 email 記在這台（不存權杖）。下次打開先自己試著繼續；被瀏覽器擋下時停在「歡迎回來」，點畫面任何地方繼續。
const LAST_KEY = 'life-last-account';
function lastAccount() { try { const v = String(localStorage.getItem(LAST_KEY) || '').trim(); return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? v : ''; } catch { return ''; } }
function rememberAccount(em) { try { if (em) localStorage.setItem(LAST_KEY, em.trim()); } catch { /* 存不了就下次再選 */ } }
function forgetAccount() { try { localStorage.removeItem(LAST_KEY); } catch { /* 無妨 */ } }
function gate(st, msg, isErr) { $('gate').dataset.st = st; if (st === 'back') $('gate-email').textContent = lastAccount(); say(msg, isErr); }
function say(text, isErr) { const m = $('gate-msg'); m.textContent = text || ''; m.className = 'gmsg' + (isErr ? ' gerr' : ''); }
const home = () => (lastAccount() ? 'back' : 'first');

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let GIS_MODE = null, gisP = null;
const gisOk = () => !!window.google?.accounts?.oauth2;
function gisReady() {
  if (gisOk()) return Promise.resolve();
  if (!gisP) gisP = new Promise((res, rej) => {
    const sc = document.createElement('script'); sc.src = GIS_SRC; sc.async = true;
    sc.onload = () => { if (gisOk()) res(); else { gisP = null; rej(new AuthError('Google 登入元件載入後找不到 oauth2', 'gis_load')); } };
    sc.onerror = () => { gisP = null; rej(new AuthError('無法載入 Google 登入元件（網路或被擋）', 'gis_load')); };
    document.head.appendChild(sc);
  });
  return gisP;
}
// 包一層讓「這一次」要求指定 prompt：quiet＝''（不選帳號）、choose＝select_account；null 時照 shared/auth.js 原本的
async function gisPatch() {
  await gisReady();
  const o = window.google.accounts.oauth2; if (o.__lifePrompt) return;
  const init = o.initTokenClient.bind(o);
  o.initTokenClient = cfg => {
    const c = init(cfg), req = c.requestAccessToken.bind(c), mode = GIS_MODE;
    if (mode) c.requestAccessToken = ov => req({ ...(ov || {}), prompt: mode === 'quiet' ? '' : 'select_account' });
    return c;
  };
  o.__lifePrompt = true;
}
async function doSignIn(how, auto) {
  if (how === 'switch' && getState().signedIn) await signOut(); // 換帳號：先放掉這一頁拿到的權杖，才會跳選帳號
  if (getState().signedIn) return;
  setLoginHint(how === 'back' ? lastAccount() : '');
  if (how !== 'first') await gisPatch();
  GIS_MODE = how === 'back' ? 'quiet' : how === 'switch' ? 'choose' : null;
  const p = signIn(S.scopes, ONLY); // 自動繼續 8 秒沒結果就當被擋，退回點一下繼續（帳號保留）
  try { await (auto ? Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new AuthError('自動繼續逾時', 'auto_timeout')), 8000))]) : p); }
  finally { GIS_MODE = null; }
}
const FORGET_ON = ['login_required', 'interaction_required', 'account_selection_required']; // 只有帳號真的登不進去才忘掉

// ---------- 載入頁面 ----------
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.async = false;
    s.onload = resolve; s.onerror = () => reject(new Error('載入 ' + src + ' 失敗'));
    document.body.appendChild(s);
  });
}
async function show(list) {
  if (!loaded) { // 先同時下載全部，再照清單一個一個執行；有一個載不到就停，不會缺一塊還繼續跑
    const L = list.map(f => './' + f + '?v=' + VERSION);
    L.forEach(src => { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = src; document.head.appendChild(l); });
    window.LIFE_ENV = Object.freeze({ version: VERSION, demo: DEMO, tables: S.TABLES, store: Object.freeze(store), signOut: async () => { forgetAccount(); if (!DEMO) await signOut(); location.reload(); }, pick: pickAgain, pickWatch: S.pickWatch, sheet: DEMO ? '' : S.sheetLink });
    for (const src of L) await loadScript(src);
    loaded = true;
  }
  $('gate').hidden = true; $('wrap').classList.remove('pre-auth');
  await window.LIFE.start();
}
const words = e => (e && e.name === 'ApiError' ? `讀不到「生活數據」（${e.status}）：${e.message}` : e && e.message ? e.message : String(e));

async function enter() { // 已登入：確認看得到檔案，看不到就停在「選一次」
  say('讀取生活數據…');
  S.account().then(em => { if (em) { setLoginHint(em); rememberAccount(em); } });
  if (!await S.canOpen()) { gate('pick'); return; }
  if (!store) {
    store = S.openStore();
    const renew = mountRenew({ scopes: S.scopes, opts: ONLY, pillHost: $('pin-r'), barHost: $('pin'), pending: () => store.status().pending,
      pendingText: n => '登入已過期・' + (n ? n + ' 筆還沒送出・' : '') + '點這裡續期', onRenewed: () => { store.flush(); if (window.LIFE) { window.LIFE.sendAll(); window.LIFE.refresh(true); } } });
    store.onStatus(renew.refresh);
  }
  await show(FILES);
  store.flush(); // 上次沒送完的
}
async function run(fn, keep) {
  if (run.busy) return; run.busy = true;
  const btns = [...document.querySelectorAll('#gate button')]; btns.forEach(b => { b.disabled = true; });
  try { await fn(); }
  catch (e) { console.warn(e); $('gate').hidden = false; $('wrap').classList.add('pre-auth'); if (keep) say(words(e), true); else gate(home(), words(e), true); }
  finally { btns.forEach(b => { b.disabled = false; }); run.busy = false; }
}
function start(how, auto) {
  if (!isConfigured()) { say('尚未設定 CLIENT_ID（shared/config.js）。', true); return; }
  run(async () => {
    say(how === 'back' ? '正在登入…' : '開啟 Google 登入…');
    try { await doSignIn(how, auto); }
    catch (e) {
      if (how === 'back' && e instanceof AuthError && FORGET_ON.includes(e.type)) forgetAccount();
      if (auto && lastAccount()) { gate('back', '點一下畫面繼續'); return; } // 自動繼續被瀏覽器擋：不算錯
      throw e;
    }
    await enter();
  });
}
const pick = () => run(async () => {
  say('開啟檔案選擇器…');
  if (await S.pickSource()) await enter(); else say('還沒有選到「生活數據」。清單是空的話，代表這個帳號看不到那份檔案，請換一個帳號。', true);
}, true);
async function pickAgain() { if (await S.pickSource()) { store.flush(); return true; } return false; } // 用到一半權限被收回

if (DEMO) {
  window.LIFE_DEFS = S.TABLES;
  await loadScript('./' + DEMO_FILES[0] + '?v=' + VERSION);
  store = S.makeStore(window.LIFE_DEMO.env);
  await show([...FILES.slice(0, -1), ...DEMO_FILES.slice(1), ...FILES.slice(-1)]);
} else {
  $('gate-signin').addEventListener('click', () => start('first'));
  $('gate-pick').addEventListener('click', pick);
  document.querySelectorAll('[data-switch]').forEach(b => b.addEventListener('click', () => { forgetAccount(); setLoginHint(''); gate('first'); start('switch'); }));
  // 「歡迎回來」時點畫面任何地方（換一個帳號除外）都繼續，「繼續」鈕也走這裡
  document.addEventListener('click', e => { if ($('gate').hidden || $('gate').dataset.st !== 'back' || run.busy || e.target.closest('[data-switch]')) return; start('back'); });
  gate(home());
  if (lastAccount() && isConfigured()) start('back', true); else gisPatch().catch(() => { /* 按登入時再載一次 */ });
}
// 讓瀏覽器可以把本頁裝到主畫面（sw.js 只快取房間的圖）
if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
