// 「會議」這一頁的啟動。會議的讀寫、流程、離線補寫都是 meeting/ 那一支程式（app.js、boot.js、write.js），
// 這裡只做四件事：記住帳號不再問、套用深淺色、左邊的會議清單、和外框（每日行程）互通。
import { setLoginHint, getState } from '../../shared/auth.js';
import { mountLoading } from '../../shared/loading.js?v=1';

if (window.top === window) location.replace('../#meet' + (location.hash ? '=' + location.hash.slice(1) : '')); // 單獨打開就回外框

const $ = id => document.getElementById(id);
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const theme = () => { const t = get('tools-day-theme-v1') || (/SamsungBrowser/.test(navigator.userAgent) ? 'dark' : ''); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
theme(); window.addEventListener('storage', e => { if (e.key === 'tools-day-theme-v1') theme(); });

// ---- 第一次進來的載入畫面：登入 → 讀設定 → 四張表都讀完才掀開。登入沒成、讀不到、等太久都會掀開，露出原本的登入鈕或錯誤 ----
const LD = mountLoading($('mld-b')), NEED = ['設定', '會議', '議題', '議程與決策'], got = new Set(); let ldT = 0, ldOk = false;
function ldOn(p, text, next) { const m = $('mld'); if (ldOk) return; if (m.hidden || m.classList.contains('out')) { LD.reset(); m.hidden = false; m.classList.remove('out'); } LD.to(p, text, next); clearTimeout(ldT); ldT = setTimeout(ldOff, 25000); }
function ldOff() { const m = $('mld'); clearTimeout(ldT); if (m.hidden || m.classList.contains('out')) return; m.classList.add('out'); setTimeout(() => { if (m.classList.contains('out')) { m.hidden = true; m.classList.remove('out'); } }, 400); }
function ldGot(t) { if (ldOk || !NEED.includes(t)) return; got.add(t); if (got.size < NEED.length) return ldOn(40 + 13 * got.size, '讀取會議資料 ' + got.size + '／' + NEED.length, 40 + 13 * (got.size + 1)); ldOk = true; clearTimeout(ldT); LD.done().then(ldOff); }
LD.to(4, '準備畫面', 12);
new MutationObserver(() => { const g = $('gh-msg'), t = g.textContent; if (!t || $('gh-gate').hidden) return; if (g.classList.contains('bad')) ldOff(); else if (/讀取設定/.test(t)) ldOn(26, '讀取設定', 40); else if (/登入/.test(t)) ldOn(10, '登入', 26); }).observe($('gh-msg'), { childList: true, attributes: true, attributeFilter: ['class'] });

// 記得帳號就直接用那個帳號要權限，不跳選帳號
const who = get('schedule-last-account');
function quiet() {
  const o = window.google && window.google.accounts && window.google.accounts.oauth2; if (!o || o.__dayQuiet || !who) return;
  const init = o.initTokenClient.bind(o);
  o.initTokenClient = cfg => { const c = init(cfg), req = c.requestAccessToken.bind(c); c.requestAccessToken = ov => req(Object.assign({}, ov || {}, { prompt: '' })); return c; };
  o.__dayQuiet = true;
}
const load = (src, type) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; if (type) s.type = type; s.async = false; s.onload = ok; s.onerror = () => no(new Error('載入失敗：' + src)); document.body.appendChild(s); });

// ---- 左邊的清單：資料借會議程式讀到的同一份，不另外多讀 ----
const TAB = {}; let real = null, again = 0;
const rows = v => { const h = (v[0] || []).map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] == null ? '' : String(r[i])]))); };
const tabOf = r => (String(r || '').match(/^'([^']+)'/) || [])[1];
const listen = mcp => ({ async callTool(sv, tool, a, o) {
  const t = tabOf(a && a.range); let r; try { r = await mcp.callTool(sv, tool, a, o); } catch (e) { if (tool === 'get_values' && NEED.includes(t)) ldOff(); throw e; }
  if (tool === 'get_values' && /^'[^']+'$/.test(a.range)) { TAB[t] = rows((r.payload || {}).values || []); side(); ldGot(t); }
  else if ((tool === 'update_values' || tool === 'append_values') && ['會議', '議程與決策', '設定'].includes(t)) { clearTimeout(again); again = setTimeout(async () => { try { const x = await mcp.callTool(sv, 'get_values', { spreadsheetId: a.spreadsheetId, range: `'${t}'` }); TAB[t] = rows((x.payload || {}).values || []); side(); } catch { /* 下次讀取再更新 */ } }, 1200); }
  return r;
} });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const wd = d => '日一二三四五六'[new Date(d + 'T00:00:00Z').getUTCDay()];
function side() {
  const M = TAB['會議'], S = TAB['設定'], A = TAB['議程與決策'] || [], box = $('side'); if (!M || !S || !box) return;
  const today = new Date(Date.now() + 288e5).toISOString().slice(0, 10), name = c => (S.find(s => s['對象代號'] === c) || {})['名稱'] || c, now = location.hash.slice(1), y = box.scrollTop;
  const self = m => (S.find(s => s['對象代號'] === m['對象代號']) || {})['模式'] === '自己寫', key = m => m['日期'] + (m['開始時刻'] || '');
  const btn = m => { const n = A.filter(a => a['會議 id'] === m['會議 id']).length, st = m['狀態'], live = st === '進行中', late = (st === '準備中' || !st) && m['日期'] < today, d = m['日期'] === today ? '今天' : m['日期'].slice(5).replace('-', '/') + ' 週' + wd(m['日期']);
    return `<button type="button" data-side="${esc(m['會議 id'])}" aria-current="${now === m['會議 id'].replace(/[^A-Za-z0-9-]/g, '')}"><b>${esc(name(m['對象代號']))}</b><small class="${live ? 'live' : late ? 'late' : ''}">${live ? '進行中，' : late ? '過了還沒開，' : ''}${d}${m['開始時刻'] ? ' ' + esc(m['開始時刻'].slice(0, 5)) : ''}${n ? `・${n} 件` : ''}</small></button>`; };
  const L = M.filter(m => /^\d{4}-\d\d-\d\d$/.test(m['日期']) && m['狀態'] !== '取消' && !self(m)), open = L.filter(m => ['準備中', '進行中', ''].includes(m['狀態'])).sort((a, b) => (b['狀態'] === '進行中') - (a['狀態'] === '進行中') || (key(a) < key(b) ? -1 : 1)), done = L.filter(m => !open.includes(m)).sort((a, b) => key(a) < key(b) ? 1 : -1).slice(0, 12);
  box.innerHTML = `<h1>會議</h1><div class="nws"><button type="button" class="nw" data-side="">新會議</button>${S.some(s => s['模式'] === '自己寫') ? '<button type="button" class="nw2" data-sself>個人記事</button>' : ''}</div>${open.length + done.length ? '' : '<p class="ld">還沒有會議。</p>'}${open.length ? '<h2>接下來</h2>' + open.map(btn).join('') : ''}${done.length ? '<h2>開過的</h2>' + done.map(btn).join('') : ''}`; box.scrollTop = y;
}
// 開某一場：借會議程式自己的「點清單」動作。會議程式只在首頁收這個動作，所以人在某一場、某一件時先一層層退回首頁再點
function openMeeting(id) {
  const h = $('homeBtn'), home = () => document.body.classList.contains('hm');
  for (let i = 0; i < 5 && !home(); i++) h.click();
  if (!id || !home()) return;
  const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.mtg = id; $('list').appendChild(b); b.click(); b.remove();
}
// 手機：會議首頁先看清單，按「新會議」才換成填寫那頁（body.nwm）；電腦清單一直在左邊，不受影響
const form = on => document.body.classList.toggle('nwm', on);
document.addEventListener('click', e => { const t = e.target.closest ? e.target : null, b = t && t.closest('[data-side],[data-sself],[data-sback]');
  if (b) { if (b.dataset.sback != null) form(false); else if (b.dataset.sself != null) { openMeeting(''); const s = document.querySelector('#hlb [data-self]'); if (s) s.click(); } else { form(!b.dataset.side); openMeeting(b.dataset.side); } scrollTo(0, 0); }
  setTimeout(side, 60); });
new MutationObserver(() => { const c = document.body.classList; if (!c.contains('hm') && c.contains('nwm')) c.remove('nwm'); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

// 一場會的總覽：設定類的收成一塊，電腦放右邊、手機照原本在上面
(() => { const lv = $('lv'), set = document.createElement('div'), main = document.createElement('div'); set.id = 'lvset'; main.id = 'lvmain'; ['prepLink', 'txLink', 'mtgLink', 'mtgNote', 'nxLink'].forEach(i => set.appendChild($(i))); [lv.querySelector('.meter'), ...['list', 'cvBox', 'doneBox', 'talkBox', 'logBox'].map($)].forEach(e => main.appendChild(e)); lv.append(set, main); })();

(async () => {
  // 檔案版本跟著 meeting/ 那一頁走，那邊發新版這裡就拿到新的
  const page = await (await fetch('../../meeting/index.html', { cache: 'no-cache' })).text(), v = (page.match(/src="app\.js\?v=([\w.-]+)"/) || [])[1] || '';
  await load('../../meeting/app.js?v=' + v);
  await import('./flow.js?v=' + window.DAY_VERSION);
  const init = window.__mtgInit; window.__mtgInit = (cfg, m) => { real = m; ldOn(40, '讀取會議資料 0／' + NEED.length, 53); init(cfg, listen(m)); };
  setLoginHint(who);
  await load('../../meeting/boot.js?v=' + v, 'module');
  try { await load('https://accounts.google.com/gsi/client'); quiet(); } catch { /* 按登入時會再載一次 */ }
  window.mtgEnter = () => { quiet(); const g = $('gh-gate'), b = $('gh-signin'); if (g && !g.hidden && !b.disabled && !getState().signedIn) b.click(); };
  window.mtgOpen = id => { form(id === 'self-pend'); if (real) openMeeting(id); else { location.hash = id; window.mtgEnter(); } };
  if (window.parent !== window && window.parent.dayMeetReady) window.parent.dayMeetReady();
  if (!$('gh-gate').hidden && !$('gh-msg').textContent) ldOff(); // 還沒按進來，或還沒開始登入：露出登入鈕
})();
