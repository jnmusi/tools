// 禁用字檢查：查現行檔案，也查這次要推的每一筆提交（訊息、作者名、檔名、加進來的每一行；中途加了又刪也算）。
// 清單不在這個 repo：GitHub 上從加密的 secret 來（環境變數 FORBIDDEN_WORDS），本機從 repo 外的檔案來（FORBIDDEN_WORDS_FILE）。
// 只報在哪裡，不印是哪個字。沒有清單就算沒過，不默默放行。
// 用法：node tests/checks/forbidden.mjs [起點提交] [終點提交，預設 HEAD]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const file = process.env.FORBIDDEN_WORDS_FILE || path.join(os.homedir(), '.config/forbidden-words.txt');
const src = process.env.FORBIDDEN_WORDS || (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const words = [...new Set(src.split(/[\r\n,、]+/).map(w => w.trim().toLowerCase()).filter(w => w.length >= 2))];
if (!words.length) { console.log('✗ 禁用字：沒有清單可以比對，先停下（GitHub 上要有 FORBIDDEN_WORDS 這個 secret）'); process.exit(2); }

// 只報清單有幾個字，方便確認沒有漏貼；在 GitHub 上用 notice 才看得到
console.log((process.env.GITHUB_ACTIONS ? '::notice::' : '') + '禁用字清單共 ' + words.length + ' 個字');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 29 }), hit = s => { const t = s.toLowerCase(); return words.some(w => t.includes(w)); };
const name = f => hit(f) ? '（檔名本身含禁用字）' : f, out = new Set();
const [from, to = 'HEAD'] = process.argv.slice(2);

for (const f of git('ls-tree', '-r', '-z', '--name-only', to).split('\0').filter(Boolean)) {
  if (hit(f)) out.add('現行檔案｜' + name(f));
  if (/\.(png|jpg|jpeg|webp|gif|ico|woff2?|mp3|mp4)$/i.test(f)) continue;
  git('show', `${to}:${f}`).split('\n').forEach((l, i) => { if (hit(l)) out.add(`現行檔案｜${name(f)}:${i + 1}`); });
}
if (from) for (const c of git('rev-list', `${from}..${to}`).split('\n').filter(Boolean)) {
  const id = c.slice(0, 7);
  if (hit(git('show', '-s', '--format=%an%n%ae%n%cn%n%ce%n%B', c))) out.add(`提交 ${id}｜訊息或作者名`);
  let f = ''; git('show', '-m', '--first-parent', '--format=', '--unified=0', '--no-color', c).split('\n').forEach(l => { if (l.startsWith('+++ ')) { f = l.slice(6); if (hit(f)) out.add(`提交 ${id}｜${name(f)}`); } else if (l[0] === '+' && hit(l)) out.add(`提交 ${id}｜${name(f)}`); });
}
if (out.size) { console.log('✗ 禁用字：' + out.size + ' 處（不印字，只列位置）\n    ' + [...out].slice(0, 40).join('\n    ')); process.exit(1); }
console.log('✓ 禁用字：沒有命中');
