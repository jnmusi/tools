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
  google('一起吃', '自己選的餐：調每一道照樣重算；再改人數、改回只有我都對；自己填的合計才不動', async t => {
    await done(t); await people(t, 2, 0); await t.click('.eat-name', '芋頭粥'); await t.btn('記下'); await t.tick(400); const now = () => last(t.fake.rows('meals')).energy_kcal, id = t.fake.rows('meals')[0].id, set = async p => { await t.run(([id, p]) => { LIFE.eat.recount(id, LIFE.eat.peopleCols(p)); }, [id, p]); await t.tick(400); }; eq(now(), 150);
    for (const [how, kcal] of [['自己的', 300], ['沒吃', 0], ['多', 225], ['差不多', 150], ['自己的', 300]]) { await t.btn('每道吃多少'); await dish(t, '芋頭粥', how); await t.btn('好', 'dialog .sf'); await t.tick(400); eq(now(), kcal, how); hasNot(await t.text('#toast'), /自己填的/); } await set({ adults: 3, kids: 0, kid: .5 }); eq(now(), 300); await set({ adults: 1, kids: 0, kid: .5 }); eq(now(), 300); await set({ adults: 4, kids: 0, kid: .5 }); eq(now(), 300, '自己的那道不受人數影響');
  }, world());
  google('一起吃', '兩台裝置各調一道：重讀以後合計兩道都算到', async (t, D) => {
    const u = await D.tab(); await u.page.goto('https://site.test/life/#eat'); await u.inside(); for (const x of [t, u]) await x.run(() => LIFE.store.read(['meals', 'meal_items', 'meal_shares', 'foods'], { fresh: true })); const tune = (x, item) => x.run(item => { const E = LIFE.eat, m = E.mealBy('m9'), B = E.basis(m); LIFE.store.add('meal_shares', { meal_id: 'm9', item_id: item, share_mode: 'own' }); E.recount('m9', {}, B); }, item); await tune(t, 'j1'); await tune(u, 'j2'); await t.tick(600); await u.tick(600);
    for (const x of [t, u]) { await x.tick(4000); await x.run(() => LIFE.eat.look()); await x.tick(600); } eq(last(t.fake.rows('meals')).energy_kcal, 1000); const n = t.fake.rows('meals').length; await t.tick(4000); await t.run(() => LIFE.eat.look()); await t.tick(500); eq(t.fake.rows('meals').length, n, '不會一直多寫');
  }, world({ meals: [rawRow('meals', 'm9', '2026-03-11T08:00:00+08:00', { title: '編的兩道', meal_type: 'breakfast', eaten_pct: 100, adult_count: 2, energy_kcal: 500, protein_g: 50 })], meal_items: [['j1', 600], ['j2', 400]].map(([id, k]) => rawRow('meal_items', id, '2026-03-11T08:00:00+08:00', { meal_id: 'm9', item_name: '編的' + id, servings: 1, energy_kcal: k, protein_g: k / 10 })) }));
  google('一起吃', 'AI 寫了兩份、選了第二份，再調一道：照選的那一份算', async t => {
    await people(t, 2, 0); await askMeal(t); const s = await text(t), two = reply(s, FILL(MEALN), 2); write(t, two); write(t, { tab: two.tab, rows: two.rows.map((r, i) => ({ ...r, source: 'gemini', energy_kcal: [200, 600][i], protein_g: 10 })) }); await back(t); await t.tick(400); await t.btn('只算 gemini 的'); await t.tick(400); eq(last(t.fake.rows('meals')).energy_kcal, 400); await t.btn('就吃這些'); await t.tick(200); await t.run(() => LIFE.eat.tuneSheet(LIFE.eat.pick.meal)); await dish(t, '乾拌麵', '自己的'); await t.btn('好', 'dialog .sf'); await t.tick(400); eq(last(t.fake.rows('meals')).energy_kcal, 700);
  }, world());
  for (const how of ['記下', '吃第一口']) google('吃完才記', `請 AI 算以後改內容，再按「${how}」：還是同一餐，AI 晚點寫的也算進來`, async t => {
    if (how === '記下') { await done(t); await when(t, '昨天', '19:00'); } await askMeal(t); const s = await text(t); await t.btn('改內容'); await t.tick(200); await t.btn(how); await t.tick(500); if (how !== '記下') { await t.tick(M); await t.btn('吃完了'); await t.btn('記下'); await t.tick(400); }
    const ids = () => new Set(t.fake.rows('meals').map(r => r.corrects_id || r.id)).size; eq(ids(), 1); write(t, reply(s, FILL(MEALN), 2)); await t.next(); await back(t); await t.tick(400); eq([ids(), last(t.fake.rows('meals')).energy_kcal, last(t.fake.rows('meals')).local_date], [1, 530, how === '記下' ? '2026-03-10' : '2026-03-11']);
  }, world());
  google('吃完才記', '記好以後才請 AI 算：問到了就好，不會叫他開始吃', async t => {
    await done(t); await when(t, '昨天', '19:00'); await t.fill('這餐點了什麼', '編的一碗麵'); await t.btn('記下'); await t.tick(400); await t.btn('請 AI 算這一餐的營養'); await t.tick(200); await t.btn('請 AI 算'); await t.tick(300); hasNot(await t.text('.pa-foot'), /先吃|第一口|就吃/); write(t, reply(await text(t), FILL(MEALN), 2)); await back(t); await t.tick(400); hasNot(await t.text('.pa-foot'), /吃/); await t.btn('好'); await t.tick(300); eq(t.fake.rows('meal_pace').length, 0); eq([last(t.fake.rows('meals')).energy_kcal, last(t.fake.rows('meals')).local_date], [530, '2026-03-10']);
  }, world());
  google('吃完才記', '問 AI 到一半改成現在要吃：時間改回現在', async t => {
    await done(t); await when(t, '昨天', '19:00'); await askMeal(t); await t.btn('改內容'); await t.tick(200); await t.btn('現在要吃', '.eat-when'); await t.tick(200); await t.btn('請 AI 算'); await t.tick(400); const c = last(t.fake.rows('meals')); eq([c.local_date, c.occurred_at.slice(11, 13), new Set(t.fake.rows('meals').map(r => r.corrects_id || r.id)).size], ['2026-03-11', '10', 1]);
  }, world());
  google('一起吃', '貼回報告：超過提醒用自己那份，不是全桌的', async t => {
    await people(t, 4, 0); await askMeal(t); const r = await t.run(() => LIFE.eat.over({ energy: 1600 / 4, protein: null }, { energy: null, protein: null })); eq(r, []); await t.run(() => { const E = LIFE.eat, i = Object.assign(E.newItem(), { name: '編的鍋', kcal: 1600, protein: 80 }); E.ask = Object.assign({}, E.ask, { step: 'done', rep: { items: [i], total: { hint: {} }, v: E.REPORT, minutes: null, place: null, by: 'Claude', reason: null } }); LIFE.refresh(); }); await t.tick(300); hasNot(await t.text('.pa-foot'), /比參考值/); has(await t.text('#sub'), /全桌的數字/);
  }, world({ settings: [rawRow('settings', 'ref', '2026-03-10T09:00:00+08:00', { setting_key: 'meal.ref_meal_energy_kcal_max', value_type: 'number', setting_value: '900', unit: 'kcal', is_active: true, confirm_status: 'confirmed' })] }));
  google('吃完才記', '以前記成吃一半、記過花費的一餐，再問 AI：還是一半，花費還是一筆', async t => {
    await done(t); await t.click('.eat-today'); await t.click('dialog .rw', '編的午餐'); await t.tick(300); await t.click('.pa-row', '問 AI 這一餐'); await t.tick(200); await t.btn('請 AI 算'); await t.tick(300); write(t, reply(await text(t), FILL(MEALN), 2)); await back(t); await t.tick(400); const c = last(t.fake.rows('meals')); eq([c.corrects_id, c.eaten_pct, c.energy_kcal], ['mh', 50, 265]); eq(await t.count('[aria-label="花多少"]'), 0); eq(t.fake.rows('expenses').length, 1);
  }, world({ meals: [rawRow('meals', 'mh', '2026-03-11T09:30:00+08:00', { title: '編的午餐', meal_type: 'lunch', eaten_pct: 50 })], expenses: [rawRow('expenses', 'xh', '2026-03-11T09:30:00+08:00', { amount: 300, currency: 'TWD', category_code: 'dining', category: '外食', meal_id: 'mh' })] }));
  const retype = async (t, how) => { await t.btn('改內容'); await t.tick(300); await t.fill('這餐點了什麼', ''); await t.tick(200); await how(); await t.tick(200); };
  for (const [name, how] of [['重打', t => t.fill('這餐點了什麼', '編的新菜')], ['改選清單', t => t.click('.eat-name', '芋頭粥')]]) google('吃完才記', `問 AI → 改內容 → 字清光再${name} → 記下：還是同一餐`, async t => {
    await done(t); await askMeal(t); await retype(t, () => how(t)); await t.btn('記下', '.pa-foot'); await t.tick(600); eq(await t.run(() => LIFE.store.peek('meals').rows.length), 1);
  }, world());
  google('吃完才記', '現在要吃：字清光重打再請 AI 算，還是同一餐', async t => {
    await askMeal(t); await retype(t, () => t.fill('這餐點了什麼', '編的新菜')); await t.btn('請 AI 算'); await t.tick(600); eq(await t.run(() => LIFE.store.peek('meals').rows.map(m => m.title)), ['編的新菜']);
  }, world());
  const fruit = async t => { await done(t); await t.click('.eat-name', '芋頭粥'); await t.btn('記下', '.pa-foot'); await t.tick(600); }, kept = async t => { const L = await t.run(() => LIFE.store.peek('meals').rows.map(m => m.title)); eq(L.length, 2, L.join('、')); };
  const hour = async (t, D, n) => { await D.ctx.clock.fastForward(n * 60 * M); await t.run(() => LIFE.go('home')); await t.run(() => LIFE.go('eat')); await t.tick(400); };
  google('吃完才記', '改內容以後沒改完就去記別的：上一餐不會被蓋掉', async (t, D) => {
    await askMeal(t); await retype(t, () => t.run(() => LIFE.go('home'))); await D.ctx.clock.fastForward(30 * M); await t.run(() => LIFE.go('eat')); await t.tick(400); eq(await t.count('.eat-link:not([hidden])'), 0); await fruit(t); await kept(t);
  }, world());
  google('吃完才記', 'AI 已經寫好，改內容把字清光再選別的：另外記一餐，原本的熱量還在', async t => {
    await askMeal(t); const s = await text(t); await t.btn('改內容'); await t.tick(300); write(t, reply(s, FILL(MEALN), 2)); await back(t); await t.tick(400); await t.fill('這餐點了什麼', ''); await t.tick(200); await fruit(t); await kept(t); eq(await t.run(() => LIFE.store.peek('meals').rows.map(m => m.energy_kcal).sort()), [300, 530]);
  }, world());
  google('吃完才記', '改內容放了五小時才改寫：預設另外記、畫面講明；按「改那一餐」就是改原本的', async (t, D) => {
    await askMeal(t); await t.btn('改內容'); await t.tick(300); has(await t.text('.eat-link'), /正在改 .*編的午餐|正在改 \d\d:\d\d/); await hour(t, D, 5); has(await t.text('.eat-link'), /會另外記一餐/); await t.fill('這餐點了什麼', '編的晚餐'); await done(t); await t.btn('記下', '.pa-foot'); await t.tick(600); await kept(t);
    await t.next(); await done(t); await askMeal(t); await t.btn('改內容'); await t.tick(300); await t.btn('另外記一餐'); await t.tick(200); await t.btn('改那一餐'); await t.tick(200); await t.fill('這餐點了什麼', '編的宵夜'); await t.btn('記下', '.pa-foot'); await t.tick(600); eq((await t.run(() => LIFE.store.peek('meals').rows.map(m => m.title))).filter(x => x === '編的宵夜').length, 1); eq(await t.run(() => LIFE.store.peek('meals').rows.length), 3);
  }, world());
  google('吃完才記', '改內容時按「另外記一餐」：原本那餐不動', async t => {
    await done(t); await askMeal(t); await t.btn('改內容'); await t.tick(300); await t.btn('另外記一餐'); await t.tick(200); await t.fill('這餐點了什麼', '編的新菜'); await t.btn('記下', '.pa-foot'); await t.tick(600); await kept(t);
  }, world());
  const row = (id, f, o) => rawRow('meals', id, '2026-03-10T20:08:00+08:00', f, o);
  google('一起吃', '以前記的一餐：補人數、調每一道，照品項重算；合計是自己填的就不動', async t => {
    const edit = id => t.run(id => LIFE.log.kinds.meals.edit(LIFE.store.peek('meals').rows.find(m => m.id === id)), id); await edit('m1'); await t.tick(200); await t.btn('幾個人吃、每道吃多少', 'dialog'); await t.tick(200); eq(await t.count('dialog'), 1); await t.click('dialog [aria-label="增加大人"]'); await t.click('dialog [aria-label="增加小孩"]'); await t.btn('一份', 'dialog .vs'); has(await t.text('dialog .eat-cut'), /33%/); await t.btn('好', 'dialog .sf'); await t.tick(300); has(await t.text('dialog'), /每道吃多少/); await dish(t, '編的湯', '自己的'); await t.btn('好', 'dialog .sf'); await t.tick(400);
    let c = last(t.fake.rows('meals')); eq([c.corrects_id, c.energy_kcal, c.child_share, c.adult_count], ['m1', 400, 1, 2]); await edit('m2'); await t.tick(200); await t.btn('幾個人吃、每道吃多少', 'dialog'); await t.tick(200); await t.click('dialog [aria-label="增加大人"]'); await t.btn('好', 'dialog .sf'); await t.tick(300); has(await t.text('#toast'), /自己填的，沒有動/); c = last(t.fake.rows('meals')); eq([c.corrects_id, c.energy_kcal, c.adult_count], ['m2', 777, 2]);
  }, world({ meals: [row('m1', { title: '編的一桌', meal_type: 'dinner', eaten_pct: 100, energy_kcal: 1000, protein_g: 50, estimated_by: 'Claude' }), row('m2', { title: '編的兩樣', meal_type: 'lunch', eaten_pct: 100, energy_kcal: 777, protein_g: 7 })], meal_items: [['i1', 'm1', '編的菜', 900], ['i2', 'm1', '編的湯', 100], ['i3', 'm2', '編的菜', 900]].map(([id, m, n, k]) => rawRow('meal_items', id, '2026-03-10T20:08:00+08:00', { meal_id: m, item_name: n, servings: 1, energy_kcal: k, protein_g: k / 20 })) }));
  google('一起吃', '紀錄頁還沒讀到品項就斷線：不讓改人數、說明原因；連上線就改得了，合計跟著算', async t => {
    const open = async () => { await t.run(() => LIFE.log.kinds.meals.edit(LIFE.store.peek('meals').rows[0])); await t.tick(300); await t.btn('幾個人吃、每道吃多少', 'dialog'); await t.tick(400); };
    await t.run(() => LIFE.go('log')); await t.page.reload(); await t.inside(); await t.tick(600); t.fake.mode = 'offline'; await open(); await t.tick(40000); has(await t.text('#toast'), /連上線再改/); eq(await t.count('dialog .eat-people'), 0); eq(t.fake.rows('meals').length, 1);
    t.fake.mode = ''; await open(); await t.click('dialog .eat-people [aria-label="增加大人"]'); await t.btn('好', 'dialog .sf'); await t.tick(400); const c = last(t.fake.rows('meals')); eq([c.energy_kcal, c.adult_count], [150, 2]);
  }, world({ meals: [rawRow('meals', 'm1', '2026-03-11T08:08:00+08:00', { title: '芋頭粥', meal_type: 'breakfast', eaten_pct: 100, energy_kcal: 300, protein_g: 10, is_nutrition_complete: true })], meal_items: [rawRow('meal_items', 'i1', '2026-03-11T08:08:00+08:00', { meal_id: 'm1', item_name: '芋頭粥', servings: 1, energy_kcal: 300, protein_g: 10 })] }));
  for (const size of Object.keys(SIZES)) google('一起吃', size + '：新的幾個畫面不超出、主要按鈕看得到', async t => {
    await done(t); await t.fits('吃完才記'); await t.noScroll(true); await t.click('.eat-ppl'); await t.click('dialog [aria-label="增加小孩"]'); await t.fits('幾個人吃'); await t.btn('好', 'dialog .sf'); await t.tick(200); await askMeal(t); write(t, reply(await text(t), FILL(MEALN), 2)); await back(t); await t.tick(400); await t.fits('收到'); await t.click('.eat-tuner'); await t.fits('每道吃多少'); await t.shut(); await t.click('.eat-at, .eat-ppl'); await t.fits();
  }, { ...world(), get fake() { return world().fake; }, size });
};
