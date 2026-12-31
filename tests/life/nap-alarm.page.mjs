// 午休鬧鐘的情境（喇叭是假的，跟著測試時鐘走）：鎖屏照響、來電打斷、延後、鎖屏按鈕、被擋、頁面被停住或關掉、實測與記錄、不宣稱保證。最後一個用真的播放。
import { fresh, last } from './log-seed.mjs';
import { fakeAudio } from './fake-voice.mjs';
import { launch, ROOT, BASE } from '../schedule/browser.mjs';
import fs from 'node:fs';
const M = 60e3;
const init = `(${fakeAudio})(); window.__hide = v => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
  if (navigator.mediaSession) { window.__keys = {}; navigator.mediaSession.setActionHandler = (a, f) => { __keys[a] = f; }; }`;
const world = more => ({ get fake() { return fresh(more).fake; }, init });
export default ({ google, row, assert }) => {
  const eq = assert.deepEqual, has = assert.match, open = async t => { await t.click('#main [data-entry=nap]'); }, go = async (t, n = '10 分') => { await open(t); await t.btn(n, 'dialog'); await t.btn('開始午休', 'dialog'); }, check = t => t.run(() => LIFE.keep('nap-check'));
  const sent = t => t.until(() => !LIFE.store.status().pending && !LIFE.keep('nap'), '送完');
  const far = async (t, m) => { await t.D.ctx.clock.fastForward(m * M - 2000); await t.tick(2000); }; // 跳過中間：計時器只補跑一次，假喇叭照時鐘往前走。不要跳過到點那一刻
  google('午休鬧鐘', '鎖屏：聲音一直在播，到點音軌接上鈴聲，鎖屏上寫幾點叫你；按掉才停', async t => {
    await go(t, '25 分'); eq(await t.run(() => __audio.on()), 1); eq(await t.run(() => navigator.mediaSession.metadata.title), '午休中，10:30 叫你'); has(await t.text('.log-night footer'), /這台還沒驗證過，請另設手機鬧鐘/); assert.doesNotMatch(await t.text('.log-night'), /保證|一定會/);
    await t.run(() => __hide(true)); await far(t, 24); eq(await t.count('.alarm'), 0); eq(await t.run(() => LIFE.track.ringing()), false); await far(t, 1); await t.tick(2000); eq(await t.run(() => LIFE.track.ringing()), true); eq(await t.count('.alarm'), 1); assert.doesNotMatch(await t.text('.alarm'), /晚了/);
    await far(t, 12); eq(await t.run(() => LIFE.track.ringing()), true); await t.run(() => __hide(false)); await t.btn('起來了', '.alarm'); await t.tick(500); eq(await t.run(() => [__audio.on(), LIFE.track.state(), navigator.mediaSession.metadata]), [0, 'off', null]); eq(await check(t), null);
  }, world());
  google('午休鬧鐘', '再睡 5 分鐘：重新走一段，時間到再響；可以一直延後', async t => {
    await go(t); await far(t, 9.9); await t.tick(7000); await t.btn('再睡 5 分鐘', '.alarm'); await t.tick(300); eq(await t.count('.alarm'), 0); has(await t.text('.log-night'), /10:20 叫你/); eq(await t.run(() => LIFE.track.ringing()), false); await far(t, 4.8); eq(await t.count('.alarm'), 0); await t.tick(13000); eq(await t.count('.alarm'), 1); eq(await t.run(() => LIFE.track.ringing()), true);
    await t.btn('再睡 5 分鐘', '.alarm'); await far(t, 4.9); await t.tick(8000); await t.btn('起來了', '.alarm'); await t.tick(500); await sent(t); eq(last(t, 'naps', ['op', 'planned_min', 'duration_min']), ['correct', 10, 20]);
  }, world());
  google('午休鬧鐘', '鎖屏上的暫停：睡覺中碰到不會停；響的時候按就是起來了', async t => {
    await go(t); await t.run(() => __keys.pause()); await t.tick(2000); eq(await t.run(() => __audio.on()), 1); await far(t, 9.8); await t.tick(13000); eq(await t.count('.alarm'), 1); await t.run(() => __keys.pause()); await t.tick(500); eq(await t.count('.alarm'), 0); await sent(t); eq(last(t, 'naps', ['duration_min']), [10]);
  }, world());
  google('午休鬧鐘', '來電把聲音停掉三分鐘：畫面說正在接，接回來後對時，還是準時響', async t => {
    await go(t); await t.tick(2 * M); await t.run(() => { __audio.cut(); const P = window.Audio.prototype; P._p = P.play; P.play = () => Promise.reject(new DOMException('x', 'AbortError')); }); await t.tick(2000); has(await t.text('.log-night footer'), /聲音被打斷了，正在接回來/); await far(t, 3); eq(await t.run(() => __audio.on()), 0);
    await t.run(() => { const P = window.Audio.prototype; P.play = P._p; }); await t.tick(31000); eq(await t.run(() => __audio.on()), 1); assert.doesNotMatch(await t.text('.log-night footer'), /打斷/); await far(t, 4); eq(await t.count('.alarm'), 0); await t.tick(30 * 1000); assert.ok(await t.count('.alarm') === 1 && await t.run(() => LIFE.track.ringing())); eq(await check(t), null);
  }, world());
  google('午休鬧鐘', '重新整理後瀏覽器擋住聲音：那一條寫斷了，點一下接回來', async t => {
    await go(t, '25 分'); await t.page.addInitScript(() => { __audio.mode = 'blocked'; }); await t.page.reload(); await t.until(() => window.google, '重新登入'); await t.inside(); has(await t.text('#live'), /10:30 叫你。鬧鐘的聲音斷了，點這裡接回來/); await t.run(() => { __audio.mode = 'ok'; }); await t.click('.lv'); await t.tick(500); eq(await t.run(() => __audio.on()), 1); eq(await t.text('#live'), '午休中，10:30 叫你'); await far(t, 24.9); await t.tick(8000); eq(await t.run(() => LIFE.track.ringing()), true);
  }, world());
  google('午休鬧鐘', '頁面被系統停住，晚了四分鐘才醒：馬上響，說晚了多久、為什麼，這台記成沒過', async (t, D) => {
    await go(t); await t.tick(2 * M); await D.ctx.clock.fastForward(12 * M); await t.tick(1500); has(await t.text('.alarm'), /晚了 4 分才叫：頁面大約 10:0\d 就被手機停掉或關掉了，下次請另設手機鬧鐘/); const r = await check(t); eq([r.ok, r.late > 230 && r.late < 260], [false, true]); await t.btn('起來了', '.alarm'); await t.tick(500); await open(t); has(await t.text('.log-vd'), /測試沒過：頁面大約/);
  }, world());
  google('午休鬧鐘', '頁面被系統關掉、一小時後才打開：說沒叫到、從幾點開始停的，下次開始前還會提醒', async (t, D) => {
    await go(t); await far(t, 3); await t.page.close(); await D.ctx.clock.fastForward(60 * M); const u = await D.tab(); await u.page.goto(BASE + '/life/'); await u.inside(); has(await u.text('#live'), /剛才沒叫到你/); await u.click('.lv'); has(await u.text('dialog'), /10:15 要叫你，沒有叫到：頁面大約 10:0[78] 就被手機停掉或關掉了/); eq(await u.count('.alarm'), 0); await u.fill('醒來的時刻', '10:40'); await u.btn('記下', 'dialog'); await u.tick(500); await open(u); has(await u.text('.log-vd'), /測試沒過[\s\S]*請另設手機鬧鐘/);
  }, world());
  google('午休鬧鐘', '兩個分頁：只有一個出聲，在那邊按掉兩邊都收起來', async (t, D) => {
    await go(t); await t.tick(6000); const u = await D.tab(); await u.page.goto(BASE + '/life/'); await u.inside(); eq(await u.run(() => __audio.on()), 0); has(await u.text('#live'), /10:15 叫你/); await t.btn('起來了', 'dialog'); await t.tick(1000); await u.tick(1000); eq(await u.text('#live'), '');
  }, world());
  const two = async (t, D) => { await go(t); await t.tick(6000); const u = await D.tab(); await u.page.goto(BASE + '/life/'); await u.inside(); await far(t, 9.8); await t.tick(8000); eq([await t.count('.alarm'), await u.count('.alarm')], [1, 1]); eq((await t.run(() => __audio.on())) + (await u.run(() => __audio.on())), 1, '只有一邊出聲'); return u; };
  google('午休鬧鐘', '兩個分頁都在響：在另一邊按起來了，這邊馬上收掉、停聲音，只寫一次', async (t, D) => {
    const u = await two(t, D); await u.btn('起來了', '.alarm'); await t.tick(1200); eq([await t.count('.alarm'), await t.run(() => [__audio.on(), LIFE.track.state()])], [0, [0, 'off']]); await sent(t); await sent(u); await t.tick(15000); eq([await t.text('#live'), await u.text('#live')], ['', '']); eq(t.fake.rows('naps').map(r => r.op), ['create', 'correct']); eq(await t.count('.alarm') + await u.count('.alarm'), 0);
  }, world());
  google('午休鬧鐘', '兩個分頁都在響：在另一邊按再睡，這邊收掉改等新的時刻，不搶聲音；到點兩邊再響，按掉只寫一次', async (t, D) => {
    const u = await two(t, D); await u.btn('再睡 5 分鐘', '.alarm'); await t.tick(1200); eq([await t.count('.alarm'), await t.run(() => __audio.on()), await u.run(() => __audio.on())], [0, 0, 1]); has(await t.text('#live'), /10:20 叫你/); await far(t, 4.8); eq(await t.count('.alarm'), 0); await t.tick(14000); eq([await t.count('.alarm'), await u.count('.alarm')], [1, 1]); await t.btn('起來了', '.alarm'); await u.tick(1200); eq([await u.count('.alarm'), await u.run(() => __audio.on())], [0, 0]); await sent(t); await t.tick(5000); eq(t.fake.rows('naps').map(r => r.op), ['create', 'correct']);
  }, world());
  google('午休鬧鐘', '兩個分頁都在響：出聲的那一邊被關掉，另一邊接著響', async (t, D) => { const u = await two(t, D), a = await t.run(() => __audio.on()), [x, y] = a ? [t, u] : [u, t]; await x.page.close(); await y.tick(17000); eq(await y.run(() => LIFE.track.ringing()), true); await y.btn('起來了', '.alarm'); await sent(y); }, world());
  google('午休鬧鐘', '響過但沒按就關掉：再打開說響過、沒按掉，不說沒叫到，也不把這台記成沒過', async (t, D) => {
    await go(t); await far(t, 9.9); await t.tick(14000); eq(await t.run(() => LIFE.track.ringing()), true); await t.page.close(); await D.ctx.clock.fastForward(4 * M); const u = await D.tab(); await u.page.goto(BASE + '/life/'); await u.inside(); has(await u.text('.alarm'), /剛才響過，還沒按掉/); eq(await check(u), null); await u.page.close();
    await D.ctx.clock.fastForward(30 * M); const w = await D.tab(); await w.page.goto(BASE + '/life/'); await w.inside(); has(await w.text('#live'), /鬧鐘響過，午休還沒記幾點醒/); await w.click('.lv'); has(await w.text('dialog'), /鬧鐘有響過，但沒有按掉/); eq(await check(w), null);
  }, world());
  // ---- 實測 ----
  google('鬧鐘測試', '30 秒：鎖屏有響、按有響，記下差幾秒；還要過 3 分鐘才算驗證過', async t => {
    await open(t); has(await t.text('.log-vd'), /這台還沒驗證過，請另設手機鬧鐘/); has(await t.text('.log-ck2'), /網頁看不到媒體音量/); await t.fits('午休表單'); await t.btn('30 秒後響一次', 'dialog'); await t.fits('測試'); await t.run(() => __hide(true)); await t.tick(28000); eq(await t.run(() => LIFE.track.ringing()), false); await t.tick(4000); eq(await t.run(() => LIFE.track.ringing()), true); await t.run(() => __hide(false)); await t.tick(3000); has(await t.text('.log-test'), /你剛才有聽到鈴聲嗎/); await t.btn('有響', 'dialog'); await t.tick(300);
    const r = await check(t); eq([r.ok, r.hid, r.sec, r.late <= 1], [true, true, 30, true]); eq(await t.run(() => __audio.on()), 0); has(await t.text('.log-vd'), /鎖屏 30 秒有響，差 [01] 秒。再過一次 3 分鐘才算數/); await t.btn('3 分鐘後響一次', 'dialog'); await t.run(() => __hide(true)); await far(t, 2.9); await t.tick(9000); await t.run(() => __hide(false)); await t.btn('有響', 'dialog'); await t.tick(300); has(await t.text('.log-vd.ok'), /鎖屏 3 分鐘後有響[\s\S]*重要的事仍請另設/);
    await t.btn('開始午休', 'dialog'); await t.tick(300); has(await t.text('.log-night footer'), /可以鎖屏[\s\S]*測過/); eq(t.fake.rows('naps').length, 1);
  }, world());
  google('鬧鐘測試', '沒響、晚響、畫面亮著、測到一半頁面沒了：都不算過，寫明原因', async (t, D) => {
    const test = async f => { await t.btn('30 秒後響一次', 'dialog'); await f(); await t.tick(300); return t.text('.log-vd'); }; await open(t);
    has(await test(async () => { await t.tick(31000); await t.btn('有響', 'dialog'); }), /有響，但當時畫面亮著，還沒試過鎖屏。請另設/); has(await test(async () => { await t.run(() => __hide(true)); await t.tick(31000); await t.btn('沒響', 'dialog'); }), /沒過：頁面有播，但你沒聽到/);
    has(await test(async () => { await t.run(() => __hide(true)); await D.ctx.clock.fastForward(75000); await t.tick(1500); await t.btn('有響', 'dialog'); }), /沒過：晚了 4\d 秒才響/); await t.run(() => { const P = window.Audio.prototype; P._p = P.play; P.play = () => new Promise(() => {}); }); has(await test(async () => { await t.tick(40000); has(await t.text('.log-test'), /沒有準時播出來/); await t.btn('沒響', 'dialog'); await t.run(() => { const P = window.Audio.prototype; P.play = P._p; }); }), /沒過：聲音沒有播出來/);
    await t.btn('30 秒後響一次', 'dialog'); await t.page.close(); await D.ctx.clock.fastForward(60000); const u = await D.tab(); await u.page.goto(BASE + '/life/'); await u.inside(); await open(u); has(await u.text('.log-vd'), /沒過：測試時頁面被關掉了/);
  }, world());
  google('午休鬧鐘', '通知：按開始才要權限；到點發一則，會震動；通知上的按鈕接得到', async t => {
    eq(await t.run(() => __n.asked), 0); await go(t); await t.tick(300); eq(await t.run(() => __n.asked), 1); await far(t, 9.9); await t.tick(8000); let s = await t.run(() => __n.sent); eq(s.length, 1); eq([s[0].tag, s[0].requireInteraction, s[0].vibrate.length > 3, s[0].actions.map(a => a.title)], ['life-nap', true, true, ['起來了', '再 5 分鐘']]); await t.run(() => __hide(true)); await t.tick(31000); assert.ok((await t.run(() => __n.sent.length)) >= 3);
    await t.run(() => __n.msg('snooze')); await t.tick(500); eq(await t.count('.alarm'), 0); const n = await t.run(() => __n.sent.length); await t.tick(60000); eq(await t.run(() => __n.sent.length), n); await far(t, 3.9); await t.tick(8000); eq(await t.count('.alarm'), 1); await t.run(() => __n.msg('up')); await t.tick(500); await sent(t); eq(await t.count('.alarm'), 0); eq(last(t, 'naps', ['op']), ['correct']);
  }, { get fake() { return fresh().fake; }, init: init + `;(() => { const N = window.__n = { asked: 0, sent: [], perm: 'default' }, T = new EventTarget(); window.Notification = { get permission() { return N.perm; }, requestPermission: async () => { N.asked++; return N.perm = 'granted'; } }; T.getRegistration = async () => ({ showNotification: async (t, o) => { N.sent.push(o); }, getNotifications: async () => [] }); T.register = async () => {}; T.ready = new Promise(() => {}); N.msg = v => { const e = new Event('message'); e.data = { nap: v }; T.dispatchEvent(e); }; Object.defineProperty(navigator, 'serviceWorker', { value: T, configurable: true }); })()` });
  // ---- 真的播放：不用假時鐘、不用假喇叭 ----
  row('午休鬧鐘', '真的瀏覽器：四秒後音軌自己接上鈴聲；前段很小聲但高於 Chrome 認定有聲音的門檻；一天長的音軌也開得起來', async () => {
    const b = await launch(), ctx = await b.newContext(), p = await ctx.newPage(); try {
      await p.route('**/*', r => { const f = ROOT + new URL(r.request().url()).pathname; return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(f) }) : r.fulfill({ contentType: 'text/html', body: '<meta http-equiv="Content-Security-Policy" content="' + fs.readFileSync(ROOT + '/life/index.html', 'utf8').match(/Content-Security-Policy" content="([^"]+)"/)[1].replace("script-src 'self'", "script-src 'self' 'unsafe-inline'") + '"><button>go</button>' }); }); await p.goto(BASE + '/x'); await p.evaluate(() => { window.LIFE = {}; }); await p.addScriptTag({ url: BASE + '/life/nap-sound.js' });
      await p.evaluate(() => { document.querySelector('button').onclick = () => { window.S = []; window.due = Date.now() + 4000; LIFE.track.start({ until: due, title: 't', onring: ms => { window.late = ms; }, onstate: s => S.push(s) }); }; }); await p.click('button'); await p.waitForTimeout(5500); const r = await p.evaluate(() => ({ late: window.late, S, live: LIFE.track.ringing() })); assert.ok(Math.abs(r.late) < 1500 && r.live && r.S[0] === 'on', JSON.stringify(r));
      const x = await p.evaluate(async () => { LIFE.track.stop(); const rms = async (w, a, n) => { const v = new Int16Array(await w.slice(44 + a * 16000, 44 + (a + n) * 16000).arrayBuffer()); return 20 * Math.log10(Math.sqrt(v.reduce((s, q) => s + q * q, 0) / v.length) / 32768); }; const w = LIFE.track.wav(10); const L = LIFE.track.wav(24 * 3600), a = new Audio(URL.createObjectURL(L)); a.volume = 1; await new Promise((ok, no) => { a.onloadedmetadata = ok; a.onerror = () => no(new Error('開不起來')); }); a.currentTime = 24 * 3600 + 5; await new Promise(ok => { a.onseeked = ok; }); return { hum: await rms(w, 2, 4), soft: await rms(w, 10, 2), loud: await rms(w, 32, 4), dur: a.duration, at: a.currentTime }; });
      assert.ok(x.hum > -65 && x.hum < -45, '前段 ' + x.hum); assert.ok(x.loud > -10 && x.soft < x.loud - 8, `鈴聲 ${x.soft}→${x.loud}`); assert.ok(x.dur > 24 * 3600 + 600 && x.at > 24 * 3600);
    } finally { await b.close(); }
  });
};
