// 花費的情境：快速記一筆的格式、記餐點與吃飯時的「花多少」、作廢與更正、離線補送、跨月與過午夜、外幣、卡號、三種畫面。金額與店名都是編的。
import { SIZES } from './harness.mjs';
import * as R from './eat-reports.mjs';
import { fresh, last, rawRow, settings } from './log-seed.mjs';
const T0 = '2026-02-01T09:00:00+08:00', put = (key, L) => L.map((x, i) => rawRow('settings', `set_${key}_${i}`, T0, { setting_key: key, option_code: x[0], value_type: 'text', setting_value: x[1], unit: x[2] || '', sort_order: i + 1, is_active: true, confirm_status: 'pending' }, { source: 'claude' }));
const pace = [['pace.chew_sec', 9], ['pace.rest_sec', 5], ['pace.default_min', 20]].map(x => rawRow('settings', 'set_' + x[0], T0, { setting_key: x[0], value_type: 'integer', setting_value: String(x[1]), is_active: true, confirm_status: 'pending' }, { source: 'claude' }));
const cfg = () => [...settings(), ...pace, ...put('money.category', [['dining', '外食'], ['drink', '飲料'], ['daily', '日用品']]), ...put('money.payment', [['cash', '現金'], ['credit', '信用卡']]), ...put('money.currency', [['TWD', '台幣', '元'], ['USD', '美元', '美元']])];
const seed = (more = {}) => fresh(() => ({ settings: cfg(), ...(typeof more === 'function' ? more() : more) }));
const exp = (id, at, amount, f = {}, o = {}) => rawRow('expenses', id, at + ':00+08:00', { amount, currency: 'TWD', category_code: 'dining', category: '外食', ...f }, o);
const meal = (id, at, f = {}) => rawRow('meals', id, at + ':00+08:00', { title: '餐' + id, meal_type: 'lunch', eaten_pct: 100, ...f });
const COLS = ['op', 'corrects_id', 'amount', 'currency', 'category_code', 'category', 'merchant', 'payment_code', 'payment_method', 'meal_id', 'account_code', 'project_code', 'note'];
const enter = async (t, id) => { await t.click(`#main [data-entry=${id}]`); await t.tick(200); }, keys = async (t, s) => { for (const k of s) await t.page.locator('.mny-pad button').filter({ hasText: new RegExp('^' + (k === '.' ? '\\.' : k) + '$') }).click(); await t.tick(50); };
const save = async (t, b = '記下') => { await t.btn(b, 'dialog'); await t.tick(500); }, view = async t => { await t.run(() => LIFE.open('money', 'month')); await t.tick(400); };
const row = async (t, has) => { await t.tick(4000); await t.click('.log-list .rw', has); await t.tick(200); }, ops = (t, k = 'expenses') => t.fake.rows(k).map(r => r.op);

export default ({ demo, google, assert }) => {
  const eq = assert.deepEqual, has = assert.match;
  google('花費', '快速記：打開、按數字、記下；其他都先選好，付款方式記得上次', async t => {
    await enter(t, 'money'); await save(t); has(await t.text('#toast'), /先按金額/); eq(t.fake.rows('expenses').length, 0);
    await keys(t, '180'); await save(t); eq(last(t, 'expenses', COLS), ['create', '', 180, 'TWD', 'dining', '外食', '', '', '', '', '', '', '']); const r = t.fake.rows('expenses')[0]; has(r.id, /^exp_20260311_1005\d\d_[a-z0-9]{8}$/); eq([r.local_date, r.source, typeof r.amount], ['2026-03-11', 'life_page', 'number']); has(await t.text('#toast'), /180 元/);
    await enter(t, 'money'); has(await t.text('.mny-sum'), /今天 180 元・這個月 180 元/); await keys(t, '65'); await t.btn('飲料', 'dialog'); await t.pick('怎麼付', '信用卡'); await t.fill('店家', '樹下茶攤'); await t.click('dialog summary'); await t.fill('備註', '少冰'); await save(t);
    eq(last(t, 'expenses', COLS), ['create', '', 65, 'TWD', 'drink', '飲料', '樹下茶攤', 'credit', '信用卡', '', '', '', '少冰']);
    await enter(t, 'money'); eq(await t.run(() => document.querySelector('dialog [aria-label="怎麼付"]').selectedOptions[0].textContent), '信用卡'); await t.btn('樹下茶攤', 'dialog'); await keys(t, '70'); await save(t); eq(last(t, 'expenses', ['merchant', 'payment_code', 'category_code']), ['樹下茶攤', 'credit', 'dining']);
    await t.btn('復原', '#toast'); await t.tick(400); eq(ops(t), ['create', 'create', 'create', 'void']); eq(await t.run(() => [LIFE.money.today(), LIFE.money.month()]), [{ total: 245, count: 2, other: [] }, { total: 245, count: 2, other: [] }]);
  }, seed());
  google('花費', '鍵盤：00、倒退、開頭的 0；電腦直接打數字按 Enter；台幣沒有小數', async t => {
    await enter(t, 'money'); const v = () => t.text('.mny-big output'); await keys(t, ['0', '0', '5', '00']); eq(await v(), '500'); await t.click('[aria-label="刪一個字"]'); eq(await v(), '50'); await t.page.keyboard.type('1234.5'); eq(await v(), '5,012,345'); await t.page.keyboard.press('Backspace'); await t.page.keyboard.press('Backspace'); await t.page.keyboard.press('Backspace'); await t.page.keyboard.press('Backspace');
    eq(await v(), '501'); await t.run(() => document.activeElement.blur()); await t.run(() => document.querySelector('dialog h2').focus()); await t.page.keyboard.press('Enter'); await t.tick(500); eq(last(t, 'expenses', ['amount'])[0], 501);
  }, seed());
  google('花費', '外幣：只填幣別不換算，合計不加進來，另外寫出來', async t => {
    await enter(t, 'money'); await t.pick('幣別', '美元'); await keys(t, ['1', '2', '.', '5']); await save(t); eq(last(t, 'expenses', ['amount', 'currency']), [12.5, 'USD']); eq(await t.run(() => LIFE.money.today()), { total: 100, count: 1, other: [{ currency: 'USD', total: 12.5, count: 1 }] });
    await view(t); has(await t.text('.mny-top'), /100[\s\S]*另外還有 12\.5 美元（1 筆），沒有加進來/); has(await t.text('[data-part=day]'), /今天\s*100 元、12\.5 美元/);
  }, seed({ expenses: [exp('a', '2026-03-11T08:00', 100)] }));
  google('花費', '像卡號的數字不給存，統一編號那種短的可以', async t => {
    await enter(t, 'money'); await keys(t, '90'); await t.click('dialog summary'); has(await t.run(() => document.querySelector('dialog [aria-label="備註"]').placeholder), /不要寫卡號/); await t.fill('備註', '4111 1111-1111 1111'); await save(t); has(await t.text('#toast'), /備註裡有像卡號/); eq(t.fake.rows('expenses').length, 0);
    await t.fill('備註', '發票 12345678'); await t.fill('店家', '4111111111111111'); await save(t); has(await t.text('#toast'), /店家裡有像卡號/); await t.fill('店家', '小麵攤'); await save(t); eq(last(t, 'expenses', ['merchant', 'note']), ['小麵攤', '發票 12345678']);
  }, seed());

  google('花費與餐點', '記餐點順手填：寫一列餐點、一列花費，餐點不另存金額；復原兩筆一起作廢；空著就不寫花費', async t => {
    await enter(t, 'meal'); await t.fill('標題', '番茄麵'); await t.fill('店家', '巷口小館'); eq(await t.count('[aria-label="怎麼付"]'), 0); await t.fill('花多少', '150'); await t.pick('怎麼付', '現金'); await save(t);
    const m = t.fake.rows('meals')[0], x = t.fake.rows('expenses')[0]; eq([x.meal_id, x.amount, x.merchant, x.payment_method, x.category_code, x.occurred_at], [m.id, 150, '巷口小館', '現金', 'dining', m.occurred_at]); assert.ok(!Object.values(m).includes(150)); eq(t.fake.appends.map(a => a.table), ['meals', 'expenses']);
    await t.btn('復原', '#toast'); await t.tick(500); eq([ops(t, 'meals'), ops(t)], [['create', 'void'], ['create', 'void']]);
    await enter(t, 'meal'); await t.fill('標題', '茶'); await save(t); eq(ops(t), ['create', 'void']);
    await enter(t, 'meal'); await t.fill('標題', '湯'); await t.fill('花多少', '0'); await save(t); has(await t.text('#toast'), /花多少要在 1 到/); eq(t.fake.rows('meals').length, 3);
  }, seed());
  google('花費與餐點', '作廢餐點會問：留著的花費照算、寫那一餐已作廢；一起作廢就都不見', async t => {
    await row(t, '餐m1'); has(await t.text('dialog'), /花費\s*120 元/); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(400); has(await t.text('.ask'), /花費也一起作廢[\s\S]*120 元/); await t.btn('花費留著', '.ask'); await t.tick(400);
    eq(ops(t), ['create', 'create']); eq(await t.run(() => LIFE.money.today().total), 200); await row(t, '120 元'); has(await t.text('dialog'), /那一餐已作廢/); await t.page.keyboard.press('Escape'); await t.tick(200);
    await row(t, '餐m2'); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(400); await t.btn('一起作廢', '.ask'); await t.tick(500); eq(last(t, 'expenses', ['op', 'corrects_id']), ['void', 'e2']); eq(await t.run(() => LIFE.money.today().total), 120);
    await row(t, '餐m3'); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(400); eq(await t.count('.ask'), 0);
  }, seed({ meals: [meal('m1', '2026-03-11T08:00'), meal('m2', '2026-03-11T08:30'), meal('m3', '2026-03-11T09:00')], expenses: [exp('e1', '2026-03-11T08:00', 120, { meal_id: 'm1' }), exp('e2', '2026-03-11T08:30', 80, { meal_id: 'm2' })] }));
  google('花費與餐點', '更正餐點：改時刻與店家，花費跟著改；改金額是更正、清空是作廢、本來沒有就新增', async t => {
    await row(t, '餐m1'); await t.btn('更正', 'dialog'); await t.tick(200); eq(await t.run(() => document.querySelector('dialog [aria-label="花多少"]').value), '120'); await t.fill('時刻', '07:25'); await t.fill('店家', '新店'); await t.fill('花多少', '130'); await save(t, '存更正');
    eq(last(t, 'expenses', ['op', 'corrects_id', 'occurred_at', 'merchant', 'amount', 'payment_code', 'payment_method', 'meal_id']), ['correct', 'e1', '2026-03-11T07:25:00+08:00', '新店', 130, 'cash', '現金', 'm1']);
    await row(t, '餐m1'); await t.btn('更正', 'dialog'); await t.tick(200); await t.fill('備註', '好吃'); await save(t, '存更正'); eq(t.fake.rows('expenses').length, 2);
    await row(t, '餐m1'); await t.btn('更正', 'dialog'); await t.tick(200); await t.fill('花多少', ''); await save(t, '存更正'); eq(last(t, 'expenses', ['op', 'corrects_id']), ['void', 'e1']);
    await row(t, '餐m1'); await t.btn('更正', 'dialog'); await t.tick(200); await t.fill('花多少', '99'); await save(t, '存更正'); eq(last(t, 'expenses', ['op', 'amount', 'meal_id', 'merchant', 'occurred_at']), ['create', 99, 'm1', '新店', '2026-03-11T07:25:00+08:00']);
  }, seed({ meals: [meal('m1', '2026-03-11T08:00', { place: '舊店' })], expenses: [exp('e1', '2026-03-11T08:00', 120, { meal_id: 'm1', merchant: '舊店', payment_code: 'cash', payment_method: '現金' })] }));
  google('花費與餐點', '一餐有兩筆，或別處記的：餐點那邊只看不改，也不會多寫一筆', async t => {
    await row(t, '餐m1'); has(await t.text('dialog'), /200 元，2 筆/); await t.btn('更正', 'dialog'); await t.tick(200); has(await t.text('.mny-had'), /200 元，2 筆/); await t.fill('時刻', '07:25'); await save(t, '存更正'); eq(last(t, 'expenses', ['op', 'corrects_id', 'occurred_at', 'amount']), ['correct', 'e1', '2026-03-11T07:25:00+08:00', 120]); eq(t.fake.rows('expenses').length, 3);
  }, seed({ meals: [meal('m1', '2026-03-11T08:00')], expenses: [exp('e1', '2026-03-11T08:00', 120, { meal_id: 'm1' }), exp('e2', '2026-03-11T08:00', 80, { meal_id: 'm1' }, { source: 'claude' })] }));

  google('花費與吃飯', '開吃前填：一開始就寫餐點和花費；收尾改金額是更正；沒動就不再寫', async t => {
    await t.fill('花多少', '150'); await t.btn('吃第一口'); await t.tick(1000); const m = t.fake.rows('meals')[0]; eq(last(t, 'expenses', ['op', 'amount', 'meal_id']), ['create', 150, m.id]); await t.tick(60000); await t.btn('吃完了'); eq(await t.run(() => document.querySelector('[aria-label="花多少"]').value), '150'); await t.btn('記下'); await t.tick(500); eq([t.fake.rows('meal_pace').length, ops(t)], [1, ['create']]); await t.next();
    await t.btn('吃第一口'); await t.tick(60000); await t.btn('吃完了'); await t.fill('花多少', '60'); await t.btn('記下'); await t.tick(500); eq(last(t, 'expenses', ['op', 'amount', 'meal_id']), ['create', 60, t.fake.rows('meals')[1].id]); await t.next();
    await t.fill('花多少', '70'); await t.btn('吃第一口'); await t.tick(60000); await t.btn('吃完了'); await t.fill('花多少', '75'); await t.btn('記下'); await t.tick(500); eq(ops(t), ['create', 'create', 'create', 'correct']); eq(last(t, 'expenses', ['amount', 'corrects_id']), [75, t.fake.rows('expenses')[2].id]);
  }, Object.assign(seed(), { at: 'eat' }));
  google('花費與吃飯', '這一餐不要記：餐點作廢後問花費；金額填錯不會開始', async t => {
    await t.fill('花多少', '0'); await t.btn('吃第一口'); has(await t.text('#toast'), /花多少要在/); eq(t.fake.rows('meals').length, 0); await t.fill('花多少', '88'); await t.btn('吃第一口'); await t.tick(60000); await t.early(); await t.btn('這一餐不記'); await t.btn('不要記', '.ask'); await t.tick(500); has(await t.text('.ask'), /88 元/); await t.btn('一起作廢', '.ask'); await t.tick(500); eq([ops(t, 'meals'), ops(t)], [['create', 'void'], ['create', 'void']]);
  }, Object.assign(seed(), { at: 'eat' }));
  google('花費與吃飯', '吃到一半餐點被作廢、花費留著：收尾重寫一列餐點，花費改連過去，不會多一筆', async t => {
    await t.fill('花多少', '88'); await t.btn('吃第一口'); await t.tick(60000); await t.run(() => { const m = LIFE.store.peek('meals').rows.pop(); LIFE.store.correct('meals', m.id, { void: true }); }); await t.tick(500); await t.btn('吃完了'); await t.btn('記下'); await t.tick(600);
    const L = t.fake.rows('meals'); eq(L.map(r => r.op), ['create', 'void', 'create']); eq(last(t, 'expenses', ['op', 'amount', 'meal_id']), ['correct', 88, L[2].id]); eq(await t.run(() => LIFE.money.today()), { total: 88, count: 1, other: [] });
  }, Object.assign(seed(), { at: 'eat' }));
  google('花費與吃飯', '問 AI 的開場白不帶價錢與付款方式；回來以後金額還在', async t => {
    await t.fill('這餐點了什麼', '番茄麵 150元、豆腐 2 塊（$15）'); await t.run(() => { LIFE.eat.ask.text = document.querySelector('[aria-label="這餐點了什麼"]').value; }); await t.fill('花多少', '165'); await t.pick('怎麼付', '信用卡'); const p = await t.run(() => LIFE.eat.prompt(LIFE.eat.ask.text, 0)); has(p, /番茄麵 、豆腐 2 塊/); assert.doesNotMatch(p, /165|150|15|信用卡|花多少/);
    eq(await t.run(() => LIFE.keep('eat-ask').time.spent), { amount: 165, pay: 'credit' }); await t.page.reload(); await t.inside(); eq(await t.run(() => [document.querySelector('[aria-label="花多少"]').value, document.querySelector('[aria-label="怎麼付"]').value !== '0']), ['165', true]);
  }, Object.assign(seed(), { at: 'eat' }));

  for (const height of [844, 690]) google('花費與吃飯', `看報告時填，高 ${height}：一頁看完；先記下就寫餐點、品項、花費，店家照報告`, async t => {
    await t.page.setViewportSize({ width: 384, height }); await t.run(s => { LIFE.eat.ask = { step: 'done', text: '', at: Date.now(), rep: Object.assign(LIFE.eat.parseReport(s), { place: '轉角麵舖' }) }; LIFE.refresh(); }, R.exact); await t.tick(300); await t.noScroll(true); await t.fill('花多少', '1165'); await t.pick('怎麼付', '信用卡'); await t.fits('填了金額'); await t.noScroll(true); if (process.env.SHOT) await t.shot(`${process.env.SHOT}/report-${height}.png`);
    assert.ok(await t.run(() => document.querySelector('.eat-rep .eat-list').clientHeight) >= 40, '清單還看得到'); await t.btn('先記下'); await t.tick(500); const m = t.fake.rows('meals')[0]; eq(last(t, 'expenses', ['amount', 'merchant', 'payment_code', 'meal_id']), [1165, '轉角麵舖', 'credit', m.id]); eq([...new Set(t.fake.appends.map(a => a.table))], ['meals', 'meal_items', 'expenses']);
  }, Object.assign(seed(), { at: 'eat' }));

  google('從哪裡扣', '付現金不問；別的付法記得上次從哪裡扣；清單可以自己加，像卡號的不給加', async t => {
    const now = k => t.run(k => { const e = document.querySelector('dialog [aria-label="' + k + '"]'); return e.hidden ? null : e.selectedOptions[0].textContent; }, k);
    await enter(t, 'money'); await keys(t, '80'); await t.pick('怎麼付', '現金'); eq(await now('從哪裡扣'), null); await t.pick('怎麼付', '信用卡'); eq(await now('從哪裡扣'), '從哪裡扣？'); await t.pick('從哪裡扣', '山丘簽帳卡'); assert.ok(await t.run(() => { const e = document.querySelector('dialog[open] .sb'); return e.scrollHeight - e.clientHeight; }) <= 1, '記一筆要捲'); await save(t); eq(last(t, 'expenses', ['payment_code', 'payment_method', 'account_code']), ['credit', '信用卡', 'hill']);
    await enter(t, 'money'); eq([await now('怎麼付'), await now('從哪裡扣')], ['信用卡', '山丘簽帳卡']); await keys(t, '20'); await t.pick('怎麼付', '現金'); await save(t); eq(last(t, 'expenses', ['payment_code', 'account_code']), ['cash', '']);
    await enter(t, 'money'); await keys(t, '30'); await t.pick('怎麼付', '加一個…'); await t.fill('名稱', '4111 1111 1111 1111'); await t.btn('加進清單', 'dialog'); has(await t.text('#toast'), /名稱裡有像卡號/); await t.fill('名稱', '青葉 Pay'); await t.btn('加進清單', 'dialog'); await t.tick(500); eq(last(t, 'settings', ['setting_key', 'setting_value']), ['money.payment', '青葉 Pay']); eq(await now('怎麼付'), '青葉 Pay');
    await t.pick('從哪裡扣', '加一個…'); await t.fill('名稱', '海灣銀行'); await t.btn('加進清單', 'dialog'); await t.tick(500); await save(t); const s = last(t, 'settings', ['setting_key', 'option_code', 'setting_value']); eq([s[0], s[2]], ['money.account', '海灣銀行']); eq(last(t, 'expenses', ['amount', 'payment_method', 'account_code']), [30, '青葉 Pay', s[1]]);
    await row(t, '30 元'); has(await t.text('dialog'), /怎麼付\s*青葉 Pay\s*從哪裡扣\s*海灣銀行/);
  }, seed(() => ({ settings: [...cfg(), ...put('money.account', [['hill', '山丘簽帳卡']])] })));
  google('從哪裡扣', '花費頁「扣款」：每張卡、每個戶頭各扣多少；現金自己一組；沒記的寫清楚', async t => {
    await view(t); await t.btn('扣款', '.mny'); eq(await t.run(() => [...document.querySelectorAll('[data-part=acct] .rw')].map(e => e.innerText.replace(/\s+/g, ' ').trim())), ['山丘簽帳卡 2 筆 250 元', '信用卡（沒記從哪裡扣） 1 筆 80 元', '現金 1 筆 40 元', '沒記怎麼付 1 筆 10 元']);
  }, seed(() => ({ settings: [...cfg(), ...put('money.account', [['hill', '山丘簽帳卡']])], expenses: [exp('a', '2026-03-11T08:00', 100, { payment_code: 'credit', payment_method: '信用卡', account_code: 'hill' }), exp('b', '2026-03-10T08:00', 150, { payment_code: 'credit', payment_method: '信用卡', account_code: 'hill' }), exp('c', '2026-03-09T08:00', 80, { payment_code: 'credit', payment_method: '信用卡' }), exp('d', '2026-03-08T08:00', 40, { payment_code: 'cash', payment_method: '現金' }), exp('e', '2026-03-07T08:00', 10)] })));
  google('從哪裡扣', '記餐點時也能填；更正餐點時改從哪裡扣，花費跟著更正；沒動就不多寫', async t => {
    await enter(t, 'meal'); await t.fill('標題', '番茄麵'); await t.fill('花多少', '150'); eq(await t.count('[aria-label="從哪裡扣"]'), 0); await t.pick('怎麼付', '信用卡'); await t.pick('從哪裡扣', '山丘簽帳卡'); await save(t); eq(last(t, 'expenses', ['amount', 'payment_code', 'account_code']), [150, 'credit', 'hill']);
    await t.tick(9000); await row(t, '番茄麵'); await t.btn('更正', 'dialog'); await t.tick(200); await t.fill('備註', '好吃'); await save(t, '存更正'); eq(ops(t), ['create']);
    await row(t, '番茄麵'); await t.btn('更正', 'dialog'); await t.tick(200); await t.pick('從哪裡扣', '從哪裡扣？'); await save(t, '存更正'); eq(last(t, 'expenses', ['op', 'amount', 'payment_code', 'account_code']), ['correct', 150, 'credit', '']);
  }, seed(() => ({ settings: [...cfg(), ...put('money.account', [['hill', '山丘簽帳卡']])] })));

  const lone = (id, at, n, f) => exp(id, at, n, { merchant: '巷口小館', payment_code: 'cash', payment_method: '現金', ...f });
  google('花費同一餐', '先快速記、再記餐點：一按連上，只多一列更正；復原只拆開，不作廢原來那筆', async t => {
    await enter(t, 'meal'); has(await t.text('dialog .mny-tie'), /剛才記過 180 元（巷口小館）[\s\S]*就是這一餐/); await t.fill('標題', '番茄麵'); await t.click('dialog .mny-tie'); has(await t.text('.mny-had'), /180 元（巷口小館）/); await save(t);
    const m = t.fake.rows('meals')[0].id; eq(last(t, 'expenses', ['op', 'corrects_id', 'amount', 'meal_id', 'merchant', 'payment_code', 'occurred_at']), ['correct', 'e1', 180, m, '巷口小館', 'cash', '2026-03-11T09:00:00+08:00']); eq(t.fake.rows('expenses').length, 3); eq(await t.run(() => LIFE.money.today()), { total: 180, count: 1, other: [] });
    await t.btn('復原', '#toast'); await t.tick(500); eq([ops(t, 'meals'), last(t, 'expenses', ['op', 'corrects_id', 'meal_id'])], [['create', 'void'], ['correct', 'e1', '']]); eq(await t.run(() => LIFE.money.today().total), 180);
  }, seed({ expenses: [lone('e0', '2026-03-10T09:00', 70), lone('e1', '2026-03-11T09:00', 180)] }));
  google('花費同一餐', '只找前後三小時、還沒連的外食：太久的、別類的、別處記的、外幣的都不問；改時刻會跟著找', async t => {
    await enter(t, 'meal'); eq(await t.count('dialog .mny-tie'), 0); await t.btn('改時刻', 'dialog'); await t.fill('時刻', '09:59'); await t.run(() => document.querySelector('.wn input').dispatchEvent(new Event('change', { bubbles: true }))); await t.tick(50); has(await t.text('dialog .mny-tie'), /180 元/); await t.btn('改回現在', 'dialog'); eq(await t.count('dialog .mny-tie'), 0);
  }, seed({ expenses: [lone('e1', '2026-03-11T07:00', 180), lone('e2', '2026-03-11T09:00', 1, { category_code: 'drink', category: '飲料' }), lone('e4', '2026-03-11T09:00', 3, { currency: 'USD' }), { ...lone('e5', '2026-03-11T09:00', 4), source: 'claude' }] }));
  google('花費同一餐', '吃到一半快速記、收尾一按連上；按錯可以取消', async t => {
    await t.btn('吃第一口'); await t.tick(60000); await t.run(() => { LIFE.money.add({ amount: 95, shop: '小麵攤' }); }); await t.tick(500); await t.btn('吃完了'); await t.click('.eat-end .mny-tie'); await t.btn('不是這一餐'); eq([await t.count('.eat-end .mny-tie'), await t.count('[aria-label="花多少"]')], [1, 0]); await t.btn('另外填'); eq([await t.count('.eat-end .mny-tie'), await t.count('[aria-label="花多少"]')], [0, 1]); await t.run(() => document.activeElement.blur()); await t.tick(50); await t.click('.eat-end .mny-tie'); await t.noScroll(); await t.btn('記下'); await t.tick(500);
    eq(ops(t), ['create', 'correct']); eq(last(t, 'expenses', ['amount', 'meal_id']), [95, t.fake.rows('meals')[0].id]);
  }, Object.assign(seed(), { at: 'eat' }));
  google('花費同一餐', '開吃前就連上；重新開頁還記得；收尾沒動就不再寫', async t => {
    await t.click('.mny-tie'); await t.time(); await t.btn('到幾點'); await t.shut(); eq((await t.run(() => LIFE.keep('eat-pick').spent)).use, 'e1'); await t.page.reload(); await t.inside(); await t.tick(300); has(await t.text('.mny-had'), /180 元/); await t.time(); await t.btn('幾分鐘', '.eat-time'); await t.shut(); await t.btn('吃第一口'); await t.tick(60000); await t.btn('吃完了'); eq(await t.run(() => document.querySelector('[aria-label="花多少"]').value), '180'); await t.btn('記下'); await t.tick(500); eq(ops(t), ['create', 'correct']); eq(last(t, 'expenses', ['meal_id'])[0], t.fake.rows('meals')[0].id);
  }, { at: 'eat', get fake() { return seed({ expenses: [lone('e1', '2026-03-11T09:00', 180)] }).fake; } });
  for (const size of Object.keys(SIZES)) for (const small of size === 'phone' ? [false, true] : [false]) demo('版面', `花費問「就是這一餐」，${size}${small ? '矮的' : ''}：選餐、收尾、連上以後都不用捲`, async t => {
    if (small) await t.page.setViewportSize({ width: 384, height: 700 }); await t.tick(200); eq(await t.count('.mny-tie'), 1); assert.ok(await t.run(() => document.querySelector('.eat-list').clientHeight) >= 50, '清單還看得到'); await t.fits('準備'); await t.noScroll(true); await t.btn('吃第一口'); await t.tick(3000); await t.btn('吃完了'); eq(await t.count('.mny-tie'), 1); await t.fits('收尾'); await t.noScroll(); await t.click('.mny-tie'); await t.fits('連上'); await t.noScroll();
  }, { size, at: 'eat' });
  google('花費同一餐', '看報告時一按連上，矮的手機也看得到清單；先記下只多一列更正', async t => {
    await t.page.setViewportSize({ width: 384, height: 690 }); await t.run(s => { LIFE.eat.ask = { step: 'done', text: '', at: Date.now(), rep: LIFE.eat.parseReport(s) }; LIFE.refresh(); }, R.exact); await t.tick(300); await t.noScroll(true); await t.fits('問一句'); assert.ok(await t.run(() => document.querySelector('.eat-rep .eat-list').clientHeight) >= 40); if (process.env.SHOT) await t.shot(`${process.env.SHOT}/report-tie.png`);
    await t.click('.mny-tie'); await t.noScroll(true); await t.btn('先記下'); await t.tick(500); eq(ops(t), ['create', 'correct']); eq(last(t, 'expenses', ['amount', 'meal_id']), [180, t.fake.rows('meals')[0].id]);
  }, { at: 'eat', get fake() { return seed({ expenses: [lone('e1', '2026-03-11T09:00', 180)] }).fake; } });
  google('花費同一餐', '反過來：快速記時一按連到還沒花費的餐點；別類不問；已有花費的不問', async t => {
    await enter(t, 'money'); has(await t.text('dialog .mny-tie'), /09:00 午餐：餐m1[\s\S]*就是這一餐/); await t.btn('飲料', 'dialog'); eq(await t.count('dialog .mny-tie'), 0); await t.btn('外食', 'dialog'); await t.click('dialog .mny-tie'); has(await t.text('dialog .mny-tie'), /已連上/); await keys(t, '180'); await save(t); eq(last(t, 'expenses', ['op', 'amount', 'meal_id']), ['create', 180, 'm1']); eq(ops(t, 'meals'), ['create', 'create']);
    await enter(t, 'money'); eq(await t.count('dialog .mny-tie'), 0);
  }, seed({ meals: [meal('m0', '2026-03-11T06:00'), meal('m1', '2026-03-11T09:00')] }));
  google('花費同一餐', '沒按：各自一筆，當日清單標可能重複；作廢一筆就不標；事後更正也能連上', async t => {
    await enter(t, 'meal'); await t.fill('標題', '番茄麵'); await t.fill('花多少', '180'); await save(t); eq(ops(t), ['create', 'create']); await t.tick(8000); has(await t.text('.log-list'), /現金・可能重複/); eq((await t.text('.log-list')).match(/可能重複/g).length, 1);
    await t.click('.log-list .rw', '可能重複'); has(await t.text('dialog'), /10:05 跟著「[^」]*番茄麵」也記了 180 元/); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(500); assert.doesNotMatch(await t.text('.log-list'), /可能重複/);
    await enter(t, 'money'); await keys(t, '50'); await save(t); await enter(t, 'meal'); await t.fill('標題', '湯'); await save(t); await t.tick(4000); await t.click('.log-list .rw', '50 元'); await t.btn('更正', 'dialog'); await t.click('dialog .mny-tie'); await save(t, '存更正'); eq(last(t, 'expenses', ['op', 'amount', 'meal_id']), ['correct', 50, t.fake.rows('meals')[1].id]);
  }, seed({ expenses: [lone('e1', '2026-03-11T09:00', 180)] }));
  google('花費同一餐', '斷線時按連上：餐點先送、更正後送，不多一筆', async t => {
    await enter(t, 'money'); t.fake.mode = 'offline'; await keys(t, '180'); await save(t); await enter(t, 'meal'); await t.fill('標題', '番茄麵'); await t.click('dialog .mny-tie'); await save(t); eq((await t.status()).pending, 3); t.fake.mode = ''; await t.tick(31000); eq((await t.status()).pending, 0); eq(t.fake.appends.map(a => a.table), ['expenses', 'meals', 'expenses']); eq(ops(t), ['create', 'correct']); eq(await t.run(() => LIFE.money.today().count), 1);
  }, seed());

  /* 一年份：每天三餐、每餐一筆花費，最後一餐還沒花費 */
  const year = () => { const M = [], X = []; for (let d = 0; d < 365; d++) for (const [i, hm] of ['06:30', '08:00', '09:00'].entries()) { const day = new Date(Date.UTC(2026, 2, 11 - d)).toISOString().slice(0, 10), id = `y${d}_${i}`, at = `${day}T${hm}`; M.push(meal(id, at)); if (d || i < 2) X.push(exp('x' + id, at, 100 + i, { meal_id: id, merchant: '店' + (d % 40) })); } return { meals: M.reverse(), expenses: X.reverse() }; };
  google('花費很多', '一年份的紀錄：按數字每鍵不到 60 毫秒，開面板和看這個月都在兩秒內', async t => {
    const real = async fn => { const t0 = Date.now(); await fn(); return Date.now() - t0; };
    const open = await real(() => t.run(() => LIFE.open('money'))); await t.tick(200); has(await t.text('dialog .mny-tie'), /09:00 午餐/); const key = await real(() => t.run(() => { const B = [...document.querySelectorAll('.mny-pad button')]; for (let i = 0; i < 40; i++) B[i % 2 ? 11 : 0].click(); })) / 40; const chip = await real(() => t.run(() => { const B = [...document.querySelectorAll('[aria-label="類別"] button')]; for (let i = 0; i < 10; i++) B[i % 2].click(); })) / 10;
    await t.page.keyboard.press('Escape'); await t.tick(200); const page = await real(async () => { await t.run(() => LIFE.open('money', 'month')); await t.until(() => document.querySelectorAll('[data-part=day] .rw').length === 32, '這個月 32 筆'); });
    if (process.env.SHOT) console.log({ open, key, chip, page }); assert.ok(key < 60, '每鍵 ' + key + ' 毫秒'); assert.ok(chip < 150, '換類別 ' + chip + ' 毫秒'); assert.ok(open < 2000 && page < 2000, `開面板 ${open}、這個月 ${page} 毫秒`);
  }, seed(year));
  google('花費同一餐', '作廢餐點、花費留著，再重記：會問、一按改連過去；沒按就標可能重複', async t => {
    await row(t, '餐m1'); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(400); await t.btn('花費留著', '.ask'); await t.tick(400);
    await enter(t, 'meal'); has(await t.text('dialog .mny-tie'), /剛才記過 120 元/); await t.fill('標題', '沒按的'); await t.fill('花多少', '120'); await save(t); await t.tick(4000); has(await t.text('.log-list'), /那一餐已作廢・可能重複/); await t.click('.log-list .rw', '沒按的'); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(400); await t.btn('一起作廢', '.ask'); await t.tick(400);
    await enter(t, 'meal'); await t.fill('標題', '重記的'); await t.click('dialog .mny-tie'); await save(t); eq(last(t, 'expenses', ['op', 'corrects_id', 'meal_id']), ['correct', 'e1', t.fake.rows('meals').slice(-1)[0].id]); eq(await t.run(() => LIFE.money.today()), { total: 120, count: 1, other: [] }); assert.doesNotMatch(await t.text('.log-list'), /可能重複|已作廢/);
  }, seed({ meals: [meal('m1', '2026-03-11T09:00')], expenses: [exp('e1', '2026-03-11T09:00', 120, { meal_id: 'm1' })] }));
  const elsewhere = t => t.fake.put('expenses', rawRow('expenses', 'zz1', '2026-03-11T09:00:00+08:00', {}, { op: 'void', corrects_id: 'e1', written_at: '2026-03-11T10:01:00+08:00' }));
  google('花費同一餐', '別台已經作廢那一筆：存檔前重讀，不救回來、不寫餐點、說明白；再按一次就正常記', async t => {
    await enter(t, 'meal'); await t.fill('標題', '番茄麵'); await t.click('dialog .mny-tie'); elsewhere(t); await save(t); has(await t.text('#toast'), /已經在別的地方作廢或連走了，沒有存/); eq([t.fake.rows('meals').length, ops(t)], [0, ['create', 'void']]); eq(await t.count('dialog .mny-tie'), 0); await save(t); eq([ops(t, 'meals'), ops(t)], [['create'], ['create', 'void']]); eq(await t.run(() => LIFE.money.today().total), 0);
  }, seed({ expenses: [lone('e1', '2026-03-11T09:00', 180)] }));
  google('花費同一餐', '別台已經作廢：開吃前按的不會開始；收尾按的不會記下', async t => {
    await t.click('.mny-tie'); elsewhere(t); await t.btn('吃第一口'); await t.tick(400); has(await t.text('#toast'), /沒有存/); eq(t.fake.rows('meals').length, 0); await t.btn('吃第一口'); await t.tick(1000); eq(ops(t, 'meals'), ['create']); await t.tick(60000); await t.run(() => { LIFE.money.add({ amount: 70 }); }); await t.tick(500); await t.btn('吃完了'); await t.click('.mny-tie');
    const id = t.fake.rows('expenses').slice(-1)[0].id; t.fake.put('expenses', rawRow('expenses', 'zz2', '2026-03-11T10:06:00+08:00', {}, { op: 'void', corrects_id: id, written_at: '2026-03-11T10:30:00+08:00' })); await t.btn('記下'); await t.tick(400); eq(t.fake.rows('meal_pace').length, 0); await t.btn('記下'); await t.tick(500); eq([t.fake.rows('meal_pace').length, ops(t)], [1, ['create', 'void', 'create', 'void']]);
  }, { at: 'eat', get fake() { return seed({ expenses: [lone('e1', '2026-03-11T09:00', 180)] }).fake; } });
  google('花費同一餐', '連錯了：更正花費時可以拆開，之後能再連到對的那一餐', async t => {
    await row(t, '巷口小館'); await t.btn('更正', 'dialog'); has(await t.text('dialog .mny-tie'), /連到 午餐：餐m1[\s\S]*拆開/); await t.click('dialog .mny-tie'); has(await t.text('dialog .mny-tie'), /存了就拆開/); await save(t, '存更正'); eq(last(t, 'expenses', ['op', 'corrects_id', 'amount', 'meal_id']), ['correct', 'e1', 180, '']);
    await row(t, '巷口小館'); await t.btn('更正', 'dialog'); await t.click('dialog .mny-tie'); await save(t, '存更正'); eq(last(t, 'expenses', ['meal_id'])[0], 'm2'); await row(t, '巷口小館'); await t.btn('更正', 'dialog'); await save(t, '存更正'); eq(last(t, 'expenses', ['meal_id'])[0], 'm2', '沒按拆開就還連著');
  }, seed({ meals: [meal('m1', '2026-03-11T06:40'), meal('m2', '2026-03-11T09:00')], expenses: [lone('e1', '2026-03-11T09:10', 180, { meal_id: 'm1' })] }));
  google('看花費', '別處寫的列漏欄：沒日期用時刻推；都沒有、沒金額的略過並說有幾列；頁面照樣打得開', async t => {
    await t.list(); eq(await t.run(() => LIFE.money.month()), { total: 150, count: 2, other: [] }); await view(t); has(await t.text('.mny-facts'), /150/); has(await t.text('.mny-odd'), /有 3 列讀不懂/); eq(await t.count('[data-part=day] .rw'), 2);
  }, seed({ expenses: [exp('a', '2026-03-11T08:00', 100), exp('b', '2026-03-10T08:00', 50, {}, { local_date: '', source: 'muse' }), exp('c', '2026-03-10T08:00', 7, {}, { local_date: '', occurred_at: '', source: 'muse' }), exp('d', '2026-03-10T08:00', '', {}, { source: 'muse' }), exp('e', '2026-03-10T08:00', 9, { currency: '' }, { source: 'muse' })] }));
  google('花費', '滑鼠點過數字鍵再按 Enter：記下，不會多打一位', async t => { await enter(t, 'money'); await keys(t, '180'); await t.run(() => document.querySelectorAll('.mny-pad button')[10].focus()); await t.page.keyboard.press('Enter'); await t.tick(500); eq(t.fake.rows('expenses').map(r => r.amount), [180]); eq(await t.count('dialog'), 0); }, seed());
  for (const [width, big] of [[360, 123456], [360, 9999999], [390, 123456], [1280, 9999999]]) google('版面', `花費頁三格數字，寬 ${width}、${big}：不貼住、不超出`, async t => {
    await t.page.setViewportSize({ width, height: 760 }); await view(t); await t.fits('花費頁'); const g = await t.run(() => { const B = [...document.querySelectorAll('.mny-facts b')].map(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }), w = document.querySelector('.mny-facts').getBoundingClientRect().right; return [...B.slice(1).map((b, i) => b.left - B[i].right), w - B[2].right]; }); assert.ok(g[0] >= 8 && g[1] >= 8 && g[2] >= -1, g.join()); if (process.env.SHOT) await t.shot(`${process.env.SHOT}/facts-${width}-${big}.png`);
  }, seed({ expenses: [exp('a', '2026-03-11T08:00', big), exp('b', '2026-03-10T08:00', big), exp('c', '2026-03-09T08:00', big)] }));
  for (const [width, height] of [[360, 640], [384, 690]]) demo('版面', `花費有「就是這一餐」時，${width}x${height}：主要按鈕不用捲就看得到，那一顆至少 44 高`, async t => {
    await t.page.setViewportSize({ width, height }); await t.tick(300); const seen = async (sel, word) => assert.ok(await t.run(([sel, word]) => { const b = [...document.querySelectorAll(sel)].filter(e => e.textContent.includes(word) && e.getClientRects().length).pop(), r = b.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && (x === b || b.contains(x)); }, [sel, word]), word + ' 看不到'), tall = async () => { await new Promise(r => setTimeout(r, 500)); assert.ok(await t.run(() => document.querySelector('.mny-tie').getBoundingClientRect().height) >= 43.9); };
    await enter(t, 'money'); await tall(); await seen('dialog button', '就是這一餐'); await seen('dialog .mny-pad button', '00'); await seen('dialog button', '記下'); if (process.env.SHOT) await t.shot(`${process.env.SHOT}/tie-${width}.png`); await t.page.keyboard.press('Escape'); await t.tick(200); await t.run(() => LIFE.go('eat')); await t.tick(300); await tall(); await seen('button', '就是這一餐'); await seen('.eat-go button', '吃第一口'); await t.btn('吃第一口'); await t.tick(3000); await t.btn('吃完了'); await tall(); await seen('.eat-end button', '就是這一餐'); await seen('#main button', '記下'); if (process.env.SHOT) await t.shot(`${process.env.SHOT}/tie-end-${width}.png`);
  });
  google('版面', '鍵盤彈出、畫面剩 380 高：準備與看報告的「花多少」捲到看得見，沒有被蓋住', async t => {
    const ok = async n => { await t.page.setViewportSize({ width: 390, height: 844 }); await t.tick(200); await t.page.locator('[aria-label="花多少"]:visible').click(); await t.page.setViewportSize({ width: 390, height: 380 }); await t.tick(400); const got = await t.run(() => { const i = document.querySelector('[aria-label="花多少"]'), r = i.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [document.activeElement === i, r.top >= 0 && r.bottom <= innerHeight, x === i || `${x && x.className} ${r.top} ${r.bottom} ${innerHeight}`]; }); eq(got, [true, true, true], n); if (process.env.SHOT) await t.shot(`${process.env.SHOT}/kb-${n}.png`); };
    await ok('選餐'); await t.run(() => document.activeElement.blur()); await t.run(s => { LIFE.eat.ask = { step: 'done', text: '', at: Date.now(), rep: LIFE.eat.parseReport(s) }; LIFE.refresh(); }, R.exact); await t.tick(300); await ok('看報告');
  }, Object.assign(seed(() => ({ foods: ['燕麥杯', '烤地瓜', '番茄麵', '味噌湯', '沙拉', '水果'].map((n, i) => rawRow('foods', 'f' + i, T0, { food_code: 'f' + i, food_name: n, is_active: true, confirm_status: 'confirmed' })) })), { at: 'eat' }));

  google('花費離線', '斷線時記餐點加花費：連上後先送餐點再送花費；回應遺失重送不重複', async t => {
    await t.list(); t.fake.mode = 'offline'; await enter(t, 'meal'); await t.fill('標題', '番茄麵'); await t.fill('花多少', '150'); await save(t); await enter(t, 'money'); await keys(t, '35'); await save(t); eq((await t.status()).pending, 3); eq(await t.run(() => LIFE.money.today().total), 185);
    t.fake.mode = 'lost'; await t.tick(11000); t.fake.mode = ''; await t.tick(61000); eq((await t.status()).pending, 0); eq([t.fake.rows('meals').length, t.fake.rows('expenses').map(r => r.amount)], [1, [150, 35]]); eq([...new Set(t.fake.appends.map(a => a.table))], ['meals', 'expenses']); eq(t.fake.rows('expenses')[0].meal_id, t.fake.rows('meals')[0].id);
  }, seed());
  google('花費離線', '餐點那一列被試算表退回：掛著的花費先等，修好後才送', async t => {
    t.fake.refuse = r => r.title === '番茄麵'; await enter(t, 'meal'); await t.fill('標題', '番茄麵'); await t.fill('花多少', '150'); await save(t); await enter(t, 'money'); await keys(t, '35'); await save(t); eq(t.fake.rows('expenses').map(r => r.amount), [35]); t.fake.refuse = null; await t.run(() => LIFE.store.flush({ retry: true })); await t.tick(500); eq(t.fake.rows('expenses').map(r => r.amount), [35, 150]);
  }, seed());
  google('花費離線', '花費分頁讀不到：today 與 month 回 null，首頁其他照常，還是可以記', async t => {
    eq(await t.run(() => [LIFE.money.today(), LIFE.money.month()]), [null, null]); has(await t.text('.log-list'), /讀不到：花費/); has(await t.text('[data-tile=food]'), /1 餐/); await enter(t, 'money'); assert.doesNotMatch(await t.text('.mny-sum'), /\d/); await keys(t, '35'); await save(t); eq((await t.status()).pending, 1);
    t.fake.broken = ''; await t.btn('再讀一次', '#main'); await t.run(() => LIFE.store.flush({ retry: true })); await t.tick(600); eq(await t.run(() => LIFE.money.today().total), 35);
  }, { get fake() { const f = seed({ meals: [meal('1', '2026-03-11T08:00')] }).fake, h = f.handle; f.broken = 'expenses'; f.handle = (m, u, b, x) => (f.broken && new URL(u).searchParams.getAll('ranges').some(r => r.startsWith(`'${f.broken}'`)) ? { status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":{"message":"Unable to parse range"}}' } : h(m, u, b, x)); return f; } });

  const many = () => ({ meals: [meal('m1', '2026-03-10T12:00')], expenses: [exp('a', '2026-02-28T23:50', 500, { merchant: '甲店' }), exp('b', '2026-03-01T00:10', 90, { merchant: '甲店' }), exp('c', '2026-03-10T12:00', 100, { meal_id: 'm1', merchant: '乙店' }), exp('d', '2026-03-10T12:30', 50, { meal_id: 'm1', merchant: '甲店' }), exp('e', '2026-03-11T00:05', 60, { category_code: 'drink', category: '飲料' }), exp('f', '2026-03-11T09:30', 40, { merchant: '乙店' }, { source: 'claude' })] });
  google('看花費', '今天、這個月、外食平均一餐、類別與店家小計、逐日；別處記的只能看', async t => {
    await enter(t, 'money'); await t.click('.mny-sum'); await t.tick(400); eq(await t.run(() => location.hash), '#money'); const s = (await t.text('.mny-facts')).replace(/\s+/g, ' '); has(s, /今天 100元 2 筆 這個月 340元 5 筆 外食平均一餐 93元 3 餐，算你那份/); await t.noScroll();
    eq(await t.run(() => [...document.querySelectorAll('[data-part=day] h3')].map(e => e.innerText.replace(/\s+/g, ' '))), ['今天 100 元', '昨天 150 元', '3/1 週日 90 元']); await t.btn('類別', '.mny'); has((await t.text('[data-part=cat]')).replace(/\s+/g, ' '), /外食 4 筆 280 元 飲料 1 筆 60 元/); await t.btn('店家', '.mny'); has((await t.text('[data-part=shop]')).replace(/\s+/g, ' '), /乙店 2 筆 140 元 甲店 2 筆 140 元 沒寫店家 1 筆 60 元/);
    await t.btn('逐日', '.mny'); await t.click('.mny-list .rw', '40 元'); has(await t.text('dialog'), /Claude 記的，在這裡只能看/); await t.page.keyboard.press('Escape'); await t.tick(200);
    await t.click('.mny-list .rw', '50 元'); has(await t.text('dialog'), /午餐：餐m1/); await t.btn('更正', 'dialog'); await keys(t, '55'); await save(t, '存更正'); eq(last(t, 'expenses', ['op', 'corrects_id', 'amount', 'meal_id', 'merchant']), ['correct', 'd', 55, 'm1', '甲店']); eq(ops(t, 'meals'), ['create']);
    await t.tick(4000); await t.click('.mny-list .rw', '55 元'); await t.btn('作廢', 'dialog'); await t.btn('作廢', '.ask'); await t.tick(500); eq(last(t, 'expenses', ['op', 'corrects_id']), ['void', 'd']); has(await t.text('.mny-facts'), /290/); eq(ops(t, 'meals'), ['create']);
    await t.click('[aria-label="上個月"]'); await t.tick(300); has((await t.text('.mny-top')).replace(/\s+/g, ' '), /2 月 整個月 500元 1 筆/); assert.ok(await t.run(() => document.querySelector('[aria-label="上個月"]').disabled)); await t.click('[aria-label="下個月"]'); await t.tick(300); has(await t.text('.mny-top'), /3 月/);
  }, seed(many));
  google('看花費', '今日紀錄清單看得到，也能只看花費', async t => { eq(await t.count('.log-list .rw'), 3); await t.click('.log-day .chp', '花費'); eq(await t.count('.log-list .rw'), 2); has(await t.text('.log-list'), /乙店[\s\S]*40 元[\s\S]*飲料[\s\S]*60 元/); await t.click('[aria-label="前一天"]'); await t.tick(300); has(await t.text('.log-list'), /甲店[\s\S]*午餐：餐m1[\s\S]*50 元/); }, seed(() => ({ ...many(), water_logs: [rawRow('water_logs', 'w', '2026-03-11T08:00:00+08:00', { amount_ml: 90 })] })));
  google('看花費', '月底過午夜：今天與這個月都換新的，昨天的留在上個月', async (t, D) => {
    await t.list(); eq(await t.run(() => [LIFE.money.today().total, LIFE.money.month().total]), [70, 70]); await D.ctx.clock.fastForward(600e3); await t.tick(500); eq(await t.run(() => [LIFE.date(), LIFE.money.today().total, LIFE.money.month().total]), ['2026-04-01', 0, 0]);
    await enter(t, 'money'); await keys(t, '20'); await save(t); eq(last(t, 'expenses', ['local_date', 'amount']), ['2026-04-01', 20]); await view(t); has((await t.text('.mny-top')).replace(/\s+/g, ' '), /4 月 今天 20元 1 筆 這個月 20元/); await t.click('[aria-label="上個月"]'); await t.tick(300); has(await t.text('.mny-facts'), /70/);
  }, { ...seed({ expenses: [exp('a', '2026-03-31T22:00', 70)] }), now: '2026-03-31T23:55:00+08:00', get fake() { return seed({ expenses: [exp('a', '2026-03-31T22:00', 70)] }).fake; } });
  google('看花費', '設定裡還沒有類別和付款方式：還是可以記成外食', async t => { await enter(t, 'money'); eq(await t.count('[aria-label="付款方式"]'), 0); await keys(t, '45'); await save(t); eq(last(t, 'expenses', ['amount', 'currency', 'category_code', 'category', 'payment_code']), [45, 'TWD', 'dining', '外食', '']); await view(t); has(await t.text('.mny-facts'), /45/); }, fresh());

  for (const size of Object.keys(SIZES)) for (const scheme of ['light', 'dark']) demo('版面', `花費，${size}、${scheme}：記一筆不用捲、每個畫面不超出左右`, async t => {
    const flat = async () => assert.ok(await t.run(() => { const e = document.querySelector('dialog[open] .sb'); return e.scrollHeight - e.clientHeight; }) <= 1, '記一筆要捲');
    for (const h of size === 'phone' ? [844, 700] : [0]) { if (h) await t.page.setViewportSize({ width: h === 700 ? 384 : 390, height: h }); await t.run(() => LIFE.go('home')); await t.tick(300); await t.noScroll(); await enter(t, 'money'); await flat(); await t.fits('記一筆'); await t.click('dialog summary'); await t.btn('改時刻', 'dialog'); await t.btn('寫店名', 'dialog'); await t.fits('全部打開'); await t.page.keyboard.press('Escape'); await t.tick(200); await view(t); await t.noScroll(); await t.fits('花費'); await t.click('[data-part=day] .rw', '街角早餐'); await t.btn('更正', 'dialog'); await t.fits('更正'); await t.page.keyboard.press('Escape'); await t.tick(200); await t.run(() => LIFE.go('eat')); await t.tick(300); if (await t.count('.eat-food .mny-tie')) await t.btn('另外填'); await t.fill('花多少', '1200'); await t.fits('準備'); await t.noScroll(true); await t.btn('吃第一口'); await t.tick(3000); await t.btn('吃完了'); await t.fits('收尾'); await t.noScroll(); await t.btn('這一餐不記'); await t.btn('不要記', '.ask'); await t.tick(300); await t.btn('一起作廢', '.ask'); await t.tick(200); }
  }, { size, scheme });
};
