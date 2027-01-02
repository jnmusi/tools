// 照片上的帳單：AI 讀到的店名和總額先填在「花多少」，他按了才寫進花費。店名、品項、金額全部是編的。
import { reply, FILL, MEALN, world, text, back, write, askMeal } from './eat-write.page.mjs';
import { rawRow } from './fake-sheets.mjs';
import { last } from './log-seed.mjs';
import * as R from './eat-reports.mjs';
const T0 = '2026-02-01T09:00:00+08:00', opt = (key, L) => L.map((x, i) => rawRow('settings', `b_${key}_${i}`, T0, { setting_key: key, option_code: x[0], value_type: 'text', setting_value: x[1], unit: x[2] || '', sort_order: i + 1, is_active: true, confirm_status: 'pending' }, { source: 'claude' }));
const W = (o = {}) => world({ settings: [...opt('money.category', [['dining', '外食']]), ...opt('money.payment', [['cash', '現金'], ['leaf', '青葉 Pay']]), ...opt('money.account', [['hill', '山丘簽帳卡']]), ...opt('money.currency', [['TWD', '台幣', '元']])], ...o });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8Dwn4EIwDiqkL4KAcT9GO0U4BxoAAAAAElFTkSuQmCC', 'base64');
const shot = async t => { await t.page.locator('input[aria-label="附照片"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG }); await t.until(() => document.querySelectorAll('.eat-ask .eat-th img').length === 1, '縮圖'); await t.btn('請 AI 算'); await t.tick(200); };
/* 對方照開場白把帳單寫在第一列的備註前面 */
const ans = async (t, bill) => { const f = FILL(MEALN); write(t, reply(await text(t), (k, n) => k === '假設' && !n ? bill + '照片看約一碗' : f(k, n), 2)); await back(t); await t.tick(400); };
const money = t => t.run(() => { const e = document.querySelector('[aria-label="花多少"]'); return e && e.value; }), bought = (t, n = 1) => last(t, 'expenses', ['op', 'amount', 'merchant', 'payment_code', 'account_code', 'meal_id'], n);

export default ({ google, assert }) => {
  const eq = assert.deepEqual, has = assert.match, hasNot = assert.doesNotMatch, B = '帳單：巷口小館／1,265 元。';
  google('帳單', '附照片才請對方讀帳單；沒附照片的開場白不提', async t => {
    await askMeal(t); hasNot(await text(t), /帳單/); await t.btn('改內容'); await shot(t); const s = await text(t); has(s, /帳單：店名／實付總額/); has(s, /帳單總額：〔/); assert.ok(s.length < 4200, '太長：' + s.length); const c = s.split('【要附加的列】')[1]; hasNot(c.split('〔來源〕')[0], /帳單/);
  }, W());
  google('帳單', '現在要吃：收到先填金額、還沒寫進花費；選好怎麼付，按吃第一口才寫，店家也帶到', async t => {
    await shot(t); await ans(t, B); eq(t.fake.rows('expenses').length, 0); hasNot(await t.text('#main'), /帳單/); await t.btn('就吃這些'); await t.tick(300); eq(await money(t), '1265'); has(await t.text('.mny-bill'), /照片上讀到的（巷口小館）/); eq(t.fake.rows('expenses').length, 0);
    await t.pick('怎麼付', '青葉 Pay'); await t.pick('從哪裡扣', '山丘簽帳卡'); await t.fits('準備'); await t.btn('吃第一口'); await t.tick(3000); const m = t.fake.rows('meals'); eq(bought(t), ['create', 1265, '巷口小館', 'leaf', 'hill', m[0].id]); eq(m.at(-1).place, '巷口小館');
    await t.btn('吃完了'); eq(await money(t), '1265'); await t.btn('記下'); await t.tick(500); eq(t.fake.rows('expenses').length, 1);
  }, W());
  google('帳單', '已經吃完：收到先填，沒動直接記下就寫；改過的照改的', async t => {
    await t.btn('已經吃完'); await shot(t); await ans(t, B); eq(await money(t), '1265'); eq(t.fake.rows('expenses').length, 0); await t.fill('花多少', '1200'); eq(await t.run(() => document.querySelector('.mny-bill').hidden), true); await t.btn('記下'); await t.tick(500); eq(bought(t).slice(0, 3), ['create', 1200, '巷口小館']);
  }, W());
  google('帳單', '清掉就是不記：不寫花費，之後也不再提', async t => {
    await t.btn('已經吃完'); await shot(t); await ans(t, B); await t.fill('花多少', ''); await t.tick(100); eq(await money(t), ''); await t.btn('記下'); await t.tick(500); await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await t.tick(400); eq([t.fake.rows('expenses').length, await t.count('.eat-bar')], [0, 0]);
  }, W());
  for (const keep of [true, false]) google('帳單', `先記下、之後才寫進來：吃飯頁多一行，${keep ? '點開看過再記' : '按不用記就不再出現'}`, async t => {
      await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await t.tick(300); await t.btn('已經吃完'); await shot(t); await t.btn('先記下，寫好會自己補上'); await t.tick(300); const n = t.fake.rows('expenses').length; await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await ans(t, B); await t.run(() => LIFE.refresh()); await t.tick(400);
      has(await t.text('.eat-bar'), /照片上是 1,265 元[\s\S]*記花費/); eq(t.fake.rows('expenses').length, n); await t.click('.eat-bar'); await t.tick(200); if (keep) { eq(await t.run(() => document.querySelector('dialog [aria-label="花多少"]').value), '1265'); await t.btn('記下', 'dialog'); } else await t.btn('不用記', 'dialog'); await t.tick(500); eq([t.fake.rows('expenses').length, await t.count('.eat-bar')], [keep ? 1 : 0, 0]);
  }, W());
  google('帳單', '開吃以後才寫進來：收尾時先填著，按記下才寫', async t => {
    await shot(t); await t.btn('不等了，先吃'); await t.tick(200); await t.btn('吃第一口'); await t.tick(60000); await ans(t, B); await t.btn('吃完了'); await t.tick(400); eq(await money(t), '1265'); eq(t.fake.rows('expenses').length, 0); await t.noScroll(); await t.btn('記下'); await t.tick(500); eq(bought(t).slice(0, 3), ['create', 1265, '巷口小館']);
  }, W());
  google('帳單', '剛才已經快速記過一筆：先問是不是同一筆，不先填，按了只連上', async t => {
    await t.btn('已經吃完'); await shot(t); await ans(t, B); has(await t.text('.mny-tie'), /1,265 元/); await t.btn('記下'); await t.tick(400); eq(t.fake.rows('expenses').length, 1);
    await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await t.tick(400); await t.click('.eat-bar'); await t.tick(200); await t.click('dialog .mny-tie'); await t.btn('記下', 'dialog'); await t.tick(500); eq(bought(t).slice(0, 2).concat(t.fake.rows('expenses').length), ['correct', 1265, 2]);
  }, W({ expenses: [rawRow('expenses', 'e1', '2026-03-11T09:00:00+08:00', { amount: 1265, currency: 'TWD', category_code: 'dining', category: '外食' })] }));
  google('帳單', '寫得怪的不拿來填：外幣、範圍、沒數字、負數、零、別的句子；像卡號的店名不收', async t => {
    eq(await t.run(() => ['US$12', '1200～1300', '無', '-50', '0', '1200円', 'HK$88', 'S$12.5', '₩12000', '12000 韓元', '200 克', '180', 'NT$ 1,180 元', '$99.6', '１８０元', '180（含服務費 10%）'].map(LIFE.eat.billNum)), [null, null, null, null, null, null, null, null, null, null, null, 180, 1180, 100, 180, 180]);
    eq(await t.run(() => ['帳單：無。飯／麵約 200 克', '沒有帳單：看照片／估 300 克', '油多。帳單：甲／180。', '帳單：甲／180', '帳單：甲／180，看照片', '帳單: 甲/1,180. 看照片', '【帳單：甲／180 元】看照片', '帳單：180。', '帳單：甲／2 人份／180。', '帳單：甲／180，吃約 1/2'].map(s => { const b = LIFE.eat.billIn(s); return [b && b.amount, b && b.shop, LIFE.eat.unbill(s)]; })),
      [[null, null, '飯／麵約 200 克'], [null, null, '沒有帳單：看照片／估 300 克'], [null, null, '油多。帳單：甲／180。'], [180, '甲', null], [180, '甲', '看照片'], [1180, '甲', '看照片'], [180, '甲', '看照片'], [180, null, null], [180, '甲／2 人份', null], [180, '甲', '吃約 1/2']]);
    await t.btn('已經吃完'); await shot(t); await ans(t, '帳單：4111 1111 1111 1111／180。'); eq(await money(t), '180'); hasNot(await t.text('#main'), /4111/); await t.btn('記下'); await t.tick(400); eq(bought(t).slice(1, 3), [180, '']);
  }, W());
  const quick = t => t.run(() => LIFE.money.add({ amount: 1265, meal: LIFE.eat.ask.mealId, shop: '巷口小館' })), n = t => t.fake.rows('expenses').length, again = async t => { await t.page.reload(); await t.inside(); await t.tick(400); };
  google('帳單', '等的時候已經替這一餐記過花費：不會再記一筆', async t => {
    await t.btn('已經吃完'); await shot(t); await quick(t); await t.tick(500); await ans(t, B); eq(await t.count('.mny-bill:not([hidden])'), 0); await t.btn('記下'); await t.tick(500); eq(n(t), 1);
  }, W());
  google('帳單', '改內容另外記一餐：上一餐的金額不會填過來', async t => {
    await shot(t); await t.btn('改內容'); await ans(t, B); await t.run(() => { LIFE.eat.look(); }); await t.tick(600); await t.btn('另外記一餐'); await t.tick(300); eq(await money(t), '');
  }, W());
  google('帳單', '補記較早的一餐：照用餐的時刻找剛才快速記的那筆，先問不先填', async t => {
    await t.run(() => { const E = LIFE.eat, P = E.pick || (E.pick = E.blank()); P.when = 'done'; P.at = { day: LIFE.date(), hm: '05:30' }; E.hold(P); LIFE.refresh(); }); await t.tick(300); await shot(t); await ans(t, B); has(await t.text('.mny-tie'), /1,265 元/); await t.click('.mny-tie'); await t.btn('記下'); await t.tick(500); eq([n(t), bought(t)[0]], [2, 'correct']);
  }, W({ expenses: [rawRow('expenses', 'e1', '2026-03-11T05:50:00+08:00', { amount: 1265, currency: 'TWD', category_code: 'dining', category: '外食' })] }));
  google('帳單', '選過怎麼付、重開頁再清掉：不會自己填回來，也不再提；花費作廢了也不再提', async t => {
    await t.btn('已經吃完'); await shot(t); await ans(t, B); await t.pick('怎麼付', '青葉 Pay'); await again(t); eq(await money(t), '1265'); await t.fill('花多少', ''); await t.tick(100); await again(t); eq(await money(t), ''); await t.btn('記下'); await t.tick(500); eq(n(t), 0); await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await t.tick(400); eq(await t.count('.eat-bar'), 0);
  }, W());
  google('帳單', '記好的花費作廢了：吃飯頁不會又來問', async t => {
    await t.btn('已經吃完'); await shot(t); await ans(t, B); await t.btn('記下'); await t.tick(500); eq(n(t), 1); await t.run(() => { const r = LIFE.store.peek('expenses').rows[0]; LIFE.store.correct('expenses', r.id, { void: true }); LIFE.eat.done = null; }); await t.tick(500); await again(t); eq([n(t), await t.count('.eat-bar')], [2, 0]);
  }, W());
  for (const how of ['清掉', '選付法']) for (const end of [false, true]) google('帳單', `${end ? '收尾' : '收到'}時${how}，又到「花費」記一筆連上：照剛記的，不作廢也不改金額`, async t => {
    if (!end) await t.btn('已經吃完'); await shot(t); const s = await text(t); if (end) { await t.btn('不等了，先吃'); await t.tick(300); await t.btn('吃第一口'); await t.tick(60000); } const f = FILL(MEALN); write(t, reply(s, (k, i) => k === '假設' && !i ? B : f(k, i), 2)); await back(t); await t.tick(400); if (end) await t.btn('吃完了'); await t.tick(400); eq(await money(t), '1265');
    if (how === '清掉') await t.fill('花多少', ''); else await t.pick('怎麼付', '青葉 Pay'); await t.tick(100); await t.run(() => { const E = LIFE.eat; LIFE.money.add({ amount: 1300, meal: E.now ? E.now.mealId : E.ask.mealId }); }); await t.tick(300);
    await t.btn('記下'); await t.tick(500); if (await t.count('[aria-label="花多少"]')) { eq(await money(t), '1300'); await t.btn('記下'); await t.tick(500); } eq(t.fake.rows('expenses').map(r => [r.op, r.amount]), [['create', 1300]]);
  }, W());
  /* 讓試算表的花費讀得慢：回一個放行的函式 */
  const slow = t => { let go; const g = new Promise(r => { go = r; }); t.fake.delay = (m, u) => /expenses/.test(decodeURIComponent(u)) && m === 'GET' ? g : null; return () => { t.fake.delay = null; go(); }; };
  const atEnd = async t => { await t.fill('這餐點了什麼', '蒸南瓜'); await t.fill('花多少', '100'); await t.pick('怎麼付', '青葉 Pay'); await t.pick('從哪裡扣', '山丘簽帳卡'); await t.btn('吃第一口'); await t.tick(60000); await t.btn('吃完了'); await t.tick(400); }, end = t => last(t, 'expenses', ['op', 'amount', 'payment_code', 'account_code']);
  google('帳單', '收尾改了金額，重新整理再記下：照改的', async t => { await atEnd(t); await t.fill('花多少', '150'); await again(t); eq(await money(t), '150'); await t.btn('記下'); await t.tick(600); eq(end(t), ['correct', 150, 'leaf', 'hill']); eq(n(t), 2); }, W());
  google('帳單', '收尾重新整理，花費還沒讀到就改金額：讀到以後照改的', async t => { await atEnd(t); const go = slow(t); await t.page.reload(); await t.inside(); await t.tick(400); await t.fill('花多少', '150'); go(); await t.tick(600); eq(await money(t), '150'); await t.btn('記下'); await t.tick(600); eq(end(t), ['correct', 150, 'leaf', 'hill']); }, W());
  google('帳單', '收尾重新整理，花費還沒讀到就改成付現金：扣款的卡一起清掉', async t => { await atEnd(t); const go = slow(t); await t.page.reload(); await t.inside(); await t.tick(400); await t.pick('怎麼付', '現金'); go(); await t.tick(600); await t.btn('記下'); await t.tick(600); eq(end(t), ['correct', 100, 'cash', '']); }, W());
  google('帳單', '更正餐點，花費還沒讀到就填了別的金額：讀到後換回原本的，停下來讓他看', async t => {
    const go = slow(t); await t.page.reload(); await t.inside(); await t.tick(400); await t.run(() => LIFE.log.kinds.meals.edit(LIFE.store.peek('meals').rows[0])); await t.tick(300); const v = () => t.run(() => document.querySelector('dialog [aria-label="花多少"]').value); await t.fill('花多少', '150'); go(); await t.tick(600); eq(await v(), '250'); has(await t.text('#toast'), /花費/); await t.fill('花多少', '150'); await t.btn('存更正', 'dialog'); await t.tick(600); eq(end(t).slice(0, 2), ['correct', 150]);
  }, W({ meals: [rawRow('meals', 'm1', '2026-03-11T09:40:00+08:00', { title: '乾拌麵', meal_type: 'breakfast', eaten_pct: 100 })], expenses: [rawRow('expenses', 'e1', '2026-03-11T09:40:00+08:00', { amount: 250, currency: 'TWD', category_code: 'dining', category: '外食', meal_id: 'm1' })] }));
  google('帳單', '改內容、清光了打別的菜：上一餐的金額不跟過去', async t => {
    await t.btn('已經吃完'); await shot(t); const s = await text(t); await t.btn('改內容'); await t.tick(200); const f = FILL(MEALN); write(t, reply(s, (k, i) => k === '假設' && !i ? B : f(k, i), 2)); await back(t); await t.run(() => LIFE.refresh()); await t.tick(400); eq(await money(t), '1265'); await t.pick('怎麼付', '青葉 Pay');
    await t.click('.eat-ask .eat-th button'); await t.tick(200); await t.fill('這餐點了什麼', 'x'); await t.fill('這餐點了什麼', ''); await t.fill('這餐點了什麼', '蒸南瓜'); await t.tick(300); eq(await money(t), ''); await t.btn('記下'); await t.tick(500); eq(t.fake.rows('expenses').length, 0);
  }, W());
  google('帳單', '別台剛替這一餐記過：點「記花費」前重讀，不多記', async t => {
    await t.btn('已經吃完'); await shot(t); await t.btn('先記下，寫好會自己補上'); await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await ans(t, B); await t.run(() => LIFE.refresh()); await t.tick(400); const m = t.fake.rows('meals')[0].id;
    t.fake.put('expenses', rawRow('expenses', 'e9', '2026-03-11T10:05:00+08:00', { amount: 1265, currency: 'TWD', category_code: 'dining', category: '外食', meal_id: m })); await t.click('.eat-bar'); await t.tick(600); eq([await t.count('dialog[open]'), await t.count('.eat-bar'), n(t)], [0, 0, 1]);
  }, W());
  google('帳單', '請對方重寫第一列：把帳單那一句一起帶去', async t => {
    await shot(t); const f = FILL(MEALN); write(t, reply(await text(t), (k, i) => k === '假設' && !i ? B + '看照片' : k === '熱量' && !i ? '80卡' : f(k, i), 2)); await back(t); await t.tick(400); await t.btn('請對方重寫這 1 列'); await t.tick(300); has(await text(t), /第 1 列的 note 最前面原樣加上「帳單：巷口小館／1265。」/);
  }, W());
  google('帳單', '貼回報告的那條路也一樣：有總額就先填', async t => {
    await t.page.setViewportSize({ width: 384, height: 700 }); await t.run(s => { LIFE.eat.ask = { step: 'done', text: '', at: Date.now(), rep: LIFE.eat.parseReport(s) }; LIFE.refresh(); }, R.exact.replace('店家：轉角麵舖', '店家：轉角麵舖\n帳單總額：250 元')); await t.tick(300); eq(await money(t), '250'); has(await t.text('.mny-bill'), /轉角麵舖/); await t.tick(200); assert.ok(await t.run(() => { const r = document.querySelector('.mny-bill').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && !!e.closest('.mny-box'); }), '金額要看得到'); await t.btn('先記下'); await t.tick(500); eq(bought(t).slice(1, 3), [250, '轉角麵舖']);
  }, W());
};
