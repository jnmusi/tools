// 伸展語音包與問題回報：假資料模式。語音包是當場做的小 zip，內容是編的位元組。
import zlib from 'node:zlib';
import { fakeVoice } from './fake-voice.mjs';
const zip = files => { const A = [], C = []; let at = 0; for (const [n, body] of files) { const f = Buffer.from(n), b = Buffer.from(body), h = Buffer.alloc(30), c = Buffer.alloc(46), crc = zlib.crc32(b); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(b.length, 18); h.writeUInt32LE(b.length, 22); h.writeUInt16LE(f.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(crc, 16); c.writeUInt32LE(b.length, 20); c.writeUInt32LE(b.length, 24); c.writeUInt16LE(f.length, 28); c.writeUInt32LE(at, 42); A.push(h, f, b); C.push(c, f); at += 30 + f.length + b.length; } const D = Buffer.concat(C), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(D.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...A, D, e]); };
export default ({ demo, assert }) => {
  const Z = [...zip([['a.mp3', 'AAAA'], ['b.mp3', 'x'.repeat(70000)], ['中文.mp3', 'CC']])], D = 'dialog';
  const put = t => t.run(z => { LIFE.photo.demoFiles.set('pack1', new Blob([new Uint8Array(z)])); LIFE.cfg = (k => (a, b) => a === 'rehab.pack_file_id' ? 'pack1' : k(a, b))(LIFE.cfg); }, Z);
  demo('伸展語音包', '只讀目錄和要的那一句，內容一個位元組都不差；沒有的回沒有', async t => {
    await put(t); assert.equal(await t.run(() => LIFE.rehab.pack.open()), 'ready'); assert.equal(await t.run(() => LIFE.rehab.voice.real), true);
    assert.deepEqual(await t.run(async () => { const B = new Map(), mk = URL.createObjectURL; URL.createObjectURL = b => { const u = mk.call(URL, b); B.set(u, b); return u; }; const T = async n => { const u = await LIFE.rehab.pack.url(n); return u ? B.get(u).text() : '沒有'; }; return [await T('a.mp3'), (await T('b.mp3')).length, await T('中文.mp3'), await T('z.mp3')]; }), ['AAAA', 70000, 'CC', '沒有']);
  });
  demo('伸展語音包', '還沒選過：說差一步，不擋著做；沒網路：說先看字做', async t => {
    await t.run(() => { LIFE.cfg = (k => (a, b) => a === 'rehab.pack_file_id' ? 'nope' : k(a, b))(LIFE.cfg); }); await t.click('#main [data-entry=stretch]'); await t.tick(400); assert.match(await t.text('.log-rh-pack'), /選一次語音包/); await t.fits('選語音包'); await t.btn('準備器材', D); await t.tick(200); assert.match(await t.text(D), /器材放手邊/);
  });
  const ear = () => { window.__ear = { on: 0, max: 0, n: 0 }; window.Audio = class { play() { __ear.n++; __ear.max = Math.max(__ear.max, ++__ear.on); this.t = setTimeout(() => { __ear.on--; this.onended(); }, 1000); return Promise.resolve(); } pause() { if (this.t) { clearTimeout(this.t); this.t = 0; __ear.on--; } } }; }, both = `(${ear})();(${fakeVoice})()`, T = { 'desk.first': '我們開始。第一個。', 'desk.next': '下一個。', 'desk.last': '最後一個。', 'desk.left10': '還有十秒。', 'desk.in1': '慢慢吸氣。', 'desk.out1': '慢慢吐氣。', 'desk.in': '吸氣。', 'desk.out': '吐氣。', 'desk.calf_raise.how': '腳跟慢慢離地，停一下，再慢慢放下。站不穩就扶著桌子。', 'desk.calf_raise.end': '腳跟踩回地上。' };
  const D2 = [...zip(Object.keys(T).concat('desk.name.a1').map(k => [k + '.mp3', 'x'.repeat(32000)]))], give = (t, name) => t.run(async ([z1, z2, T, name]) => { LIFE.photo.demoFiles.set('p1', new Blob([new Uint8Array(z1)])); LIFE.photo.demoFiles.set('p2', new Blob([new Uint8Array(z2)])); LIFE.cfg = (k => (a, b) => a === 'rehab.pack_file_id' ? 'p1, p2' : k(a, b))(LIFE.cfg);
    const w = (k, t) => LIFE.store.add('rehab_cues', { cue_code: k, cue_group: k, tone: 'plain', cue_text: t, file_name: k + '.mp3' }); for (const k in T) w(k, T[k]); w('desk.name.a1', name || LIFE.cfgList('stretch.action').find(x => x.code === 'a1').value); }, [Z, D2, T, name]);
  const begin = async t => { await t.click('#main [data-entry=stretch]'); await t.small(); await t.tick(300); await t.btn('跟著做', D); await t.tick(3500); };
  demo('伸展語音包', '起身伸展：兩包一起讀，有錄音就放錄音、不用內建語音；動作改過名字就不拿舊錄音念', async t => {
    await give(t); await begin(t); await t.tick(4000); assert.ok(await t.run(() => __ear.n) >= 3); assert.equal(await t.run(() => __ear.max), 1, '一次只念一句'); assert.equal(await t.run(() => __tts.said.length), 0); assert.deepEqual(await t.run(() => [LIFE.rehab.pack.sec('a.mp3') > 0, LIFE.rehab.pack.sec('desk.first.mp3')]), [true, 1]);
  }, { init: both });
  demo('伸展語音包', '起身伸展：動作改過名字，那一句改用內建語音，不念舊名字', async t => { await give(t, '別的名字'); await begin(t); assert.match(await t.run(() => __tts.said.map(x => x.text).join()), /第一個/); }, { init: both });
  demo('問題回報', '從「更多」進去，寫了就存一列；空的不收；看得到最近回報的', async t => {
    await t.run(() => LIFE.feedback()); await t.tick(200); await t.btn('送出', D); await t.tick(100); assert.equal(await t.run(() => LIFE_DEMO.rows('feedback').length), 0);
    await t.fill('哪裡有問題', '字太小'); await t.btn('送出', D); await t.tick(600); const r = await t.run(() => LIFE_DEMO.rows('feedback')); assert.equal(r.length, 1); assert.deepEqual([r[0].content, r[0].status, !!r[0].app_version], ['字太小', 'open', true]);
    await t.run(() => LIFE.feedback('伸展')); await t.tick(300); assert.match(await t.text('.log-fb'), /還沒改[\s\S]*字太小/); await t.fits('問題回報');
    await t.click(D + ' button[aria-label="關閉"]'); await t.tick(1500); await t.run(() => LIFE.store.add('feedback', { content: '字太小', status: 'done', reply: '放大了' })); await t.run(() => LIFE.feedback('伸展')); await t.tick(300); const x = await t.text('.log-fb'); assert.match(x, /改好了[\s\S]*字太小[\s\S]*放大了/); assert.doesNotMatch(x, /還沒改/);
  });
};
