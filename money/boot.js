// 投資模擬 小孩頁的啟動：登入（平板用小孩帳號；大人帳號也可以開來看）→ 讀帳號設定與投資模擬設定表 → 讀兩張資料表 → 開始。
// v1.4.0：不用選檔了，資料存在兩張試算表（store.js）。權限是「可寫試算表」與認帳號用的 drive.file 兩個（include_granted_scopes=false）；權杖只在 shared/auth.js 的記憶體裡。登入做法同星星駕駛艙。
// 存檔：每動一下先存在這台（localStorage），再寫進孩子的資料表；寫不進去時右上角出現「點一下繼續」，連上後補寫，紀錄不會不見。
// 只有平板的帳號（設定表 kid_account）能操作；大人的帳號打開只能看，不寫檔（2026-12-25 定）。
// 只打開來看不會寫檔。寫進雲端的回應斷掉、或同一個帳號開了兩台時，以雲端那份為底把這台的動作重做一遍（engine.js replay），做不了的會跟他說。
// 每 20 秒讀一次大人那邊的檔（清點好了沒、這週不給、對帳、按「結束」），換日、換週也在這時候補上；在等大人按的時候每 5 秒讀一次（v2.4.0）。
// 代碼：E1 沒設定、E2 登入沒完成、E3 設定表讀不到、E4 設定表寫錯、E5 程式檔載不到、E6 資料表沒有分享給這個帳號、E7 帳號不對、E9 其他。
// 網址 ?demo=1＝示範：假的錢、不登入、不碰雲端，關掉就消失；&day=YYYY-MM-DD 可指定從哪天開始。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, getState, onChange, googleFetch, AuthError, setLoginHint } from '../shared/auth.js';
import { loadSettings, SettingsError, SHEETS_RW } from '../shared/settings.js';
import { parseAccess } from '../star/settings-map.js';
import { accountEmail, accountAllowed, FILE_SCOPE } from '../star/sync.js';
import { loadMoney, readJson, writeJson, newId, musicBox, VERSION } from './store.js?v=2.5.0';
import { makePlayer, keepBox } from './music.js?v=2.5.0';

const E = window.Engine, ZY = window.ZY, Q = new URLSearchParams(location.search), DEMO = Q.get('demo') === '1';
const SCOPES = [SHEETS_RW, FILE_SCOPE], ONLY = { includeGrantedScopes: false };
const $ = id => document.getElementById(id);
const LAST_KEY = 'money-last-account', LOCAL_KEY = 'money-kid-2', POLL_MS = 20000, WAIT_MS = 5000;
const DEV = newId(); // 這一次開頁的代號
const player = makePlayer({ keep: keepBox(), canLoad: () => getState().signedIn, onStep: (n, all) => { const g = $('gatesong'); g.hidden = n >= all && g.hidden; g.textContent = n < all ? `音樂第一次要下載：${n}／${all}` : '音樂下載好了'; } }); // 一打開就放這台留著的歌，不用等登入
let state = null, live = null, ids = null, ops = [], stamp = '', turn = 0, view = false, viewSeen = 0, dirty = false, writing = false, timer = 0, acc = null, demoDay = '';

/* ---------- 給 app.js 用 ---------- */
const today = () => (DEMO ? demoDay : E.toYmd(new Date()));
/** 大人還沒按開始＝null。大人重新開始（run 換了）就換一份新的。
    補週、放硬幣、對帳每台算出來都一樣，所以不寫雲端：只打開來看的那一台不會動到存檔。 */
function build() {
  if (!DEMO && live) player.set(live.music);
  if (!live || !live.run || !live.run.id) { state = null; return false; }
  let ch = false; if (!state || state.run !== live.run.id) { state = E.fromRun(live.run); ops = []; ch = true; }
  if (E.applyLive(state, live, today())) ch = true;
  if (tryEnd()) ch = true;
  if (ch) keep();
  return ch;
}
/** 大人按了「結束」：大人看到的買賣跟現在一樣才算完（他之後又改了，大人要再按一次） */
function tryEnd() {
  const s = state, x = !view && s.week >= 1 && E.open(s) && live.ends && live.ends[E.weekStart(s, s.week)]; if (!x) return false;
  if (E.step(s) !== 'trade' || x.sig !== E.endSig(s) || !E.submit(s).ok) return false; s.rev = (s.rev || 0) + 1; save(); return true;
}
/** 他按的每一個動作都記下來；兩台都動過、或寫進去了但回應斷掉時，用來重做 */
E.OPS.forEach(f => { const fn = E[f]; E[f] = (s, ...a) => {
  if (s !== state) return fn(s, ...a);
  if (!view) return E.doOp(s, ops, DEV, f, a);
  if (f === 'markSeen') { viewSeen = s.week; s.seen = s.week; return { ok: false }; } // 大人看過結果：只在這一次開頁記得
  window.MONEY_APP.toast('這裡只能看，要用平板才能動。'); return { ok: false, err: 'view' };
}; });
function keep() {
  if (DEMO || view) return; const old = Date.now() - 1800000; ops = ops.filter(o => !o.k || o.t > old).slice(-400);
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ state, ops, stamp })); } catch (e) { /* 存不了就只靠雲端 */ }
}
function save() { if (DEMO || view) return; keep(); dirty = true; clearTimeout(timer); timer = setTimeout(flush, 500); }
/** 雲端那份不是這台上次寫的：以雲端為底，把這台還沒在裡面的動作重做一遍。S 是同一個物件，所以就地換內容。 */
const plain = s => { const o = Object.assign({}, s); delete o.rev; delete o.ops; return JSON.stringify(o); };
function merge(far) {
  const fs = far && far.state; if (!fs || !state || fs.run !== state.run || (far.stamp || '') === stamp || !E.checkState(fs)) return;
  const before = plain(state), r = E.replay(fs, ops, live, today()); if (view) r.state.seen = Math.max(r.state.seen, Math.min(viewSeen, r.state.week)); stamp = far.stamp || ''; r.state.rev = Math.max(fs.rev || 0, state.rev || 0) + (r.redo ? 1 : 0);
  Object.keys(state).forEach(k => delete state[k]); Object.assign(state, r.state); if (r.redo) dirty = true; keep();
  if (window.MONEY_APP && plain(state) !== before) window.MONEY_APP.swapped(r.failed);
}
async function flush() {
  if (DEMO || view || !dirty || writing || !ids) return;
  if (!getState().signedIn) { linkUi(true); return; }
  writing = true;
  try {
    merge(await readJson(googleFetch, ids.kid));
    dirty = false; const st = newId(), sent = ops.slice(), body = JSON.parse(JSON.stringify(state)); turn++;
    await writeJson(googleFetch, ids.kid, { v: 1, updatedAt: new Date().toISOString(), stamp: st, state: body });
    stamp = st; sent.forEach(o => { o.k = 1; }); keep(); linkUi(false);
  } catch (e) { dirty = true; console.warn('存檔沒有完成，稍後再試', e); linkUi(true); }
  finally { turn++; writing = false; if (dirty && getState().signedIn) { clearTimeout(timer); timer = setTimeout(flush, 4000); } }
}
window.MONEY = {
  demo: DEMO, version: VERSION, get view() { return view; }, save, music: () => player.now(),
  state() { build(); return state; },
  /** 人在筒裡時用：同一週之內才把大人剛改的套進來，回傳有沒有變 */
  sync() { return !!(live && live.run && state && live.run.id === state.run && E.weekOf(state, today()) === state.week) && build(); },
  /** 示範沒有大人：按一下當作清點好、按了「結束」 */
  demoCount() { if (DEMO) live.weeks[E.weekStart(state, state.week)] = { c: E.coinsFor(state, live.weeks, state.week).c, ok: true }; },
  demoEnd() { if (DEMO) { live.ends = live.ends || {}; live.ends[E.weekStart(state, state.week)] = { sig: E.endSig(state) }; } },
  demoNext() { demoDay = E.weekOf(state, demoDay) < 1 ? state.startYmd : E.addDays(E.weekStart(state, E.weekOf(state, demoDay)), 7); window.MONEY_APP.refresh(); }
};

/* ---------- 右上角「點一下繼續」 ---------- */
function linkUi(on) { const b = $('link'); if (on && b.hidden) b.innerHTML = ZY.html('點一下繼續'); b.hidden = !on; }
$('link').addEventListener('click', async () => { try { if (!getState().signedIn) await signIn(SCOPES, ONLY); await poll(); await flush(); } catch (e) { console.warn(e); } });

/* ---------- 大人的帳號：右上角「只能看」，點了可以換帳號 ---------- */
$('viewtag').addEventListener('click', async () => { last.set(''); setLoginHint(''); try { sessionStorage.setItem('money-switch', '1'); } catch (e) { /* 照一般登入 */ } try { await signOut(); } catch (e) { /* 重新開頁就會登出 */ } location.reload(); });

/* ---------- 進門 ---------- */
const why = e => { const m = e && e.message ? String(e.message) : ''; return (e && e.status ? e.status + '｜' : '') + m.slice(0, 120); }; // 給大人看的小字：到底卡在哪
function gate(msg, btns, code, who) {
  $('gate').hidden = false; $('gatemsg').innerHTML = msg ? ZY.html(msg) : ''; $('gatecode').textContent = code || ''; $('gatewho').textContent = who || ''; $('gatebtns').innerHTML = '';
  (btns || []).forEach(([label, fn, cls]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cbtn ' + (cls || 'gold'); b.innerHTML = ZY.html(label); b.addEventListener('click', fn); $('gatebtns').appendChild(b); });
}
const last = { get() { try { const v = String(localStorage.getItem(LAST_KEY) || '').trim(); return /^[^@\s]+@[^@\s]+$/.test(v) ? v : ''; } catch (e) { return ''; } }, set(v) { try { if (v) localStorage.setItem(LAST_KEY, v); else localStorage.removeItem(LAST_KEY); } catch (e) { /* 無妨 */ } } };
function home(code, e) { const em = last.get(); if (em) gate(code ? '打不開，請找爸爸媽媽' : '歡迎回來', [['繼續', () => start('back')], ...(code ? [['換一個帳號', () => { last.set(''); setLoginHint(''); start('switch'); }, 'lnk']] : [])], code, [em, why(e)].filter(Boolean).join('　')); else gate(code ? '打不開，請找爸爸媽媽' : '請爸爸媽媽幫忙登入', [['登入', () => { let sw = ''; try { sw = sessionStorage.getItem('money-switch'); sessionStorage.removeItem('money-switch'); } catch (e) { /* 無妨 */ } start(sw ? 'switch' : 'first'); }], ...(code ? [] : [['先玩玩看', () => { location.href = './?demo=1'; }, 'ghost']])], code, why(e)); }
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
    const star = await loadSettings([], STAR_SETTINGS_SHEET_ID, SHEETS_RW); acc = parseAccess(star.meta, []);
    const em = await accountEmail(googleFetch, FILE_SCOPE);
    if (!accountAllowed(em, acc.accounts.admins.concat(acc.accounts.kid || []))) { last.set(''); await signOut(); throw new KidError('E7', '這個帳號不在允許的帳號裡，已登出'); }
    last.set(em); setLoginHint(em); view = acc.accounts.admins.map(x => x.toLowerCase()).includes(String(em).toLowerCase()); document.body.classList.toggle('viewonly', view); if (view) $('viewtag').innerHTML = ZY.html('只能看，按這裡換帳號');
    ids = (await loadMoney(E)).ids; player.from(musicBox(googleFetch, ids.live));
    await openFiles();
  } catch (e) {
    console.error('存錢筒啟動失敗', e);
    if (e instanceof AuthError && FORGET_ON.includes(e.type)) last.set('');
    if (auto && !signed) { home(); return; }
    home(e.code && /^E\d$/.test(e.code) ? e.code : e instanceof AuthError ? 'E2' : e && e.name === 'RulesError' ? 'E4' : (e instanceof SettingsError || (e && e.name === 'ApiError')) ? 'E3' : 'E9', e);
  } finally { start.busy = false; }
}
async function openFiles() {
  let far;
  try { live = await readJson(googleFetch, ids.live); far = await readJson(googleFetch, ids.kid); }
  catch (e) { if (e && (e.status === 404 || e.status === 403)) throw new KidError('E6', why(e)); throw e; }
  let loc = null; try { loc = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null'); } catch (e) { loc = null; }
  const run = live.run && live.run.id, good = s => s && s.run === run && E.checkState(s), fs = good(far.state) ? far.state : null;
  if (far.state && far.state.run === run && !fs) throw new KidError('E9', '雲端存檔看起來壞了，沒有動它');
  const mine = !view && loc && loc.state && loc.state.run === run && Array.isArray(loc.ops) ? loc : null; ops = mine ? mine.ops : []; let failed = 0; stamp = fs ? far.stamp || '' : ''; state = fs;
  if (fs && ops.length) { const r = E.replay(fs, ops, live, today()); state = r.state; failed = r.failed; if (r.redo) dirty = true; } // 上次沒寫上去的補做
  else if (!fs && mine && good(mine.state)) { state = mine.state; dirty = ops.some(o => o.f !== 'adj'); }
  await begin(); if (failed && window.MONEY_APP) window.MONEY_APP.swapped(failed);
}
let appOn = false, waitT = 0;
function again() { clearTimeout(waitT); if (document.hidden || !getState().signedIn) { if (!getState().signedIn) home(); else waitT = setTimeout(again, 15000); return; } openFiles().catch(e => { console.error(e); home(e.code === 'E6' ? 'E6' : 'E9', e); }); }
async function begin() {
  build(); if (dirty) save();
  if (!state) { // 登入好了，只是大人還沒按開始：每 15 秒自己再看一次，也可以先玩示範
    gate('登入好了！等爸爸媽媽按「開始」，就會打開。', [['先玩玩看', () => { location.href = './?demo=1'; }], ['再看一次', again, 'ghost']], '', last.get()); clearTimeout(waitT); waitT = setTimeout(again, 15000); return; }
  if (!appOn) { await new Promise((res, rej) => { const s = document.createElement('script'); s.src = './app.js?v=' + VERSION; s.onload = res; s.onerror = () => rej(new KidError('E5', '載入 app.js 失敗')); document.body.appendChild(s); }); appOn = true; await window.MONEY_APP.start(); if (!DEMO) { loop(); } }
  else window.MONEY_APP.refresh();
  $('gate').hidden = true;
}
/* ---------- 定時看大人那邊有沒有改、有沒有換日 ---------- */
async function poll() {
  live = await readJson(googleFetch, ids.live); player.set(live.music); const t = turn, far = await readJson(googleFetch, ids.kid); if (t === turn && !writing) merge(far); // 讀的時候剛好在寫就下次再看
  if (!live.run || !state || live.run.id !== state.run) { if (live.run && !window.MONEY_APP.busy()) window.MONEY_APP.refresh(); return; } window.MONEY_APP.refresh(); }
async function tick() { if (document.hidden) return; if (!getState().signedIn) { linkUi(true); if (!window.MONEY_APP.busy()) window.MONEY_APP.refresh(); return; } try { await poll(); if (dirty) flush(); else linkUi(false); } catch (e) { console.warn(e); if (e && (e.name === 'AuthError' || e.status === 401)) linkUi(true); } }
/** 等大人清點、等大人按「結束」時讀得勤一點，按了很快就有反應 */
function loop() { const st = state && E.step(state); setTimeout(async () => { await tick(); loop(); }, st === 'count' || st === 'settle' || st === 'trade' ? WAIT_MS : POLL_MS); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && appOn && !DEMO) tick(); });
onChange(() => { if (appOn && !DEMO && !getState().signedIn) linkUi(true); });

/* ---------- 開頁 ---------- */
document.addEventListener('contextmenu', e => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); }, true); document.addEventListener('dragstart', e => e.preventDefault(), true);
if (!window.ZYDATA) throw new Error('注音資料沒載到'); // 停在開頭，由 guard.js 處理
ZY.apply(document); $('gatever').textContent = 'v' + VERSION;
if (DEMO) {
  const d = Q.get('day'); demoDay = /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : E.nextSaturday(E.toYmd(new Date()));
  live = { v: 1, run: { id: 'demo', seed: 'demo-' + (Q.get('seed') || E.randomSeed()), startYmd: E.nextSaturday(demoDay), need: 0, home: 0, give: 0, invest: 0, want: 0 }, weeks: {}, adjusts: [] };
  begin().catch(e => { console.error(e); gate('打不開，請找爸爸媽媽', [['再試一次', () => location.reload()]], 'E5'); });
} else {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  home(); if (last.get() && isConfigured()) start('back', true); else gisPatch().catch(() => {});
}
if (E && ZY && window.MONEY_UP) window.MONEY_UP(); // 告訴 guard.js：程式都載到了
