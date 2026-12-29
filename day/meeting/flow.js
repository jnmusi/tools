// 會中一頁一件、散會後一頁：把會議程式畫好的內容重新排順序、換說法。
// 不自己寫資料：每一顆按鈕最後都是去按會議程式原本那顆，寫進試算表的內容和原本一樣。
const $ = id => document.getElementById(id);
const det = $('det');
let pick = {}, opened = {};

const self = () => /個人記事/.test($('sub').textContent), live = () => $('stg').classList.contains('live');
const press = (attr, v) => { const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute(attr, v); det.appendChild(b); b.click(); b.remove(); };
const prog = () => { const m = $('count').textContent.match(/(\d+)／(\d+)/); return m ? [+m[1], +m[2]] : null; };
const nextId = cur => { const L = [...document.querySelectorAll('#list .item[data-id]')].map(x => x.dataset.id), i = L.indexOf(cur); return [...L.slice(i + 1), ...L.slice(0, Math.max(i, 0))].filter(x => x !== cur)[0] || ''; };
const wrote = () => [...det.querySelectorAll('.memo textarea')].some(t => t.value.trim()) || !!det.querySelector('[data-g][aria-pressed="true"],.qst.ok');

function dots() {
  let d = $('mdots'); if (!d) { d = document.createElement('div'); d.id = 'mdots'; det.before(d); }
  const p = prog(), on = det.dataset.v === 'topic' && !self() && live() && p && !det.classList.contains('hidden'); d.hidden = !on; if (!on) return;
  d.innerHTML = `<span class="dots">${Array.from({ length: p[1] }, (_, i) => `<i${i < p[0] ? ' class="on"' : i === p[0] ? ' class="now"' : ''}></i>`).join('')}</span><button type="button" class="mini" data-ag>議程，談完 ${p[0]}／${p[1]}</button>`;
  fit();
}
// 上面多了進度這一列，這件的高度要重量，底下的按鈕才不會被切掉
const fit = () => { const y = det.getBoundingClientRect().top; det.style.height = Math.max(innerHeight - y - 10, 420) + 'px'; };
const ST = [['完成', '談完'], ['待續', '下次繼續'], ['延後', '延後'], ['撤掉', '不談了']];
function foot(id) {
  const lv = det.querySelector('.leave .lvb'); if (!lv || self() || !live()) return;
  lv.querySelectorAll('[data-lv]').forEach(b => { b.textContent = (ST.find(s => s[0] === b.dataset.lv) || ['', b.textContent])[1]; });
  if (lv.querySelector('[aria-pressed="true"],:disabled')) return; // 談過的、只能看的：留原本那排，要改就重按
  if (det.querySelector('.nxbar')) return label(); // 開關議程抽屜時會再跑一次，底部這排只放一份
  const k = pick[id] || '完成', box = document.createElement('div'); box.className = 'nxbar'; lv.hidden = true;
  box.innerHTML = `<div class="chips" role="group" aria-label="這件談得怎樣">${ST.map(s => `<button type="button" class="chip" data-st="${s[0]}" aria-pressed="${s[0] === k}">${s[1]}</button>`).join('')}</div><button type="button" class="btn nxag" data-ag>本次議程</button><button type="button" class="btn save" data-nx></button>`;
  lv.after(box); label();
}
function label() { const b = det.querySelector('[data-nx]'); if (!b) return; const k = pick[det.dataset.id] || '完成'; b.textContent = k === '完成' && !wrote() ? '這件先跳過' : nextId(det.dataset.id) ? '下一件' : '談完了，收尾'; }
// 講稿開成大視窗：補標題、關閉鈕與背景；開關仍是按會議程式原本的標題
const shut = () => { const h = det.querySelector('.dsc > .prez') && det.querySelector('.dhd h2'); if (h) h.click(); };
function script() {
  const z = det.querySelector('.dsc > .prez'), h = det.querySelector('.dhd h2'); if (!z || !h || z.querySelector('.prx')) return;
  const t = h.cloneNode(true), q = det.querySelector('.dhd .one'), p = document.createElement('p'), x = document.createElement('button'), bk = document.createElement('div');
  t.querySelectorAll('.num,svg').forEach(e => e.remove()); p.className = 'prt'; p.textContent = t.textContent.trim(); x.type = 'button'; x.className = 'prx'; x.textContent = '✕'; x.setAttribute('aria-label', '關閉講稿'); bk.className = 'prbk';
  z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', '講稿'); z.prepend(p, x); if (q && q.textContent.trim()) { const s = document.createElement('p'); s.className = 'prq'; s.textContent = q.textContent.trim(); p.after(s); } z.before(bk);
  z.insertAdjacentHTML('beforeend', '<div class="prf"><button type="button" class="btn" data-ag>本次議程</button><button type="button" class="btn save prx2">回到筆記</button></div>');
  const s = z.querySelector('.pzs'); if (s) s.dispatchEvent(new Event('scroll')); // 視窗變大後重算框底淡出
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.isComposing && det.querySelector('.prbk')) { e.preventDefault(); shut(); } });
det.addEventListener('click', e => {
  if (e.target.closest('.prbk,.prx,.prx2')) { e.stopPropagation(); return shut(); }
  if (e.target.closest('.prez') && !e.target.closest('button,a,textarea,input,.pqx,.hfull')) e.stopPropagation(); // 點講稿內文不關
}, true);
function topic() {
  script(); const id = det.dataset.id, ds = det.querySelector('.dsc'), memo = ds && ds.querySelector('.memo'); if (!memo) return;
  const last = ds.querySelector('.lastz'), fold = ds.querySelector('.tfold'), here = ds.querySelector('.here'), to = ds.querySelector(':scope > .to');
  if (last) { (fold || ds.querySelector('.talkz') || memo).before(last); const b = last.querySelector('[data-hx]'), z = last.querySelector('.zl'); if (z) z.textContent = z.textContent.replace(/^上次 (.+?) 與 .*$/, '上次談到（$1）'); if (b && b.getAttribute('aria-expanded') === 'false' && !opened[b.dataset.hx]) { opened[b.dataset.hx] = 1; b.click(); return; } }
  if (here) { memo.after(here); if (to) ds.appendChild(to); }
  if (live() && !self()) { const n = det.querySelector('.dhd .num'); if (n) n.remove(); const g = det.querySelector('.lvp [data-lvgo]'); if (g) { g.textContent = nextId(id) ? '記下，下一件' : '記下，收尾'; g.className = 'btn save'; } const b = det.querySelector('.lvp > b'); if (b && /^待續/.test(b.textContent)) b.textContent = '下次繼續'; }
  if (!self()) { const z = memo.querySelector('.zl'); if (z && z.textContent === '筆記') z.textContent = '對方怎麼說'; }
  foot(id);
}
function sum(end) {
  const ds = det.querySelector('.dsc'), h = det.querySelector('.dhd h2'); if (!ds || self()) return;
  if (!end) { if (det.dataset.v === 'stop') h.textContent = '要先停，還是結束？'; else h.textContent = '都談完了'; }
  else {
    const n = [...ds.querySelectorAll('.rsl .tag')].filter(t => t.textContent.trim() === '完成').length; h.textContent = `會議結束，決定了 ${n} 件`;
    const e = ds.querySelector('.endz'); if (e) { const g = e.querySelector('[data-endgo]'); g.textContent = '把決定交給任務'; g.className = 'btn save'; const sm = e.querySelector('small'); if (sm) sm.textContent = '開一條對話：讀會議紀錄、分給各任務、擬摘要'; if (!e.querySelector('[data-txo]')) e.insertAdjacentHTML('afterbegin', '<button type="button" class="btn ghost" data-txo>貼上逐字稿存起來</button>'); }
  }
  const nx = ds.querySelector('.nxb'); if (nx) { const e = ds.querySelector('.endz'); if (e) e.before(nx); else ds.appendChild(nx); nextTime(nx, end); }
}
// 下次什麼時候：先給三個常用的，按「選日期」才攤開月曆；散會前不問，等結束那頁再填
let cal = false;
const plus = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
function nextTime(nx, end) {
  nx.hidden = !end; if (!end) return; const c = nx.querySelector('.cal'), none = nx.querySelector('.nxr b.no'); if (!none) { cal = false; return; }
  const m = $('sub').textContent.match(/(\d\d)\/(\d\d)/), today = new Date(Date.now() + 288e5).toISOString().slice(0, 10), base = m ? today.slice(0, 5) + m[1] + '-' + m[2] : today, q = document.createElement('div'); q.className = 'chips';
  q.innerHTML = [[7, '下週同一天'], [14, '兩週後']].map(x => { const d = plus(base > today ? today : base, x[0]); return d > today ? `<button type="button" class="chip" data-nq="${d}">${x[1]} ${d.slice(5).replace('-', '/')}</button>` : ''; }).join('') + `<button type="button" class="chip" data-nq="" aria-pressed="${cal}">選日期…</button>`;
  none.closest('.nxr').replaceWith(q); if (c) c.hidden = !cal; nx.querySelectorAll('.nxt,.row').forEach(x => { x.hidden = !cal; });
}
let on = false, fromSum = false;
function arrange() {
  if (on) return; if (fromSum && !det.querySelector('.txf')) { fromSum = false; setTimeout(() => $('nxLink').click(), 0); return; } // 逐字稿存好或取消，回到散會那頁
  on = true; try { const v = det.dataset.v; if (v === 'topic') topic(); else if (v === 'sum' || v === 'done' || v === 'stop') sum(v === 'sum'); dots(); } finally { on = false; } }
new MutationObserver(arrange).observe(det, { childList: true });
// 總覽的小字：還沒開始就不報進度，0 件的不寫，時間不留半截橫線
const say = (el, f) => { const go = () => { const a = el.textContent, b = f(a); if (b !== a) el.textContent = b; }; new MutationObserver(go).observe(el, { childList: true, characterData: true, subtree: true }); go(); };
const calm = () => document.body.classList.toggle('calm', !live() && /^(?:已處理|談完) 0／/.test($('count').textContent));
say($('count'), t => { const p = t.split('・'); return [p[0].replace('已處理', '談完'), ...p.slice(1).filter(x => !/ 0$/.test(x))].join('・'); });
say($('meta'), t => t.replace(/(\d\d:\d\d)–(?=・)/, '$1').replace(/，已處理 0$/, ''));
// 會中回到總覽：最大的一顆是接著談下一件，不是停下來
$('logAct').insertAdjacentHTML('beforebegin', '<button type="button" id="goon">接著談</button>');
const todo = () => [...document.querySelectorAll('#list .item[data-id]')].find(x => !x.classList.contains('done'));
const run = () => { const n = live() && !self() && todo(); document.body.classList.toggle('run', !!n); if (n) { const h = n.querySelector('h3').cloneNode(true), k = h.querySelector('.num'); if (k) k.remove(); const t = '接著談：' + h.textContent.trim(); if ($('goon').textContent !== t) $('goon').textContent = t; } };
$('goon').addEventListener('click', () => { const n = todo(); if (n) n.click(); });
new MutationObserver(run).observe($('list'), { childList: true, subtree: true }); new MutationObserver(run).observe($('stg'), { childList: true, characterData: true, attributes: true, subtree: true }); run();
new MutationObserver(calm).observe($('lv'), { childList: true, characterData: true, subtree: true }); calm();
// 抽屜補一顆看得到的關閉
new MutationObserver(() => { const h = $('drw').querySelector('.dh'); if (h && !h.querySelector('.dx')) h.insertAdjacentHTML('beforeend', '<button type="button" class="dx" data-dclose aria-label="關閉">✕</button>'); }).observe($('drw'), { childList: true, subtree: true });
det.addEventListener('input', label);
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-st],[data-nx],[data-ag],[data-txo],[data-nq]'); if (!t) return; e.stopPropagation(); const id = det.dataset.id;
  if (t.dataset.ag != null) return press('data-drawer', 'agenda');
  if (t.dataset.txo != null) { $('txLink').click(); fromSum = !!det.querySelector('.txf'); return; }
  if (t.dataset.nq != null) { if (t.dataset.nq) return press('data-ndd', t.dataset.nq); cal = !cal; const x = det.querySelector('.nxb'); x.querySelectorAll('.cal,.nxt,.row').forEach(e2 => { e2.hidden = !cal; }); return t.setAttribute('aria-pressed', cal); }
  const go = k => { const b = det.querySelector(`.lvb [data-lv="${k}"]`); if (b) b.click(); };
  if (t.dataset.st) { const k = t.dataset.st; if (k === '待續' || k === '延後') return go(k); pick[id] = k; det.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', b.dataset.st === k)); return label(); }
  const k = pick[id] || '完成'; if (k !== '完成' || wrote()) return go(k);
  const n = nextId(id); if (n) press('data-jump', n); else $('backBtn').click(); // 跳過：什麼都不寫，散會時自動帶到下一場
}, true);
// 手感：換一件從右邊滑進來、回上一件從左邊；換一場會時清單依序浮上來。只加動作，不碰資料
const still = matchMedia('(prefers-reduced-motion:reduce)'), slide = (el, x, y, i = 0) => el.animate([{ opacity: 0, transform: `translate(${x}px,${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 380, delay: i * 35, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards' });
let at = '', nth = -1, mt = '';
new MutationObserver(() => {
  const k = det.classList.contains('hidden') ? '' : (det.dataset.v || '') + (det.dataset.id || ''); if (k === at) return; const i = [...document.querySelectorAll('#list .item[data-id]')].findIndex(x => x.dataset.id === det.dataset.id), back = at && i >= 0 && i < nth; at = k; nth = i;
  if (k && !still.matches) slide(det, back ? -44 : 44, 0);
}).observe(det, { childList: true, attributes: true, attributeFilter: ['class', 'data-id', 'data-v'] });
new MutationObserver(() => { const k = $('sub').textContent; if (k === mt) return; mt = k; if (!still.matches) [...document.querySelectorAll('#list .item')].slice(0, 12).forEach((x, i) => slide(x, 0, 16, i)); }).observe($('list'), { childList: true });
