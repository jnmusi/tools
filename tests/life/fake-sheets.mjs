// 假的 Google（生活節奏用）：登入元件、檔案選擇器、設定試算表 meta、「生活數據」。只活在測試的記憶體裡。內容全部是編的。
import { TABLES } from '../../life/store.js';
import { LIFE_SHEET_ID, STAR_SETTINGS_SHEET_ID, WATCH_SHEET_ID } from '../../shared/config.js';

export const EMAIL = 'me@test.example';
const COMMON = ['id', 'op', 'corrects_id', 'occurred_at', 'local_date', 'source', 'written_at'];
const GIS = `window.__gis=window.__gis||{asked:[],block:false,expires:36000};window.google=window.google||{};window.google.accounts={oauth2:{
 initTokenClient:function(c){return {requestAccessToken:function(ov){__gis.asked.push({scope:c.scope,prompt:ov&&ov.prompt,hint:c.login_hint||'',all:c.include_granted_scopes});Promise.resolve().then(function(){if(__gis.block)return c.error_callback({type:'popup_failed_to_open'});c.callback({access_token:'fake',expires_in:__gis.expires,scope:c.scope})})}}},
 hasGrantedAllScopes:function(r){var g=String(r.scope||'').split(' '),s=[].slice.call(arguments,1);return s.length>0&&s.every(function(x){return g.indexOf(x)>=0})}, revoke:function(t,cb){cb&&cb()}}};`;
const PICKER = `window.gapi={load:function(n,o){window.google=window.google||{};var V=function(){},B=function(){this.o={}},ch=function(k){return function(v){this.o[k]=v;return this}};
 V.prototype={setFileIds:function(x){this.ids=x;return this},setMimeTypes:function(){return this},setIncludeFolders:function(){return this},setSelectFolderEnabled:function(){return this},setMode:function(){return this}};
 B.prototype={addView:function(v){this.o.ids=v.ids;return this},enableFeature:function(){return this},setMaxItems:ch('max'),setOAuthToken:ch('token'),setDeveloperKey:ch('key'),setAppId:ch('app'),setOrigin:ch('origin'),setLocale:ch('locale'),setTitle:ch('title'),setCallback:ch('cb'),
  build:function(){var o=this.o;return {setVisible:function(){window.__pick(JSON.stringify({ids:o.ids,key:o.key,app:o.app,title:o.title})).then(function(ok){o.cb(ok?{action:'picked',docs:[{id:o.ids,name:'生活數據',mimeType:'x'}]}:{action:'cancel'})})}}}};
 google.picker={DocsView:V,PickerBuilder:B,ViewId:{DOCS:1},DocsViewMode:{LIST:1},Feature:{MULTISELECT_ENABLED:1,NAV_HIDDEN:2},Response:{ACTION:'action',DOCUMENTS:'docs'},Action:{PICKED:'picked',CANCEL:'cancel'},Document:{ID:'id',NAME:'name',MIME_TYPE:'mimeType'}};o.callback()}};`;

/** 手錶舊表「恢復摘要」：欄名照舊表，數字全部是編的。oldRow('2026-03-11', '7:12', { 身體電量目前: 60 }) */
export const OLD_HEAD = '日期|睡眠分鐘|深睡分鐘|REM 分鐘|睡眠分數|睡眠平均壓力|HRV 昨晚平均|HRV 七日平均|HRV 狀態|靜止心率|靜止心率七日平均|身體電量今日最高|身體電量目前|昨日平均壓力|昨日身體電量充／耗|抓取時間|缺漏|數據級別|亮黃紅燈欄位與數值|缺漏的欄'.split('|');
export const oldRow = (d, t, o = {}) => { const v = { 日期: d, 睡眠分鐘: 400, 深睡分鐘: 70, 'REM 分鐘': 0, 睡眠分數: 80, 睡眠平均壓力: 20, 'HRV 昨晚平均': 44, 'HRV 七日平均': 45, 'HRV 狀態': 'BALANCED', 靜止心率: 57, 靜止心率七日平均: 58, 身體電量今日最高: 90, 身體電量目前: 88, 昨日平均壓力: 25, '昨日身體電量充／耗': '66／61', 抓取時間: d + ' ' + t, 數據級別: '照常', ...o }; return OLD_HEAD.map(k => String(v[k] ?? '')); };
/** 一列原始資料：欄名 → 值；沒給的共同欄位補上 */
export function rawRow(table, id, at, fields = {}, o = {}) {
  return { id, op: 'create', corrects_id: '', occurred_at: at, local_date: at.slice(0, 10), source: 'life_page', written_at: at, ...fields, ...o };
}
export function makeFakeLife({ picked = true, seed = {} } = {}) {
  const heads = {}, rows = {}, f = { picked, pickOk: true, picks: [], calls: [], appends: [], files: new Map(), unknown: [], mode: '', heads, delay: null, old: { picked: true, rows: [OLD_HEAD], asked: [] } };
  // 欄位順序故意和程式裡的不同、最右邊多一欄：讀寫都要照欄名，不能照位置
  for (const [t, d] of Object.entries(TABLES)) { heads[t] = [...COMMON.slice(0, 3), ...Object.keys(d.cols).reverse(), ...COMMON.slice(3), 'later_added']; rows[t] = []; }
  /** 試算表現在的列，轉成物件 */
  f.rows = t => rows[t].map(v => Object.fromEntries(heads[t].map((h, i) => [h, v[i] ?? ''])));
  f.put = (t, r) => rows[t].push(heads[t].map(h => r[h] ?? ''));
  for (const [t, L] of Object.entries(seed)) L.forEach(r => f.put(t, r));
  const cors = { 'access-control-allow-origin': '*' }, json = (status, body) => ({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
  const cut = v => { const a = [...v]; while (a.length && a[a.length - 1] === '') a.pop(); return a; }; // 真的 Google 不回傳列尾的空格
  const col = c => [...c].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1;
  /** 回 null 表示連線失敗（斷線）。mode：offline 送不出去；lost 寫進去了但回應沒收到；bad 不接受；busy 伺服器忙；denied 沒權限 */
  f.handle = (method, url, body, bytes) => {
    const u = new URL(url), p = decodeURIComponent(u.pathname);
    if (method === 'OPTIONS') return { status: 204, headers: { ...cors, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: '' };
    if (u.host === 'accounts.google.com') return { status: 200, contentType: 'text/javascript', body: GIS };
    if (u.host === 'apis.google.com') return { status: 200, contentType: 'text/javascript', body: PICKER };
    if (u.host === 'fonts.googleapis.com') return { status: 200, contentType: 'text/css', body: '' };
    if (f.mode === 'offline') return null;
    if (u.host === 'www.googleapis.com' && p === '/drive/v3/about') return json(200, { user: { emailAddress: EMAIL } });
    if (u.host === 'www.googleapis.com' && /^\/(upload\/)?drive\/v3\/files/.test(p)) { const r = f.drive(method, u, bytes, p); if (r) return r; }
    if (u.host === 'sheets.googleapis.com' && p.includes(STAR_SETTINGS_SHEET_ID)) { f.calls.push('設定'); return json(200, { valueRanges: [{ values: [['key', 'value'], ['schema_version', '1'], ['picker_api_key', 'fake-key'], ['picker_app_id', '123456']] }] }); }
    // 舊表：只認 GET。任何別的方法都記進 unknown，情境就會紅
    if (u.host === 'sheets.googleapis.com' && p.includes(WATCH_SHEET_ID) && method === 'GET' && p.endsWith('/values:batchGet')) {
      if (!f.old.picked) return json(404, { error: { message: 'Requested entity was not found.' } }); if (f.mode === 'busy') return json(503, { error: { message: 'busy' } }); if (u.searchParams.get('valueRenderOption') !== 'FORMATTED_VALUE') return json(400, { error: { message: 'valueRenderOption' } });
      return json(200, { valueRanges: u.searchParams.getAll('ranges').map(x => { const m = x.match(/^'恢復摘要'!([A-Z]*)(\d*):([A-Z]*)(\d*)$/); f.old.asked.push(x.split('!')[1]); const v = f.old.rows.slice(m[2] ? m[2] - 1 : 0, m[4] ? +m[4] : undefined).map(r => cut(r.slice(m[1] ? col(m[1]) : 0, m[3] ? col(m[3]) + 1 : undefined))); while (v.length && !v[v.length - 1].length) v.pop(); return v.length ? { values: v } : {}; }) });
    }
    if (u.host === 'sheets.googleapis.com' && p.includes(LIFE_SHEET_ID)) {
      if (!f.picked || f.mode === 'denied') return json(404, { error: { message: 'Requested entity was not found.' } });
      if (f.mode === 'busy') return json(503, { error: { message: 'busy' } });
      if (p.endsWith(LIFE_SHEET_ID)) return json(200, { spreadsheetId: LIFE_SHEET_ID });
      if (p.endsWith('/values:batchGet')) {
        if (u.searchParams.get('valueRenderOption') !== 'UNFORMATTED_VALUE') return json(400, { error: { message: 'valueRenderOption' } });
        return json(200, { valueRanges: u.searchParams.getAll('ranges').map(x => {
          const [, t, a] = x.match(/^'([^']+)'(?:!(.+))?$/), all = [heads[t], ...rows[t]]; f.calls.push((a === '1:1' ? '欄名 ' : a ? '編號 ' : '讀 ') + t);
          return { values: a === '1:1' ? [cut(heads[t])] : a ? all.map(v => cut([v[col(a.split(':')[0])]])) : all.map(cut) };
        }) });
      }
      const m = p.match(/\/values\/'([^']+)'!A1:append$/);
      if (m && method === 'POST') {
        if (u.searchParams.get('valueInputOption') !== 'RAW' || u.searchParams.get('insertDataOption') !== 'INSERT_ROWS') return json(400, { error: { message: 'append 的參數不對' } });
        const L = body.values.map(v => Object.fromEntries(heads[m[1]].map((h, i) => [h, v[i]])));
        if (f.mode === 'bad' || (f.refuse && L.some(f.refuse))) return json(400, { error: { message: '不接受這個內容' } });
        body.values.forEach(v => rows[m[1]].push(v)); f.appends.push({ table: m[1], rows: L }); f.calls.push('寫 ' + m[1]);
        return f.mode === 'lost' || (f.lose && f.lose(L)) ? null : json(200, {});
      }
    }
    f.unknown.push(method + ' ' + url); return json(500, { error: { message: '假 Google 不認得這個請求' } });
  };
  /** Drive 的檔案端點（照片用）。這裡只有最基本的：POST 上傳回編號、GET 給檔案資料或內容；要更多就在測試裡換掉 f.drive。回 null＝不認得 */
  f.drive = (method, u, bytes, p) => {
    if (method === 'POST') { const id = 'file' + (f.files.size + 1); f.files.set(id, { bytes, url: u.pathname + u.search }); f.calls.push('傳檔'); return f.mode === 'lost' ? { abort: true } : json(200, { id, name: id }); }
    const id = p.split('/').pop(), x = f.files.get(id); if (method !== 'GET' || p.endsWith('/files')) return null; if (!x) return json(404, { error: { message: 'File not found' } });
    return u.searchParams.get('alt') === 'media' ? { status: 200, contentType: 'image/jpeg', headers: cors, body: x.bytes } : json(200, { id });
  };
  return f;
}
