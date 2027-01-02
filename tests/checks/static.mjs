// 不開瀏覽器就能查的幾件事：版本號一致、語法、寫入出口、金鑰。任何一項不對就結束代碼 1。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { blues, MUST_CATCH, MUST_PASS } from './blue.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), bad = [], ok = [];
const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(f => f && fs.existsSync(path.join(ROOT, f)));
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), js = files.filter(f => /\.m?js$/.test(f));
const check = (name, list) => list.length ? bad.push([name, list]) : ok.push(name);

// 1. 行程頁版本號只在 version.js，改版紀錄最上面那段要是同一版
{
  const v = (read('schedule/version.js').match(/SCHEDULE_VERSION = '(\d+\.\d+\.\d+)'/) || [])[1], out = [];
  if (!v) out.push('schedule/version.js 找不到版本號');
  const top = (read('schedule/CHANGELOG.md').match(/^## v(\d+\.\d+\.\d+)/m) || [])[1];
  if (top !== v) out.push(`改版紀錄最上面是 v${top}，version.js 是 v${v}`);
  for (const f of files.filter(f => /^schedule\/.*\.(js|html)$/.test(f) && f !== 'schedule/version.js')) read(f).split('\n').forEach((l, i) => { if (/\?v=\d+\.\d/.test(l) || (v && l.includes(`GitHub 版 v${v}`))) out.push(`${f}:${i + 1} 又寫了一次版本號`); });
  check('行程頁版本號只有一處、和改版紀錄相同', out);
}
// 2. 行程頁載入清單和實際檔案對得上
{
  const m = read('schedule/boot.js').match(/const FILES = \[([^\]]*)\]/), list = m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [], own = ['boot.js', 'version.js', 'gapi.js', 'settings-map.js', 'sw.js'];
  const have = files.filter(f => /^schedule\/[^/]+\.js$/.test(f)).map(f => f.slice(9)).filter(f => !own.includes(f));
  check('行程頁每個程式檔都有載入', [...have.filter(f => !list.includes(f)).map(f => f + ' 沒有列進 boot.js 的載入清單'), ...list.filter(f => !have.includes(f)).map(f => f + ' 列了但檔案不存在')]);
}
// 3. 語法
check('語法', js.map(f => [f, spawnSync(process.execPath, ['--check', ...(/\.mjs$/.test(f) || /^\s*(import|export)\s|;export\{/m.test(read(f)) ? ['--experimental-default-type=module'] : []), path.join(ROOT, f)], { encoding: 'utf8' })]).filter(x => x[1].status).map(x => x[0] + ' ' + (x[1].stderr.match(/\w*Error: .*/) || [''])[0]));
// 4. 試算表的寫入出口：會議頁只准在 write.js；行程頁完全不寫試算表
{
  const W = /:append\?|:batchUpdate|valueInputOption/, out = [];
  for (const f of js.filter(f => /^(meeting|schedule)\//.test(f) && f !== 'meeting/write.js')) read(f).split('\n').forEach((l, i) => { if (W.test(l.replace(/^\s*(\/\/|\*).*/, ''))) out.push(`${f}:${i + 1}`); });
  check('試算表寫入只在會議頁的 write.js', out);
}
// 5. 金鑰樣式（只報位置，不印內容）
{
  const K = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bGOCSPX-[\w-]{10,}/, /\bAIza[\w-]{30,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_\w{30,}/, /\bsk-[A-Za-z0-9_-]{30,}/, /\bya29\.[\w-]{20,}/, /\bxox[abprs]-[\w-]{10,}/, /\bAKIA[0-9A-Z]{16}\b/], out = [];
  for (const f of files.filter(f => !/\.(png|jpg|jpeg|webp|gif|ico|woff2?|mp3|mp4)$/i.test(f))) read(f).split('\n').forEach((l, i) => { if (K.some(k => k.test(l))) out.push(`${f}:${i + 1}`); });
  check('沒有金鑰', out);
}
// 6. 駕駛艙的介面不用藍色（設計規範）：只查 cockpit/kid.css；背景圖的夜空不在此限
{
  const out = [], hue = (r, g, b) => { const x = Math.max(r, g, b), d = x - Math.min(r, g, b); if (d < 14 || d / x < .12) return -1; return 60 * (x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4); };
  const f = 'cockpit/kid.css'; if (files.includes(f)) read(f).split('\n').forEach((l, i) => { l = l.replace(/\/\*.*?\*\//g, '');
    for (const m of l.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b(?!\w)|rgba?\(([^)]+)\)/gi)) { const h = m[1] && (m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]), c = h ? [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16)) : m[2].split(/[,\s/]+/).slice(0, 3).map(Number), q = hue(...c); if (q > 165 && q < 265) out.push(`${f}:${i + 1} ${m[0]}`); }
    if (/\b(blue|navy|cyan|aqua|teal|skyblue|royalblue|dodgerblue|steelblue|slateblue)\b/i.test(l)) out.push(`${f}:${i + 1} 藍色的顏色名稱`); });
  check('駕駛艙介面沒有藍色', out);
}
// 6-2. 新版行程頁（day/）：版本號只有一處、檔案都有載入、介面不用藍色（含藏在圖檔網址裡、用 %23 寫的顏色）
if (files.includes('day/version.js')) {
  const v = (read('day/version.js').match(/DAY_VERSION = '(\d+\.\d+\.\d+)'/) || [])[1], top = (read('day/CHANGELOG.md').match(/^## v(\d+\.\d+\.\d+)/m) || [])[1];
  check('新版行程頁的版本號和改版紀錄相同', v && v === top ? [] : [`改版紀錄最上面是 v${top}，version.js 是 v${v}`]);
  const list = k => [...(read('day/boot.js').match(new RegExp('const ' + k + ' = \\[([^\\]]*)\\]')) || ['', ''])[1].matchAll(/'([^']+)'/g)].map(x => x[1]), out = [];
  const own = files.filter(f => /^day\/[^/]+\.js$/.test(f)).map(f => f.slice(4)).filter(f => !['boot.js', 'version.js', 'sw.js'].includes(f)), mine = list('FILES'), both = list('SHARED');
  own.filter(f => !mine.includes(f)).forEach(f => out.push(`day/${f} 沒有列進載入清單`)); mine.filter(f => !own.includes(f)).forEach(f => out.push(`day/${f} 列了但檔案不存在`));
  // 舊版的程式除了畫舊畫面的那兩個，都要照同樣的順序載入，寫進日曆的內容才會一樣
  const old = [...read('schedule/boot.js').match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(x => x[1]).filter(f => !['ui-shell.js', 'main.js'].includes(f));
  if (old.join() !== both.join()) out.push('共用程式的清單和舊版不同：' + [...old.filter(f => !both.includes(f)), ...both.filter(f => !old.includes(f))].join('、'));
  check('新版行程頁每個程式檔都有載入', out);
  const miss = MUST_CATCH.filter(c => !blues(c).length), wrong = MUST_PASS.filter(c => blues(c).length);
  check('藍色檢查抓得到藍色、不會誤擋暗紫', [...miss.map(c => '沒抓到 ' + c), ...wrong.map(c => '誤擋 ' + c)]);
  check('每日行程、會議、設定頁沒有藍色', files.filter(f => /^(day\/.*\.(css|js|html|webmanifest)|setup\/index\.html)$/.test(f)).flatMap(f => read(f).split('\n').flatMap((l, i) => blues(l).map(c => `${f}:${i + 1} ${c}`))));
}
// 6-3. 生活節奏（life/）：版本號只有一處、檔案都有載入、只有 store.js 碰試算表、只有 photo.js 碰 Drive 檔案、介面不用藍色
if (files.includes('life/version.js')) {
  const own = files.filter(f => /^life\//.test(f)).map(f => f.slice(5)), THIRD = 'body3d/three.min.js', code = own.filter(f => /\.([mc]?js|html|css|svg)$/.test(f) && f !== THIRD), boot = read('life/boot.js');
  const v = (read('life/version.js').match(/LIFE_VERSION = '(\d+\.\d+\.\d+)'/) || [])[1], top = (read('life/CHANGELOG.md').match(/^## v(\d+\.\d+\.\d+)/m) || [])[1], out = [];
  if (!v || v !== top) out.push(`改版紀錄最上面是 v${top}，version.js 是 v${v}`);
  code.filter(f => f !== 'version.js').forEach(f => read('life/' + f).split('\n').forEach((l, i) => { if (/\?v=\d+\.\d/.test(l) || (v && l.includes(`'${v}'`))) out.push(`life/${f}:${i + 1} 又寫了一次版本號`); }));
  check('生活節奏的版本號只有一處、和改版紀錄相同', out);
  const list = k => [...(boot.match(new RegExp('const ' + k + ' = \\[([^\\]]*)\\]')) || ['', ''])[1].matchAll(/'([^']+)'/g)].map(x => x[1]), css = [...read('life/version.js').matchAll(/'([\w/-]+\.css)'/g)].map(x => x[1]);
  const mine = [...list('FILES'), ...list('DEMO_FILES'), ...css], have = own.filter(f => /\.([mc]?js|css)$/.test(f) && !f.startsWith('body3d/') && !/^house\/.*js$/.test(f) && !['boot.js', 'version.js', 'sw.js', 'store.js', 'tables.js'].includes(f));
  check('生活節奏每個檔都有載入、假資料不在正式清單', [...have.filter(f => !mine.includes(f)).map(f => `life/${f} 沒有列進載入清單`), ...mine.filter(f => !have.includes(f)).map(f => `life/${f} 列了但檔案不存在`), ...list('FILES').filter(f => /demo|kit/.test(f)).map(f => f + ' 不能放進正式清單')]);
  // SHEET：碰試算表的寫法，除了 store.js 誰都不行。NET：自己連網路的寫法（fetch 只要出現就算，存成別的名字也抓得到），photo.js 傳照片可以，其他都不行
  // STORE：把讀寫模組載進來自己用，只有 boot.js 可以；畫面一律用接好的 LIFE.store。AUTH：登入模組只有 boot.js 和 photo.js 用。子資料夾和 .mjs 也一起掃
  const SHEET = /sheets\.googleapis\.com|\/spreadsheets|values:|:append|batchUpdate|batchGet|valueInputOption|SHEET_ID|loadSettings|pickFiles|shared\/(settings|picker)\.js/, NET = /googleFetch|getToken|XMLHttpRequest|sendBeacon|WebSocket|\bfetch\b|www\.googleapis\.com/, STORE = /(import|from|src|load\w*)\b.*store\.js|sheetBackend|makeStore|openStore/, AUTH = /shared\/auth\.js/;
  const hits = (f, l) => f !== 'store.js' && (SHEET.test(l) || (!['photo.js', 'sw.js', 'body3d/load.js', 'house/load.js', 'house/weather.js'].includes(f) && NET.test(l)) || (f !== 'boot.js' && STORE.test(l)) || (!['boot.js', 'photo.js'].includes(f) && AUTH.test(l)));
  const DRIVE = "googleFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart')";
  const bad = [['home.js', "fetch('https://x')"], ['home.js', DRIVE], ['home.js', 'new XMLHttpRequest()'], ['home.js', 'var go = window.fetch;'], ['home.js', "import('../shared/auth.js')"], ['sub/x.mjs', DRIVE], ...['home.js', 'photo.js'].flatMap(f => ["'https://sheets.googleapis.com/v4/x'", "x + '/values:append?'", 'import { LIFE_SHEET_ID } from', "import('../shared/settings.js')", "scope + '/auth/spreadsheets'", "import('./store.js').then(m => m)", 'm.sheetBackend().append(t, rows)', "import { makeStore } from './store.js'"].map(l => [f, l]))];
  const fine = [['photo.js', DRIVE], ['photo.js', "LIFE.store.add('photos', {})"], ['home.js', "LIFE.store.add('meals', {})"], ['home.js', 'LIFE.refresh(true)'], ['eat.js', "LIFE.cfg('pace.chew_sec')"]];
  check('試算表與 Drive 的檢查抓得到直接呼叫、不會誤擋', [...bad.filter(x => !hits(...x)).map(x => '沒抓到 ' + x.join('：')), ...fine.filter(x => hits(...x)).map(x => '誤擋 ' + x.join('：'))]);
  // sw.js 只轉手本站檔案，准它用 fetch；index.html 的 CSP 那一行一定要列出網域
  check('生活節奏只有 store.js 碰試算表、只有 photo.js 碰 Drive 檔案', [...(/export\s+(async\s+)?(function\s+|const\s+|\{[^}]*)sheetBackend/.test(read('life/store.js')) ? ['life/store.js 不能匯出 sheetBackend'] : []), ...code.flatMap(f => read('life/' + f).split('\n').flatMap((l, i) => (hits(f, l) && !/http-equiv="Content-Security-Policy"/.test(l) ? [`life/${f}:${i + 1}`] : [])))]);
  // 手錶的舊表只能讀：整個 life/ 只有 store.js 認得它，網址只用在一個讀取裡，那一行不能帶方法或內容；總出口另外擋掉帶方法的請求
  const OLD = src => { const L = src.split('\n'), used = L.filter(l => /OLD_BOOK/.test(l) && !/^const OLD_BOOK = /.test(l)), ids = L.filter(l => /WATCH_SHEET_ID/.test(l)), fn = (src.match(/async function readOldBook\(\) \{[\s\S]*?\n\}/) || [''])[0], o = [];
    if (used.length !== 1 || !/await call\(`\$\{OLD_BOOK\}\/values:batchGet\?[^`]*(`[^`]*`[^`]*)*`\)/.test(used[0] || '')) o.push('舊表的網址只能出現在一個 values:batchGet');
    if (!fn || /method|body|POST|PUT|PATCH|DELETE|append|batchUpdate|:clear/i.test(fn)) o.push('讀舊表的函式裡有寫入的寫法');
    if (ids.length !== 4 || !ids.some(l => /^import /.test(l)) || !ids.some(l => /^const OLD_BOOK = /.test(l)) || !ids.some(l => /pickOne\(WATCH_SHEET_ID/.test(l)) || !ids.some(l => /url\.includes\(WATCH_SHEET_ID\) && \(init\.method \|\| init\.body\)\) throw/.test(l))) o.push('舊表編號用在別的地方，或少了擋寫入的那一行'); return o; };
  const st = read('life/store.js'), broke = [s => s.replace('FORMATTED_VALUE`)', "FORMATTED_VALUE`, { method: 'POST' })"), s => s + '\ncall(`${OLD_BOOK}/values/A1:append`, {});', s => s + '\nfoo(WATCH_SHEET_ID);', s => s.replace(/.*url\.includes\(WATCH_SHEET_ID\).*\n/, '')];
  check('手錶舊表只有讀取，檢查抓得到偷加的寫入', [...OLD(st), ...broke.flatMap((f, i) => (OLD(f(st)).length ? [] : ['第 ' + (i + 1) + ' 種寫入沒抓到'])), ...code.filter(f => f !== 'store.js' && /WATCH_SHEET_ID|1HdEDn5BWWh9/.test(read('life/' + f))).map(f => 'life/' + f + ' 認得舊表')]);
  // 3D 人物（body3d/）：檔案清單和入口寫的一樣；第三方檔只有一個，內容要和 CREDITS.md 記的指紋相同（改了就要重新記）；模型只由 load.js 拿，而且只拿同資料夾那一份
  { const dir = own.filter(f => f.startsWith('body3d/')).map(f => f.slice(7)), out = [];
    if (dir.length) { const idx = read('life/body3d/index.js'), want = [...(idx.match(/\[('stage'[^\]]*)\]/) || ['', ''])[1].matchAll(/'(\w+)'/g)].map(m => m[1] + '.js').concat(['index.js', 'bones.js', 'three.min.js', 'figure.glb']); dir.filter(f => !want.includes(f)).forEach(f => out.push('life/body3d/' + f + ' 沒有人用')); want.filter(f => !dir.includes(f)).forEach(f => out.push('life/body3d/' + f + ' 不存在'));
      const cr = files.includes('life/CREDITS.md') ? read('life/CREDITS.md') : ''; for (const f of ['three.min.js', 'figure.glb']) { const sum = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'life/body3d/' + f))).digest('hex'); if (!cr.includes(sum)) out.push(`life/body3d/${f} 的指紋和 CREDITS.md 不同：${sum}`); }
      const ld = read('life/body3d/load.js'); if ((ld.match(/\bfetch\b/g) || []).length !== 1 || !ld.includes("fetch('./body3d/figure.glb' + v)") || /XMLHttpRequest|https?:|googleFetch|getToken/.test(ld)) out.push('life/body3d/load.js 只能拿自己的模型');
      if (/\bfetch\b|XMLHttpRequest|WebSocket|sendBeacon|\beval\(|new Function/.test(read('life/' + THIRD))) out.push('第三方檔裡有連線或執行字串的寫法'); const kb = dir.reduce((n, f) => n + fs.statSync(path.join(ROOT, 'life/body3d', f)).size, 0) / 1e6; if (kb > 1.8) out.push('3D 的檔共 ' + kb.toFixed(2) + ' MB，超過 1.8'); }
    check('3D 人物的檔都有用到、第三方檔沒被改過、只拿自己的模型', out); }
  // 首頁的房間（house/）：程式都有人用、資料檔和 files.js 記的代號相同；資料只由 load.js 拿、只拿同資料夾；第一次開的量有上限
  { const dir = own.filter(f => f.startsWith('house/')).map(f => f.slice(6)), out = [], idx = read('life/house/index.js'), use = new Set(['index.js', 'fonts.css', 'house.css', ...[...idx.matchAll(/\.\/(\w+)\.js'/g)].map(m => m[1] + '.js'), ...[...(idx.match(/\[('walk'[^\]]*)\]/) || ['', ''])[1].matchAll(/'(\w+)'/g)].map(m => m[1] + '.js'), 'files.js', 'shaders.js', 'beach.js', 'hulls.js', 'desk.js', 'radio.js']);
    const want = Object.fromEntries([...read('life/house/files.js').matchAll(/'([\w.-]+)': '(\w+)'/g)].map(m => [m[1], m[2]])), sum = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'life/house/' + f))).digest('hex').slice(0, 10), fonts = Object.fromEntries([...read('life/house/fonts.css').matchAll(/\.\/([\w-]+\.woff2)\?v=(\w+)/g)].map(m => [m[1], m[2]]));
    dir.forEach(f => { if (/\.(js|css)$/.test(f) ? !use.has(f) : !want[f] && !fonts[f]) out.push('life/house/' + f + ' 沒有人用'); }); Object.entries({ ...want, ...fonts }).forEach(([f, v]) => { if (!dir.includes(f)) out.push('life/house/' + f + ' 不存在'); else if (sum(f) !== v) out.push('life/house/' + f + ' 的代號不對，重跑拆檔工具'); });
    const ld = read('life/house/load.js'); if ((ld.match(/\bfetch\b/g) || []).length !== 1 || !ld.includes('await fetch(url(name))') || /XMLHttpRequest|https?:|googleFetch|getToken/.test(ld)) out.push('life/house/load.js 只能拿自己的檔');
    const size = L => L.reduce((n, f) => n + (dir.includes(f) ? fs.statSync(path.join(ROOT, 'life/house', f)).size : 0), 0) / 1e6; for (const m of [0, 1, 2]) { const mb = size(['meta.json', 'shell.bin', 'props.bin', 'stars.json', `light-${m}.bin`, `lm-${m}.webp`, `lc-${m}.webp`, `sky-${m}.jpg`, `cloud-${m}.webp`]); if (mb > 1.8) out.push(`時段 ${m} 第一次要拿 ${mb.toFixed(2)} MB，超過 1.8`); } if (size(dir) > 5) out.push('house/ 共 ' + size(dir).toFixed(2) + ' MB，超過 5');
    check('首頁的房間：檔都有用到、代號相同、只拿自己的檔、第一次開不超量', out); }
  // 唱片機的電台：只准連這一家、用一般的 <audio>、停下要清掉來源；內容安全規則的聲音來源只開這一家；sw.js 不經手別的網站
  { const w = read('life/house/radio.js'), out = [...w.matchAll(/https?:\/\/[\w./-]+/g)].map(m => m[0]).filter(u => !['https://www.radioswissjazz.ch/en', 'https://stream.srg-ssr.ch/srgssr/rsj/mp3/128'].includes(u)).map(u => '連到別的地方：' + u); if (/\bfetch\b|crossOrigin\s*=|createMediaElementSource|autoplay/i.test(w)) out.push('只能用一般的 <audio>'); if (!w.includes("removeAttribute('src')")) out.push('停下時沒有清掉來源');
    if ((read('life/index.html').match(/media-src ([^;]*);/) || [])[1] !== "'self' blob: https://stream.srg-ssr.ch https://*.srg-ssr.ch") out.push('media-src 和核准的不同'); if (!/if \(u\.origin !== self\.location\.origin \|\| [^\n]*\) return;/.test(read('life/sw.js'))) out.push('sw.js 會經手別的網站'); check('電台只連 Radio Swiss Jazz、停下就斷線', out); }
  // 窗外的天氣：只准連 Open-Meteo 一個網址、只送四捨五入過的經緯度，不碰登入與 Google；只能在按下按鈕時問一次位置
  { const w = read('life/house/weather.js'), url = [...w.matchAll(/https?:\/\/[\w./-]+/g)].map(m => m[0]).filter(u => !['https://api.open-meteo.com/v1/forecast', 'https://open-meteo.com/'].includes(u)), out = url.map(u => '連到別的地方：' + u);
    if ((w.match(/\bfetch\b/g) || []).length !== 1 || !/fetch\(API \+ '\?latitude=' \+ round\(p\.lat\) \+ '&longitude=' \+ round\(p\.lon\) \+ '&current=weather_code,temperature_2m&timezone=auto', \{\s*credentials: 'omit',\s*referrerPolicy: 'no-referrer'/.test(w)) out.push('查天氣的寫法和核准的不同'); if (/googleFetch|getToken|XMLHttpRequest|sendBeacon|WebSocket|googleapis|LIFE\b/.test(w)) out.push('不能碰登入、Google 或紀錄');
    if ((w.match(/getCurrentPosition/g) || []).length !== 1 || /watchPosition/.test(w)) out.push('只能在按下按鈕時問一次位置'); check('窗外的天氣只連 Open-Meteo、只送大概的位置', out); }
  // 開場那一行小程式：內容安全規則記的指紋要跟著改，不然它不會跑
  { const h = read('life/index.html'), L = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => crypto.createHash('sha256').update(m[1]).digest('base64')); check('開場的行內程式和內容安全規則的指紋相同', L.length === 1 && h.includes(`'sha256-${L[0]}'`) ? [] : ['應該是 sha256-' + L.join()]); }
  // 窗外的海和天可以是藍的（house/light.js 只有風景的顏色），介面不行
  check('生活節奏沒有藍色', files.filter(f => f !== 'life/' + THIRD && f !== 'life/house/light.js' && /^life\/.*\.(css|[mc]?js|html|svg|webmanifest)$/.test(f)).flatMap(f => read(f).split('\n').flatMap((l, i) => blues(l).map(c => `${f}:${i + 1} ${c}`))));
}
// 7. 孩子的理財頁：畫面上每顆按鈕都接得到動作（v1.5.1 拿掉離開鈕時，把小帳本換頁的動作一起拿掉了，沒有人發現）
{
  const s = read('money/app.js'), used = new Set(), at = s.indexOf('var ACT = {'), body = s.slice(at, s.indexOf('\n};', at));
  for (const re of [/\bbtn\('(\w+)'/g, /data-act="(\w+)"/g, /\bpad\('(\w+)'/g, /\bpicks\(\w+, '(\w+)'/g, /\bconfirmSheet\([^\n]*?, '(\w+ok)'/g]) for (const m of s.matchAll(re)) used.add(m[1]);
  const have = new Set([...body.matchAll(/(?:^|[\s,{])(\w+): (?:function|\w+[,\n ])/g)].map(m => m[1]));
  check('理財頁每顆按鈕都接得到動作', at < 0 || used.size < 20 ? ['讀不到 money/app.js 的按鈕'] : [...used].filter(k => !have.has(k)));
}
// 8. 成長管理室（manage/）：每顆按鈕接得到動作、每個抽屜存在；三個主題的週次算法和駕駛艙畫面一樣、內建主題曲都在；三處版本號相同
{
  const M = ['app.js', 'pc.js', 'pages.js', 'news.js', 'money.js'].map(f => read('manage/' + f)).join('\n'), used = new Set(), sheets = new Set();
  for (const re of [/\bbtn\((?:[^'()]*\?)?'(\w+)'/g, /data-a="(\w+)"/g]) for (const m of M.matchAll(re)) used.add(m[1]);
  const at = M.indexOf('var A={'), body = M.slice(at, M.indexOf('\n};', at)), have = new Set([...body.matchAll(/^  (\w+):function/gm), ...M.matchAll(/\bA\.(\w+)=function/g)].map(m => m[1]));
  check('成長管理室每顆按鈕都接得到動作', used.size < 60 ? ['讀不到按鈕'] : [...used].filter(k => !have.has(k)));
  for (const re of [/openSheet\('(\w+)'/g, /btn\('sheet',[^\n]*?dA\(\{s:'(\w+)'/g]) for (const m of M.matchAll(re)) sheets.add(m[1]);
  const defs = new Set([...M.matchAll(/(?:var SHEETS=|Object\.assign\(APP\.SHEETS,)\{([\s\S]*?)\}/g)].flatMap(m => [...m[1].matchAll(/'?(\w+)'?:\w+/g)].map(x => x[1])));
  check('成長管理室每個抽屜都有定義', [...sheets].filter(k => !defs.has(k)));
  const sc = read('cockpit/scene.js'), mf = read('star/music-file.js'), ord = t => (t.match(/ORDER = \[([^\]]+)\]/) || [])[1], out = [];
  if (!ord(sc) || ord(sc).replace(/\s/g, '') !== ord(mf).replace(/\s/g, '')) out.push(`順序不同：${ord(sc)}／${ord(mf)}`);
  const base = (mf.match(/PLACE_BASE = '([\d-]+)'/) || [])[1]; if (!base || !sc.includes(base)) out.push('起算日不同：' + base);
  ['c', 'a', 'b'].forEach(k => { if (!files.includes(`cockpit/a/music/${k}.mp3`)) out.push(`少了 cockpit/a/music/${k}.mp3`); });
  const sg = [...((read('star/settings-map.js').match(/STEP_SONGS = \{([^}]+)\}/) || [])[1] || '').matchAll(/(\w+):/g)].map(m => m[1]); if (!sg.length) out.push('讀不到內建的步驟歌'); sg.forEach(k => { if (!files.includes(`cockpit/a/music/${k}.mp3`)) out.push(`少了 cockpit/a/music/${k}.mp3`); });
  check('主題曲與步驟歌的檔案都在、週次和駕駛艙一樣', out);
  const v = (read('manage/boot.js').match(/VERSION = '([\d.]+)'/) || [])[1]; check('成長管理室的版本號一致', [...read('manage/index.html').matchAll(/\?v=([\d.]+)/g)].filter(m => m[1] !== v).map(m => m[1] + ' ≠ ' + v));
}
ok.forEach(n => console.log('✓ ' + n)); bad.forEach(([n, l]) => console.log('✗ ' + n + '\n    ' + l.slice(0, 20).join('\n    ')));
process.exit(bad.length ? 1 : 0);
