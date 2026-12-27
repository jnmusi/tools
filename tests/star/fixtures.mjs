// 星星冒險規則測試用的設定（全部是假的步驟名稱與數字）
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const root = new URL('../../star/', import.meta.url), at = f => fileURLToPath(new URL(f, root));
export const E = createRequire(import.meta.url)(at('engine.js'));
export const SM = await import('data:text/javascript;base64,' + fs.readFileSync(at('settings-map.js')).toString('base64'));
// D0 舊、D1 起換新（週一）；早上離家扣星也開著
export const D0 = '2030-01-06', D1 = '2030-01-07', D2 = '2030-01-08';
const META = { schema_version: '1', timezone: 'Asia/Taipei', kid_name: '小朋友', kid_calendar_id: 'c', kid_calendar_label: 'c', holiday_calendar_id: 'h', spec_doc_id: 's', url_dashboard: 'https://a.test', url_schedule: 'https://b.test', url_self: 'https://c.test', report_project: 'p',
  since: '2029-01-01', effective_date: '2029-01-01', new_ledger_start: '2029-01-01', first_settle: '2029-01-06', flow_time_since: '2029-01-01', old_wed_new: '2029-01-01',
  due_m: '9:00', due_n: '21:00', settle_at: '11:00', open_m: '5:00', open_n: '17:00', old_line3: '6:00', old_line2: '6:20', old_wed_line3: '6:00', old_wed_line2: '6:20',
  old_ledger_carry: '0', star_full: '3', untimed_star: '3', early_star: '3', over_tolerance_min: '0', screen_per_week: '1', max_items_per_settle: '3', shelf_per_tier: '3', old_target_home: '90', old_target_out: '45', old_over2: '15', old_slot_full: '3', tablet_poll_sec: '2',
  kid_pause_max_min: '4', kid_pause_per_step: '1', leave_m: '8:00', leave_cap_m: '2', leave_cap_from: '2029-01-01' };
export const BAND = { over_band_from: D1, over_band_ratio: '0.3', over_band_min: '2', over_band_max: '6' };
let no = 0; export const step = (slot, name, kind, o = {}) => ({ mode: 'new', slot, order: String(++no), name, kind, ...(kind === 'timed' ? { ref_min: '10' } : {}), ...o });
const old = () => ['M', 'N'].flatMap(s => [{ mode: 'old', slot: s, order: '1', name: '起', kind: 'anchor' }, { mode: 'old', slot: s, order: '9', name: '終', kind: 'point' }]);
export const wrap = (m, n) => [...old(), step('M', '醒', 'anchor', { order: '0' }), ...m, step('M', '走', 'point', { order: '900' }), step('N', '到', 'anchor', { order: '0' }), ...n, step('N', '睡', 'point', { order: '900' })];
export const raw = (steps, meta = {}, texts = {}) => ({ meta: { ...META, ...meta }, steps, prices: ['home', 'half', 'day'].map((tier, i) => ({ tier, label: tier, price: String(10 * (i + 1)) })), library: [], old_prices: [], situations: [{ slot: 'M', label: 'x' }, { slot: 'N', label: 'x' }],
  texts: Object.entries({ ...Object.fromEntries(SM.TEXT_KEYS.map(k => [k, 'x'])), kid_pause_reasons: '💧甲、🚽乙', ...texts }).map(([key, text]) => ({ key, text })) });
export const build = (m, n, meta, texts) => SM.buildStar(raw(wrap(m, n), meta, texts));
/** 建設定失敗時的問題清單；沒失敗回空陣列 */
export const problems = (m, n, meta) => { try { build(m, n, meta); return []; } catch (e) { if (!e.problems) throw e; return e.problems; } };
const hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
/** 做完一步：from 開始的時:分（分鐘數），min 用了幾分；ms 有給就帶精確毫秒（用了幾毫秒） */
export const did = (k, min, { from = 18 * 60, ms, ...o } = {}) => { const st = { k, rep: 1, s: hm(from), e: hm(from + min), came: 'yes', ...o };
  if (ms != null) { st.sAt = Date.parse('2030-01-07T00:00:00+08:00') + from * 60000; st.eAt = st.sAt + ms; st.e = hm(from + Math.floor(ms / 60000)); } return st; };
export const mark = (k, t) => ({ k, rep: 1, e: t });
