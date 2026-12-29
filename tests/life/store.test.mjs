// 讀寫模組的規則測試：不開瀏覽器，用假的後端。規則出處是規格書第四節。
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStore, effective, TABLES, iso } from '../../life/store.js';

const T0 = Date.parse('2026-03-11T10:05:00+08:00');
const wait = ms => new Promise(r => setTimeout(r, ms));
function memory() { const m = new Map(); return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; }
function world(o = {}) {
  const W = { rows: Object.fromEntries(Object.keys(TABLES).map(t => [t, []])), log: [], mode: '', on: true, t: T0, storage: o.storage || memory() };
  const net = () => { if (W.mode === 'off') throw new TypeError('斷線'); };
  W.backend = {
    read: async ts => { net(); return Object.fromEntries(ts.map(t => [t, structuredClone(W.rows[t])])); },
    ids: async t => { net(); W.log.push('ids ' + t); return new Set(W.rows[t].map(r => r.id)); },
    append: async (t, L) => { net(); if (W.gate) await W.gate; if (L.some(r => W.refuse && W.refuse(r))) throw Object.assign(new Error('不接受'), { status: 400 }); W.rows[t].push(...structuredClone(L)); W.log.push('append ' + t + ' ' + L.length); if (W.mode === 'lost') throw new TypeError('回應沒收到'); },
  };
  W.open = (x = {}) => makeStore({ backend: W.backend, storage: W.storage, space: 't', now: () => W.t, online: () => W.on, locks: null, win: null, ...x });
  return W;
}
const row = (id, o = {}) => ({ id, op: 'create', corrects_id: '', occurred_at: '2026-03-11T09:00:00+08:00', local_date: '2026-03-11', source: 'life_page', written_at: '2026-03-11T09:00:00+08:00', ...o });
const at = hm => `2026-03-11T${hm}:00+08:00`;

test('對外的動作只有新增、讀取、更正，其餘是送出狀況', () => { assert.deepEqual(Object.keys(world().open()).sort(), ['add', 'correct', 'flush', 'onStatus', 'read', 'status']); });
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
test('裝置存不下：照樣送，狀況會說', async () => { const st = memory(); st.setItem = () => { throw new Error('滿了'); }; const W = world({ storage: st }); W.on = false; const S = W.open({ locks: { request: (n, f) => f() } }); S.add('water_logs', { amount_ml: 100 }); assert.equal(S.status().volatile, true); W.on = true; await S.flush(); assert.equal(W.rows.water_logs.length, 1); });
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
