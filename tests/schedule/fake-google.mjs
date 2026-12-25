// 假的 Google：登入元件、設定試算表、會議試算表、日曆。只活在測試的記憶體裡，不會連到真的 Google。
import { RAW, events, meetingSheet } from './fixtures.mjs';

const toValues = rows => { const h = [...new Set(rows.flatMap(o => Object.keys(o)))]; return [h, ...rows.map(o => h.map(k => o[k] ?? ''))]; };
const metaValues = m => [['key', 'value'], ...Object.entries(m)];

const GIS = `window.google={accounts:{oauth2:{
 initTokenClient:function(c){return {requestAccessToken:function(){Promise.resolve().then(function(){c.callback({access_token:'fake',expires_in:36000,scope:c.scope})})}}},
 hasGrantedAllScopes:function(){return true}, revoke:function(t,cb){cb&&cb()}}}};`;

export function makeFake({ failWrites = false } = {}) {
  const db = events(), sheets = meetingSheet(), writes = [], unknown = [];
  let n = 0;
  const f = { db, writes, unknown, failWrites };
  const json = (status, body) => ({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  const timeOf = (e, k) => Date.parse(e[k].dateTime || e[k].date + 'T00:00:00+08:00');

  f.handle = (method, url, body) => {
    const u = new URL(url), p = decodeURIComponent(u.pathname);
    if (method === 'OPTIONS') return { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: '' };
    if (u.host === 'accounts.google.com') return { status: 200, contentType: 'text/javascript', body: GIS };
    if (u.host === 'fonts.googleapis.com') return { status: 200, contentType: 'text/css', body: '' };
    if (u.host === 'sheets.googleapis.com') {
      if (p.endsWith('/values:batchGet')) return json(200, { valueRanges: u.searchParams.getAll('ranges').map(x => { const t = x.replace(/^'|'$/g, ''); return { values: t === 'meta' ? metaValues(RAW.meta) : toValues(RAW[t]) }; }) });
      const m = p.match(/\/values\/'([^']+)'/); if (m && sheets[m[1]]) return json(200, { range: m[1], values: sheets[m[1]] });
    }
    const m = p.match(/^\/calendar\/v3\/calendars\/(.+?)\/events(?:\/([^/]+))?$/);
    if (u.host === 'www.googleapis.com' && m) {
      const cal = m[1], id = m[2], list = db[cal] || (db[cal] = []), at = list.findIndex(e => e.id === id);
      if (method === 'GET' && !id) {
        const a = Date.parse(u.searchParams.get('timeMin') || '1970-01-01'), b = Date.parse(u.searchParams.get('timeMax') || '2100-01-01'), q = u.searchParams.get('q');
        const items = list.filter(e => timeOf(e, 'end') > a && timeOf(e, 'start') < b && (!q || (e.summary + (e.description || '')).includes(q))).sort((x, y) => timeOf(x, 'start') - timeOf(y, 'start') || (x.id < y.id ? -1 : 1));
        return json(200, { items });
      }
      if (method === 'GET') return at < 0 ? json(404, { error: { message: 'Not Found' } }) : json(200, list[at]);
      if (f.failWrites) return json(403, { error: { message: 'forbidden' } });
      if (method === 'PUT') { if (at < 0) return json(404, { error: { message: 'Not Found' } }); const e = { ...body, id, etag: '"' + (++n + 1) + '"' }; list[at] = e; writes.push({ op: 'update', cal, id, body }); return json(200, e); }
      if (method === 'POST') { const e = { status: 'confirmed', organizer: { self: true }, ...body, id: 'new' + (++n), etag: '"1"' }; list.push(e); writes.push({ op: 'create', cal, id: e.id, body }); return json(200, e); }
      if (method === 'DELETE') { if (at >= 0) list.splice(at, 1); writes.push({ op: 'delete', cal, id }); return { status: 204, headers: { 'access-control-allow-origin': '*' }, body: '' }; }
    }
    unknown.push(method + ' ' + url);
    return json(500, { error: { message: 'fake 不認得這個請求' } });
  };
  return f;
}
