// 把設定試算表各分頁的列（rowsToObjects 的結果）整理成行程管理器要用的 SETTINGS 物件。
// 純函式、不碰畫面與網路，可在 node 測試。缺鍵一律丟出 SettingsError，列出缺哪些，不默默用預設值。
// 程式碼不含任何個人資料：日曆、人名、專案、網址、作息與關鍵字全部來自擁有者私人的設定試算表。

export class SettingsMapError extends Error {
  constructor(problems) { super('設定試算表缺少或寫錯：' + problems.join('；')); this.name = 'SettingsMapError'; this.problems = problems; }
}

// 7 天畫面用的六本日曆，順序就是頁面的日曆順序（第 0 本＝公司日曆、第 1 本＝個人日曆，程式依此取用）
export const CAL_ROLES = ['ctx', 'personal', 'kid', 'ndess', 'company', 'family'];
export const ALL_ROLES = [...CAL_ROLES, 'archive'];
export const TABS = ['calendars', 'people', 'routine', 'keywords', 'projects', 'urls', 'templates'];

const toBool = v => /^(true|yes|y|1|是|v|✓)$/i.test(String(v ?? '').trim());
const split = v => String(v ?? '').split(/[、,，]/).map(s => s.trim()).filter(Boolean);

/** 'HH:MM' → 分鐘；空白回 null；格式不對回 NaN。 */
export function toMin(s) {
  const t = String(s ?? '').trim();
  if (!t) return null;
  const m = t.match(/^(\d{1,2})[:：](\d{2})$/);
  return m ? (+m[1]) * 60 + (+m[2]) : NaN;
}

/**
 * @param {object} raw { meta:{key:value}, calendars:[...], people:[...], routine:[...], keywords:[...], projects:[...], urls:[...], templates:[...] }
 */
export function buildSettings(raw) {
  const P = [];
  const need = (cond, msg) => { if (!cond) P.push(msg); return cond; };
  const meta = raw.meta || {};
  const out = { schemaVersion: Number(meta.schema_version), owner: meta.owner_name || '', tz: meta.timezone || 'Asia/Taipei' };
  need(out.owner, 'meta 分頁沒有 owner_name');
  need(out.tz === 'Asia/Taipei', 'meta 分頁 timezone 目前只支援 Asia/Taipei');

  // ---- calendars ----
  const cal = {};
  (raw.calendars || []).forEach(r => {
    if (!r.role) return;
    if (cal[r.role]) { P.push(`calendars 分頁 role「${r.role}」重複`); return; }
    cal[r.role] = { role: r.role, id: r.calendar_id, name: r.label, g: r.color_group || 'gh', ro: toBool(r.read_only), roWhy: r.ro_why || '', authuser: r.authuser || '' };
  });
  ALL_ROLES.forEach(k => { need(cal[k] && cal[k].id, `calendars 分頁缺 role「${k}」或 calendar_id`); need(!cal[k] || cal[k].name, `calendars 分頁 role「${k}」沒有 label`); });
  out.cal = cal;
  out.cals = CAL_ROLES.filter(k => cal[k]).map(k => { const c = cal[k], o = { id: c.id, name: c.name, role: k, g: c.g, authuser: c.authuser }; if (c.ro) { o.ro = true; o.roWhy = c.roWhy; } return o; });

  // ---- people ----
  const ppl = raw.people || [];
  const one = key => ppl.filter(r => r.key === key)[0];
  out.peers = ppl.filter(r => r.key === 'peer').map(r => ({ n: r.name, a: split(r.aliases).length ? split(r.aliases) : [r.name], r: r.role || '' }));
  const ns = one('nueip_self_name'); need(ns && ns.name, 'people 分頁缺 nueip_self_name'); out.nueipSelf = ns ? ns.name : '';
  const se = one('self_email'); need(se && se.name, 'people 分頁缺 self_email'); out.selfEmail = se ? se.name : '';
  const wf = one('wife'); need(wf && wf.name && wf.role, 'people 分頁缺 wife（name、role）');
  out.wife = wf ? { name: wf.name, aliases: split(wf.aliases).length ? split(wf.aliases) : [wf.name], label: wf.role, channel: wf.channel || '' } : { aliases: [] };
  const kd = one('kid'); need(kd && kd.name, 'people 分頁缺 kid');
  out.kid = kd ? { name: kd.name, aliases: split(kd.aliases).length ? split(kd.aliases) : [kd.name], label: kd.role || '' } : { aliases: [] };
  const ag = one('admin_group'); need(ag && ag.name, 'people 分頁缺 admin_group');
  out.adminGroup = ag ? { name: ag.name, channel: ag.channel || '' } : {};
  const lc = one('leave_counterpart'); out.leaveChannel = lc ? (lc.channel || '') : '';
  need(out.leaveChannel, 'people 分頁缺 leave_counterpart 的 channel');

  // ---- routine（一律換成分鐘）----
  const rtRow = {};
  (raw.routine || []).forEach(r => { if (r.key) rtRow[r.key] = r; });
  const t = (key, col) => {
    const r = rtRow[key];
    if (!need(r, `routine 分頁缺 ${key}`)) return 0;
    const v = toMin(r[col]);
    need(v != null && !isNaN(v), `routine 分頁 ${key} 的 ${col} 不是 HH:MM`);
    return v || 0;
  };
  const wd = key => { const r = rtRow[key]; const v = r ? String(r.weekday).trim() : ''; need(/^[0-6]$/.test(v), `routine 分頁 ${key} 的 weekday 要是 0–6`); return +v; };
  const rt = {};
  rt.wsDef = t('work_start_default', 'start');
  rt.wsAlt = t('work_start_alt', 'start');
  rt.am = [t('work_am', 'start'), t('work_am', 'end')];
  rt.pm = [t('work_pm', 'start'), t('work_pm', 'end')];
  rt.dayLen = rt.pm[1] - rt.wsDef; // 上班起點到下班的長度（含午休）；起點改晚時下班照加
  rt.workMin = (rt.am[1] - rt.am[0]) + (rt.pm[1] - rt.pm[0]); // 一天上班分鐘數
  rt.eveWork = t('evening_start_work', 'start');
  rt.lunchMon = [t('lunch_mon', 'start'), t('lunch_mon', 'end')]; rt.lunchMonWd = wd('lunch_mon');
  rt.lunchOther = [t('lunch_other', 'start'), t('lunch_other', 'end')];
  rt.op = { wd: wd('op'), s: t('op', 'start'), e: t('op', 'end') };
  rt.wake = t('wake_default', 'start');
  rt.mornWork = t('morning_cutoff_work', 'end');
  rt.mornRest = t('morning_cutoff_rest', 'end');
  rt.slotWorkMorn = [t('slot_work_morning', 'start'), t('slot_work_morning', 'end')];
  rt.slotWorkEve = [t('slot_work_evening', 'start'), t('slot_work_evening', 'end')];
  rt.slotRestAm = [t('slot_rest_am', 'start'), t('slot_rest_am', 'end')];
  rt.slotRestPm = [t('slot_rest_pm', 'start'), t('slot_rest_pm', 'end')];
  rt.slotRestEve = [t('slot_rest_evening', 'start'), t('slot_rest_evening', 'end')];
  rt.sleepDef = t('sleep_default', 'start');
  rt.sleepTue = t('sleep_tue', 'start'); rt.sleepTueWd = wd('sleep_tue');
  rt.sleepSat = t('sleep_sat', 'start'); rt.sleepSatWd = wd('sleep_sat');
  const sb = rtRow.sleep_buffer, sbm = sb && String(sb.note || '').match(/(\d+)\s*分/);
  need(sbm, 'routine 分頁 sleep_buffer 的 note 要寫「N 分」'); rt.sleepBuf = sbm ? +sbm[1] : 60;
  rt.church = [t('church', 'start'), t('church', 'end')]; rt.churchWd = wd('church');
  rt.churchNote = rtRow.church ? rtRow.church.note || '' : '';
  rt.churchLabel = rtRow.church_label ? String(rtRow.church_label.note || '').trim() : '';
  need(rt.churchLabel, 'routine 分頁 church_label 的 note 要寫標籤');
  rt.alarmWork = [t('alarm_work', 'start'), t('alarm_work', 'end')];
  rt.alarmRest = [t('alarm_rest', 'start'), t('alarm_rest', 'end')];
  rt.uzWakeW = t('usage_wake_work', 'start');
  rt.uzWakeR = t('usage_wake_rest', 'start');
  const ss = rtRow.star_since; rt.starSince = ss ? String(ss.start).trim() : '';
  need(/^\d{4}-\d{2}-\d{2}$/.test(rt.starSince), 'routine 分頁 star_since 的 start 要是 YYYY-MM-DD');
  rt.starDueM = t('star_due_morning', 'start');
  rt.starDueN = t('star_due_night', 'start');
  rt.starSettle = t('star_settle_at', 'start');
  rt.pxAsk = [t('star_ask_window', 'start'), t('star_ask_window', 'end')];
  out.rt = rt;

  // ---- keywords ----
  const kwRows = raw.keywords || [];
  const kw1 = key => { const r = kwRows.filter(x => x.key === key)[0]; need(r && r.pattern, `keywords 分頁缺 ${key}`); return r ? r.pattern : '(?!)'; };
  const kw = {
    wifePrefix: kw1('family_wife_prefix'), joinMark: kw1('family_join_mark'), worship: kw1('worship'),
    noOp: kw1('no_op_title'), noChurch: kw1('no_church_title'), leave: kw1('leave_keywords'),
  };
  kw.leaveRecords = kwRows.filter(r => r.key === 'leave_record').map(r => {
    const days = [...String(r.note || '').matchAll(/週([日一二三四五六])/g)].map(m => '日一二三四五六'.indexOf(m[1]));
    return { key: r.pattern, title: r.target || ('（請假）' + r.pattern), wds: days.length ? days : null };
  });
  need(kw.leaveRecords.length, 'keywords 分頁沒有 leave_record');
  kw.leaveRoutes = kwRows.filter(r => r.key === 'leave_route').map(r => ({ re: r.pattern, use: r.target }));
  const lrd = kwRows.filter(r => r.key === 'leave_route_default')[0];
  need(lrd && lrd.target, 'keywords 分頁缺 leave_route_default'); kw.leaveRouteDefault = lrd ? lrd.target : '';
  Object.entries(kw).forEach(([k, v]) => { if (typeof v === 'string') { try { new RegExp(v); } catch (e) { P.push(`keywords ${k} 不是合法的正規式`); } } });
  kw.leaveRoutes.forEach(r => { try { new RegExp(r.re); } catch (e) { P.push('keywords leave_route 有不合法的正規式'); } });
  out.kw = kw;

  // ---- projects ----
  const ids = {}, use = {};
  (raw.projects || []).forEach(r => { if (!r.name) return; ids[r.name] = r.project_id || ''; split(r.use_for).forEach(u => { use[u] = r.name; }); });
  ['fix', 'usage_review', 'ot_nueip', 'leave_worship', 'leave_family'].forEach(u => need(use[u], `projects 分頁沒有一列的 use_for 含 ${u}`));
  [...kw.leaveRoutes.map(r => r.use), kw.leaveRouteDefault].forEach(u => need(!u || use[u], `keywords 的請假分流指到 projects 沒有的 use_for「${u}」`));
  out.projects = { ids, use };

  // ---- urls ----
  const u = {};
  (raw.urls || []).forEach(r => { if (r.key) u[r.key] = r.url_or_id || ''; });
  out.urls = {
    dashboard: u.url_dashboard || '', meeting: u.url_meeting_page || '', star: u.url_star_room || '',
    self: u.url_self_page || '', specDoc: u.spec_doc_id || '', meetingSpecDoc: u.meeting_spec_doc_id || '', meetingSheet: u.meeting_sheet_id || '',
  };
  ['specDoc', 'meetingSpecDoc', 'meetingSheet', 'star', 'meeting'].forEach(k => need(out.urls[k], `urls 分頁缺 ${k}`));

  // ---- templates ----
  const tp = {};
  (raw.templates || []).forEach(r => { if (r.key) tp[r.key] = r.text || ''; });
  ['star_template_morning', 'star_template_night', 'star_reminder_text', 'family_meeting_titles'].forEach(k => need(tp[k], `templates 分頁缺 ${k}`));
  const fam = String(tp.family_meeting_titles || '').split('／').map(s => s.replace(/[：:].*$/, '').trim());
  need(fam.length === 3 && fam.every(Boolean), 'templates family_meeting_titles 要用「／」分三段（大人／全家／父子）');
  out.tpl = { starM: tp.star_template_morning || '', starN: tp.star_template_night || '', starReminder: tp.star_reminder_text || '', famTitles: { adult: fam[0], all: fam[1], kid: fam[2] } };

  if (P.length) throw new SettingsMapError(P);
  return out;
}
