// 現在吃還是吃完才記、幾個人吃、每道吃多少、金額平均。品項、店名與數字全部是編的。
import { SIZES } from './harness.mjs';
import { rawRow } from './fake-sheets.mjs';
import { reply, FILL, MEALN, world, text, back, write, askMeal } from './eat-write.page.mjs';
const M = 60000, last = L => L[L.length - 1];
const people = async (t, adults, kids, kid) => { await t.click('.eat-ppl'); for (let i = 1; i < adults; i++) await t.click('dialog [aria-label="增加大人"]'); for (let i = 0; i < kids; i++) await t.click('dialog [aria-label="增加小孩"]'); if (kid) await t.btn(kid, 'dialog .vs'); await t.btn('好', 'dialog .sf'); await t.tick(300); };
const done = async t => { await t.btn('已經吃完', '.eat-when'); await t.tick(300); }, when = async (t, day, hm) => { await t.click('.eat-at'); await t.pick('哪一天', day); await t.fill('幾點開始吃', hm); await t.btn('好', 'dialog'); await t.tick(200); };
const dish = (t, name, how) => t.run(([name, how]) => { const d = [...document.querySelectorAll('dialog .eat-dish')].find(x => x.querySelector('b').textContent === name); [...d.querySelectorAll('button')].find(b => b.textContent === how).click(); }, [name, how]);

export default ({ google, assert }) => {
  const eq = assert.deepEqual, has = assert.match, hasNot = assert.doesNotMatch;

  google('吃完才記', '選時間、人數、金額，存完就結束：不計時，日期是吃的那天，熱量是自己那份', async t => {
    eq(await t.run(() => document.querySelector('.eat-when [aria-pressed=true]').textContent), '現在要吃', '預設現在要吃'); await done(t); eq(await t.count('.eat-long'), 0); hasNot(await t.text('.pa-foot'), /第一口/); await when(t, '昨天', '19:00'); has(await t.text('.eat-at'), /昨天 19:00/); has(await t.text('#main h1 option:checked, #main h1'), /晚餐/);
    await people(t, 2, 1); has(await t.text('.eat-ppl'), /2 大 1 小/); await t.click('.eat-name', '芋頭粥'); has(await t.text('.eat-sum'), /你那份 120 大卡，蛋白質 4 克/); await t.fill('花多少', 1000); await t.btn('記下'); await t.tick(500);
    const m = t.fake.rows('meals'); eq(m.map(r => [r.op, r.local_date, r.occurred_at.slice(11, 16), r.meal_type, r.energy_kcal, r.protein_g, r.adult_count, r.child_count, r.child_share, r.eaten_pct]), [['create', '2026-03-10', '19:00', 'dinner', 120, 4, 2, 1, .5, 100]]); eq(t.fake.rows('meal_items').map(r => r.energy_kcal), [300], '品項照記整份'); eq(t.fake.rows('meal_pace').length, 0); eq(t.fake.rows('expenses').map(r => [r.amount, r.meal_id === m[0].id, r.local_date]), [[1000, true, '2026-03-10']]);
    has(await t.text('#main'), /記好了/); has(await t.text('#sub'), /昨天的晚餐 19:00，你那份 120 大卡/); eq(await t.run(id => LIFE.money.ofMeal(id), m[0].id), '1,000 元，你那份約 400 元'); eq(await t.run(() => Math.round(LIFE.money.perMeal(LIFE.store.peek('expenses').rows).avg)), 400); await t.next(); eq(await t.run(() => document.querySelector('.eat-when [aria-pressed=true]').textContent), '現在要吃', '下一餐回到現在要吃');
  }, world());
  google('吃完才記', '請 AI 算：時間是吃的時候，話裡說明幾個人、要寫全桌；收到後平均，調了哪道就重算；金額、記下', async t => {
    await done(t); await when(t, '今天', '08:10'); await people(t, 2, 1); await askMeal(t); const s = await text(t); has(s, /2 個大人、1 個小孩一起吃。數字一律寫全桌端上來的整份，不要除以人數/); has(s, /08:10/); has(await t.text('.pa-foot'), /先記下，寫好會自己補上/); write(t, reply(s, FILL(MEALN), 2)); await back(t); await t.tick(400);
    let c = last(t.fake.rows('meals')); eq([c.energy_kcal, c.protein_g, c.occurred_at.slice(11, 16), c.meal_type], [212, 6.4, '08:10', 'breakfast']); await t.click('.eat-tuner'); has(await t.text('dialog'), /2 大 1 小/); await dish(t, '乾拌麵', '自己的'); has(await t.text('dialog .eat-cut'), /482 大卡/); await dish(t, '燙青菜', '沒吃'); has(await t.text('dialog .eat-cut'), /450 大卡/); await t.btn('好', 'dialog .sf'); await t.tick(400);
    c = last(t.fake.rows('meals')); eq([c.energy_kcal, c.protein_g, c.estimated_by], [450, 13, 'Claude']); eq(t.fake.rows('meal_shares').map(r => r.op + r.share_mode).sort(), ['createnone', 'createown']); has(await t.text('.eat-tuner'), /調了 2 道/); await t.pick('吃了多少', '一半'); await t.fill('花多少', 500); await t.btn('記下'); await t.tick(500);
    c = last(t.fake.rows('meals')); eq([c.energy_kcal, c.eaten_pct], [225, 50]); eq(t.fake.rows('expenses').length, 1); eq(t.fake.rows('meal_pace').length, 0); has(await t.text('#main'), /記好了/); const n = t.fake.rows('meals').length; await back(t); await t.tick(400); eq(t.fake.rows('meals').length, n, '再讀一次不會改掉'); await t.btn('每道吃多少'); await dish(t, '燙青菜', '差不多'); await t.btn('好', 'dialog .sf'); await t.tick(400); c = last(t.fake.rows('meals')); eq(c.energy_kcal, 241); eq(last(t.fake.rows('meal_shares')).op, 'correct');
  }, world());
  google('吃完才記', '先記下，AI 晚點才寫：照人數補進去，不會變成全桌都是你吃的', async t => {
    await done(t); await people(t, 2, 0); await askMeal(t); const s = await text(t); await t.btn('先記下'); await t.tick(400); has(await t.text('#main'), /記好了/); write(t, reply(s, FILL(MEALN), 2)); await t.run(() => LIFE.go('home')); await t.tick(300); await t.run(() => LIFE.go('eat')); await back(t); await t.tick(400); const c = last(t.fake.rows('meals')); eq([c.energy_kcal, c.adult_count], [265, 2]);
  }, world());
  google('吃完才記', '還沒到的時刻不收；什麼都沒寫不收；連點記下只記一餐；切回現在吃還在', async t => {
    await done(t); await t.btn('記下'); has(await t.text('#toast'), /先寫吃了什麼/); await t.click('.eat-at'); await t.fill('幾點開始吃', '23:50'); await t.btn('好', 'dialog'); has(await t.text('#toast'), /還沒到/); await t.shut(); await t.click('.eat-name', '芋頭粥'); await t.btn('現在要吃', '.eat-when'); await t.tick(200); has(await t.text('.eat-sum'), /選了 1 樣/); eq(await t.count('.eat-long'), 1); await done(t);
    await t.run(() => { const b = document.querySelector('.pa-go'); b.click(); b.click(); }); await t.tick(500); eq(t.fake.rows('meals').length, 1);
  }, world());

  google('一起吃', '現在吃：只計時，不排順序和口數；吃完調每一道；只有自己吃時照舊', async t => {
    await people(t, 2, 1); await askMeal(t); write(t, reply(await text(t), FILL(MEALN), 2)); await back(t); await t.tick(400); await t.btn('就吃這些'); await t.tick(200); hasNot(await t.text('.eat-menu'), /口/); await t.btn('吃第一口'); await t.tick(M); eq(await t.run(() => LIFE.eat.now.segs), null); eq(await t.count('.eat-now:not([hidden])') && await t.text('.eat-now'), await t.count('.eat-now:not([hidden])') ? '' : 0); await t.btn('吃完了'); await t.tick(200);
    await t.click('.eat-tuner'); await dish(t, '乾拌麵', '多'); await t.btn('好', 'dialog .sf'); await t.tick(300); has(await t.text('.eat-tuner'), /調了 1 道/); await t.btn('記下'); await t.tick(500); const c = last(t.fake.rows('meals')); eq([c.energy_kcal, c.eaten_pct], [302, 100]); eq(t.fake.rows('meal_pace').length, 1);
  }, world());
  const row = (id, f, o) => rawRow('meals', id, '2026-03-10T20:08:00+08:00', f, o);
  google('一起吃', '以前記的一餐：補人數、調每一道，照品項重算；合計是自己填的就不動', async t => {
    const edit = id => t.run(id => LIFE.log.kinds.meals.edit(LIFE.store.peek('meals').rows.find(m => m.id === id)), id); await edit('m1'); await t.tick(200); await t.btn('幾個人吃、每道吃多少', 'dialog'); await t.tick(200); eq(await t.count('dialog'), 1); await t.click('dialog [aria-label="增加大人"]'); await t.click('dialog [aria-label="增加小孩"]'); await t.btn('一份', 'dialog .vs'); has(await t.text('dialog .eat-cut'), /33%/); await t.btn('好', 'dialog .sf'); await t.tick(300); has(await t.text('dialog'), /每道吃多少/); await dish(t, '編的湯', '自己的'); await t.btn('好', 'dialog .sf'); await t.tick(400);
    let c = last(t.fake.rows('meals')); eq([c.corrects_id, c.energy_kcal, c.child_share, c.adult_count], ['m1', 400, 1, 2]); await edit('m2'); await t.tick(200); await t.btn('幾個人吃、每道吃多少', 'dialog'); await t.tick(200); await t.click('dialog [aria-label="增加大人"]'); await t.btn('好', 'dialog .sf'); await t.tick(300); has(await t.text('#toast'), /自己填的，沒有動/); c = last(t.fake.rows('meals')); eq([c.corrects_id, c.energy_kcal, c.adult_count], ['m2', 777, 2]);
  }, world({ meals: [row('m1', { title: '編的一桌', meal_type: 'dinner', eaten_pct: 100, energy_kcal: 1000, protein_g: 50, estimated_by: 'Claude' }), row('m2', { title: '編的兩樣', meal_type: 'lunch', eaten_pct: 100, energy_kcal: 777, protein_g: 7 })], meal_items: [['i1', 'm1', '編的菜', 900], ['i2', 'm1', '編的湯', 100], ['i3', 'm2', '編的菜', 900]].map(([id, m, n, k]) => rawRow('meal_items', id, '2026-03-10T20:08:00+08:00', { meal_id: m, item_name: n, servings: 1, energy_kcal: k, protein_g: k / 20 })) }));
  for (const size of Object.keys(SIZES)) google('一起吃', size + '：新的幾個畫面不超出、主要按鈕看得到', async t => {
    await done(t); await t.fits('吃完才記'); await t.noScroll(true); await t.click('.eat-ppl'); await t.click('dialog [aria-label="增加小孩"]'); await t.fits('幾個人吃'); await t.btn('好', 'dialog .sf'); await t.tick(200); await askMeal(t); write(t, reply(await text(t), FILL(MEALN), 2)); await back(t); await t.tick(400); await t.fits('收到'); await t.click('.eat-tuner'); await t.fits('每道吃多少'); await t.shut(); await t.click('.eat-at, .eat-ppl'); await t.fits();
  }, { ...world(), get fake() { return world().fake; }, size });
};
