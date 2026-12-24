// 投資模擬 小孩頁的啟動：登入（平板用小孩帳號；大人帳號也可以開來看）→ 讀帳號設定與投資模擬設定表 → 讀兩個雲端檔 → 開始。
// 權限只要「讀試算表」與「選過的檔」兩個（include_granted_scopes=false）；權杖只在 shared/auth.js 的記憶體裡。登入做法同星星駕駛艙。
// 存檔：每動一下先存在這台（localStorage），再寫進 money-kid.json；寫不進去時右上角出現「點一下繼續」，連上後補寫，紀錄不會不見。
// 每 20 秒讀一次大人那邊的檔（這週給哪幾顆硬幣、這週不給、對帳），換日、換週也在這時候補上。
// 代碼：E1 沒設定、E2 登入沒完成、E3 設定表讀不到、E4 設定表寫錯、E5 程式檔載不到、E6 還沒選檔、E7 帳號不對、E9 其他。
// 網址 ?demo=1＝示範：假的錢、不登入、不碰雲端，關掉就消失；&day=YYYY-MM-DD 可指定從哪天開始。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, AuthError, setLoginHint } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_READONLY } from '../shared/settings.js';
import { parseAccess } from '../star/settings-map.js';
import { accountEmail, accountAllowed } from '../star/sync.js';
import { loadMoney, readJson, writeJson, FILE_SCOPE, VERSION } from './store.js?v=1.0.0';

const E = window.Engine, ZY = window.ZY, Q = new URLSearchParams(location.search), DEMO = Q.get('demo') === '1';
const SCOPES = [SHEETS_READONLY, FILE_SCOPE], ONLY = { includeGrantedScopes: false };
const $ = id => document.getElementById(id);
const LAST_KEY = 'money-last-account', LOCAL_KEY = 'money-kid-state', POLL_MS = 20000;
let state = null, live = null, ids = null, baseRev = 0, dirty = false, writing = false, timer = 0, acc = null, demoDay = '';

/* ---------- 給 app.js 用 ---------- */
const today = () => (DEMO ? demoDay : E.toYmd(new Date()));
/** 大人還沒按開始＝null。大人重新開始（run 換了）就換一份新的。 */
function build() {
  if (!live || !live.run || !live.run.id) { state = null; return false; }
  let ch = false;
  if (!state || state.run !== live.run.id) { state = E.fromRun(live.run); baseRev = 0; ch = true; }
  if (E.applyLive(state, live, today())) ch = true;
  if (ch) { state.rev = (state.rev || 0) + 1; save(state); }
  return ch;
}
function save(s) {
  if (DEMO) return;
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(s)); } catch (e) { /* 存不了就只靠雲端 */ }
  dirty = true; clearTimeout(timer); timer = setTimeout(flush, 500);
}
async function flush() {
  if (DEMO || !dirty || writing || !ids) return;
  if (!getState().signedIn) { linkUi(true); return; }
  writing = true;
  try {
    const far = await readJson(googleFetch, ids.kid), fs = far && far.state;
    if (fs && state && fs.run === state.run && (fs.rev || 0) > baseRev && E.checkState(fs)) { // 另一台存了比較新的：用它的
      state = fs; baseRev = fs.rev; dirty = false; try { localStorage.setItem(LOCAL_KEY, JSON.stringify(fs)); } catch (e) { /* 無妨 */ }
      window.MONEY_APP.refresh();
    } else { dirty = false; const rev = state.rev; await writeJson(googleFetch, ids.kid, { v: 1, updatedAt: new Date().toISOString(), state }); baseRev = rev; }
    linkUi(false);
  } catch (e) { dirty = true; console.warn('存檔沒有完成，稍後再試', e); linkUi(true); }
  finally { writing = false; if (dirty && getState().signedIn) { clearTimeout(timer); timer = setTimeout(flush, 4000); } }
}
window.MONEY = {
  demo: DEMO, version: VERSION, save,
  state() { build(); return state; },
  demoNext() { demoDay = E.weekOf(state, demoDay) < 1 ? state.startYmd : E.addDays(E.weekStart(state, E.weekOf(state, demoDay)), 7); window.MONEY_APP.refresh(); }
};

/* ---------- 右上角「點一下繼續」 ---------- */
function linkUi(on) { const b = $('link'); if (on && b.hidden) b.innerHTML = ZY.html('點一下繼續'); b.hidden = !on; }
$('link').addEventListener('click', async () => { try { if (!getState().signedIn) await signIn(SCOPES, ONLY); await poll(); await flush(); } catch (e) { console.warn(e); } });

/* ---------- 進門 ---------- */
function gate(msg, btns, code, who) {
  $('gate').hidden = false; $('gatemsg').innerHTML = msg ? ZY.html(msg) : ''; $('gatecode').textContent = code || ''; $('gatewho').textContent = who || ''; $('gatebtns').innerHTML = '';
  (btns || []).forEach(([label, fn, cls]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cbtn ' + (cls || 'gold'); b.innerHTML = ZY.html(label); b.addEventListener('click', fn); $('gatebtns').appendChild(b); });
}
const last = { get() { try { const v = String(localStorage.getItem(LAST_KEY) || '').trim(); return /^[^@\s]+@[^@\s]+$/.test(v) ? v : ''; } catch (e) { return ''; } }, set(v) { try { if (v) localStorage.setItem(LAST_KEY, v); else localStorage.removeItem(LAST_KEY); } catch (e) { /* 無妨 */ } } };
function home(code) { const em = last.get(); if (em) gate(code ? '打不開，請找爸爸媽媽' : '歡迎回來', [['繼續', () => start('back')], ['換一個帳號', () => { last.set(''); setLoginHint(''); start('switch'); }, 'lnk']], code, em); else gate(code ? '打不開，請找爸爸媽媽' : '請爸爸媽媽幫忙登入', [['登入', () => start('first')]], code); }
/* 包一層 Google 登入元件，讓「繼續」不跳選帳號、「換一個帳號」一定跳（同星星駕駛艙 v12.22） */
let GIS_MODE = null;
async function gisPatch() {
  if (!(window.google && window.google.accounts && window.google.accounts.oauth2)) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = res; s.onerror = () => rej(new AuthError('無法載入 Google 登入元件', 'gis_load')); document.head.appendChild(s); });
  const o = window.google.accounts.oauth2; if (o.__moPrompt) return; const init = o.initTokenClient.bind(o);
  o.initTokenClient = cfg => { const c = init(cfg), req = c.requestAccessToken.bind(c), m = GIS_MODE; if (m) c.requestAccessToken = ov => req(Object.assign({}, ov || {}, { prompt: m === 'quiet' ? '' : 'select_account' })); return c; };
  o.__moPrompt = true;
}
const FORGET_ON = ['login_required', 'interaction_required', 'account_selection_required'];
class KidError extends Error { constructor(code, m) { super(m); this.code = code; } }
async function start(how, auto) {
  if (start.busy) return; start.busy = true; let signed = false;
  try {
    if (!isConfigured()) throw new KidError('E1', '尚未設定 CLIENT_ID');
    gate('正在登入…');
    if (how === 'switch' && getState().signedIn) await signOut();
    if (!getState().signedIn) {
      if (how === 'back') setLoginHint(last.get());
      await gisPatch(); GIS_MODE = how === 'back' ? 'quiet' : how === 'switch' ? 'choose' : null;
      const p = signIn(SCOPES, ONLY);
      try { await (auto ? Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new AuthError('自動繼續逾時', 'auto_timeout')), 8000))]) : p); } finally { GIS_MODE = null; }
    }
    signed = true; gate('正在準備…');
    const star = await loadSettings([], STAR_SETTINGS_SHEET_ID); acc = parseAccess(star.meta, []);
    const em = await accountEmail(googleFetch, FILE_SCOPE);
    if (!accountAllowed(em, acc.accounts.admins.concat(acc.accounts.kid || []))) { last.set(''); await signOut(); throw new KidError('E7', '這個帳號不在允許的帳號裡，已登出'); }
    last.set(em); setLoginHint(em);
    ids = (await loadMoney(E)).ids;
    await openFiles();
  } catch (e) {
    console.error('存錢筒啟動失敗', e);
    if (e instanceof AuthError && FORGET_ON.includes(e.type)) last.set('');
    if (auto && !signed) { home(); return; }
    home(e.code && /^E\d$/.test(e.code) ? e.code : e instanceof AuthError ? 'E2' : e && e.name === 'RulesError' ? 'E4' : (e instanceof SettingsError || (e && e.name === 'ApiError')) ? 'E3' : 'E9');
  } finally { start.busy = false; }
}
async function openFiles() {
  let far;
  try { live = await readJson(googleFetch, ids.live); far = await readJson(googleFetch, ids.kid); }
  catch (e) { if (e && (e.status === 404 || e.status === 403)) { gate('還差一步：請爸爸媽媽按「選檔」，把兩個檔都選起來。', [['選檔', pick], ['再試一次', () => openFiles().catch(() => home('E9')), 'ghost']], 'E6'); return; } throw e; }
  let loc = null; try { loc = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null'); } catch (e) { loc = null; }
  const run = live.run && live.run.id, good = s => s && s.run === run && E.checkState(s), fs = good(far.state) ? far.state : null;
  if (far.state && far.state.run === run && !fs) throw new KidError('E9', '雲端存檔看起來壞了，沒有動它');
  baseRev = fs ? fs.rev : 0; state = fs; if (good(loc) && loc.rev > baseRev) { state = loc; dirty = true; } // 上次沒寫上去的補寫
  await begin();
}
async function pick() {
  try { const m = await import('../shared/picker.js'); const r = await m.pickFiles({ fileIds: [ids.live, ids.kid], apiKey: acc.picker.apiKey, appId: acc.picker.appId, title: '選取投資模擬的兩個檔' }); if (r.action === 'picked') await openFiles(); }
  catch (e) { console.error(e); home('E6'); }
}
let appOn = false;
async function begin() {
  build(); if (dirty) save(state);
  if (!state) { gate('還沒開始。請爸爸媽媽在管理室設定開始的星期六。', [['再試一次', () => openFiles().catch(() => home('E9'))]]); return; }
  if (!appOn) { await new Promise((res, rej) => { const s = document.createElement('script'); s.src = './app.js?v=' + VERSION; s.onload = res; s.onerror = () => rej(new KidError('E5', '載入 app.js 失敗')); document.body.appendChild(s); }); appOn = true; window.MONEY_APP.start(); if (!DEMO) { setInterval(tick, POLL_MS); } }
  else window.MONEY_APP.refresh();
  $('gate').hidden = true;
}
/* ---------- 定時看大人那邊有沒有改、有沒有換日 ---------- */
async function poll() { live = await readJson(googleFetch, ids.live); if (!live.run || !state || live.run.id !== state.run) { if (live.run && !window.MONEY_APP.busy()) window.MONEY_APP.refresh(); return; } window.MONEY_APP.refresh(); }
async function tick() { if (document.hidden) return; if (!getState().signedIn) { linkUi(true); if (!window.MONEY_APP.busy()) window.MONEY_APP.refresh(); return; } try { await poll(); if (dirty) flush(); else linkUi(false); } catch (e) { console.warn(e); if (e && (e.name === 'AuthError' || e.status === 401)) linkUi(true); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && appOn && !DEMO) tick(); });
onChange(() => { if (appOn && !DEMO && !getState().signedIn) linkUi(true); });

/* ---------- 開頁 ---------- */
document.addEventListener('contextmenu', e => e.preventDefault(), true); document.addEventListener('dragstart', e => e.preventDefault(), true);
ZY.apply(document); $('gatever').textContent = 'v' + VERSION;
if (DEMO) {
  const d = Q.get('day'); demoDay = /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : E.nextSaturday(E.toYmd(new Date()));
  live = { v: 1, run: { id: 'demo', seed: 'demo-' + (Q.get('seed') || E.randomSeed()), startYmd: E.nextSaturday(demoDay), need: 0, home: 0, give: 0, invest: 0, want: 0 }, weeks: {}, adjusts: [] };
  begin().catch(e => { console.error(e); home('E5'); });
} else {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  home(); if (last.get() && isConfigured()) start('back', true); else gisPatch().catch(() => {});
}
