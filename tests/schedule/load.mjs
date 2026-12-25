// 在 node 裡載入行程頁的純邏輯檔（parse.js、rules.js），不需要瀏覽器。
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAW } from './fixtures.mjs';
export const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../schedule');
const { buildSettings } = await import(path.join(DIR, 'settings-map.js'));
export { buildSettings };

export function loadRules(raw = RAW) {
  const ctx = vm.createContext({ console, Intl, Date, SETTINGS: buildSettings(raw) }); ctx.window = ctx;
  for (const f of ['parse.js', 'rules.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
  ctx.SM.projOK = n => ['測試專案', '公司專案', '家庭專案'].includes(n); // 頁面平常由設定表的專案清單提供
  return { SM: ctx.SM, RS: ctx.RS, S: ctx.SETTINGS };
}
/** 跨 vm 的物件拿來比對前先轉成一般物件 */
export const plain = x => JSON.parse(JSON.stringify(x));
