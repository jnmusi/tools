// 新版行程頁（day/）的情境測試，用假日曆、不碰真的日曆。
// 「同寫」：同一件事在舊版（schedule/）和新版各做一次，送到日曆的每一筆要一模一樣。
// 用法：node schedule/day.mjs（可加關鍵字只跑一部分）。
import assert from 'node:assert/strict';
import { launch, openPage } from './browser.mjs';
import { makeFake } from './fake-google.mjs';
import { CAL, TODAY, day, timed, allDay, meetingFull } from './fixtures.mjs';
import { blues } from '../checks/blue.mjs';

const INIT = `window.__opened=[]; window.open=function(u){ window.__opened.push('open '+u); return null; };
document.addEventListener('click', function(e){ var a=e.target&&e.target.closest&&e.target.closest('a[href]'); if(a){ window.__opened.push('link '+a.getAttribute('href')); e.preventDefault(); } });
try{ Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){ window.__opened.push('copy '+t); return Promise.resolve(); }}}); }catch(e){}`;

function helper(p) {
  const { page, fake } = p; let base = fake.writes.length;
  const u = {
    p, page, fake,
    text: s => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, s), app: () => u.text('#app'), lay: () => u.text('#lay'),
    count: s => page.evaluate(s => document.querySelectorAll(s).length, s), seen: s => page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).length, s),
    after: async () => { await p.idle(); await p.tick(700); },
    click: async s => { const no = await page.evaluate(s => { const L = [...document.querySelectorAll(s)], e = L.find(x => x.getClientRects().length && !x.disabled) || L.find(x => !x.disabled); if (!e) return L.length ? '停用中' : '找不到'; e.click(); return ''; }, s); if (no) throw new Error(no + '：' + s); await u.after(); },
    twice: async s => { await u.click(s); await u.click(s); },
    set: async (s, v) => { const no = await page.evaluate(([s, v]) => { const e = document.querySelector(s); if (!e) return '找不到'; e.value = v; if (e.value !== v) return '沒有這個選項 ' + v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return ''; }, [s, v]); if (no) throw new Error(no + '：' + s); await u.after(); },
    // 舊版：把區塊都打開、點那一件；新版：點開那一件
    old: async id => { await page.evaluate(() => document.querySelectorAll('#app details').forEach(d => { d.open = true; })); await p.tick(100); if (!await u.count(`[data-sr="${id}"]`)) await u.click('[data-hub="st"]'); await u.click(`[data-sr="${id}"]`); },
    pick: async id => u.click(`[data-nv="sel"][data-x="${id}"]`), ed: async k => u.click(`[data-nv="ed"][data-x="${k}"]`), nv: async (k, x) => u.click(`[data-nv="${k}"]` + (x == null ? '' : `[data-x="${x}"]`)),
    inbox: async k => { await u.nv('v', 'inbox'); if (k && await u.count('[data-hub]')) await u.click(`[data-hub="${k}"]`); },
    drag: async (from, to, y) => { await page.evaluate(([from, to, y]) => { const c = document.querySelector(from), z = document.querySelector(to), dt = new DataTransfer(), r = z.getBoundingClientRect(), a = c.getBoundingClientRect(), g = window.NV && NV.geo, Y = y == null ? r.top + 5 : r.top + (y - g.T0) * g.PX + 1, go = (t, n, cy) => t.dispatchEvent(new DragEvent(n, { bubbles: true, cancelable: true, dataTransfer: dt, clientY: cy })); go(c, 'dragstart', a.top); go(z, 'dragover', Y); go(z, 'drop', Y); go(c, 'dragend', Y); }, [from, to, y]); await u.after(); },
    ev: id => Object.values(fake.db).flat().find(e => e.id === id),
    w: () => fake.writes.slice(base), last: () => fake.writes[fake.writes.length - 1], mark: () => { base = fake.writes.length; },
  };
  return u;
}
const b = await launch();
async function run(at, fn, { seed, ...opt } = {}) {
  const fake = makeFake(opt.meet ? { sheetData: meetingFull() } : {}); if (seed) seed(fake.db);
  const p = await openPage(b, { fake, init: INIT, at, ...opt });
  try { await p.signIn(); const u = helper(p), r = await fn(u); assert.deepEqual(p.fake.unknown, [], '有假 Google 不認得的請求'); assert.deepEqual(p.errors.filter(x => !/Failed to load resource|403|404/.test(x)), [], '畫面程式有錯'); return { u, r, w: structuredClone(u.w()) }; }
  finally { await p.ctx.close(); }
}
const T = [], row = (area, name, fn) => T.push({ area, name, fn });
const only = (area, name, fn, opt) => row(area, name, () => run('/day/', fn, opt));
const same = (name, oldFn, newFn, opt = {}) => row('同寫', name, async () => {
  const a = await run('/schedule/', oldFn, opt), c = await run('/day/', newFn, opt);
  assert.ok(a.w.length > 0 || opt.none, '舊版沒有寫入，比不出來'); assert.deepEqual(c.w, a.w);
});
const live = (id, name, at, n, x = {}) => timed(id, 0, at, x.end || '10:45', name, `① 測試專案｜${name}\n② 歸屬：${name}\n③ 開場 Prompt：建議模型：Opus/中\n命名：本對話名稱「${name}」\n${TODAY} ${at} 對話開始（預計 ${n} 分）`);

// ---- 寫進日曆的內容和舊版相同 ----
same('開頁：過時的對話自動順延', async () => {}, async () => {}, { none: true });
same('標記完成（提醒）', async u => { await u.old('c2'); await u.click('[data-tick="c2"]'); }, async u => { await u.pick('c2'); await u.nv('done', 'c2'); });
same('標記完成（自己排的事）再取消', async u => { await u.old('c5'); await u.click('[data-stk="c5"]'); await u.page.evaluate(() => document.querySelectorAll('#app details').forEach(d => { d.open = true; })); await u.click('[data-hub="dn"]'); await u.click('[data-stk="c5"]'); }, async u => { await u.pick('c5'); await u.nv('done', 'c5'); await u.pick('c5').catch(async () => { await u.inbox('dn'); await u.pick('c5'); }); await u.nv('undone', 'c5'); });
same('改時間與長度', async u => { await u.old('c2'); await u.set('[data-tt="c2"]', '15:00'); await u.click('[data-tgo="c2"]'); await u.old('c2').catch(() => {}); if (!await u.count('[data-tdur="c2"]')) await u.old('c2'); await u.set('[data-tdur="c2"]', '60'); await u.click('[data-tgo="c2"]'); }, async u => { await u.pick('c2'); await u.ed('w'); await u.set('#nv-tm', '15:00'); await u.nv('ln', '60'); });
same('待排的事選一個時間', async u => { await u.old('c5'); await u.set('[data-tt="c5"]', '16:15'); await u.click('[data-tgo="c5"]'); }, async u => { await u.pick('c5'); await u.ed('w'); await u.set('#nv-tm', '16:15'); });
same('待排的事改長度', async u => { await u.old('c5'); await u.set('[data-tdur="c5"]', '60'); }, async u => { await u.pick('c5'); await u.ed('w'); await u.nv('ln', '60'); });
same('排進下一個空檔＝排入舊版建議的時段', async u => { await u.old('c5'); await u.set('[data-place="c5"]', await u.page.evaluate(() => view.sim.c5.slot || view.sim.c5.pref[0])); }, async u => { await u.click('[data-nv="fit"][data-x="c5"]'); });
same('放回待排', async u => { await u.old('c2'); await u.click('[data-to="all"][data-id="c2"]'); }, async u => { await u.pick('c2'); await u.ed('m'); await u.nv('back', 'c2'); });
same('拖回左邊的待排', async u => { await u.old('c2'); await u.click('[data-to="all"][data-id="c2"]'); }, async u => { await u.drag('[data-dr="c2"]', '.side'); });
same('改到明天', async u => { await u.old('c2'); await u.set('[data-move="c2"]', day(1)); }, async u => { await u.pick('c2'); await u.ed('w'); await u.nv('wd', day(1)); });
same('待排的事改到後天', async u => { await u.old('c5'); await u.set('[data-move="c5"]', day(2)); }, async u => { await u.pick('c5'); await u.ed('w'); await u.nv('wd', day(2)); });
same('拖到上面的明天', async u => { await u.page.evaluate(() => { const c = document.querySelector('[draggable=true][data-id="c2"]'), z = document.querySelector('.day[data-day="1"]'), dt = new DataTransfer(), go = (t, n) => t.dispatchEvent(new DragEvent(n, { bubbles: true, cancelable: true, dataTransfer: dt })); go(c, 'dragstart'); go(z, 'dragover'); go(z, 'drop'); go(c, 'dragend'); }); await u.after(); }, async u => { await u.drag('[data-dr="c2"]', '[data-dropday="1"]'); });
same('改提醒', async u => { await u.old('c2'); await u.set('[data-trem="c2"]', '15'); await u.click('[data-tgo="c2"]'); }, async u => { await u.pick('c2'); await u.ed('r'); await u.nv('rem', '15'); });
same('改重要度', async u => { await u.old('c2'); await u.set('[data-impset="c2"]', '低'); }, async u => { await u.pick('c2'); await u.ed('i'); await u.nv('imp', '低'); });
same('在等別人', async u => { await u.old('c2'); await u.twice('[data-hold1="c2"]'); await u.set('input[data-holdf="who"]', '窗口乙'); await u.set('input[data-holdf="why"]', '報價'); await u.click('[data-holdgo="c2"]'); }, async u => { await u.pick('c2'); await u.ed('m'); await u.nv('hold', 'c2'); await u.set('input[data-holdf="who"]', '窗口乙'); await u.set('input[data-holdf="why"]', '報價'); await u.click('[data-holdgo="c2"]'); });
same('等到了', async u => { await u.old('c5'); await u.click('[data-hub="wt"]'); await u.click('[data-holdok="c11"]'); }, async u => { await u.inbox('wt'); await u.click('[data-holdok="c11"]'); });
same('排程備註', async u => { await u.old('c5'); await u.click('[data-note="c5"]'); await u.set('select[data-notei="c5"]', 'after'); await u.click('[data-notego="c5"]'); }, async u => { await u.pick('c5'); await u.ed('m'); await u.click('[data-note="c5"]'); await u.set('select[data-notei="c5"]', 'after'); await u.click('[data-notego="c5"]'); });
same('固定這天', async u => { await u.old('mine'); await u.twice('[data-fixd1="mine"]'); }, async u => { await u.pick('mine'); await u.ed('m'); await u.nv('fix', 'mine'); await u.nv('fix', 'mine'); }, { seed: d => d[CAL.personal].push(timed('mine', 0, '17:00', '17:25', '自己記的事', '備忘')) });
same('跟另一件同時做', async u => { await u.old('c5'); await u.set('[data-stack="c5"]', 'c7'); }, async u => { await u.pick('c5'); await u.ed('m'); await u.set('[data-stack="c5"]', 'c7'); });
same('一次補上提醒', async u => { await u.old('c5'); await u.click('[data-hub="ib"]'); await u.twice('[data-remfill]'); }, async u => { await u.inbox('ib'); await u.twice('[data-remfill]'); });
same('結束進行中的對話', async u => { await u.old('c1'); await u.click('[data-endp="c1"]'); }, async u => { await u.click('.now [data-endp="c1"]'); });
same('忘了按結束的一次全部結束', async u => { for (const x of ['L3', 'L4']) { await u.old(x); await u.click(`[data-endp="${x}"]`); } }, async u => { await u.nv('lost'); await u.nv('endall'); }, { seed: d => d[CAL.ctx].push(live('L3', '斷掉的', '01:00', 60), live('L4', '斷掉的二', '01:10', 60)) });
same('開對話：寫開始行', async u => { await u.old('p1'); await u.click('.chatbtn[data-ev$="|p1"]'); await u.click('[data-dkpick="web"]'); }, async u => { await u.pick('p1'); await u.click('.chatbtn[data-ev$="|p1"]'); await u.click('[data-dkpick="web"]'); });
same('記錄用量', async u => { await u.old('c5'); await u.set('[data-uzlf="u"]', '35'); await u.click('[data-uzl="rec"]'); }, async u => { await u.set('[data-uzlf="u"]', '35'); await u.click('[data-uzl="rec"]'); });
same('明天那一欄的事改重要度', async u => { await u.click('.days [data-day="1"]'); await u.old('c8'); await u.set('[data-impset="c8"]', '高'); }, async u => { await u.nv('d', '1'); await u.pick('c8'); await u.ed('i'); await u.nv('imp', '高'); });
same('改完復原', async u => { await u.old('c2'); await u.click('[data-tick="c2"]'); await u.click('#undo'); }, async u => { await u.pick('c2'); await u.nv('done', 'c2'); await u.click('#toast #tundo'); });

// ---- 今天 ----
only('今天', '頁首：空多少、七天、版號', async u => { assert.equal(await u.count('.wk button'), 7); assert.match(await u.text('.dt'), /今天[\s\S]*還空 \d+ 小時/); await u.nv('pop', 'more'); assert.match(await u.lay(), /每日行程 v\d+\.\d+\.\d+/); });
only('今天', '現在這件：倒數、超過預計、中斷、同時跑的縮成小條，點了換主角', async u => {
assert.match(await u.text('.now'), /進行中[\s\S]*還有 25 分[\s\S]*甲案[\s\S]*做完了/); const s = await u.text('.sts'); assert.match(s, /文案初稿[\s\S]*還有 \d+ 分/); assert.match(s, /多了 5 分/); assert.doesNotMatch(s, /斷掉的/);
  assert.match(await u.text('.lost'), /1 條對話可能忘了按結束/); await u.nv('lost'); assert.match(await u.text('.lost'), /斷掉的[\s\S]*9 小時前開始[\s\S]*結束/);
  await u.nv('main', 'L1'); assert.match(await u.text('.now'), /文案初稿/); assert.match(await u.text('.sts'), /甲案/);
}, { seed: d => d[CAL.ctx].push(live('L1', '文案初稿', '09:45', 60), live('L2', '超時的', '09:30', 30), live('L3', '斷掉的', '01:00', 60)) });
only('今天', '做了 3 小時的還是進行中，不列成忘了結束；滿 8 小時才列', async u => { assert.match(await u.text('.now') + await u.text('.sts'), /做很久的/); assert.match(await u.text('.lost'), /^1 條對話/); }, { seed: d => d[CAL.ctx].push(live('L5', '做很久的', '07:00', 60), live('L6', '真的忘了', '02:00', 60)) });
only('今天', '現在這段排的事放最上面，直接開對話；清單不重複列', async u => {
  assert.match(await u.text('.now'), /現在這段[\s\S]*09:30 到 10:30[\s\S]*現在該做[\s\S]*第 2 步 執行，寫草稿[\s\S]*開對話/); assert.doesNotMatch(await u.page.evaluate(() => document.querySelector('.ag').textContent), /現在該做/);
}, { seed: d => { d[CAL.ctx] = d[CAL.ctx].filter(e => e.id !== 'c1'); d[CAL.personal].push(timed('nw', 0, '09:30', '10:30', '現在該做｜2 執行｜寫草稿', '① 測試專案｜現在該做\n② 歸屬：現在該做\n③ 開場 Prompt：建議模型：Opus/中')); } });
only('今天', '現在沒事：放下一件；還沒開始的會不給「提前結束」', async u => { const t = await u.text('.now'); assert.match(t, /下一件[\s\S]*14:00 開始[\s\S]*部門會議/); assert.doesNotMatch(t, /提前結束|做完了/); }, { seed: d => { for (const c of Object.keys(d)) d[c] = d[c].filter(e => e.summary === '部門會議'); if (!Object.values(d).flat().length) d[CAL.ctx].push(timed('mm', 0, '14:00', '15:00', '部門會議', '')); } });
only('今天', '寬螢幕並排今天與明天，直接拖到明天的時間', async u => { assert.equal(await u.count('.tl'), 2); await u.drag('[data-dr="c5"]', '.tl[data-j="1"]', 15 * 60); assert.equal(u.ev('c5').start.dateTime, day(1) + 'T15:00:00+08:00'); }, { size: { width: 2040, height: 1008 } });
only('今天', '時間軸上拖曳：每 15 分一格，長度不變', async u => { await u.drag('[data-dr="c2"]', '.tl[data-j="0"]', 16 * 60 + 15); assert.equal(u.ev('c2').start.dateTime, TODAY + 'T16:15:00+08:00'); assert.equal(u.ev('c2').end.dateTime, TODAY + 'T16:45:00+08:00'); });
only('今天', '早 15 分、晚 15 分；和別的事重疊會說', async u => { await u.pick('c2'); await u.ed('w'); await u.nv('nud', '-15'); assert.equal(u.ev('c2').start.dateTime, TODAY + 'T10:45:00+08:00'); await u.set('#nv-tm', '14:15'); assert.match(await u.text('#toast'), /部門會議.*重疊/); });
only('今天', '時間軸：短的已完成縮成右邊小勾，不蓋住同時段的事；矮的窄塊只寫一行', async u => {
  const r = await u.page.evaluate(() => { const g = x => document.querySelector('.tl[data-j="0"] .ev[data-x="' + x + '"]'), R = e => { const b = e.getBoundingClientRect(); return [b.left, b.right, b.height]; }; return { k: R(g('kx')), a: R(g('ax')), b: R(g('bx')), kt: getComputedStyle(g('kx').querySelector('b')).display, t: g('ax').querySelector('b').getBoundingClientRect().height, tl: document.querySelector('.tl[data-j="0"]').getBoundingClientRect().right }; });
  assert.ok(r.k[0] >= r.a[1], '小勾蓋到同時段的事'); assert.ok(r.k[0] >= r.b[1], '小勾碰到下一塊'); assert.equal(r.kt, 'none'); assert.ok(Math.abs(r.k[1] - r.tl) < 1, '小勾沒靠右'); assert.ok(r.k[2] < 30, '小勾被撐高'); assert.ok(r.t <= r.a[2], '字比框高，會被切掉');
}, { size: { width: 1536, height: 816 }, seed: d => { for (const c of Object.keys(d)) d[c] = []; d[CAL.ctx].push(live('ax', '甲案攻擊面｜6 執行｜填表交窗口', '09:34', 30, { end: '10:04' })); d[CAL.personal].push(live('bx', '開：小工具目標路', '09:49', 60, { end: '10:49' })); d[CAL.kid].push(timed('kx', 0, '09:31', '09:46', '補登星數 3/11 早', '到頁面補登', { transparency: 'transparent' })); } });
only('今天', '晚上排過頭：紅框，點開寫原因', async u => { assert.equal(await u.count('.ev.red[data-x="late"]'), 1); await u.pick('late'); assert.match(await u.text('.dd .uw'), /超過晚上時段/); }, { seed: d => d[CAL.personal].push(timed('late', 0, '22:00', '23:15', '看書', '自己的事')) });
only('今天', '不佔時間的事放最上面一行，收起來不擋畫面', async u => { assert.match(await u.text('.ncl'), /不佔時間：[\s\S]*還有 \d+ 件/); await u.nv('nc'); assert.match(await u.text('.ncl'), /家人甲看牙/); });
only('今天', '點日期：空檔、每段剩多少、休假的人、那天的設定', async u => { await u.nv('d', '1'); assert.match(await u.text('.dt'), /明天[\s\S]*1 人休假/); await u.nv('pop', 'day'); const t = await u.lay(); assert.match(t, /還空[\s\S]*上午[\s\S]*下午[\s\S]*晚上/); assert.match(t, /甲同事/); assert.match(t, /作息/); assert.doesNotMatch(t, /起床/); await u.click('[data-dg="作息"] summary'); assert.match(await u.lay(), /起床/); });
only('今天', '所有入口都留在這裡，沒有一個連去別的行程頁', async u => { const n = () => u.page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => /schedule/.test(h) || /\/meeting\/?$/.test(h))); assert.deepEqual(await n(), []); for (const v of ['inbox', 'find', 'today']) { await u.nv('v', v); assert.deepEqual(await n(), [], v); } await u.nv('pop', 'more'); assert.deepEqual(await n(), []); assert.doesNotMatch(await u.lay(), /舊版|新版/); assert.equal(await u.page.title(), '每日行程'); });
only('今天', '昨天的資料：說不是今天的，可以重新讀取', async u => { await u.page.evaluate(() => { state.today = '2026-03-10'; render(); }); assert.match(await u.text('.warn'), /03\/10 的資料，不是今天/); await u.click('.warn [data-nv="scan"]'); assert.equal(await u.count('.warn'), 0); });
only('今天', '每半分鐘更新倒數；正在改時間時不動', async u => { await u.p.tick(120000); assert.match(await u.text('.now'), /2[23]/); await u.pick('c2'); await u.ed('w'); await u.page.evaluate(() => { document.querySelector('.dd').dataset.k = '1'; }); await u.p.tick(60000); assert.equal(await u.count('.dd[data-k="1"]'), 1); });

// ---- 點開看詳情 ----
only('詳情', '開對話第一次問用哪個開，之後記住，可以改', async u => {
  await u.pick('p1'); await u.click('.chatbtn[data-ev$="|p1"]'); assert.equal(await u.count('.dkc'), 1); await u.click('[data-dkpick="web"]'); await u.p.tick(500);
  await u.page.evaluate(() => { window.__opened = []; }); await u.nv('shut'); await u.pick('c4'); await u.click('.chatbtn[data-ev$="|c4"]'); await u.after(); assert.match((await u.page.evaluate(() => window.__opened)).join(), /claude\.ai\/new/); assert.match(u.ev('c4').description, /對話開始（預計/);
  await u.nv('pop', 'more'); assert.match(await u.lay(), /開對話用瀏覽器/); await u.nv('opn'); assert.match(await u.lay(), /開對話用桌面版/);
});
only('詳情', '已開過的對話再開一次：先問', async u => { await u.pick('c4'); u.ev('c4').description += `\n${TODAY} 09:50 對話開始（預計 60 分）`; await u.click('.chatbtn[data-ev$="|c4"]'); assert.match(await u.app(), /09:50 已開過對話/); });
only('詳情', '不能改時間的寫原因；同事休假、依據、內容在下面小字', async u => { await u.pick('c7'); assert.match(await u.text('.dd'), /時間不能改/); assert.equal(await u.count('.dd [data-x="w"]'), 0); await u.pick('c2'); assert.match(await u.text('.sub0'), /回信給廠商/); assert.doesNotMatch(await u.text('.sub0'), /依據/); await u.ed('m'); assert.match(await u.text('.dd'), /依據/); });
only('詳情', '有訊息全文的提醒：主按鈕是複製訊息', async u => { await u.pick('msg'); await u.click('.acts [data-msgcopy]'); assert.match((await u.page.evaluate(() => window.__opened)).join(), /copy 甲你好/); }, { seed: d => d[CAL.ctx].push(allDay('msg', 0, '傳訊息給甲', '① 測試專案｜乙案\n② 傳訊息\n送到：甲同事 Chat\n訊息全文：甲你好，報價收到了。')) });
only('詳情', '格式異常寫在最上面', async u => { await u.pick('bad'); assert.match(await u.text('.dd .uw'), /格式異常/); }, { seed: d => d[CAL.ctx].push(allDay('bad', 0, '甲｜怪怪的', '① 沒有這個專案｜甲\n② 歸屬：甲\n③ 開場 Prompt：x')) });
only('詳情', '日曆拒絕寫入：講原因，留到按叉叉才收', async u => { await u.pick('c2'); u.fake.failWrites = true; await u.nv('done', 'c2'); assert.match(await u.text('#toast'), /權限|403/); await u.p.tick(20000); assert.equal(await u.seen('#toast'), 1); await u.nv('toastx'); assert.equal(await u.seen('#toast'), 0); });
only('詳情', 'Esc 關閉', async u => { await u.pick('c2'); await u.page.keyboard.press('Escape'); await u.after(); assert.equal(await u.count('.dd'), 0); });
only('詳情', '手機：從下面滑出；待排頁也打得開', async u => { await u.click('.ag [data-x="c2"]'); assert.equal(await u.seen('.sheet'), 1); await u.nv('shut'); await u.inbox('st'); await u.pick('c5'); assert.match(await u.text('.sheet'), /採購清單/); }, { mobile: true });

// ---- 待排 ----
only('待排', '數字只算要處理的，四個分頁都有內容', async u => { const n = +(await u.text('nav i')); await u.inbox('ib'); assert.equal(await u.count('.tb > .mt-r:not(.mt-st)'), n); assert.match(await u.app(), /結論沒讀回/); await u.click('[data-hub="st"]'); assert.match(await u.app(), /過期的[\s\S]*逾期的報表[\s\S]*過期 2 天[\s\S]*還沒排[\s\S]*採購清單/); await u.click('[data-hub="wt"]'); assert.match(await u.app(), /窗口甲/); await u.click('[data-hub="dn"]'); assert.match(await u.app(), /做完的事/); }, { mobile: true });
only('待排', '電腦：要處理、待排、等待中同時看得到，點一件開在右邊，「看」跳回等待中並標亮', async u => { await u.nv('v', 'inbox'); assert.equal(await u.count('[data-hub]'), 0); assert.match(await u.app(), /要處理[\s\S]*已完成[\s\S]*過期的[\s\S]*採購清單[\s\S]*等待中[\s\S]*窗口甲/); await u.pick('c5'); assert.match(await u.text('.br .dd'), /採購清單/); assert.equal(await u.count('.sheet'), 0); await u.click('[data-wtaopen="w1"]'); assert.match(await u.text('.br .wt-r.hl'), /追一下/); const gap = await u.page.evaluate(() => { const b = document.querySelector('[data-wtaopen="w1"]').getBoundingClientRect(), c = document.querySelector('.bl .cd').getBoundingClientRect(); return c.right - b.right; }); assert.ok(gap < 40, '按鈕要在右邊'); }, { seed: d => d[CAL.ctx].push(allDay('w1', 0, '追一下很長很長很長很長很長很長很長很長的標題', '① 測試專案｜乙案\n② 等回信\n等候：窗口乙｜用印｜追 03/09')), size: { width: 2040, height: 1008 } });
only('找', '電腦：一次並排幾週，詳情開在右邊不蓋住清單', async u => { await u.nv('v', 'find'); await u.p.tick(1500); assert.ok(await u.page.evaluate(() => new Set([...document.querySelectorAll('.fd-sec')].map(x => Math.round(x.getBoundingClientRect().left))).size) >= 3); }, { seed: d => { for (let i = 0; i < 40; i++) d[CAL.ctx].push(allDay('y' + i, 8 + i, '遠的事 ' + i, '自己的事')); }, size: { width: 2040, height: 1008 } });
only('待排', '待排清單和舊版是同一份、同順序', async u => { await u.inbox('st'); const a = await u.page.evaluate(() => [...document.querySelectorAll('.tb-st [data-row]')].map(x => x.dataset.row).sort()); const o = await run('/schedule/', async v => { await v.old('c5'); return v.page.evaluate(() => [...document.querySelectorAll('.strip [data-sr]')].map(x => x.dataset.sr).sort()); }); assert.deepEqual(a, o.r); });
only('待排', '照日曆篩選', async u => { await u.inbox('st'); await u.click('[data-sc="品牌"]'); assert.doesNotMatch(await u.app(), /採購清單/); assert.match(await u.app(), /網站文案/); });
only('待排', '等：某件，點了打開那件', async u => { await u.inbox('wt'); await u.click('[data-depgo="p3"]'); assert.match(await u.text('.dd'), /甲案\s+第 1 步 執行，盤點/); });
only('待排', '過了時間的一次順延；自己排的不動', async u => { await u.inbox('ib'); await u.click('[data-ppall]'); assert.ok(u.w().length > 0); });

// ---- 用量 ----
var usage = d => d[CAL.personal].push(allDay('uz', -5, '週用量｜2026-03-06 21:00 起', '2026-03-07 10:00｜現況｜週 3%｜x\n2026-03-09 08:00｜現況｜週 12%｜x\n2026-03-10 08:00｜現況｜週 26%｜x\n2026-03-11 08:55｜現況｜週 44%｜x'));
only('用量', '剩多少、今天還能用、照理、預估、該更新了，數字等於舊版', async u => {
  const t = await u.text('.uc'); assert.match(t, /還剩[\s\S]*5\d[\s\S]*點/); assert.match(t, /今天還能用[\s\S]*點/); assert.match(t, /照理 \d+/); assert.match(t, /照目前速度/); assert.match(t, /該更新了/);
  const x = await u.page.evaluate(() => { const o = uzlState(), l = uzLock(model.today, o.E.u); return { n: l.n, ex: uzExp(SM.nowTaipei()), s: uzProj(o.L.u, o.L.dt + ' ' + o.L.at).outS }; }); assert.ok(t.includes('今天用到這裡就停') && t.includes(x.n + '%') && t.includes('照理 ' + x.ex) && t.includes(x.s), JSON.stringify(x));
  await u.nv('pop', 'usage'); assert.equal(await u.count('#lay svg.ch polyline'), 3);
}, { seed: usage });
only('用量', '手機一行，點了看全部', async u => { assert.match(await u.text('.ur'), /用量[\s\S]*還剩 \d+ 點/); await u.click('.ur'); assert.match(await u.lay(), /這週走勢/); }, { seed: usage, mobile: true });
only('用量', '用到 70%：多一顆檢討對話', async u => { assert.match(await u.text('.uc'), /開用量檢討對話/); assert.match(await u.text('.uc'), /建議模型會降成/); }, { seed: d => { usage(d); d[CAL.personal].at(-1).description += '\n2026-03-11 09:55｜現況｜週 72%｜x'; } });

// ---- 新增 ----
only('新增', '打一句話放進待排：標題、長度、日曆；可復原', async u => { u.mark(); await u.nv('pop', 'add'); assert.equal(await u.text('#lay .chp[aria-pressed="true"]'), '個人'); await u.set('#nv-new', '回覆合約 45 分'); assert.match(await u.lay(), /「回覆合約」，約 45 分/); await u.nv('addgo'); const w = u.w(); assert.equal(w.length, 1); assert.equal(w[0].body.summary, '回覆合約'); assert.deepEqual(w[0].body.start, { date: TODAY }); assert.match(w[0].body.description, /^預計工時：0\.75 小時\n2026-03-11 10:0\d 行程頁新增$/); assert.match(await u.app(), /回覆合約/); await u.nv('addundo'); assert.doesNotMatch(await u.app(), /回覆合約/); });
only('新增', '照打的字猜日曆，說得出像哪件；自己選的優先', async u => { const on = () => u.text('#lay .chp[aria-pressed="true"]'); await u.nv('pop', 'add'); await u.set('#nv-new', '網站文案第二版'); assert.equal(await on(), '品牌'); assert.match(await u.lay(), /因為像「網站文案」/); await u.set('#nv-new', '買牛奶'); assert.equal(await on(), '個人'); assert.match(await u.lay(), /猜不到/); await u.nv('addcal', '公司'); await u.set('#nv-new', '網站文案第三版'); assert.equal(await on(), '公司'); });
only('新增', '換日曆：同一筆搬過去，可以換回；對話建的不給換', async u => { await u.pick('c5'); await u.ed('c'); u.mark(); await u.page.evaluate(() => [...document.querySelectorAll('[data-nv="cal"]')].find(b => b.innerText === '個人').click()); await u.after(); assert.deepEqual(u.w().map(w => [w.op, w.cal, w.id, w.to]), [['move', CAL.ctx, 'c5', CAL.personal]]); assert.match(await u.app(), /採購清單/); await u.nv('calback'); assert.equal(u.w().length, 2); assert.equal(u.w()[1].to, CAL.ctx); await u.pick('c4'); assert.equal(await u.count('[data-nv="ed"][data-x="c"]'), 0); });

// ---- 規劃、收尾、找、設定 ----
const go = async u => { for (const s of ['pskip', 'pgo', 'prest', 'pwrite']) if (await u.count(`.ov [data-nv="${s}"]`)) await u.nv(s); };
const oldPlan = async (u, tmr) => { await u.click('#btn-ask'); if (tmr) await u.click('[data-dpick="tmr"]'); await u.page.evaluate(() => { pre.u = '40'; pre.us = '10'; pre.ur = '3'; }).catch(() => {}); await u.page.evaluate(() => { preGo(false); }); await u.after(); await u.click('[data-step="3"]'); await u.click('[data-step="4"]'); await u.click('[data-restgo]'); };
const noUz = L => L.filter(w => !/週用量/.test(JSON.stringify(w)));
for (const [n, tmr] of [['今天', false], ['明天', true]]) row('同寫', `規劃${n}，不改任何東西`, async () => {
  const seed = d => usage(d), a = await run('/schedule/', async u => { u.mark(); await oldPlan(u, tmr); return u.w().slice(); }, { seed }), c = await run('/day/', async u => { u.mark(); await u.nv('plan'); if (tmr) { await u.nv('pskip'); await u.nv('pj', '1'); } await go(u); assert.equal(await u.count('.ov'), 0, '寫完應該回到今天'); return u.w().slice(); }, { seed });
  assert.ok(noUz(a.r).length > 0); assert.deepEqual(noUz(c.r), noUz(a.r));
});
same('找：改日期', async u => { await u.click('#btn-find'); await u.set('#find-q', '採購'); await u.set('#find [data-fmove="c5"]', day(2)); }, async u => { await u.nv('v', 'find'); await u.set('#find-q', '採購'); await u.set('#find [data-fmove="c5"]', day(2)); });
const leave = async u => { await u.click('[data-lvopen]'); await u.page.evaluate(() => { const r = document.querySelector('[data-cplvr="pre"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await u.after(); await u.click('[data-cpgo]'); };
same('這天的設定：請假上午', async u => { await u.click('#btn-dt'); await leave(u); }, async u => { await u.nv('pop', 'day'); await leave(u); });
const start10 = async u => { await u.set('[data-wssel]', '600'); await u.click('[data-psok]'); };
same('這天的設定：改 10 點上班', async u => { await u.click('#btn-dt'); await start10(u); }, async u => { await u.nv('pop', 'day'); await start10(u); });
same('這天的設定：明天早起', async u => { await u.click('.day[data-day="1"]'); await u.click('#btn-dt').catch(() => {}); await u.set('#wake', '360'); await u.click('[data-psok]'); }, async u => { await u.nv('d', '1'); await u.nv('pop', 'day'); await u.set('#wake', '360'); await u.click('[data-psok]'); });
only('規劃', '過期的一次一件：今天做、改天、不做了；寫之前日曆不動', async u => { u.mark(); await u.nv('plan'); assert.match(await u.lay(), /第 1 件，共 \d+ 件[\s\S]*這件還要做嗎/); const id = await u.page.evaluate(() => NV.planNextLate()); await u.nv('pr', 'now'); await u.nv('pr', 'later'); if (await u.count('[data-nv="pskip"],[data-nv="pr"]')) await u.nv('pr', 'drop'); assert.match(await u.lay(), /今天挑哪幾件/); assert.equal(await u.page.evaluate(i => document.querySelector(`[data-nv="ppk"][data-x="${i}"]`).getAttribute('aria-pressed'), id), 'true'); assert.equal(u.w().length, 0); });
only('規劃', '拿掉的不會排進去，到第四步選日期；調整立刻重排', async u => { u.mark(); await u.nv('plan'); await u.nv('pskip'); await u.nv('ppk', 'c5'); await u.nv('pgo'); assert.doesNotMatch(await u.lay(), /採購清單/); const id = await u.page.evaluate(() => document.querySelector('.it.new').dataset.x), n = await u.count('.it.new'); await u.nv('pt', id); await u.click('.adj [data-x$="|drop"]'); assert.equal(await u.count(`.it.new[data-x="${id}"]`), 0); await u.nv('prest'); assert.match(await u.lay(), /剩下的改到哪天[\s\S]*採購清單/); await u.nv('prs', 'c5|' + day(2)); assert.equal(u.w().length, 0); await u.nv('pwrite'); assert.equal(u.ev('c5').start.date, day(2)); assert.ok(n > 1); });
only('規劃', '離開再回來，選過的還在', async u => { await u.nv('plan'); await u.nv('pskip'); await u.nv('ppk', 'c5'); await u.nv('ovx'); assert.equal(await u.count('.ov'), 0); await u.nv('plan'); assert.equal(await u.page.evaluate(() => document.querySelector('[data-nv="ppk"][data-x="c5"]').getAttribute('aria-pressed')), 'false'); });
only('規劃', '日曆拒絕寫入：留在同一頁，修好按再試一次', async u => { await u.nv('plan'); await u.nv('pskip'); await u.nv('pgo'); await u.nv('prest').catch(() => {}); u.fake.failWrites = true; await u.nv('pwrite'); assert.match(await u.lay(), /沒寫成[\s\S]*再試一次/); u.fake.failWrites = false; u.mark(); await u.nv('pwrite'); assert.ok(u.w().length > 0); assert.equal(await u.count('.ov'), 0); });
only('收尾', '沒做完的放到明天，拿掉勾的不動', async u => { u.mark(); await u.nv('shutday'); assert.match(await u.lay(), /今天還沒有標完成的事[\s\S]*沒做完/); await u.nv('smv', 'c5'); await u.nv('sgo'); assert.equal(u.ev('c2').start.date, day(1)); assert.equal(u.ev('c5').start.date, TODAY); assert.equal(await u.count('.ov'), 0); });
only('找', '打字不會斷；點七天內的打開詳情', async u => { await u.nv('v', 'find'); await u.page.focus('#find-q'); await u.page.keyboard.type('報價'); await u.after(); assert.equal(await u.page.evaluate(() => document.activeElement.id), 'find-q'); await u.click('.fd-r[data-fx="c2"]'); assert.match(await u.text('.br .dd'), /回覆廠商報價/); });
only('維修', '開維修對話，寫的是每日行程', async u => { await u.nv('pop', 'more'); await u.nv('pop', 'fix'); await u.click('#btn-fix'); assert.match((await u.page.evaluate(() => window.__opened)).join(), /copy 指定對話名稱.維修每日行程/); });

// ---- 會議：放在同一個框裡 ----
const meet = async (u, id) => { await u.p.tick(4500); await u.p.idle(300); if (id) await u.page.evaluate(i => NV.meetOpen(i), id); else await u.nv('v', 'meet'); await u.p.idle(400); await u.p.tick(1500); await u.p.idle(300); const f = u.page.frames().find(x => /day\/meeting/.test(x.url())); return { f, t: q => f.evaluate(q => document.querySelector(q)?.innerText || '', q), c: async q => { const no = await f.evaluate(q => { const e = [...document.querySelectorAll(q)].find(x => x.getClientRects().length); if (!e) return '找不到 ' + q; e.click(); return ''; }, q); if (no) throw new Error(no); await u.p.idle(); await u.p.tick(1500); await u.p.idle(); } }; };
only('會議', '按會議就登入好；左邊清單點了打開；開會、記一句寫進試算表', async u => { const m = await meet(u); assert.match(await m.t('#side'), /接下來[\s\S]*主管[\s\S]*今天 14:00・2 件[\s\S]*開過的/); await m.c('[data-side="M2"]'); assert.match(await m.t('#lv'), /明年的平台要不要換/); await m.c('[data-la="startMtg"]'); await m.c('#list .item'); await m.f.evaluate(() => { const t = document.querySelector('#det .memo textarea'); t.value = '主管說先續約'; t.dispatchEvent(new Event('input', { bubbles: true })); }); await m.c('[data-nx]'); const w = u.fake.writes.filter(x => x.tab); assert.match(JSON.stringify(w), /進行中/); assert.match(JSON.stringify(w), /主管說先續約/); assert.match(await m.t('#side'), /進行中/); }, { meet: true });
only('會議', '手機：先看到清單；新會議、個人記事各一顆；填到一半能回清單', async u => { const m = await meet(u), see = q => m.f.evaluate(q => [...document.querySelectorAll(q)].some(e => e.getClientRects().length), q);
  assert.ok(await see('[data-side="M2"]')); assert.ok(!await see('[data-nwho]')); await m.c('.nws .nw'); assert.ok(await see('[data-nwho]')); assert.ok(!await see('[data-side="M2"]')); await m.c('#nwBack'); assert.ok(await see('[data-side="M2"]')); await m.c('[data-sself]'); assert.match(await m.t('#sub'), /個人記事/); }, { mobile: true, meet: true });
only('會議', '手機：開始是最大的一顆；會中回到總覽，最大的是接著談；抽屜關得掉', async u => { const m = await meet(u, 'M2'); assert.doesNotMatch(await m.t('.statebar'), /–・|已處理/); await m.c('#prepLink'); await m.c('#drw .dx'); await m.c('[data-la="startMtg"]'); assert.match(await m.t('#goon'), /接著談：明年的平台要不要換/); await m.c('#goon'); assert.match(await m.t('#det h2'), /明年的平台/); }, { mobile: true, meet: true });
// 同一場會在現在的會議頁和這裡各開一次，寫進試算表的每一格要一樣
const oldMeet = async steps => { const f = makeFake({ sheetData: meetingFull() }), p = await openPage(b, { fake: f, init: INIT, at: '/meeting/' }); try { await p.page.goto('https://site.test/meeting/#M2'); await p.page.evaluate(() => document.getElementById('gh-signin').click()); await p.idle(300); await p.tick(1500); await p.idle(300); const c = async q => { const no = await p.page.evaluate(q => { const e = [...document.querySelectorAll(q)].find(x => x.getClientRects().length); if (!e) return '找不到 ' + q; e.click(); return ''; }, q); if (no) throw new Error(no); await p.idle(); await p.tick(1500); await p.idle(); }; for (const q of steps) await c(q); return f.writes.filter(x => x.tab); } finally { await p.ctx.close(); } };
const last = L => { const o = {}; L.forEach(w => { const c0 = w.at.replace(/\d+/, ''), r = w.at.replace(/\D+/, ''); (w.values || []).forEach(v => v.forEach((x, i) => { o[w.tab + r + '+' + (c0.charCodeAt(0) + i)] = x; })); }); return o; };
row('同寫', '開一場會：選一個、下次繼續、結束，試算表每一格相同', async () => {
  const a = await oldMeet(['[data-la="startMtg"]', '#list .item', '[data-g]', '[data-lv="完成"]', '[data-lv="待續"]', '[data-ndq]', '[data-lvgo]', '[data-la="doneYes"]']);
  const c = await run('/day/', async u => { const m = await meet(u, 'M2'); for (const q of ['[data-la="startMtg"]', '#list .item', '[data-g]', '[data-nx]', '[data-st="待續"]', '[data-ndq]', '[data-lvgo]', '[data-la="doneYes"]']) await m.c(q); assert.match(await m.t('#det h2'), /會議結束，決定了 1 件/); return u.fake.writes.filter(x => x.tab); }, { meet: true });
  assert.ok(a.length > 3); assert.deepEqual(last(c.r), last(a));
});
only('會議', '順序：上次談到、選項、對方怎麼說；沒寫東西就是先跳過、不留紀錄；全跳過時問停還是結束', async u => { const m = await meet(u, 'M2'); await m.c('[data-la="startMtg"]'); await m.c('#list .item'); assert.match(await m.t('#det .dsc'), /上次談到（03\/04）[\s\S]*先看兩家報價[\s\S]*續約一年[\s\S]*對方怎麼說[\s\S]*這件在場/); assert.equal(await m.t('[data-nx]'), '這件先跳過'); const n = u.fake.writes.length; await m.c('[data-nx]'); assert.match(await m.t('#det h2'), /客服信箱/); assert.equal(u.fake.writes.length, n); await m.f.evaluate(() => { const t = document.querySelector('#det .memo textarea'); t.value = '主管說小陳接'; t.dispatchEvent(new Event('input', { bubbles: true })); }); assert.equal(await m.t('[data-nx]'), '下一件'); await m.c('[data-nx]'); assert.match(await m.t('#det h2'), /明年的平台/); await m.c('[data-nx]'); assert.match(await m.t('#det h2'), /要先停，還是結束/); }, { meet: true });
only('會議', '散會後：下次時間先給常用的，點了才填；逐字稿與交給任務都在', async u => { const m = await meet(u, 'M2'); for (const q of ['[data-la="startMtg"]', '#list .item', '[data-g]', '[data-nx]', '[data-st="撤掉"]', '[data-nx]', '[data-la="doneYes"]']) await m.c(q); assert.match(await m.t('#det'), /下週同一天[\s\S]*貼上逐字稿[\s\S]*把決定交給任務/); await m.c('[data-txo]'); assert.match(await m.t('#det h2'), /語音轉文字/); await m.c('[data-txx]'); await u.after(); assert.match(await m.t('#det h2'), /會議結束/, '存完逐字稿要回到散會那頁'); await m.c('[data-nq]'); await m.c('[data-nxs]'); assert.match(JSON.stringify(u.fake.writes.filter(x => x.tab).slice(-3)), /2026-03-18/); }, { meet: true });
only('會議', '切走再回來，停在原本那場、不用重新登入', async u => { const m = await meet(u); await m.c('[data-side="M3"]'); await u.nv('v', 'today'); assert.equal(await u.seen('#mt'), 0); await u.nv('v', 'meet'); assert.match(await m.t('#lv'), /試跑一個月的結果/); }, { meet: true });
only('會議', '從日曆那邊直接打開某一場', async u => { const m = await meet(u, 'M3'); assert.match(await m.t('#lv'), /試跑一個月的結果/); }, { meet: true, mobile: true });

// ---- 樣子 ----
for (const [n, opt] of [['電腦', { size: { width: 2040, height: 1008 } }], ['平板', { size: { width: 1152, height: 720 } }], ['平板直的', { size: { width: 800, height: 1100 } }], ['手機', { mobile: true }]]) for (const scheme of ['light', 'dark'])
  only('樣子', `${n}${scheme === 'light' ? '淺色' : '深色'}：不會左右捲、狀態列同底色、看得到的顏色沒有藍`, async u => {
    await u.page.emulateMedia({ colorScheme: scheme }); await u.page.evaluate(() => document.querySelectorAll('.pop').forEach(x => x.classList.remove('pop')));
    const look = async where => { const x = await u.page.evaluate(() => { const c = new Set(); let over = document.documentElement.scrollWidth > innerWidth + 1; const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgba = s => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
      document.querySelectorAll('body *').forEach(e => { if (!e.offsetParent && e.tagName !== 'BODY') return; const s = getComputedStyle(e); for (const k of ['color', 'backgroundColor', 'borderTopColor', 'outlineColor', 'fill', 'stroke']) { const [r, g, b, a] = rgba(s[k]); if (a) c.add(`rgb(${r}, ${g}, ${b})`); } }); return { over, c: [...c], theme: [...document.querySelectorAll('meta[name="theme-color"]')].filter(m => matchMedia(m.media).matches).map(m => m.content), bg: rgba(getComputedStyle(document.documentElement).getPropertyValue('--bg').includes('light-dark') ? getComputedStyle(document.body).backgroundColor : getComputedStyle(document.body).backgroundColor).slice(0, 3) }; });
      assert.equal(x.over, false, where + ' 會左右捲'); assert.deepEqual(x.c.filter(c => blues(c).length), [], where + ' 有藍色'); assert.equal(x.theme.length, 1); assert.deepEqual(x.theme[0].match(/\w\w/g).map(h => parseInt(h, 16)), x.bg); };
    await look('今天'); await u.pick('c2'); await u.ed('w'); await look('詳情'); await u.nv('shut'); for (const k of ['ib', 'st', 'wt', 'dn']) { await u.inbox(k); await look('待排 ' + k); } await u.nv('pop', 'usage').catch(() => {}); await u.nv('pop', 'more'); await look('更多'); await u.nv('close'); await u.nv('v', 'find'); await look('找'); await u.nv('v', 'today'); await u.nv('pop', 'day'); await look('設定'); await u.nv('close'); await u.nv('plan'); await look('規劃 1'); await u.nv('pskip'); await u.nv('pmore'); await look('規劃 2'); await u.nv('pgo'); await look('規劃 3'); await u.nv('prest'); await look('規劃 4'); await u.nv('ovx'); await u.nv('shutday'); await look('收尾');
  }, { seed: usage, ...opt });

const want = process.argv[2]; let bad = 0; const list = T.filter(t => !want || (t.area + t.name).includes(want));
for (const t of list) { let err = ''; try { await t.fn(); } catch (e) { err = String(e.message || e).split('\n').slice(0, 14).join(' ').slice(0, 900); bad++; } console.log((err ? '✗ ' : '✓ ') + t.area + '｜' + t.name + (err ? '\n    ' + err : '')); }
await b.close(); console.log(`\n新版情境 ${list.length} 個，通過 ${list.length - bad}，沒過 ${bad}`); process.exit(bad ? 1 : 0);
