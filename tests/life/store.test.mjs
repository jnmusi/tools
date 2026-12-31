// 讀寫模組的規則測試：不開瀏覽器，用假的後端。規則出處是規格書第四節。
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStore, effective, TABLES, iso, mint, minted } from '../../life/store.js';

const T0 = Date.parse('2026-03-11T10:05:00+08:00');
const wait = ms => new Promise(r => setTimeout(r, ms));
function memory() { const m = new Map(); return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; }
function world(o = {}) {
  const W = { rows: Object.fromEntries(Object.keys(TABLES).map(t => [t, []])), log: [], mode: '', on: true, t: T0, storage: o.storage || memory() };
  const net = () => { if (W.mode === 'off') throw new TypeError('斷線'); };
  W.backend = {
    read: async ts => { net(); return Object.fromEntries(ts.map(t => [t, structuredClone(W.rows[t])])); },
    ids: async t => { net(); if (W.noTab === t) throw Object.assign(new Error('Unable to parse range'), { status: 400 }); W.log.push('ids ' + t); return new Set(W.rows[t].map(r => r.id)); },
    append: async (t, L) => { net(); if (W.gate) await W.gate; if (L.some(r => W.refuse && W.refuse(r))) throw Object.assign(new Error('不接受'), { status: 400 }); W.rows[t].push(...structuredClone(L)); W.log.push('append ' + t + ' ' + L.length); if (W.mode === 'lost' || (W.lose && W.lose(L))) throw new TypeError('回應沒收到'); },
  };
  W.open = (x = {}) => makeStore({ backend: W.backend, storage: W.storage, space: 't', now: () => W.t, online: () => W.on, locks: null, win: null, ...x });
  return W;
}
const row = (id, o = {}) => ({ id, op: 'create', corrects_id: '', occurred_at: '2026-03-11T09:00:00+08:00', local_date: '2026-03-11', source: 'life_page', written_at: '2026-03-11T09:00:00+08:00', ...o });
const at = hm => `2026-03-11T${hm}:00+08:00`;

test('對外的動作只有新增、讀取、更正，其餘是送出狀況；peek 是不等網路的讀取；inspect 只看不改；手錶另有一讀一加', () => { assert.deepEqual(Object.keys(world().open()).sort(), ['add', 'correct', 'count', 'flush', 'inspect', 'mint', 'minted', 'offers', 'onStatus', 'peek', 'read', 'status', 'versions', 'watchAdd', 'watchRead', 'wrote']); });
test('手錶那一加：只寫 watch_daily、來源固定、編號格式固定、同編號只加一次、不能作廢', async () => {
  const W = world(), s = W.open(), r = { id: 'watch_20260311_sync_00', op: 'create', corrects_id: '', occurred_at: at('07:12'), local_date: '2026-03-11', sleep_min: 400, note: 'x' }; await s.read('watch_daily');
  assert.equal(s.watchAdd(r), true); assert.equal(s.watchAdd(r), false); const L = (await s.read('watch_daily')).watch_daily; assert.deepEqual(L.map(x => [x.id, x.source, x.sleep_min]), [[r.id, 'watch_script', 400]]); assert.deepEqual(s.status().items.map(x => x.table), ['watch_daily']);
  for (const bad of [{ id: 'watch_1' }, { id: 'watch_20260311_sync_01', op: 'void', corrects_id: r.id }, { id: 'watch_20260311_sync_01', op: 'correct' }, { id: 'watch_20260311_sync_01', sleep_min: null }]) assert.throws(() => s.watchAdd({ ...r, ...bad })); await assert.rejects(s.watchRead(), e => e.code === 'none'); await s.flush();
});
test('peek：沒讀過就說沒讀過、只給這台剛記的；讀過以後和 read 一樣；改到回傳的東西不影響原本的', async () => {
  const W = world(), s = W.open(); assert.deepEqual(s.peek('expenses'), { rows: [], loaded: false }); const a = s.add('expenses', { amount: 80, currency: 'TWD', category: '外食' }); assert.deepEqual([s.peek('expenses').loaded, s.peek('expenses').rows.map(r => r.amount)], [false, [80]]);
  await s.read('expenses'); s.correct('expenses', a.id, { amount: 90 }); const p = s.peek('expenses'); assert.deepEqual([p.loaded, p.rows], [true, (await s.read('expenses')).expenses]); p.rows[0].amount = 1; assert.equal(s.peek('expenses').rows[0].amount, 90); assert.throws(() => s.peek('nope'), /沒有這張表/); await s.flush();
});
test('時間寫成帶時區的標準格式', () => { assert.equal(iso(T0), '2026-03-11T10:05:00+08:00'); });
test('有效紀錄：同編號只留第一列；更正取最晚、一樣晚取較下面；作廢不出現', () => {
  const L = [row('a', { amount_ml: 100 }), row('a', { amount_ml: 999 }), row('a2', { op: 'correct', corrects_id: 'a', amount_ml: 150, written_at: at('09:30') }), row('a1', { op: 'correct', corrects_id: 'a', amount_ml: 120, written_at: at('09:10') }), row('a3', { op: 'correct', corrects_id: 'a', amount_ml: 160, written_at: at('09:30') }), row('b', { amount_ml: 200 }), row('b1', { op: 'void', corrects_id: 'b', written_at: at('09:40') })];
  const r = effective('water_logs', L); assert.equal(r.length, 1); assert.deepEqual([r[0].id, r[0].amount_ml, r[0]._edited, r[0]._created_at], ['a', 160, true, at('09:00')]);
});
test('有效紀錄：別的來源寫的更正與作廢不算；寫入時間照時刻比，不照字串', () => {
  const L = [row('a', { source: 'muse', amount_ml: 100 }), row('x', { op: 'void', corrects_id: 'a' }), row('y', { op: 'correct', corrects_id: 'a', source: 'muse', amount_ml: 130, written_at: '2026-03-11T02:00:00+00:00' }), row('z', { op: 'correct', corrects_id: 'a', source: 'muse', amount_ml: 110, written_at: at('09:50') })];
  assert.equal(effective('water_logs', L)[0].amount_ml, 130);
});
test('清單與設定：同代號取最晚；停用不列；作廢後回到前一版', () => {
  const s = (id, v, w, o) => row(id, { setting_key: 'pace.chew_sec', option_code: '', value_type: 'integer', setting_value: v, is_active: true, written_at: at(w), ...o });
  assert.equal(effective('settings', [s('a', '12', '09:00', { source: 'manual' }), s('b', '15', '09:10')])[0].setting_value, '15');
  assert.equal(effective('settings', [s('a', '12', '09:00', { source: 'manual' }), s('b', '15', '09:10'), row('v', { op: 'void', corrects_id: 'b' })])[0].setting_value, '12');
  assert.equal(effective('settings', [s('a', '12', '09:00'), s('b', '12', '09:10', { is_active: false })]).length, 0);
});
test('寫入格式：共同七欄、編號、空值留空、當地日期；設定的修改走新增', async () => {
  const W = world(), S = W.open(), r = S.add('water_logs', { amount_ml: 250, occurred_at: new Date('2026-03-10T23:50:00+08:00') });
  assert.match(r.id, /^water_20260310_235000_[a-z0-9]{8}$/); S.add('settings', { setting_key: 'pace.chew_sec', value_type: 'integer', setting_value: '15' }); await S.flush();
  const { id, ...rest } = W.rows.water_logs[0]; assert.deepEqual(rest, { op: 'create', corrects_id: '', occurred_at: '2026-03-10T23:50:00+08:00', local_date: '2026-03-10', source: 'life_page', written_at: at('10:05'), amount_ml: 250, note: '' });
  assert.equal(W.rows.settings[0].op, 'create'); assert.equal(W.rows.settings[0].is_active, true);
  assert.throws(() => S.correct('settings', W.rows.settings[0].id, { setting_value: '9' }), /add/);
});
test('常吃清單：漏了名稱的一列不算一版，照用前一版；日期被存成數字也認得', () => {
  const f = (id, o) => row(id, { food_code: 'f1', food_name: '芋頭粥', energy_kcal: 300, is_active: true, confirm_status: 'confirmed', ...o }), L = effective('foods', [f('a'), f('b', { source: 'claude', written_at: at('09:30'), food_name: '', energy_kcal: 1 })]); assert.deepEqual(L.map(r => [r.id, r.energy_kcal]), [['a', 300]]);
  const [g] = effective('foods', [f('c', { source: 'claude', estimated_on: 46092, local_date: 46092 })]); assert.deepEqual([g.estimated_on, g.local_date], ['2026-03-11', '2026-03-11']);
});
const mem = () => { const m = new Map(); return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } }; };
const shop = (raw, t = T0) => makeStore({ backend: { read: async () => ({ foods: raw, meals: [], meal_items: raw }), ids: async () => new Set(), append: async () => {} }, storage: mem(), space: 'x', now: () => t, locks: null, win: null });
const F1 = { food_code: 'f1', food_name: '芋頭粥', energy_kcal: 300, is_active: true, confirm_status: 'pending', source: 'claude' }, id8 = n => 'food_20260311_090000_aaaaaaa' + n;
test('別的入口寫的列哪裡不對：說出哪一格、有沒有收；自己寫的不說', async () => {
  const s = shop([row(id8(1), F1), row(id8(2), { ...F1, food_code: 'f2', energy_kcal: '300大卡', sodium_mg: -1, confidence: '高', written_at: '2026-03-11 09:00', serving_desc: 46024 }), row('', F1), row(id8(4), { ...F1, food_code: 'f4', source: 'life_page', energy_kcal: 'x' }), row(id8(1), F1), row(id8(6), { ...F1, op: 'correct', corrects_id: id8(1) })]); await s.read('foods');
  assert.deepEqual(s.inspect('foods').map(b => [b.i, b.lost, b.bad.map(x => x.col)]), [[1, false, ['written_at', 'serving_desc', 'energy_kcal', 'sodium_mg', 'confidence']], [2, true, ['id']], [4, true, ['id']], [5, true, ['op']]]); assert.match(s.inspect('foods')[0].bad[2].why, /寫成「300大卡」，不是單純的數字/); assert.deepEqual(s.inspect('foods', 3).map(b => b.i), [4, 5]); assert.equal(s.count('foods'), 6);
});
test('頁面發的編號：代號填錯、來源填成頁面都不收；寫入時間填錯也照發的時刻排；換一台也驗得出來', async () => {
  const id = mint('foods', 'f1', T0), old = row('o', { ...F1, source: 'life_page', food_code: 'f2', food_name: '蒸南瓜' }), mine = row('p', { ...F1, source: 'life_page' }), ai = o => row(id, { ...F1, energy_kcal: 9, written_at: '2030-01-01T00:00:00+08:00', ...o }); assert.match(id, /^food_20260311_100500_qa[a-z0-9]{6}$/);
  const E = L => effective('foods', L, T0).map(r => [r.food_code, r.id]); assert.deepEqual(E([old, mine, ai({ food_code: 'f2' })]), [['f2', 'o'], ['f1', 'p']]); assert.deepEqual(E([mine, ai({ source: 'life_page' })]), [['f1', 'p']]); assert.deepEqual(E([mine, ai({})]), [['f1', id]]);
  assert.deepEqual(E([ai({}), row('q', { ...F1, source: 'life_page', written_at: at('10:06') })]), [['f1', 'q']], '之後在頁面改的算數'); const n = mint('foods', null, T0); assert.deepEqual(E([row(n, { ...F1, food_code: n })]), [[n, n]]); assert.equal(minted('foods', 'food_20260311_090000_k3f9x2ab'), null);
  const pre = mint('meal_items', 'meal_a', T0, true); assert.equal(pre.length + 2, 'item_20260311_100500_k3f9x2ab'.length); assert.equal(minted('meal_items', pre + '01').again, true); const it = (k, m) => row(pre + k, { source: 'muse', meal_id: m, item_name: '麵', servings: 1 }); assert.deepEqual(effective('meal_items', [it('01', 'meal_a'), it('02', 'meal_b')], T0).map(r => r.id), [pre + '01']);
});
test('不是頁面發的編號：新的一道可以加，不能換掉別人的那一道；未來的不收；在頁面改的一定算數', async () => {
  const mine = row('p', { ...F1, source: 'life_page' }), E = L => effective('foods', L, T0).map(r => r.id); assert.deepEqual(E([mine, row(id8(1), { ...F1, written_at: at('09:30') })]), ['p']); assert.deepEqual(E([mine, row(id8(1), { ...F1, food_code: 'zz' })]), ['p', id8(1)]); assert.deepEqual(E([mine, row(id8(1), { ...F1, source: 'manual', written_at: at('09:30') })]), [id8(1)]); assert.deepEqual(E([row(id8(1), { ...F1, written_at: '2026-03-11T20:20:00+08:00' })]), []);
  const raw = [row(id8(1), { ...F1, source: 'manual', written_at: '2026-03-11T20:20:00+08:00' })], s = shop(raw); await s.read('foods'); s.add('foods', { food_code: 'f1', food_name: '芋頭粥', energy_kcal: 150 }); assert.equal(s.peek('foods').rows[0].energy_kcal, 150); assert.equal(s.versions('foods', 'f1').length, 2);
});
/* 讓亂數照指定的字出來：letters 是末段前幾個字，後面的補 a */
const rigged = async (letters, fn) => { const real = crypto.getRandomValues.bind(crypto), AZ = 'abcdefghijklmnopqrstuvwxyz0123456789'; let n = 0; crypto.getRandomValues = a => { const w = letters[n++]; if (!w) return real(a); a.forEach((_, i) => { a[i] = Math.max(0, AZ.indexOf(w[i] ?? 'a')); }); return a; }; try { return await fn(); } finally { crypto.getRandomValues = real; } };
test('頁面自己的編號末段碰巧是 qa、qb 開頭：自己產生時避開；已經寫進去的舊列照樣讀得到', async () => {
  for (const [t, f] of [['foods', { food_name: '涼拌豆干' }], ['meal_items', { meal_id: 'm1', item_name: '麵', servings: 1 }]]) for (const w of ['qa', 'qb', 'qa234567']) await rigged([w, w], async () => { const s = shop([]); await s.read(t); const r = s.add(t, { ...f }); assert.ok(r && r.id, t + ' ' + w + ' 不見了'); assert.doesNotMatch(r.id, /_q[ab][^_]*$/); assert.equal(s.peek(t).rows.length, 1); });
  for (const src of ['life_page', 'muse', 'manual']) { const tail = ['qa3f9x2b', 'qbzzzz01', 'qa000000'], F = tail.map((x, i) => row('food_20260311_090000_' + x, { ...F1, source: src, food_code: 'c' + i })), I = tail.map(x => row('item_20260311_090000_' + x, { source: src, meal_id: 'm1', item_name: '麵', servings: 1 })); assert.equal(effective('foods', F, T0).length, 3, src); assert.equal(effective('meal_items', I, T0).length, 3, src); }
});
test('大量隨機編號一列都不少；發給 AI 的每一個都驗得過、不重複，代號換掉就對不上', () => {
  let x = 20261231; const rnd = n => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return Math.floor(x / 65536) % n; }, AZ = 'abcdefghijklmnopqrstuvwxyz0123456789', N = 200000, id = (p, q) => `${p}_20260311_09${String(rnd(60)).padStart(2, '0')}${String(rnd(60)).padStart(2, '0')}_${q}${Array.from({ length: 8 - q.length }, () => AZ[rnd(36)]).join('')}`;
  for (const [t, p, o] of [['foods', 'food', { food_name: '麵', is_active: true, confirm_status: 'confirmed' }], ['meal_items', 'item', { meal_id: 'm1', item_name: '麵', servings: 1 }]]) for (const src of ['life_page', 'muse']) { const seen = new Set(), L = []; while (L.length < N / 4) { const k = id(p, ''); if (seen.has(k)) continue; seen.add(k); L.push(row(k, { ...o, food_code: 'c' + L.length, source: src })); } assert.ok(L.filter(r => /_q[ab]/.test(r.id)).length > 30, '樣本裡要有碰巧的'); assert.equal(effective(t, L, T0).length, L.length, t + ' ' + src); }
  const got = new Set(); for (let i = 0; i < 3000; i++) { const a = mint('foods', i % 3 ? 'f' + i : null, T0 + Math.floor(i / 10) * 1000, i % 2 === 1), m = minted('foods', a), b = mint('meal_items', 'meal_' + i, T0 + i * 1000) + '01', k = minted('meal_items', b); assert.ok(m && m.fits(i % 3 ? 'f' + i : 'self') && m.again === (i % 2 === 1)); assert.ok(k && k.fits('meal_' + i)); assert.ok(!got.has(a) && !got.has(b)); got.add(a).add(b); }
  let miss = 0; for (let i = 0; i < 3000; i++) if (minted('foods', mint('foods', 'f' + i, T0 + 9e6 + i * 1000)).fits('g' + i)) miss++; assert.ok(miss < 12, '認錯代號 ' + miss);
});
test('沒經過頁面直接改清單已有的一道：不換，列出來問；用新的或不要以後就不再問', async () => {
  const mine = row('food_20260311_080000_aaaaaaa1', { ...F1, source: 'life_page' }), ai = row(id8(2), { ...F1, energy_kcal: 320, protein_g: '12克', written_at: at('09:30') }), raw = [mine, ai], s = shop(raw); await s.read('foods'); assert.equal(s.peek('foods').rows[0].energy_kcal, 300); const [o] = s.offers('foods'); assert.deepEqual([o.old.energy_kcal, o.row.energy_kcal, o.row.source, o.bad.map(b => b.col)], [300, 320, 'claude', ['protein_g']]);
  s.add('foods', { food_code: 'f1', food_name: '芋頭粥', energy_kcal: 300 }); assert.equal(s.offers('foods').length, 0); const s2 = shop([ai, mine]); await s2.read('foods'); assert.equal(s2.offers('foods').length, 0, '比現在這一版早附加的不問'); const s3 = shop([{ ...mine, source: 'claude' }, ai]); await s3.read('foods'); assert.deepEqual([s3.offers('foods').length, s3.peek('foods').rows[0].energy_kcal], [1, 300], '原本是同一家 AI 寫的，一樣要問');
  const s4 = shop([{ ...mine, source: 'claude' }, row(id8(3), { op: 'void', corrects_id: mine.id, source: 'claude' })]); await s4.read('foods'); assert.deepEqual([s4.peek('foods').rows.length, s4.offers('foods')[0].gone], [1, true], 'AI 要作廢，也先問'); const s5 = shop([{ ...mine, source: 'claude' }, row(id8(3), { ...F1, energy_kcal: 9, written_at: at('07:00') })]); await s5.read('foods'); assert.deepEqual([s5.peek('foods').rows[0].energy_kcal, s5.offers('foods').length], [300, 1], '時間填得比較早也一樣');
});
test('不合格的內容不會進待送清單', () => {
  const S = world().open(), no = (t, f, re) => assert.throws(() => S.add(t, f), re);
  no('water_logs', {}, /沒有填/); no('water_logs', { amount_ml: 0 }, /不能小於/); no('water_logs', { amount_ml: '250' }, /數字/); no('water_logs', { amount_ml: 1.5 }, /整數/); no('meals', { title: 'x', meal_type: '早餐' }, /只能是/); no('meals', { title: 'x', kcal: 1 }, /沒有這個欄位/); no('meals', { title: 'x', occurred_at: '2026-03-11 10:00' }, /時間/); no('nope', {}, /沒有這張表/);
  assert.equal(S.status().pending, 0);
});
test('更正：整列重寫、指向最初那一列，第二次也一樣；作廢照抄時間、其餘留空；別的來源不能改', async () => {
  const W = world(); W.rows.water_logs.push(row('m', { source: 'muse', amount_ml: 90 })); const S = W.open(); await S.read('water_logs');
  const r = S.add('water_logs', { amount_ml: 250, note: '一' }); S.correct('water_logs', r.id, { amount_ml: 300 }); W.t += 1000; assert.equal(S.correct('water_logs', r.id, { note: '二' }).amount_ml, 300); S.correct('water_logs', r.id, { void: true, note: '記錯' }); await S.flush();
  const L = W.rows.water_logs.slice(1); assert.deepEqual(L.map(x => [x.op, x.corrects_id === r.id, x.amount_ml, x.note]), [['create', false, 250, '一'], ['correct', true, 300, '一'], ['correct', true, 300, '二'], ['void', true, '', '記錯']]); assert.equal(L[3].occurred_at, r.occurred_at);
  assert.throws(() => S.correct('water_logs', 'm', { amount_ml: 1 }), /別的入口/); assert.throws(() => S.correct('water_logs', r.id, { amount_ml: 1 }), /找不到/);
  assert.deepEqual((await S.read('water_logs')).water_logs.map(x => x.id), ['m']);
});
test('沒網路：存在裝置、讀得到、標還沒送出；換一個新開的頁面接著送，內容與寫入時間不變', async () => {
  const W = world(); W.on = false; const S = W.open();
  W.on = true; await S.read(['meals', 'meal_items', 'meal_pace']); W.on = false;
  const m = S.add('meals', { title: '甲' }); S.add('meal_items', { meal_id: m.id, item_name: '甲', servings: 1 }); S.add('meal_pace', { meal_id: m.id, ended_at: T0, total_min: 5, bite_count: 1, pause_count: 0, is_ended_early: false, finished_pct: 100 }); await S.flush();
  assert.deepEqual([S.status().pending, S.status().state], [3, 'offline']); assert.equal((await S.read('meals')).meals[0]._pending, true); assert.equal(W.log.length, 0);
  W.on = true; W.t += 3600e3; const S2 = W.open(); await S2.flush();
  assert.deepEqual(W.log, ['ids meals', 'append meals 1', 'ids meal_items', 'append meal_items 1', 'ids meal_pace', 'append meal_pace 1']); assert.equal(W.rows.meals[0].written_at, at('10:05')); assert.equal(S2.status().pending, 0);
});
test('寫進去了但回應沒收到：下次先比對編號，不再寫', async () => {
  const W = world(), S = W.open(); W.mode = 'lost'; S.add('water_logs', { amount_ml: 100 }); await S.flush(); assert.deepEqual([S.status().pending, S.status().state], [1, 'net']);
  W.mode = ''; S.add('water_logs', { amount_ml: 200 }); await S.flush(); assert.deepEqual(W.rows.water_logs.map(r => r.amount_ml), [100, 200]); assert.equal(S.status().pending, 0);
});
test('兩個分頁同時補送：各寫一次（有鎖、沒有鎖都試）', async () => {
  for (const real of [true, false]) {
    let tail = Promise.resolve(); const locks = real ? { request: (n, f) => { const p = tail.then(f); tail = p.catch(() => {}); return p; } } : null;
    const W = world(); W.on = false; const A = W.open({ locks }), B = W.open({ locks }); A.add('water_logs', { amount_ml: 100 }); B.add('water_logs', { amount_ml: 200 }); await Promise.all([A.flush(), B.flush()]);
    let go; W.gate = new Promise(r => { go = r; }); W.on = true; const p = Promise.all([A.flush(), B.flush()]); await wait(150); go(); await p; await B.flush(); await A.flush();
    assert.deepEqual(W.rows.water_logs.map(r => r.amount_ml).sort(), [100, 200], real ? '有鎖' : '沒有鎖'); assert.equal(A.status().pending + B.status().pending, 0);
  }
});
test('試算表不接受其中一筆：標出那一筆，其他照送；指向它的先不送', async () => {
  const W = world(); W.on = false; const S = W.open(); await S.read('meals'); W.refuse = r => r.title === '壞';
  const x = S.add('meals', { title: '壞' }); S.add('meals', { title: '好' }); S.add('meal_items', { meal_id: x.id, item_name: 'x', servings: 1 }); await S.flush(); W.on = true; await S.flush();
  assert.deepEqual(W.rows.meals.map(r => r.title), ['好']); assert.equal(W.rows.meal_items.length, 0); assert.deepEqual([S.status().pending, S.status().stuck], [2, 1]);
});
test('被拒的那一筆：修好試算表後，重新開頁或按「現在送」會再試，品項跟著送出；平常的補送不會一直重試', async () => {
  for (const how of ['重新開頁', '現在送']) {
    const W = world(), S = W.open(); await S.read('meals'); W.refuse = r => 'title' in r;
    const m = S.add('meals', { title: '甲' }); S.add('meal_items', { meal_id: m.id, item_name: '甲', servings: 1 }); await S.flush(); assert.deepEqual([S.status().pending, S.status().stuck], [2, 1]);
    let tries = 0; W.refuse = r => { tries++; return 'title' in r; }; await S.flush(); assert.equal(tries, 0); await S.flush({ retry: true }); assert.ok(tries > 0); assert.deepEqual([S.status().pending, S.status().stuck], [2, 1], '仍被拒就再標起來');
    W.refuse = null; const X = how === '重新開頁' ? W.open() : S; await X.flush(how === '現在送' ? { retry: true } : undefined);
    assert.deepEqual([W.rows.meals.length, W.rows.meal_items.length, X.status().pending], [1, 1, 0], how); assert.equal(W.rows.meals[0].id, m.id);
  }
});
test('正在送的時候按「現在送」：這一輪送完會接著重試被拒的', async () => {
  const W = world(), S = W.open(); W.refuse = r => r.amount_ml === 100; S.add('water_logs', { amount_ml: 100 }); await S.flush(); W.refuse = null;
  let go; W.gate = new Promise(r => { go = r; }); S.add('water_logs', { amount_ml: 200 }); const p = S.flush(); await wait(90); S.flush({ retry: true }); go(); await p; assert.deepEqual(W.rows.water_logs.map(r => r.amount_ml), [200, 100]);
});
test('別的分頁替我送過、回應遺失：輪到我時不會再寫一次（有鎖、沒有鎖都試）', async () => {
  for (const real of [true, false]) {
    let tail = Promise.resolve(); const locks = real ? { request: (n, f) => { const p = tail.then(f); tail = p.catch(() => {}); return p; } } : null;
    const W = world(), A = W.open({ locks }), B = W.open({ locks }); let go, lost = 0; W.gate = new Promise(r => { go = r; }); W.lose = L => L.some(r => r.amount_ml === 200) && !lost++;
    B.add('water_logs', { amount_ml: 100 }); const p = B.flush(); await wait(90); const id = A.add('water_logs', { amount_ml: 200 }).id; await wait(10); go(); await p; await A.flush(); await B.flush(); await A.flush();
    assert.equal(lost, real ? 1 : lost); assert.equal(W.rows.water_logs.filter(r => r.id === id).length, 1, real ? '有鎖' : '沒有鎖'); assert.equal(A.status().pending, 0);
  }
});
test('找不到分頁：標起來並用白話說明，別張表照送；分頁補好後再試就送出', async () => {
  const W = world(), S = W.open(); W.noTab = 'naps'; S.add('naps', { planned_min: 25 }); S.add('water_logs', { amount_ml: 100 }); await S.flush();
  assert.equal(W.rows.water_logs.length, 1); assert.deepEqual([S.status().pending, S.status().stuck], [1, 1]); assert.match(S.status().items[0].why, /找不到分頁/); W.noTab = ''; await S.flush({ retry: true }); assert.equal(W.rows.naps.length, 1);
});
test('裝置存不下：照樣送，狀況會說', async () => { const st = memory(); st.setItem = () => { throw new Error('滿了'); }; const W = world({ storage: st }); W.on = false; const S = W.open(); S.add('water_logs', { amount_ml: 100 }); assert.equal(S.status().volatile, true); W.on = true; await S.flush(); assert.equal(W.rows.water_logs.length, 1); });
test('品項的日期照所屬餐點；餐點作廢，品項跟著不見', async () => {
  const W = world(); W.rows.meals.push(row('m1', { title: '甲', occurred_at: '2026-03-10T23:55:00+08:00', local_date: '2026-03-10' }), row('m2', { title: '乙' }), row('v', { op: 'void', corrects_id: 'm2' })); W.rows.meal_items.push(row('i1', { meal_id: 'm1', item_name: '甲' }), row('i2', { meal_id: 'm2', item_name: '乙' }));
  const S = W.open(); assert.deepEqual((await S.read('meal_items')).meal_items.map(r => [r.id, r.local_date]), [['i1', '2026-03-10']]); assert.equal((await S.read('meal_items', { from: '2026-03-11' })).meal_items.length, 0);
});
test('讀不到新的就給上次的，並標明是舊的；從來沒讀過才丟錯', async () => { const W = world(); W.rows.water_logs.push(row('a', { amount_ml: 100 })); const S = W.open(); await S.read('water_logs'); W.mode = 'off'; const r = await S.read('water_logs', { fresh: true }); assert.deepEqual([r.stale, r.water_logs.length], [true, 1]); await assert.rejects(S.read('naps')); });
test('契約多加一張表就能用，不必改讀寫模組：檢查、補送順序、日期跟著掛的那一筆', async () => {
  TABLES.trial = { label: '試加', kind: 'event', prefix: 'trial', parent: 'meal_id', follow: 'meals', cols: { meal_id: { type: 't', req: true }, file_id: { type: 't', req: true } } };
  try {
    const W = world(); W.on = false; const S = W.open(), m = S.add('meals', { title: '甲', occurred_at: at('08:30') }), p = S.add('trial', { meal_id: m.id, file_id: 'f1' }); assert.match(p.id, /^trial_20260311_083000_/); assert.throws(() => S.add('trial', { meal_id: m.id }), /沒有填/);
    W.on = true; await S.flush(); assert.deepEqual(W.log.filter(x => /append/.test(x)), ['append meals 1', 'append trial 1']); S.correct('meals', m.id, { void: true }); assert.equal((await S.read('trial')).trial.length, 0);
  } finally { delete TABLES.trial; }
});

// ---------- 兩個分頁：同一編號只送一次 ----------
/** 同一台的兩個分頁：待送清單是同一份，但剛存的那一筆要過一下另一邊才看得到（瀏覽器就是這樣）；鎖是共用的，一次只有一個在送 */
function twoTabs(W) {
  const all = new Map(), tab = () => { const hid = new Set(), keys = () => [...all.keys()].filter(k => !hid.has(k)); return { hid, get length() { return keys().length; }, key: i => keys()[i] ?? null, getItem: k => (hid.has(k) ? null : all.get(k) ?? null), setItem: (k, v) => { if (!all.has(k)) tabs.forEach(t => { if (t.hid !== hid) t.hid.add(k); }); all.set(k, String(v)); }, removeItem: k => { all.delete(k); } }; }, tabs = [];
  tabs.push(tab(), tab()); let last = Promise.resolve(); const locks = { request: (n, fn) => { const p = last.then(fn); last = p.catch(() => {}); return p; } };
  return { a: W.open({ storage: tabs[0], locks }), b: W.open({ storage: tabs[1], locks }), sync: () => tabs.forEach(t => t.hid.clear()) };
}
const wrow = (n = '00') => ({ id: 'watch_20260311_sync_' + n, op: 'create', corrects_id: '', occurred_at: at('07:12'), local_date: '2026-03-11', sleep_min: 400 });
const both = async (o = {}) => { const W = world(); W.on = false; Object.assign(W, o); const T = twoTabs(W); assert.equal(T.a.watchAdd(wrow()), true); assert.equal(T.b.watchAdd(wrow()), true, '另一個分頁剛存的還看不到'); await wait(5); T.sync(); W.on = true; return { W, ...T }; };
test('兩個分頁各自算出同一編號：同一批裡只送一列，兩邊的待送都清掉', async () => {
  const { W, a, b } = await both(); await Promise.all([a.flush(), b.flush()]); assert.deepEqual(W.rows.watch_daily.map(r => r.id), ['watch_20260311_sync_00']); assert.deepEqual([a.status().pending, b.status().pending], [0, 0]);
});
test('同編號兩筆、回應遺失：都先留著，再送時認得已經寫進去，還是一列', async () => {
  const { W, a } = await both({ mode: 'lost' }); await a.flush(); assert.equal(W.rows.watch_daily.length, 1); assert.equal(a.status().pending, 2); W.mode = ''; await a.flush(); assert.equal(W.rows.watch_daily.length, 1); assert.equal(a.status().pending, 0);
});
test('同編號兩筆、整批被拒改成一筆一筆送：也只有一列，別筆照送', async () => {
  const { W, a } = await both(); W.on = false; a.watchAdd({ ...wrow('01'), sleep_min: 77 }); W.refuse = r => r.sleep_min === 77; await wait(5); W.on = true; await a.flush(); assert.deepEqual(W.rows.watch_daily.map(r => r.id), ['watch_20260311_sync_00']); assert.deepEqual([a.status().pending, a.status().stuck], [1, 1]);
});
test('同編號的第二筆落在下一批、試算表的編號還沒更新：靠這邊送成功的紀錄擋掉', async () => {
  const W = world(), T = twoTabs(W), old = W.backend.ids; W.on = false; T.a.watchAdd(wrow()); W.t += 1; T.a.add('water_logs', { amount_ml: 100 }); W.t += 1; T.b.watchAdd(wrow()); await wait(5); T.sync(); W.backend.ids = async t => { await old(t); return new Set(); }; W.on = true; await T.a.flush(); assert.equal(W.rows.watch_daily.length, 1); assert.equal(W.rows.water_logs.length, 1); assert.equal(T.a.status().pending, 0);
});
test('送出逾時（不知道寫進去沒有）：隔一分鐘才自動再送，中間新記的也一起等；按「現在送」不用等', async () => {
  const W = world(), S = W.open(), real = W.backend.append, late = () => { throw Object.assign(new Error('逾時'), { name: 'AbortError' }); }; let n = 0; W.backend.append = async () => { n++; late(); };
  S.add('water_logs', { amount_ml: 100 }); await S.flush(); assert.equal(n, 1); S.add('water_logs', { amount_ml: 200 }); await wait(5); W.t += 30_000; await S.flush(); assert.equal(n, 1); assert.equal(S.status().state, 'net');
  await S.flush({ retry: true }); assert.equal(n, 2); W.backend.append = real; W.t += 121_000; await S.flush(); assert.deepEqual(W.rows.water_logs.map(r => r.amount_ml), [100, 200]); assert.equal(S.status().pending, 0);
});
