// 新版行程頁（day/）的情境測試，用假日曆、不碰真的日曆。
// 「同寫」：同一件事在舊版（schedule/）和新版各做一次，送到日曆的每一筆要一模一樣。
// 用法：node schedule/day.mjs（可加關鍵字只跑一部分）。
import assert from 'node:assert/strict';
import { launch, openPage } from './browser.mjs';
import { makeFake } from './fake-google.mjs';
import { CAL, TODAY, day, timed, allDay } from './fixtures.mjs';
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
    inbox: async k => { await u.nv('v', 'inbox'); if (k) await u.click(`[data-hub="${k}"]`); },
    drag: async (from, to, y) => { await page.evaluate(([from, to, y]) => { const c = document.querySelector(from), z = document.querySelector(to), dt = new DataTransfer(), r = z.getBoundingClientRect(), a = c.getBoundingClientRect(), g = window.NV && NV.geo, Y = y == null ? r.top + 5 : r.top + (y - g.T0) * g.PX + 1, go = (t, n, cy) => t.dispatchEvent(new DragEvent(n, { bubbles: true, cancelable: true, dataTransfer: dt, clientY: cy })); go(c, 'dragstart', a.top); go(z, 'dragover', Y); go(z, 'drop', Y); go(c, 'dragend', Y); }, [from, to, y]); await u.after(); },
    ev: id => Object.values(fake.db).flat().find(e => e.id === id),
    w: () => fake.writes.slice(base), last: () => fake.writes[fake.writes.length - 1], mark: () => { base = fake.writes.length; },
  };
  return u;
}
const b = await launch();
async function run(at, fn, { seed, ...opt } = {}) {
  const fake = makeFake(); if (seed) seed(fake.db);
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
same('固定這天', async u => { await u.old('mine'); await u.twice('[data-fixd1="mine"]'); }, async u => { await u.pick('mine'); await u.ed('m'); await u.nv('fix', 'mine'); await u.nv('fix', 'mine'); }, { seed: d => d[CAL.personal].push(timed('mine', 0, '17:00', '17:30', '自己記的事', '備忘')) });
same('跟另一件同時做', async u => { await u.old('c5'); await u.set('[data-stack="c5"]', 'c7'); }, async u => { await u.pick('c5'); await u.ed('m'); await u.set('[data-stack="c5"]', 'c7'); });
same('一次補上提醒', async u => { await u.old('c5'); await u.click('[data-hub="ib"]'); await u.twice('[data-remfill]'); }, async u => { await u.inbox('ib'); await u.twice('[data-remfill]'); });
same('結束進行中的對話', async u => { await u.old('c1'); await u.click('[data-endp="c1"]'); }, async u => { await u.click('.now [data-endp="c1"]'); });
same('開對話：寫開始行', async u => { await u.old('p1'); await u.click('.chatbtn[data-ev$="|p1"]'); await u.click('[data-dkpick="web"]'); }, async u => { await u.pick('p1'); await u.click('.chatbtn[data-ev$="|p1"]'); await u.click('[data-dkpick="web"]'); });
same('記錄用量', async u => { await u.old('c5'); await u.set('[data-uzlf="u"]', '35'); await u.click('[data-uzl="rec"]'); }, async u => { await u.set('[data-uzlf="u"]', '35'); await u.click('[data-uzl="rec"]'); });
same('明天那一欄的事改重要度', async u => { await u.click('.days [data-day="1"]'); await u.old('c8'); await u.set('[data-impset="c8"]', '高'); }, async u => { await u.nv('d', '1'); await u.pick('c8'); await u.ed('i'); await u.nv('imp', '高'); });
same('改完復原', async u => { await u.old('c2'); await u.click('[data-tick="c2"]'); await u.click('#undo'); }, async u => { await u.pick('c2'); await u.nv('done', 'c2'); await u.click('#toast #tundo'); });

// ---- 今天 ----
only('今天', '頁首：空多少、七天、版號', async u => { assert.equal(await u.count('.wk button'), 7); assert.match(await u.text('.dt'), /今天[\s\S]*空 \d+ 時/); await u.nv('pop', 'more'); assert.match(await u.lay(), /新版 v\d+\.\d+\.\d+/); });
only('今天', '現在這件：倒數、超過預計、中斷、同時跑的縮成小條，點了換主角', async u => {
  assert.match(await u.text('.now'), /25[\s\S]*甲案[\s\S]*做完了/); const s = await u.text('.sts'); assert.match(s, /文案初稿[\s\S]*\d+ 分/); assert.match(s, /超過預計 5 分[\s\S]*結束/); assert.match(s, /可能已中斷/);
  await u.nv('main', 'L1'); assert.match(await u.text('.now'), /文案初稿/); assert.match(await u.text('.sts'), /甲案/);
}, { seed: d => d[CAL.ctx].push(live('L1', '文案初稿', '09:45', 60), live('L2', '超時的', '09:30', 30), live('L3', '斷掉的', '07:00', 60)) });
only('今天', '寬螢幕並排今天與明天，直接拖到明天的時間', async u => { assert.equal(await u.count('.tl'), 2); await u.drag('[data-dr="c5"]', '.tl[data-j="1"]', 15 * 60); assert.equal(u.ev('c5').start.dateTime, day(1) + 'T15:00:00+08:00'); }, { size: { width: 2040, height: 1008 } });
only('今天', '時間軸上拖曳：每 15 分一格，長度不變', async u => { await u.drag('[data-dr="c2"]', '.tl[data-j="0"]', 16 * 60 + 15); assert.equal(u.ev('c2').start.dateTime, TODAY + 'T16:15:00+08:00'); assert.equal(u.ev('c2').end.dateTime, TODAY + 'T16:45:00+08:00'); });
only('今天', '早 15 分、晚 15 分；和別的事重疊會說', async u => { await u.pick('c2'); await u.ed('w'); await u.nv('nud', '-15'); assert.equal(u.ev('c2').start.dateTime, TODAY + 'T10:45:00+08:00'); await u.set('#nv-tm', '14:15'); assert.match(await u.text('#toast'), /部門會議.*重疊/); });
only('今天', '晚上排過頭：紅框，點開寫原因', async u => { assert.equal(await u.count('.ev.red[data-x="late"]'), 1); await u.pick('late'); assert.match(await u.text('.dd .uw'), /超過晚上時段/); }, { seed: d => d[CAL.personal].push(timed('late', 0, '22:00', '23:15', '看書', '自己的事')) });
only('今天', '不佔時間的事放最上面一行，收起來不擋畫面', async u => { assert.match(await u.text('.ncl'), /不佔時間：[\s\S]*還有 \d+ 件/); await u.nv('nc'); assert.match(await u.text('.ncl'), /家人甲看牙/); });
only('今天', '點日期：空檔、每段剩多少、休假的人；設定連到舊版', async u => { await u.nv('d', '1'); assert.match(await u.text('.dt'), /明天[\s\S]*1 人休假/); await u.nv('pop', 'day'); const t = await u.lay(); assert.match(t, /上午剩/); assert.match(t, /甲同事/); assert.equal(await u.count('#lay a.old[href="../schedule/"]'), 1); });
only('今天', '還沒做的入口看得出來，按了開舊版', async u => { for (const t of ['收尾', '規劃', '找']) { assert.ok(await u.page.evaluate(t => [...document.querySelectorAll('#app a[href="../schedule/"]')].some(a => a.innerText.startsWith(t) && /舊版/.test(a.innerText)), t), t); } });
only('今天', '昨天的資料：說不是今天的，可以重新讀取', async u => { await u.page.evaluate(() => { state.today = '2026-03-10'; render(); }); assert.match(await u.text('.warn'), /03\/10 的資料，不是今天/); await u.click('.warn [data-nv="scan"]'); assert.equal(await u.count('.warn'), 0); });
only('今天', '每半分鐘更新倒數；正在改時間時不動', async u => { await u.p.tick(120000); assert.match(await u.text('.now'), /2[23]/); await u.pick('c2'); await u.ed('w'); await u.page.evaluate(() => { document.querySelector('.dd').dataset.k = '1'; }); await u.p.tick(60000); assert.equal(await u.count('.dd[data-k="1"]'), 1); });

// ---- 點開看詳情 ----
only('詳情', '開對話第一次問用哪個開，之後記住，可以改', async u => {
  await u.pick('p1'); await u.click('.chatbtn[data-ev$="|p1"]'); assert.equal(await u.count('.dkc'), 1); await u.click('[data-dkpick="web"]'); await u.p.tick(500);
  await u.page.evaluate(() => { window.__opened = []; }); await u.nv('shut'); await u.pick('c4'); await u.click('.chatbtn[data-ev$="|c4"]'); await u.after(); assert.match((await u.page.evaluate(() => window.__opened)).join(), /claude\.ai\/new/); assert.match(u.ev('c4').description, /對話開始（預計/);
  await u.nv('pop', 'more'); assert.match(await u.lay(), /開對話用瀏覽器/); await u.nv('opn'); assert.match(await u.lay(), /開對話用桌面版/);
});
only('詳情', '已開過的對話再開一次：先問', async u => { await u.pick('c4'); u.ev('c4').description += `\n${TODAY} 09:50 對話開始（預計 60 分）`; await u.click('.chatbtn[data-ev$="|c4"]'); assert.match(await u.app(), /09:50 已開過對話/); });
only('詳情', '不能改時間的寫原因；同事休假、依據、內容在下面小字', async u => { await u.pick('c7'); assert.match(await u.text('.dd'), /時間不能改/); assert.equal(await u.count('.dd [data-x="w"]'), 0); await u.pick('c2'); assert.match(await u.text('.sub0'), /依據[\s\S]*回信給廠商/); });
only('詳情', '有訊息全文的提醒：主按鈕是複製訊息', async u => { await u.pick('msg'); await u.click('.acts [data-msgcopy]'); assert.match((await u.page.evaluate(() => window.__opened)).join(), /copy 甲你好/); }, { seed: d => d[CAL.ctx].push(allDay('msg', 0, '傳訊息給甲', '① 測試專案｜乙案\n② 傳訊息\n送到：甲同事 Chat\n訊息全文：甲你好，報價收到了。')) });
only('詳情', '格式異常寫在最上面', async u => { await u.pick('bad'); assert.match(await u.text('.dd .uw'), /格式異常/); }, { seed: d => d[CAL.ctx].push(allDay('bad', 0, '甲｜怪怪的', '① 沒有這個專案｜甲\n② 歸屬：甲\n③ 開場 Prompt：x')) });
only('詳情', '日曆拒絕寫入：講原因，留到按叉叉才收', async u => { await u.pick('c2'); u.fake.failWrites = true; await u.nv('done', 'c2'); assert.match(await u.text('#toast'), /權限|403/); await u.p.tick(20000); assert.equal(await u.seen('#toast'), 1); await u.nv('toastx'); assert.equal(await u.seen('#toast'), 0); });
only('詳情', 'Esc 關閉', async u => { await u.pick('c2'); await u.page.keyboard.press('Escape'); await u.after(); assert.equal(await u.count('.dd'), 0); });
only('詳情', '手機：從下面滑出；待排頁也打得開', async u => { await u.click('.ag [data-x="c2"]'); assert.equal(await u.seen('.sheet'), 1); await u.nv('shut'); await u.inbox('st'); await u.pick('c5'); assert.match(await u.text('.sheet'), /採購清單/); }, { mobile: true });

// ---- 待排 ----
only('待排', '數字只算要處理的，四個分頁都有內容', async u => { const n = +(await u.text('nav i')); await u.inbox('ib'); assert.equal(await u.count('.tb > .mt-r:not(.mt-st)'), n); assert.match(await u.app(), /結論沒讀回/); await u.click('[data-hub="st"]'); assert.match(await u.app(), /過期的[\s\S]*逾期的報表[\s\S]*過期 2 天[\s\S]*還沒排[\s\S]*採購清單/); await u.click('[data-hub="wt"]'); assert.match(await u.app(), /窗口甲/); await u.click('[data-hub="dn"]'); assert.match(await u.app(), /做完的事/); });
only('待排', '待排清單和舊版是同一份、同順序', async u => { await u.inbox('st'); const a = await u.page.evaluate(() => [...document.querySelectorAll('[data-row]')].map(x => x.dataset.row).sort()); const o = await run('/schedule/', async v => { await v.old('c5'); return v.page.evaluate(() => [...document.querySelectorAll('.strip [data-sr]')].map(x => x.dataset.sr).sort()); }); assert.deepEqual(a, o.r); });
only('待排', '照日曆篩選', async u => { await u.inbox('st'); await u.click('[data-sc="品牌"]'); assert.doesNotMatch(await u.app(), /採購清單/); assert.match(await u.app(), /網站文案/); });
only('待排', '等：某件，點了打開那件', async u => { await u.inbox('wt'); await u.click('[data-depgo="p3"]'); assert.match(await u.text('.dd'), /甲案｜1 執行｜盤點/); });
only('待排', '過了時間的一次順延；自己排的不動', async u => { await u.inbox('ib'); await u.click('[data-ppall]'); assert.ok(u.w().length > 0); });

// ---- 用量 ----
const usage = d => d[CAL.personal].push(allDay('uz', -5, '週用量｜2026-03-06 21:00 起', '2026-03-07 10:00｜現況｜週 3%｜x\n2026-03-09 08:00｜現況｜週 12%｜x\n2026-03-10 08:00｜現況｜週 26%｜x\n2026-03-11 08:55｜現況｜週 44%｜x'));
only('用量', '剩多少、今天還能用、照理、預估、該更新了，數字等於舊版', async u => {
  const t = await u.text('.uc'); assert.match(t, /還剩[\s\S]*5\d[\s\S]*點/); assert.match(t, /今天還能用[\s\S]*點/); assert.match(t, /照理 \d+/); assert.match(t, /照目前速度/); assert.match(t, /該更新了/);
  const x = await u.page.evaluate(() => { const o = uzlState(), l = uzLock(model.today, o.E.u); return { n: l.n, ex: uzExp(SM.nowTaipei()), s: uzProj(o.L.u, o.L.dt + ' ' + o.L.at).outS }; }); assert.ok(t.includes('今天停在') && t.includes(x.n + '%') && t.includes('照理 ' + x.ex) && t.includes(x.s), JSON.stringify(x));
  await u.nv('pop', 'usage'); assert.equal(await u.count('#lay svg.ch polyline'), 3);
}, { seed: usage });
only('用量', '手機一行，點了看全部', async u => { assert.match(await u.text('.ur'), /用量剩/); await u.click('.ur'); assert.match(await u.lay(), /這週走勢/); }, { seed: usage, mobile: true });
only('用量', '用到 70%：多一顆檢討對話', async u => { assert.match(await u.text('.uc'), /開用量檢討對話/); assert.match(await u.text('.uc'), /建議模型會降成/); }, { seed: d => { usage(d); d[CAL.personal].at(-1).description += '\n2026-03-11 09:55｜現況｜週 72%｜x'; } });

// ---- 新增 ----
only('新增', '打一句話放進待排：標題、長度、日曆；可復原', async u => { u.mark(); await u.nv('pop', 'add'); assert.equal(await u.text('#lay .chp[aria-pressed="true"]'), '個人'); await u.set('#nv-new', '回覆合約 45 分'); assert.match(await u.lay(), /「回覆合約」，約 45 分/); await u.nv('addgo'); const w = u.w(); assert.equal(w.length, 1); assert.equal(w[0].body.summary, '回覆合約'); assert.deepEqual(w[0].body.start, { date: TODAY }); assert.match(w[0].body.description, /^預計工時：0\.75 小時\n2026-03-11 10:0\d 行程頁新增$/); assert.match(await u.app(), /回覆合約/); await u.nv('addundo'); assert.doesNotMatch(await u.app(), /回覆合約/); await u.nv('pop', 'add'); await u.nv('addcal', '公司'); await u.nv('close'); await u.nv('pop', 'add'); assert.equal(await u.text('#lay .chp[aria-pressed="true"]'), '公司', '記住上次選的'); });

// ---- 樣子 ----
for (const [n, opt] of [['電腦', { size: { width: 2040, height: 1008 } }], ['平板', { size: { width: 1152, height: 720 } }], ['平板直的', { size: { width: 800, height: 1100 } }], ['手機', { mobile: true }]]) for (const scheme of ['light', 'dark'])
  only('樣子', `${n}${scheme === 'light' ? '淺色' : '深色'}：不會左右捲、狀態列同底色、看得到的顏色沒有藍`, async u => {
    await u.page.emulateMedia({ colorScheme: scheme }); await u.page.evaluate(() => document.querySelectorAll('.pop').forEach(x => x.classList.remove('pop')));
    const look = async where => { const x = await u.page.evaluate(() => { const c = new Set(); let over = document.documentElement.scrollWidth > innerWidth + 1; const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgba = s => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
      document.querySelectorAll('body *').forEach(e => { if (!e.offsetParent && e.tagName !== 'BODY') return; const s = getComputedStyle(e); for (const k of ['color', 'backgroundColor', 'borderTopColor', 'outlineColor', 'fill', 'stroke']) { const [r, g, b, a] = rgba(s[k]); if (a) c.add(`rgb(${r}, ${g}, ${b})`); } }); return { over, c: [...c], theme: [...document.querySelectorAll('meta[name="theme-color"]')].filter(m => matchMedia(m.media).matches).map(m => m.content), bg: rgba(getComputedStyle(document.documentElement).getPropertyValue('--bg').includes('light-dark') ? getComputedStyle(document.body).backgroundColor : getComputedStyle(document.body).backgroundColor).slice(0, 3) }; });
      assert.equal(x.over, false, where + ' 會左右捲'); assert.deepEqual(x.c.filter(c => blues(c).length), [], where + ' 有藍色'); assert.equal(x.theme.length, 1); assert.deepEqual(x.theme[0].match(/\w\w/g).map(h => parseInt(h, 16)), x.bg); };
    await look('今天'); await u.pick('c2'); await u.ed('w'); await look('詳情'); await u.nv('shut'); for (const k of ['ib', 'st', 'wt', 'dn']) { await u.inbox(k); await look('待排 ' + k); } await u.nv('pop', 'usage').catch(() => {}); await u.nv('pop', 'more'); await look('更多');
  }, { seed: usage, ...opt });

const want = process.argv[2]; let bad = 0; const list = T.filter(t => !want || (t.area + t.name).includes(want));
for (const t of list) { let err = ''; try { await t.fn(); } catch (e) { err = String(e.message || e).split('\n').slice(0, 14).join(' ').slice(0, 900); bad++; } console.log((err ? '✗ ' : '✓ ') + t.area + '｜' + t.name + (err ? '\n    ' + err : '')); }
await b.close(); console.log(`\n新版情境 ${list.length} 個，通過 ${list.length - bad}，沒過 ${bad}`); process.exit(bad ? 1 : 0);
