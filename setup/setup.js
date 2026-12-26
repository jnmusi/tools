// 星星同步檔的一次性設定頁（6-4 帳號與同步）。兩件事：
//  一、建立者帳號（只做一次）：在自己的雲端硬碟建一個資料夾，放 live.json、kid.json 與兩組音樂格子，
//      把舊的應用程式資料區內容複製過去，顯示檔案 id 讓人貼進設定試算表 meta。設定表已有 sync_live_id 就不再建。
//  二、每個帳號第一次（其他大人、孩子帳號，建立者也可以順便確認）：登入後開檔案選擇器選這些檔，取得 drive.file 使用權，完成後顯示可以開始使用。
// 程式碼不放任何 email、名字或金鑰：允許的帳號、檔案 id、選擇器金鑰都從設定試算表 meta 讀。權杖只在 shared/auth.js 的記憶體。
// 重跑安全：資料夾與檔案用 appProperties.starRole 認，已經有的就沿用；音樂已複製過的（appProperties.src 同一個舊檔）不重抄。
import { isConfigured, STAR_SETTINGS_SHEET_ID } from '../shared/config.js';
import { signIn, signOut, googleFetch, getToken } from '../shared/auth.js';
import { loadSettings, SHEETS_READONLY } from '../shared/settings.js';
import { parseAccess, MUSIC_SLOTS_MAX } from '../star/settings-map.js';
import { APPDATA_SCOPE, FILE_SCOPE, LIVE_NAME, KID_NAME, emptyLive, accountEmail, accountAllowed, probeFiles } from '../star/sync.js';
import { MUSIC_NAME, MUSIC2_NAME, SLOT_MIME, SFX } from '../star/music-file.js';
import { LIB_TITLE } from '../star/library.js';
import { pickFiles } from '../shared/picker.js';

const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FOLDER_NAME = '星星同步檔';
const ONLY = { includeGrantedScopes: false };
const enc = encodeURIComponent;
const $ = id => document.getElementById(id);
const LIST_NAMES = { [MUSIC_NAME]: 'music-list.audio', [MUSIC2_NAME]: 'music2-list.audio' };

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function say(el, text, cls) { el.textContent = text || ''; el.className = 'msg' + (cls ? ' ' + cls : ''); }
function log(text, cls) { const li = document.createElement('li'); li.textContent = text; if (cls) li.className = cls; $('a-log').appendChild(li); }
const errText = e => (e && e.message ? e.message : String(e)) + (e && e.status ? '（' + e.status + '）' : '');

async function readMeta() {
  const raw = await loadSettings([], STAR_SETTINGS_SHEET_ID);
  const P = [];
  const acc = parseAccess(raw.meta, P);
  return { meta: raw.meta, acc, problems: P };
}

/* ---------------- 一、建立者帳號 ---------------- */

async function multipartCreate(meta, contentType, content) {
  const b = 'star' + Math.random().toString(36).slice(2);
  const payload = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${contentType}\r\n\r\n${content}\r\n--${b}--`;
  return googleFetch(`${UPLOAD}?uploadType=multipart&fields=${enc('id,name,appProperties')}`, [FILE_SCOPE], { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: payload });
}
async function findFolder() {
  const q = `mimeType='${FOLDER_MIME}' and trashed=false and appProperties has { key='starRole' and value='folder' }`;
  const r = await googleFetch(`${DRIVE}?q=${enc(q)}&fields=${enc('files(id,name,createdTime)')}&orderBy=createdTime&pageSize=10`, [FILE_SCOPE]);
  return (r.files || [])[0] || null;
}
async function children(folderId) {
  const q = `'${folderId}' in parents and trashed=false`;
  const r = await googleFetch(`${DRIVE}?q=${enc(q)}&fields=${enc('files(id,name,size,appProperties)')}&pageSize=100`, [FILE_SCOPE]);
  const out = {};
  (r.files || []).forEach(f => { const role = f.appProperties && f.appProperties.starRole; if (role && !out[role]) out[role] = f; });
  return out;
}
async function appdataFiles() {
  const r = await googleFetch(`${DRIVE}?spaces=appDataFolder&fields=${enc('files(id,name,size,mimeType,createdTime,modifiedTime,appProperties)')}&pageSize=100`, [APPDATA_SCOPE]);
  return r.files || [];
}
/** 舊歌單（同 music-file.js 的 tracks：舊單檔排第一，其他照上傳先後） */
function oldTracks(all, name) {
  const old = all.filter(f => f.name === name).sort((a, b) => String(b.modifiedTime).localeCompare(String(a.modifiedTime)))[0];
  const add = all.filter(f => f.name === LIST_NAMES[name]).sort((a, b) => String(a.createdTime || a.modifiedTime).localeCompare(String(b.createdTime || b.modifiedTime)));
  return (old ? [old] : []).concat(add);
}
async function writeJson(id, obj) {
  await googleFetch(`${UPLOAD}/${enc(id)}?uploadType=media`, [FILE_SCOPE], { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
}
async function copyTrack(src, slotId) {
  const t1 = await getToken([APPDATA_SCOPE]);
  const r = await fetch(`${DRIVE}/${enc(src.id)}?alt=media`, { headers: { Authorization: `Bearer ${t1}` } });
  if (!r.ok) throw new Error(`下載舊音樂失敗（${r.status}）`);
  const blob = await r.blob();
  const t2 = await getToken([FILE_SCOPE]);
  const meta = { mimeType: SLOT_MIME, appProperties: { orig: String((src.appProperties && src.appProperties.orig) || '').slice(0, 100), type: src.mimeType || 'audio/mpeg', at: src.createdTime || src.modifiedTime || new Date().toISOString(), src: src.id } };
  const r1 = await fetch(`${UPLOAD}/${enc(slotId)}?uploadType=resumable&fields=id`, { method: 'PATCH', headers: { Authorization: `Bearer ${t2}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': SLOT_MIME, 'X-Upload-Content-Length': String(blob.size) }, body: JSON.stringify(meta) });
  const loc = r1.ok ? r1.headers.get('Location') : null;
  if (!loc) throw new Error(`上傳開不了頭（${r1.status}）`);
  const r2 = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': SLOT_MIME }, body: blob });
  if (!r2.ok) throw new Error(`上傳沒有完成（${r2.status}）`);
}

async function ownerRun() {
  const btn = $('a-go'); btn.disabled = true; $('a-log').innerHTML = ''; $('a-out').hidden = true;
  try {
    say($('a-msg'), '登入中…');
    await signIn([SHEETS_READONLY, APPDATA_SCOPE, FILE_SCOPE], ONLY);
    say($('a-msg'), '讀設定試算表…');
    const { acc, problems } = await readMeta();
    if (problems.length) log('設定試算表的帳號與同步鍵有問題（先照下面做，之後再修）：' + problems.join('；'), 'warn');
    if (acc.files.live) { say($('a-msg'), '設定試算表已經填了 sync_live_id，表示已經換成新同步檔，這裡不再建立或複製。每個帳號要選檔請用下面第二段。', 'ok'); return; }
    if (acc.accounts.admins.length) {
      const em = await accountEmail(googleFetch, FILE_SCOPE);
      if (!accountAllowed(em, acc.accounts.admins)) { await signOut(); say($('a-msg'), '這個帳號不在設定表 allowed_admins 裡，已登出；請用建立者帳號再試。', 'err'); return; }
    }
    const want = Math.max(1, Math.min(MUSIC_SLOTS_MAX, +$('a-slots').value || 5));
    say($('a-msg'), '處理中，請不要關掉這一頁…');

    const old = await appdataFiles();
    log(`舊的應用程式資料區有 ${old.length} 個檔`);
    let folder = await findFolder();
    if (!folder) {
      folder = await googleFetch(`${DRIVE}?fields=${enc('id,name')}`, [FILE_SCOPE], { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME, appProperties: { starRole: 'folder' } }) });
      log('建立資料夾「' + FOLDER_NAME + '」');
    }
    else log('沿用已建立的資料夾「' + (folder.name || FOLDER_NAME) + '」');
    const have = await children(folder.id);
    const mk = async (role, name, mime, content) => {
      if (have[role]) return have[role];
      const f = await multipartCreate({ name, parents: [folder.id], mimeType: mime, appProperties: { starRole: role } }, mime, content);
      have[role] = f; log('建立 ' + name); return f;
    };

    // live.json、kid.json：每次都把舊內容蓋過來（切換之前最後跑一次，拿到最新的）
    for (const [role, name, def] of [['live', LIVE_NAME, emptyLive()], ['kid', KID_NAME, { v: 1 }]]) {
      const f = await mk(role, name, 'application/json', JSON.stringify(def));
      const src = old.filter(x => x.name === name).sort((a, b) => String(b.modifiedTime).localeCompare(String(a.modifiedTime)))[0];
      if (src) {
        const body = await googleFetch(`${DRIVE}/${enc(src.id)}?alt=media`, [APPDATA_SCOPE]);
        if (body && typeof body === 'object' && body.v) { await writeJson(f.id, body); log('複製舊的 ' + name + '（' + (body.updatedAt || '沒有時刻') + '）'); }
        else log('舊的 ' + name + ' 內容不認得，沒有複製', 'warn');
      } else log('沒有舊的 ' + name + '，用空的');
    }

    // 兩組音樂格子
    const groups = {};
    for (const [g, name] of [[1, MUSIC_NAME], [2, MUSIC2_NAME]]) {
      const src = oldTracks(old, name);
      if (src.length > MUSIC_SLOTS_MAX) log(`第 ${g} 組舊歌單有 ${src.length} 首，只複製前 ${MUSIC_SLOTS_MAX} 首`, 'warn');
      const n = Math.max(want, Math.min(MUSIC_SLOTS_MAX, src.length));
      const ids = [];
      for (let i = 0; i < n; i++) {
        const role = `m${g}-${i + 1}`;
        const f = await mk(role, `music-${g}-${String(i + 1).padStart(2, '0')}`, SLOT_MIME, '');
        ids.push(f.id);
        const s = src[i];
        if (s && !(f.appProperties && f.appProperties.src === s.id)) {
          log(`複製第 ${g} 組第 ${i + 1} 首（${(s.appProperties && s.appProperties.orig) || s.name}，${Math.round((+s.size || 0) / 1024)} KB）…`);
          await copyTrack(s, f.id);
        }
      }
      // 之前多建的格子（這次格數變少）也照列，免得有音樂的格子被漏掉
      Object.keys(have).filter(r => r.startsWith(`m${g}-`) && +r.split('-')[1] > n).sort((a, b) => +a.split('-')[1] - +b.split('-')[1]).forEach(r => ids.push(have[r].id));
      groups[g] = ids.slice(0, MUSIC_SLOTS_MAX);
    }

    // 兌換庫（本網站建的，drive.file 看得到）
    let lib = '';
    try {
      const q = `name='${LIB_TITLE}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
      const r = await googleFetch(`${DRIVE}?q=${enc(q)}&fields=${enc('files(id,createdTime)')}&orderBy=createdTime&pageSize=5`, [FILE_SCOPE]);
      lib = ((r.files || [])[0] || {}).id || '';
      log(lib ? '找到兌換庫' : '這個帳號看不到兌換庫（library_id 請自己填）', lib ? '' : 'warn');
    } catch (e) { log('找兌換庫失敗：' + errText(e), 'warn'); }

    const lines = [['sync_live_id', have.live.id], ['sync_kid_id', have.kid.id], ['music_ids', groups[1].join(',')], ['music2_ids', groups[2].join(',')]];
    if (lib) lines.push(['library_id', lib]);
    $('a-tsv').value = lines.map(x => x.join('\t')).join('\n');
    $('a-out').hidden = false;
    say($('a-msg'), '完成。把下面幾行貼進設定試算表 meta 分頁（key、value 兩欄），再照「分享」那段分享檔案。', 'ok');
  } catch (e) {
    console.error(e);
    say($('a-msg'), '沒有完成：' + errText(e) + '。可以直接再按一次，已經做好的不會重做。', 'err');
  } finally { btn.disabled = false; }
}

/* ---------------- 二、每個帳號選檔 ---------------- */

let pickState = null;
const ROLE_NAME = { live: 'live.json', kid: 'kid.json', music: '音樂第 1 組', music2: '音樂第 2 組', sfx: '駕駛艙音效', library: '兌換庫', ticket: '工單表' };
function roleLabel(r) { const [k, i] = r.split('.'); return (ROLE_NAME[k] || k) + (i ? ' 第 ' + i + ' 格' : ''); }

async function check() {
  const { acc } = pickState;
  const ids = { live: acc.files.live, kid: acc.files.kid, music: acc.files.music, music2: acc.files.music2, sfx: acc.files.sfx };
  if (pickState.role !== 'kid') { ids.library = acc.files.library; ids.ticket = acc.files.ticket; }
  const pr = await probeFiles(googleFetch, ids);
  // 要寫的檔：大人 live、音樂、兌換庫、工單表；孩子 kid
  const needEdit = pickState.role === 'kid' ? ['kid'] : ['live', 'library', 'ticket'].concat(Object.keys(pr.files).filter(r => /^(music2?|sfx)\./.test(r)));
  const ro = needEdit.filter(r => pr.files[r] && !pr.files[r].canEdit);
  const allIds = [].concat(...Object.values(ids).map(v => (Array.isArray(v) ? v : [v]))).filter(Boolean);
  pickState.pr = pr; pickState.ro = ro; pickState.ids = allIds;
  return pr;
}
function renderPick() {
  const { pr, ro } = pickState;
  const rows = [];
  Object.keys(pr.files).forEach(r => rows.push(`<li class="ok">${esc(roleLabel(r))}：可以讀${pr.files[r].canEdit ? '、可以改' : ''}</li>`));
  pr.missing.forEach(r => rows.push(`<li class="err">${esc(roleLabel(r))}：還不能用</li>`));
  $('b-list').innerHTML = rows.join('');
  $('b-pick').hidden = pr.ok;
  if (pr.ok && !ro.length) say($('b-msg'), '可以開始使用。', 'ok big');
  else if (pr.ok) say($('b-msg'), '檔都選好了，但這些檔分享給這個帳號的權限只有檢視，要請建立者改成編輯者：' + ro.map(roleLabel).join('、'), 'err');
  else say($('b-msg'), '按「選取檔案」，在跳出的視窗把列出的檔全部選起來（可複選），再按「選取」。看不到某些檔，表示建立者還沒分享給這個帳號。', '');
}
async function pickStart() {
  const btn = $('b-go'); btn.disabled = true; $('b-list').innerHTML = ''; $('b-pick').hidden = true;
  try {
    say($('b-msg'), '登入中…');
    await signIn([SHEETS_READONLY, FILE_SCOPE], ONLY);
    say($('b-msg'), '讀設定試算表…');
    const { acc, problems } = await readMeta();
    if (problems.length) { say($('b-msg'), '設定試算表的帳號與同步鍵有問題：' + problems.join('；'), 'err'); return; }
    if (!acc.files.live) { say($('b-msg'), '設定試算表還沒有 sync_live_id：請建立者先做上面第一段，把 id 貼進設定表。', 'err'); return; }
    const em = await accountEmail(googleFetch, FILE_SCOPE);
    const isKid = !!acc.accounts.kid && accountAllowed(em, [acc.accounts.kid]);
    const isAdmin = accountAllowed(em, acc.accounts.admins) && !isKid;
    if (!isKid && !isAdmin) { await signOut(); say($('b-msg'), '這個帳號不在設定表允許的帳號裡，已登出；請換帳號。', 'err'); return; }
    pickState = { acc, role: isKid ? 'kid' : 'admin' };
    $('b-who').textContent = '目前帳號：' + em + (isKid ? '（駕駛艙帳號）' : '（管理帳號）');
    say($('b-msg'), '檢查檔案…');
    await check();
    renderPick();
  } catch (e) {
    console.error(e);
    say($('b-msg'), '沒有完成：' + errText(e), 'err');
  } finally { btn.disabled = false; }
}
async function pickOpen() {
  const btn = $('b-pick'); btn.disabled = true;
  try {
    const { acc } = pickState;
    const res = await pickFiles({ fileIds: pickState.ids, apiKey: acc.picker.apiKey, appId: acc.picker.appId, title: '選取全部列出的檔案' });
    if (res.action === 'picked') { say($('b-msg'), '重新檢查…'); await check(); }
    renderPick();
  } catch (e) {
    console.error(e);
    say($('b-msg'), '檔案選擇器沒有完成：' + errText(e), 'err');
  } finally { btn.disabled = false; }
}

if (!isConfigured()) say($('a-msg'), '尚未設定 CLIENT_ID（shared/config.js）。', 'err');
$('a-go').addEventListener('click', ownerRun);
/* v12.24.0 駕駛艙音效的十個格子：同步檔已經建好的人另外按這顆，不動其他檔；重按會沿用已建立的 */
async function sfxRun() {
  const btn = $('s-go'), m = $('s-msg'); btn.disabled = true; $('s-out').hidden = true;
  try {
    say(m, '登入中…');
    await signIn([SHEETS_READONLY, FILE_SCOPE], ONLY);
    const { acc } = await readMeta(), em = await accountEmail(googleFetch, FILE_SCOPE);
    if (acc.accounts.admins.length && !accountAllowed(em, acc.accounts.admins)) { await signOut(); say(m, '這個帳號不在設定表 allowed_admins 裡，已登出；請用建立者帳號再試。', 'err'); return; }
    if (acc.files.sfx.length) { say(m, '設定試算表已經填了 sfx_ids，不用再建。', 'ok'); return; }
    const folder = await findFolder();
    if (!folder) { say(m, '這個帳號沒有「' + FOLDER_NAME + '」資料夾，請改用當初建立同步檔的帳號。', 'err'); return; }
    const have = await children(folder.id), ids = [];
    for (let i = 0; i < SFX.length; i++) {
      say(m, `建立音效格子 ${i + 1}／${SFX.length}…`); const role = `s-${i + 1}`;
      const f = have[role] || await multipartCreate({ name: `sfx-${String(i + 1).padStart(2, '0')}`, parents: [folder.id], mimeType: SLOT_MIME, appProperties: { starRole: role } }, SLOT_MIME, '');
      ids.push(f.id);
    }
    $('s-tsv').value = 'sfx_ids\t' + ids.join(','); $('s-out').hidden = false;
    say(m, '完成。把下面這一行貼進設定試算表 meta 分頁，再到第二段選檔。', 'ok');
  } catch (e) { console.error(e); say(m, '沒有完成：' + errText(e) + '。可以直接再按一次，已經建好的會沿用。', 'err'); }
  finally { btn.disabled = false; }
}
$('s-go').addEventListener('click', sfxRun);
$('a-copy').addEventListener('click', () => { const t = $('a-tsv'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(() => say($('a-msg'), '已複製，貼進設定試算表 meta 分頁。', 'ok'), () => document.execCommand && document.execCommand('copy')); });
$('b-go').addEventListener('click', pickStart);
$('b-pick').addEventListener('click', pickOpen);
$('signout').addEventListener('click', async () => { await signOut(); location.reload(); });
