// 每日行程（day/）的啟動，做法照 schedule/boot.js：登入 → 讀設定試算表（驗 schema_version）→ 整理成 SETTINGS → 接上 Google API 轉接層 → 才載入頁面程式。
// 權杖只在 shared/auth.js 的記憶體裡；這裡與頁面程式都不把權杖寫進任何 storage。
import { isConfigured } from '../shared/config.js';
import { signIn, signOut, getState, getToken, onChange, googleFetch, AuthError, setLoginHint } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_RW } from '../shared/settings.js';
import { mountRenew } from '../shared/renew.js?v=1';
import { mountLoading } from '../shared/loading.js?v=1';
import { buildSettings, TABS, SettingsMapError } from '../schedule/settings-map.js';
import { makeGapi, CAL_SCOPE, SHEETS_SCOPE } from '../schedule/gapi.js';

// 會議放在同一個框裡、共用這一次登入（v0.10.0），所以連會議要的可寫試算表一起要；行程這邊只有 ticket.js 寫試算表，而且只寫工單表
const SCOPES = [CAL_SCOPE, SHEETS_SCOPE, SHEETS_RW];
// 只拿本頁要的權限（include_granted_scopes=false），不帶同一用戶端在別頁同意過的範圍（星星的雲端硬碟等）
const ONLY = { includeGrantedScopes: false };
const $ = id => document.getElementById(id);
let appLoaded = false;
// 讀日曆、算空檔、寫日曆的程式和舊版共用同一份（schedule/），這裡只多載入新版自己的畫面。
// 舊版的 main.js 只負責畫舊畫面與開頁，不載入，由 app.js 接手。順序有意義，不要對調。
const VERSION = window.DAY_VERSION;
const SHARED = ['parse.js', 'rules.js', 'state.js', 'api.js', 'scan.js', 'model.js', 'ui-now.js', 'ui-hub.js', 'ui-daytools.js', 'ui-chat.js', 'ui-card.js', 'ui-ask.js', 'ui-usage.js', 'ui-plan.js', 'ui-grid.js', 'ui-wait.js', 'ui-meet.js', 'ui-rest.js', 'ui-fix.js', 'archive.js', 'ui-planpage.js', 'ops-move.js', 'ops-day.js', 'write.js', 'events.js', 'ui-find.js', 'ui-menu.js'];
const FILES = ['base.js', 'usage.js', 'today.js', 'inbox.js', 'detail.js', 'add.js', 'chat.js', 'plan.js', 'look.js', 'meet.js', 'move.js', 'app.js', 'ticket.js'];
// 共用程式的快取參數跟著舊版的版本號走：舊版發新版，這裡也拿得到新的那一份
async function sharedVersion() {
  const t = await (await fetch('../schedule/version.js', { cache: 'no-cache' })).text();
  const g = k => (t.match(new RegExp(k + " = '([\\d.]+)'")) || [])[1];
  window.SCHEDULE_VERSION = g('SCHEDULE_VERSION'); window.SCHEDULE_SPEC = g('SCHEDULE_SPEC');
  if (!window.SCHEDULE_VERSION) throw new Error('讀不到共用程式的版本號');
  return window.SCHEDULE_VERSION;
}

// ---------- 記住帳號、歡迎回來（做法同 cockpit/boot.js v12.22.2，不改 shared/auth.js） ----------
// 啟動成功後只把帳號 email 記在這台（localStorage，不存權杖）。下次打開先自己試著繼續（不跳選帳號畫面）；
// 沒有手勢的彈出視窗被瀏覽器擋下時停在「歡迎回來」，點畫面任何地方繼續。換一個帳號、登出、Google 說帳號登不進去時忘掉。
const LAST_KEY = 'schedule-last-account';
function lastAccount() { try { const v = String(localStorage.getItem(LAST_KEY) || '').trim(); return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? v : ''; } catch (e) { return ''; } }
function rememberAccount(em) { try { if (em) localStorage.setItem(LAST_KEY, String(em).trim()); } catch (e) { /* 存不了就下次再選 */ } }
function forgetAccount() { try { localStorage.removeItem(LAST_KEY); } catch (e) { /* 無妨 */ } }
function gateState(st) { $('gate').dataset.st = st; if (st === 'back') $('gate-email').textContent = lastAccount(); }
// 載入畫面：登入後到日曆全部讀完之前一直蓋著，不先露出還沒讀好的畫面。讀日曆那一段由 app.js 用 window.DAYLOAD 接著報進度
const LD = mountLoading($('gate-load'));
{ const t = (() => { try { return localStorage.getItem('tools-day-theme-v1'); } catch (e) { return ''; } })() || (/SamsungBrowser/.test(navigator.userAgent) ? 'dark' : ''); if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t; } // 深淺色和裡面一致，載入完不會閃一下
$('gate-day').textContent = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date()).replace(/ ?星期/, '，週').replace(/(\d+)/g, ' $1 ').trim();
function loadOn(p, text, next) { const g = $('gate'); g.hidden = false; g.classList.remove('out'); if (g.dataset.st !== 'load') { LD.reset(); gateState('load'); } LD.to(p, text, next); }
function loadOff() { const g = $('gate'); if (g.hidden || g.dataset.st !== 'load' || g.classList.contains('out')) return; $('wrap').inert = false; g.classList.add('out'); setTimeout(() => { if (g.classList.contains('out')) { g.hidden = true; g.classList.remove('out'); LD.reset(); } }, 400); }
window.DAYLOAD = { to: LD.to, slow: LD.slow, off: loadOff, done: () => LD.done().then(loadOff), on: () => !$('gate').hidden && !$('gate').classList.contains('out') };
function gateHome() { gateState(lastAccount() ? 'back' : 'first'); }
const GIS_SRC = 'https://accounts.google.com/gsi/client';
let GIS_MODE = null, gisP = null;
const gisOk = () => !!(window.google && window.google.accounts && window.google.accounts.oauth2);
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
// 包一層讓「這一次」要求指定 prompt：quiet＝''（不選帳號）、choose＝select_account；GIS_MODE 為 null 時照 shared/auth.js 原本的
async function gisPatch() {
  await gisReady();
  const o = window.google.accounts.oauth2; if (o.__schPrompt) return;
  const init = o.initTokenClient.bind(o);
  o.initTokenClient = cfg => {
    const c = init(cfg), req = c.requestAccessToken.bind(c), mode = GIS_MODE;
    if (mode) c.requestAccessToken = ov => req(Object.assign({}, ov || {}, { prompt: mode === 'quiet' ? '' : 'select_account' }));
    return c;
  };
  o.__schPrompt = true;
}
async function doSignIn(how, auto) {
  if (how === 'switch' && getState().signedIn) await signOut(); // 換帳號：先放掉這一頁拿到的權杖，才會跳選帳號
  if (getState().signedIn) return;
  if (how === 'back') setLoginHint(lastAccount()); else if (how === 'switch') setLoginHint('');
  if (how !== 'first') await gisPatch();
  GIS_MODE = how === 'back' ? 'quiet' : how === 'switch' ? 'choose' : null;
  const p = signIn(SCOPES, ONLY); // 自動繼續 8 秒沒結果就當被擋，退回點一下繼續（帳號保留）
  try { await (auto ? Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new AuthError('自動繼續逾時', 'auto_timeout')), 8000))]) : p); }
  finally { GIS_MODE = null; }
}
const GATE_BTNS = ['gate-signin', 'gate-cont', 'gate-switch'];
const FORGET_ON = ['login_required', 'interaction_required', 'account_selection_required']; // 只有帳號真的登不進去才忘掉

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
// 先同時下載全部檔案，再照清單一個一個執行；有一個載不到就停，不會缺一塊還繼續跑
async function loadScripts(list, tick) {
  list.forEach(src => { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = src; document.head.appendChild(l); });
  for (let i = 0; i < list.length; i++) { await loadScript(list[i]); if (tick) tick((i + 1) / list.length); }
}

function showRelogin(text) {
  $('relogin-msg').textContent = text;
  $('relogin').hidden = false;
}

async function start(how, auto) {
  if (!isConfigured()) { gateMsg('尚未設定 CLIENT_ID 或設定試算表 id（shared/config.js）。', true); return; }
  if (start.busy) return; start.busy = true;
  let signedIn = false;
  GATE_BTNS.forEach(id => { $(id).disabled = true; });
  try {
    if (how === 'back') loadOn(4, '登入', 14); else gateMsg('開啟 Google 登入…');
    await doSignIn(how, auto);
    signedIn = true;
    gateMsg(''); loadOn(14, '讀取設定', 26);
    const raw = await loadSettings(TABS);
    const S = buildSettings(raw);
    window.SETTINGS = Object.freeze(S);
    const em = (S.cal && S.cal.personal && S.cal.personal.id) || '';
    setLoginHint(em); // 續期帶帳號提示（會議網頁版第 3 步）
    rememberAccount(em); // v1.2.11 設定讀得到就記，之後的錯不會害它沒記到
    window.GAPI = makeGapi({ googleFetch: fetchG, tz: S.tz, onAuthLost: () => showRelogin('Google 登入已失效，按這裡重新登入後再按「重新讀取」') });
    // 換日曆：Google 的搬移，事件編號不變
    window.DAYMOVE = (cal, id, dest) => fetchG(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(id)}/move?destination=${encodeURIComponent(dest)}&sendUpdates=none`, [CAL_SCOPE], { method: 'POST' });
    // 工單（ticket.js）：表的 id、代號、環節選單在設定試算表 meta；硬碟權限只在附截圖那一下才要
    const mt = raw.meta || {};
    window.DAYCF = { models: mt.day_model_ids || '', pcs: mt.day_computers || '' }; // 開對話（chat.js）：模型代號、有哪幾台電腦；沒填用頁面預設
    window.DAYTK = { ok: () => getState().signedIn, sheet: mt.day_ticket_sheet_id || '', code: mt.day_ticket_code || 'DAY', parts: mt.day_ticket_parts || '',
      sheets: (url, init) => fetchG(url, [SHEETS_RW], init), drive: (url, init) => fetchG(url, ['https://www.googleapis.com/auth/drive.file'], init) };
    $('wrap').inert = true; $('wrap').classList.remove('pre-auth'); // 先排版、還蓋著，讀完日曆才掀開
    loadOn(26, '準備畫面', 36);
    const sv = await sharedVersion();
    await loadScripts([...SHARED.map(f => '../schedule/' + f + '?v=' + sv), ...FILES.map(f => './' + f + '?v=' + VERSION)], x => LD.to(26 + 10 * x, '', 40));
    appLoaded = true;
  } catch (e) {
    let msg;
    if (e instanceof SettingsError || e instanceof SettingsMapError) msg = e.message;
    else if (e instanceof AuthError) msg = e.message;
    else if (e && e.name === 'ApiError') msg = `設定試算表讀取失敗（${e.status}）：${e.message}`;
    else msg = '啟動失敗：' + (e && e.message ? e.message : String(e));
    console.error(e);
    if (how === 'back' && e instanceof AuthError && FORGET_ON.includes(e.type)) forgetAccount();
    $('gate').hidden = false; $('gate').classList.remove('out');
    $('wrap').inert = false; $('wrap').classList.add('pre-auth');
    gateHome();
    if (auto && !signedIn && lastAccount()) gateMsg('點一下畫面繼續'); // 自動繼續被瀏覽器擋：不算錯
    else gateMsg(msg, true);
    if (appLoaded) showRelogin(msg);
  } finally {
    GATE_BTNS.forEach(id => { $(id).disabled = false; });
    start.busy = false;
  }
}

$('gate-signin').addEventListener('click', () => start('first'));
$('gate-switch').addEventListener('click', () => { forgetAccount(); setLoginHint(''); gateState('first'); start('switch'); });
// 「歡迎回來」時點畫面任何地方（換一個帳號除外）都繼續，「繼續」鈕也走這裡
document.addEventListener('click', e => {
  if ($('gate').hidden || $('gate').dataset.st !== 'back' || start.busy) return;
  if (e.target && e.target.closest && e.target.closest('#gate-switch')) return;
  start('back');
});
gateHome();
if (lastAccount() && isConfigured()) start('back', true);
else gisPatch().catch(() => { /* 按登入時再載一次 */ });

// 重新登入：權杖過期或 401 後，背景續期沒有使用者點擊會被瀏覽器擋，改請使用者點一下
$('relogin-btn').addEventListener('click', async () => {
  try {
    await signIn(SCOPES, ONLY);
    $('relogin').hidden = true;
    const b = $('btn-rescan'); if (b && !b.disabled) b.click();
  } catch (e) {
    showRelogin(e && e.message ? e.message : '重新登入沒有完成');
  }
});
document.addEventListener('click', async e => { if (!e.target.closest || !e.target.closest('#btn-signout')) return; forgetAccount(); await signOut(); location.reload(); });

// 續登（會議網頁版第 3 步）：剩 10 分鐘頁首出黃色「續期」小鈕，過期頁首整條黃底，點一下就續期、不用重新登入；
// 續期後自動重新讀取。原本底部的快到期／已過期提示改由這裡顯示，底部那條只留給讀寫時發現登入失效（onAuthLost）。
const renewUi = mountRenew({ scopes: SCOPES, opts: ONLY, pillHost: $('pin'), barHost: $('pin'), pendingText: () => '登入已過期・點畫面任何地方就續期',
  onRenewed: () => { $('relogin').hidden = true; setTimeout(() => { const b = $('btn-rescan'); if (appLoaded && b && !b.disabled) b.click(); }, 300); } }); // 晚一點才重讀：先讓點的那一下要做的事開始
function watch() {
  if (getState().signedIn) $('relogin').hidden = true;
  renewUi.refresh();
}
onChange(watch);

// 過期後（v0.11.2）：沒有人點就不自己開 Google 視窗（一定被瀏覽器擋，只會留下紅字），等使用者點畫面任何地方，就用那一下續期；
// 那一下原本要做的事（例如寫日曆）等續期好了接著做。續期沒成功時，一分鐘內不再搶點擊，改點黃底那條。
let renewing = null, renewBad = 0;
document.addEventListener('click', e => {
  if (!appLoaded || renewing || !getState().expired || Date.now() - renewBad < 60_000) return;
  if (!e.isTrusted) return; // 程式自己按的不算點擊，瀏覽器一樣會擋
  if (e.target && e.target.closest && e.target.closest('.renew-bar,.renew-pill,#relogin,#gate,#btn-signout')) return;
  renewing = renewUi.renew().then(ok => { renewBad = ok ? 0 : Date.now(); }).finally(() => { renewing = null; });
}, true);
async function fetchG(url, scopes, init) {
  if (renewing) await renewing;
  if (getState().expired) throw new AuthError('登入已過期，點一下畫面就續期', 'expired');
  return googleFetch(url, scopes, init);
}

// ---------- 會議借用這裡的登入（v0.10.0）：權杖只在記憶體裡交給同一個網站的會議框，不寫進任何 storage ----------
// click＝使用者剛按了什麼（可以開 Google 視窗）；bad＝手上這把被 Google 退回，要換新的
const FULL = 55, LOW = 6; // 分鐘：按「開始會議」時不到 55 分就換一把滿的；背景換新時至少要剩 6 分
let taking = null;
const pack = async () => ({ access_token: await getToken(SCOPES), expires_in: getState().minutesLeft * 60, scope: getState().scopes.join(' ') });
window.DAYAUTH = {
  ready: () => getState().signedIn,
  async take(click, bad) {
    const st = getState();
    if (!bad && st.signedIn && st.minutesLeft >= (click ? FULL : LOW)) return pack();
    if (click) { if (!taking) taking = signIn(SCOPES, ONLY).finally(() => { taking = null; }); await taking; return pack(); }
    // 沒有點擊時不自己開視窗，等這一頁換到新的再給；換不到就回報，兩邊都出現「續期」
    return new Promise((ok, no) => { const off = onChange(s => { if (s.signedIn && s.minutesLeft >= LOW) { off(); ok(pack()); } else if (!s.signedIn) { off(); no(new AuthError('登入已過期', 'expired')); } }); });
  },
  async out() { forgetAccount(); await signOut(); location.reload(); },
};
onChange(s => { const f = document.querySelector('#mt iframe'), w = f && f.contentWindow; if (s.signedIn && s.minutesLeft >= LOW && w && w.mtgToken) w.mtgToken(); });

// 註冊 service worker，讓瀏覽器可把本頁安裝到主畫面（sw.js 不快取）
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function(){}); }
