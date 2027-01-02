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
  google('帳單', '先記下、之後才寫進來：吃飯頁多一行，點開看過再記；不用記就不再出現', async t => {
    for (const keep of [true, false]) {
      await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await t.tick(300); await t.btn('已經吃完'); await shot(t); await t.btn('先記下，寫好會自己補上'); await t.tick(300); const n = t.fake.rows('expenses').length; await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await ans(t, B); await t.run(() => LIFE.refresh()); await t.tick(400);
      has(await t.text('.eat-bar'), /照片上是 1,265 元[\s\S]*記花費/); eq(t.fake.rows('expenses').length, n); await t.click('.eat-bar'); await t.tick(200); if (keep) { eq(await t.run(() => document.querySelector('dialog [aria-label="花多少"]').value), '1265'); await t.btn('記下', 'dialog'); } else await t.btn('不用記', 'dialog'); await t.tick(500); eq([t.fake.rows('expenses').length, await t.count('.eat-bar')], [1, 0]); await t.tick(4 * 3600e3);
    }
  }, W());
  google('帳單', '開吃以後才寫進來：收尾時先填著，按記下才寫', async t => {
    await shot(t); await t.btn('不等了，先吃'); await t.tick(200); await t.btn('吃第一口'); await t.tick(60000); await ans(t, B); await t.btn('吃完了'); await t.tick(400); eq(await money(t), '1265'); eq(t.fake.rows('expenses').length, 0); await t.noScroll(); await t.btn('記下'); await t.tick(500); eq(bought(t).slice(0, 3), ['create', 1265, '巷口小館']);
  }, W());
  google('帳單', '剛才已經快速記過一筆：先問是不是同一筆，不先填，按了只連上', async t => {
    await t.btn('已經吃完'); await shot(t); await ans(t, B); has(await t.text('.mny-tie'), /1,265 元/); await t.btn('記下'); await t.tick(400); eq(t.fake.rows('expenses').length, 1);
    await t.run(() => { LIFE.eat.done = null; LIFE.refresh(); }); await t.tick(400); await t.click('.eat-bar'); await t.tick(200); await t.click('dialog .mny-tie'); await t.btn('記下', 'dialog'); await t.tick(500); eq(bought(t).slice(0, 2).concat(t.fake.rows('expenses').length), ['correct', 1265, 2]);
  }, W({ expenses: [rawRow('expenses', 'e1', '2026-03-11T09:00:00+08:00', { amount: 1265, currency: 'TWD', category_code: 'dining', category: '外食' })] }));
  google('帳單', '寫得怪的不拿來填：外幣、兩個數字、沒數字、負數、零；像卡號的店名不收', async t => {
    eq(await t.run(() => ['US$12', '1200～1300', '無', '-50', '0', '180', 'NT$ 1,180 元', '共 99.6 元'].map(LIFE.eat.billNum)), [null, null, null, null, null, 180, 1180, 100]);
    await t.btn('已經吃完'); await shot(t); await ans(t, '帳單：4111 1111 1111 1111／180。'); eq(await money(t), '180'); hasNot(await t.text('#main'), /4111/); await t.btn('記下'); await t.tick(400); eq(bought(t).slice(1, 3), [180, '']);
  }, W());
  google('帳單', '貼回報告的那條路也一樣：有總額就先填', async t => {
    await t.run(s => { LIFE.eat.ask = { step: 'done', text: '', at: Date.now(), rep: LIFE.eat.parseReport(s) }; LIFE.refresh(); }, R.exact.replace('店家：轉角麵舖', '店家：轉角麵舖\n帳單總額：250 元')); await t.tick(300); eq(await money(t), '250'); has(await t.text('.mny-bill'), /轉角麵舖/); await t.btn('先記下'); await t.tick(500); eq(bought(t).slice(1, 3), [250, '轉角麵舖']);
  }, W());
};
