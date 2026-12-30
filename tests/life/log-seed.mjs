// 首頁與日常紀錄的測試共用：一份編的清單與設定，時鐘停在 2026-03-11 10:05。
import { rawRow, makeFakeLife } from './fake-sheets.mjs';
const T0 = '2026-02-01T09:00:00+08:00', on = { is_active: true, confirm_status: 'pending' };
const set = (key, type, unit, vals) => [].concat(vals).map((v, i) => rawRow('settings', `set_${key}_${i}`, T0, { setting_key: key, option_code: Array.isArray(vals) ? (Array.isArray(v) ? v[0] : 'k' + i) : '', value_type: type, setting_value: String(Array.isArray(v) ? v[1] : v), unit, sort_order: i, ...on }, { source: 'claude' }));
export const settings = () => [...set('source.option', 'text', '', [['life_page', '生活節奏頁'], ['muse', 'Muse'], ['claude', 'Claude']]), ...set('water.amount_ml', 'integer', 'ml', [150, 330]), ...set('water.custom_enabled', 'boolean', '', true),
  ...set('body.part', 'text', '', [['p1', '手腕'], ['p2', '小腿']]), ...set('body.feeling', 'text', '', [['f1', '緊緊的'], ['f2', '悶悶的']]), ...set('body.part_spot', 'text', '', [['p1', 'wrist'], ['p2', 'calf']]), ...set('body.intensity_min', 'integer', '', 0), ...set('body.intensity_max', 'integer', '', 10),
  ...set('stretch.action', 'text', '', [['a1', '踮腳尖'], ['a2', '轉手腕']]), ...set('stretch.action_sec', 'integer', 's', [['a1', 4], ['a2', 6]]), ...set('stretch.action_motion', 'text', '', [['a1', 'calf_raise'], ['a2', 'wrist_circle']]), ...set('nap.length_min', 'integer', 'min', [10, 25])];
export const supp = () => ({
  supplements: [rawRow('supplements', 'supp_1', T0, { supplement_code: 's1', supplement_name: '保健品甲', category: 'supplement', units_per_box: 60, low_stock_count: 5, sort_order: 1, note: '原本的備註', ...on }, { source: 'claude' }), rawRow('supplements', 'supp_2', T0, { supplement_code: 's2', supplement_name: '保健品乙', stock_count: 20, stock_counted_at: '2026-03-10T07:00:00+08:00', sort_order: 2, ...on }, { source: 'claude' })],
  supplement_schedule: [['s1_t1', 's1', '08:10', 1], ['s1_t2', 's1', '21:15', 1], ['s2_t1', 's2', '12:40', 2]].map((x, i) => rawRow('supplement_schedule', 'sch_' + i, T0, { schedule_code: x[0], supplement_code: x[1], dose_time: x[2], dose_count: x[3], sort_order: i, ...on }, { source: 'claude' })),
});
export const world = (more = {}) => makeFakeLife({ seed: { settings: settings(), ...supp(), ...more } });
/** 每個情境各開一個新的假 Google */
export const fresh = (more, o = {}) => ({ ...o, get fake() { return world(typeof more === 'function' ? more() : more); } });
/** 最後一列，只看這幾欄 */
export const last = (t, table, cols, n = 1) => { const L = t.fake.rows(table).slice(-n).map(r => cols.map(c => r[c])); return n === 1 ? L[0] : L; };
export { rawRow };
