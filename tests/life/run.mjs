// 生活節奏頁的情境測試。這個資料夾裡 *.page.mjs 都會跑：base 是地基，eat 開頭是吃飯節奏，log 與 home 開頭是首頁與日常紀錄。
// 用法：node life/run.mjs（可加關鍵字只跑一部分，例如 node life/run.mjs 補送）
// 分份跑：SHARD=2/6 只跑第 2 份；照順序輪流分，慢的 3D 情境才不會擠在同一份。沒設就全部跑
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, suite } from './harness.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url)), b = await launch(), { T, api } = suite(b);
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.page.mjs')).sort()) (await import('./' + f)).default(api);
const key = process.argv[2] || '', [part, of] = (process.env.SHARD || '1/1').split('/').map(Number);
if (!(part >= 1 && part <= of)) throw new Error('SHARD 要像 2/6，現在是 ' + process.env.SHARD);
const L = T.filter(x => (x.area + '｜' + x.name).includes(key)).filter((x, i) => i % of === part - 1); let bad = 0;
for (const x of L) {
  try { await x.fn(); console.log(`✓ ${x.area}｜${x.name}`); }
  catch (e) { bad++; console.log(`✗ ${x.area}｜${x.name}\n    ${(e.stack || String(e)).split('\n').slice(0, 9).join('\n    ')}`); }
}
await b.close();
console.log(`\n生活節奏情境 ${L.length} 個，通過 ${L.length - bad}，沒過 ${bad}`);
process.exit(bad || !L.length ? 1 : 0);
