// Google API 轉接層：把 Calendar v3 REST 與 Sheets v4 values.get 包成 Claude 版連接器的介面
// callTool(server, tool, input) → { payload }，讓頁面核心邏輯照舊呼叫、不必改寫。
// 只用兩個範圍：calendar.events（讀寫事件）與 spreadsheets.readonly（讀設定與會議筆記試算表）。
// 權杖由 shared/auth.js 管，只在記憶體；這裡不碰 storage。

export const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const CAL = 'https://www.googleapis.com/calendar/v3';
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';

/** REST 錯誤 → 連接器風格的 {code, message, retryable}，頁面的 isRate()、fix()、errText() 照舊可用。 */
export function toConnectorError(e) {
  if (e && e.code && !e.status && e.name !== 'AuthError') return e;
  if (e && e.name === 'AuthError') {
    const code = e.type === 'not_signed_in' ? 'not_signed_in' : 'needs_reauth';
    return { code, message: e.message, retryable: false };
  }
  const st = e && e.status, msg = (e && e.message) || String(e);
  if (st === 401) return { code: 'needs_reauth', message: '登入已失效（401）', retryable: false };
  if (st === 429 || (st === 403 && /rate ?limit|quota|usageLimits/i.test(msg))) return { code: 'rate_limited', message: msg + '（' + st + '）', retryable: true };
  if (st === 403) return { code: 'not_granted', message: msg + '（403：權限不足，或日曆沒分享給這個帳號）', retryable: false };
  if (st === 404 || st === 410) return { code: 'not_found', message: msg + '（' + st + '）', retryable: false };
  if (st === 409 || st === 412) return { code: 'stale', message: '日曆上的這筆已被別處改過，請按「重新讀取」（' + st + '）', retryable: false };
  if (st >= 500) return { code: 'server_error', message: msg + '（' + st + '）', retryable: true };
  if (st === 400) return { code: 'bad_request', message: msg + '（400）', retryable: false };
  if (e instanceof TypeError) return { code: 'network', message: '網路連不上 Google（' + msg + '）', retryable: true };
  return { code: 'unknown', message: msg, retryable: false };
}

/** REST 事件 → 連接器事件形狀：保留 REST 原欄位，另補 availability、useDefaultReminders、overrideReminders。 */
export function shapeEvent(ev) {
  if (!ev || typeof ev !== 'object') return ev;
  const o = Object.assign({}, ev);
  o.availability = ev.transparency === 'transparent' ? 'AVAILABILITY_FREE' : 'AVAILABILITY_BUSY';
  if (ev.reminders) {
    o.useDefaultReminders = !!ev.reminders.useDefault;
    if (ev.reminders.overrides && ev.reminders.overrides.length) o.overrideReminders = ev.reminders.overrides.map(r => ({ method: r.method, minutes: r.minutes }));
  }
  return o;
}

const dayOf = s => String(s || '').slice(0, 10);

/** 連接器的 start/end 寫法（startTime/endTime/timeZone/allDay）→ REST 的 start/end 物件。 */
export function timeFields(inp, tz) {
  if (!inp.startTime && !inp.endTime) return null;
  // 全天：連接器用 allDay:true 與 UTC 零點 'YYYY-MM-DDT00:00:00Z'；REST 用 date，end 為不含的隔天
  if (inp.allDay === true) return { start: { date: dayOf(inp.startTime), dateTime: null, timeZone: null }, end: { date: dayOf(inp.endTime), dateTime: null, timeZone: null } };
  return { start: { dateTime: inp.startTime, timeZone: inp.timeZone || tz, date: null }, end: { dateTime: inp.endTime, timeZone: inp.timeZone || tz, date: null } };
}

/** 連接器的提醒寫法 → REST reminders；沒指定回 undefined（不動）。 */
export function reminderFields(inp) {
  if (inp.overrideReminders) return { useDefault: false, overrides: inp.overrideReminders.map(r => ({ method: r.method || 'popup', minutes: +r.minutes })) };
  if (inp.useDefaultReminders === true) return { useDefault: true };
  if (inp.useDefaultReminders === false) return { useDefault: false, overrides: [] };
  return undefined;
}

/** 依 Claude 版 buildUpdate 的輸入改一筆事件資源（整筆 PUT 用）；回傳新物件，不改原物件。 */
export function applyUpdate(fresh, inp, tz) {
  const ev = JSON.parse(JSON.stringify(fresh));
  if (inp.summary != null) ev.summary = inp.summary;
  if (inp.description != null) ev.description = inp.description;
  if (inp.colorId != null) { if (String(inp.colorId) === '0' || inp.colorId === '') delete ev.colorId; else ev.colorId = String(inp.colorId); }
  const tf = timeFields(inp, tz);
  if (tf) {
    const clean = x => { const o = {}; Object.keys(x).forEach(k => { if (x[k] != null) o[k] = x[k]; }); return o; };
    ev.start = clean(tf.start); ev.end = clean(tf.end);
  }
  const rm = reminderFields(inp);
  if (rm) ev.reminders = rm.useDefault ? { useDefault: true } : { useDefault: false, overrides: rm.overrides };
  if (inp.availability) ev.transparency = inp.availability === 'AVAILABILITY_FREE' ? 'transparent' : 'opaque';
  return ev;
}

/** create_event 的輸入 → REST 事件資源。 */
export function createBody(inp, tz) {
  const ev = { summary: inp.summary || '', description: inp.description || '' };
  const tf = timeFields(inp, tz);
  if (tf) {
    const clean = x => { const o = {}; Object.keys(x).forEach(k => { if (x[k] != null) o[k] = x[k]; }); return o; };
    ev.start = clean(tf.start); ev.end = clean(tf.end);
  }
  const rm = reminderFields(inp);
  if (rm) ev.reminders = rm;
  if (inp.availability) ev.transparency = inp.availability === 'AVAILABILITY_FREE' ? 'transparent' : 'opaque';
  if (inp.colorId != null && String(inp.colorId) !== '0') ev.colorId = String(inp.colorId);
  return ev;
}

/**
 * @param {{googleFetch:Function, tz?:string, onAuthLost?:Function}} deps googleFetch(url, scopes, init) 來自 shared/auth.js
 */
export function makeGapi(deps) {
  const tz = deps.tz || 'Asia/Taipei';
  const gf = deps.googleFetch;
  const fresh = new Map(); // get_event 剛讀到的原始資源（含 etag），30 秒內給緊接的 update_event 用，省一次讀取
  const enc = encodeURIComponent;
  const sendNone = inp => (inp.notificationLevel === 'NONE' || inp.notificationLevel == null) ? 'none' : 'all';

  async function call(url, scopes, init) {
    try { return await gf(url, scopes, init); }
    catch (e) {
      const ce = toConnectorError(e);
      if (ce.code === 'needs_reauth' && deps.onAuthLost) { try { deps.onAuthLost(ce); } catch (_) { /* 只是提示 */ } }
      throw ce;
    }
  }
  const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const cal = {
    async list_events(inp) {
      const q = new URLSearchParams({ singleEvents: 'true', maxResults: String(Math.min(2500, inp.pageSize || 250)), timeZone: inp.timeZone || tz });
      if (inp.startTime) q.set('timeMin', inp.startTime);
      if (inp.endTime) q.set('timeMax', inp.endTime);
      if (inp.orderBy === 'startTime') q.set('orderBy', 'startTime');
      if (inp.pageToken) q.set('pageToken', inp.pageToken);
      if (inp.fullText) q.set('q', inp.fullText);
      const r = await call(`${CAL}/calendars/${enc(inp.calendarId)}/events?${q}`, [CAL_SCOPE]);
      return { events: (r.items || []).map(shapeEvent), nextPageToken: r.nextPageToken || null };
    },
    async get_event(inp) {
      const r = await call(`${CAL}/calendars/${enc(inp.calendarId)}/events/${enc(inp.eventId)}?timeZone=${enc(tz)}`, [CAL_SCOPE]);
      fresh.set(inp.calendarId + '|' + inp.eventId, { at: Date.now(), ev: r });
      return shapeEvent(r);
    },
    async update_event(inp) {
      // 連接器的 update 是部分更新；這裡讀最新一筆（剛 get 過就沿用），照輸入改好後整筆 PUT，並帶 If-Match 防止蓋掉別處的修改；
      // supportsAttachments、conferenceDataVersion 讓原有的附件與會議連結照原樣留著
      const k = inp.calendarId + '|' + inp.eventId, c = fresh.get(k);
      let base = c && Date.now() - c.at < 30000 ? c.ev : null;
      if (!base) base = await call(`${CAL}/calendars/${enc(inp.calendarId)}/events/${enc(inp.eventId)}?timeZone=${enc(tz)}`, [CAL_SCOPE]);
      fresh.delete(k);
      const body = applyUpdate(base, inp, tz);
      const headers = { 'Content-Type': 'application/json' };
      if (base.etag) headers['If-Match'] = base.etag;
      const r = await call(`${CAL}/calendars/${enc(inp.calendarId)}/events/${enc(inp.eventId)}?sendUpdates=${sendNone(inp)}&supportsAttachments=true&conferenceDataVersion=1`, [CAL_SCOPE], { method: 'PUT', headers, body: JSON.stringify(body) });
      return shapeEvent(r);
    },
    async create_event(inp) {
      const r = await call(`${CAL}/calendars/${enc(inp.calendarId)}/events?sendUpdates=${sendNone(inp)}`, [CAL_SCOPE], json(createBody(inp, tz)));
      return shapeEvent(r);
    },
    async delete_event(inp) {
      await call(`${CAL}/calendars/${enc(inp.calendarId)}/events/${enc(inp.eventId)}?sendUpdates=${sendNone(inp)}`, [CAL_SCOPE], { method: 'DELETE' });
      fresh.delete(inp.calendarId + '|' + inp.eventId);
      return {};
    },
  };
  const sheets = {
    async get_values(inp) {
      const r = await call(`${SHEETS}/${enc(inp.spreadsheetId)}/values/${enc(inp.range)}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`, [SHEETS_SCOPE]);
      return { values: r.values || [], range: r.range };
    },
  };
  return {
    async callTool(server, tool, input) {
      const box = server === 'Google Calendar' ? cal : server === 'Google Sheets' ? sheets : null;
      const fn = box && box[tool];
      if (!fn) throw { code: 'bad_op', message: '轉接層沒有這個工具：' + server + ' ' + tool };
      return { payload: await fn(input || {}) };
    },
  };
}
