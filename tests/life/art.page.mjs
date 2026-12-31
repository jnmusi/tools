// 圖上的互動：杯子、盤子、午休的月亮、夜色與天亮、用餐的人、藥盒、藥瓶、首頁小圖。每一種都試拖、試鍵盤，再看寫進去的數字。
import { fresh, last, rawRow, settings } from './log-seed.mjs';
const enter = async (t, id) => { await t.click(`#main [data-entry=${id}]`); await t.tick(700); };
/** 在圖上按著拖：點的位置用圖自己的座標 */
const drag = async (t, sel, pts) => {
  const b = await t.run(s => { const e = document.querySelector(s + ' svg'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), v = e.viewBox.baseVal; return { x: r.x, y: r.y, k: r.width / v.width }; }, sel), m = t.page.mouse, at = p => [b.x + p[0] * b.k, b.y + p[1] * b.k];
  await m.move(...at(pts[0])); await m.down(); for (const p of pts.slice(1)) await m.move(...at(p), { steps: 6 }); await m.up(); await t.tick(500);
};
const round = (c, r, deg) => [c + r * Math.sin(deg * Math.PI / 180), c - r * Math.cos(deg * Math.PI / 180)];
const press = async (t, sel, ...keys) => { await t.page.locator(sel).focus(); for (const k of keys) await t.page.keyboard.press(k); await t.tick(500); };
const CUP = '.art-cup .art-pad', num = t => t.page.locator('[aria-label="自己填水量"]').inputValue();

export default ({ demo, google, assert }) => {
  const eq = assert.deepEqual, has = assert.match;
  google('圖', '喝水：拖水面會吸在刻度上，也能停在中間；方向鍵一樣；記下的就是杯子裡的量', async t => {
    await enter(t, 'water'); eq(await num(t), '150'); await drag(t, CUP, [[80, 190], [80, 44]]); eq(await num(t), '330'); assert.equal(await t.count('.art-tick[aria-pressed=true]'), 1);
    await drag(t, CUP, [[80, 60], [80, 100]]); const v = +await num(t); assert.ok(v > 180 && v < 230 && v % 10 === 0, String(v)); await press(t, CUP, 'ArrowUp'); eq(+await num(t), v + 10); eq(await t.run(s => document.querySelector(s).getAttribute('aria-valuetext'), CUP), v + 10 + ' cc');
    await t.btn('記下', 'dialog'); await t.tick(900); eq(last(t, 'water_logs', ['amount_ml']), [v + 10]); assert.equal(await t.count('dialog'), 0);
  }, fresh());
  google('圖', '喝水：下次先倒好上次的量，打開再按一下就記完；連點只記一筆；今天喝過的一次一個小杯子', async t => {
    await enter(t, 'water'); assert.equal(await t.count('.art-cups'), 0); await t.btn('330 cc', 'dialog'); await t.btn('記下', 'dialog'); await t.tick(900); await enter(t, 'water'); eq(await num(t), '330'); assert.equal(await t.count('.art-cups svg'), 1);
    await t.run(() => { const b = [...document.querySelectorAll('dialog .sf button')].pop(); b.click(); b.click(); b.click(); }); await t.tick(900); eq(t.fake.rows('water_logs').map(r => r.amount_ml), [330, 330]); await t.btn('復原', '#toast'); await t.tick(400); eq(last(t, 'water_logs', ['op']), ['void']);
  }, fresh());
  google('圖', '喝水：設定不准自己填時，拖到哪都只停在刻度上', async t => { await enter(t, 'water'); assert.equal(await t.count('[aria-label="自己填水量"]'), 0); await drag(t, CUP, [[80, 190], [80, 100]]); has(await t.text('.log-cc'), /^(150|330)\s*cc$/); await press(t, CUP, 'End'); has(await t.text('.log-cc'), /330/); await t.btn('記下', 'dialog'); await t.tick(900); eq(last(t, 'water_logs', ['amount_ml']), [330]); },
    fresh(() => ({ settings: settings().map(r => (r.setting_key === 'water.custom_enabled' ? { ...r, setting_value: 'false' } : r)) })));

  google('圖', '餐點的盤子：點、拖、方向鍵、加減都連動；拖過頭停在全部', async t => {
    await enter(t, 'meal'); const pct = () => t.text('.art-ate output'); has(await pct(), /100%/); await drag(t, '.art-plate', [round(90, 50, 90)]); has(await pct(), /25%/); assert.equal(await t.run(() => document.querySelector('.art-side [aria-pressed=true]').textContent), '四分之一');
    await drag(t, '.art-plate', [100, 160, 215, 236].map(d => round(90, 60, d))); has(await pct(), /65%/); await press(t, '.art-plate', 'ArrowRight'); has(await pct(), /70%/); await t.click('[aria-label="減少吃了幾成"]'); has(await pct(), /65%/);
    await drag(t, '.art-plate', [250, 300, 345, 20, 40].map(d => round(90, 60, d))); has(await pct(), /100%/, '拖過十二點不會跳回零'); await t.btn('一半', 'dialog'); await t.btn('一半', 'dialog'); has(await pct(), /沒有填/); await drag(t, '.art-plate', [round(90, 50, 126)]); await t.fill('標題', '蒸南瓜'); await t.btn('記下', 'dialog'); await t.tick(400); eq(last(t, 'meals', ['title', 'eaten_pct']), ['蒸南瓜', 35]);
  }, fresh());
  google('圖', '更正時拖盤子：熱量照比例換算；原本不是五的倍數也照原樣顯示', async t => {
    await t.click('.log-list .rw', '便當'); await t.btn('更正', 'dialog'); await t.tick(400); has(await t.text('.art-ate output'), /62%/); await t.click('[aria-label="增加吃了幾成"]'); has(await t.text('.art-ate output'), /65%/); await drag(t, '.art-plate', [round(90, 50, 180)]); await t.btn('存更正', 'dialog'); await t.tick(400); eq(last(t, 'meals', ['op', 'eaten_pct', 'energy_kcal']), ['correct', 50, 250]);
  }, fresh(() => ({ meals: [rawRow('meals', 'm1', '2026-03-11T08:00:00+08:00', { title: '便當', eaten_pct: 62, energy_kcal: 310 })] })));

  google('圖', '午休：拖月亮選長度，中間寫幾點叫你；停在清單以外也可以；開始後是夜色，起來了天會亮', async t => {
    await enter(t, 'nap'); await drag(t, '.art-moon .art-pad', [round(140, 112, 60), round(140, 112, 110), round(140, 112, 148)]); has(await t.text('.log-say'), /10:30 叫你\s*睡 25 分/, '靠近清單上的就吸過去'); await drag(t, '.art-moon .art-pad', [round(140, 112, 150), round(140, 112, 211)]); has(await t.text('.log-say'), /10:40 叫你\s*睡 35 分/); assert.equal(await t.count('.log-moon .chp[aria-pressed=true]'), 0);
    await press(t, '.art-moon .art-pad', 'ArrowLeft'); has(await t.text('.log-say'), /睡 30 分/); await t.btn('開始午休', 'dialog'); await t.tick(400); eq(last(t, 'naps', ['planned_min']), [30]); assert.equal(await t.count('.log-night'), 1); const orb = () => t.run(() => document.querySelector('.art-orb').style.transform), a = await orb(); await t.tick(10 * 60e3); assert.notEqual(await orb(), a);
    assert.equal(await t.run(() => { const m = getComputedStyle(document.querySelector('.log-night')).backgroundImage.match(/rgb\([^)]*\)/g).flatMap(c => c.match(/\d+/g).map(Number)); return m.length === 6 && Math.max(...m) < 40; }), true, '夜色要暗'); await t.btn('起來了', 'dialog'); await t.tick(300); assert.equal(await t.count('.log-night.dawn'), 1); has(await t.text('.log-left'), /睡了\s*10 分/); eq(last(t, 'naps', ['op', 'duration_min']), ['correct', 10]); await t.tick(2000); assert.equal(await t.count('dialog'), 0);
  }, fresh());
  google('圖', '午休到點：從夜色亮成早晨，照樣一直響到按下', async t => { await enter(t, 'nap'); await t.btn('開始午休', 'dialog'); await t.tick(10 * 60e3 + 1000); assert.equal(await t.count('.alarm.log-night.dawn .art-night'), 1); assert.equal(await t.count('dialog'), 1); await t.fits('到點'); await t.btn('起來了', '.alarm'); await t.tick(500); eq(last(t, 'naps', ['duration_min']), [10]); }, fresh());

  demo('圖', '用餐的人跟著三個階段換姿勢，暫停時停住', async t => {
    const pose = () => t.run(() => document.querySelector('.art-diner').dataset.pose), seen = []; await t.btn('選好了'); await t.btn('吃第一口'); for (let i = 0; i < 26; i++) { await t.tick(1000); const p = await pose(); if (seen[seen.length - 1] !== p) seen.push(p); } eq(seen.slice(seen[0] === 'dip' ? 1 : 0).slice(0, 5), ['lift', 'chew', 'rest', 'dip', 'lift']);
    await t.btn('暫停'); eq(await pose(), 'stop'); assert.equal(await t.run(() => document.querySelector('.art-diner').getAttribute('aria-hidden')), 'true');
  }, { at: 'eat' });
  google('圖', '吃飯收尾：拖盤子選吃了多少，記進節奏', async t => { await t.btn('吃飯', 'nav'); await t.btn('選好了'); await t.click('[aria-label="多 5 分鐘"]'); await t.run(() => { LIFE.settings.push({ setting_key: 'pace.chew_sec', value_type: 'integer', setting_value: '9' }, { setting_key: 'pace.rest_sec', value_type: 'integer', setting_value: '4' }); }); await t.btn('吃第一口'); await t.tick(60e3); await t.btn('先吃到這裡'); has(await t.text('.art-ate output'), /還沒選/); await drag(t, '.art-plate', [round(90, 50, 40), round(90, 50, 144)]); await t.btn('記下'); await t.tick(500); eq(last(t, 'meal_pace', ['finished_pct', 'is_ended_early']), [40, true]); }, fresh());

  google('圖', '保健品：照早、午、晚分格；點一下吃掉只演一次；沒盤點過的瓶子不畫量', async t => {
    await enter(t, 'supp'); eq(await t.run(() => [...document.querySelectorAll('.log-case section')].map(s => [s.getAttribute('aria-label'), s.querySelectorAll('.log-do').length])), [['早', 1], ['午', 1], ['晚', 1]]); assert.equal(await t.count('.log-do.late'), 1); assert.equal(await t.count('.log-do.wait'), 2);
    await t.click('[data-dose=s1_t1] .log-tk'); assert.equal(await t.count('.art-gulp'), 1); await t.tick(400); await t.btn('剩量', 'dialog'); eq(await t.run(() => [...document.querySelectorAll('.log-supp .rw')].map(r => !!r.querySelector('.art-fill'))), [false, true]); await t.btn('服用', 'dialog'); assert.equal(await t.count('.art-gulp'), 0); assert.equal(await t.count('[data-dose=s1_t1] .art-pills'), 0);
    await t.btn('復原', 'dialog'); await t.tick(400); assert.equal(await t.count('[data-dose=s1_t1] .art-pills'), 1);
  }, fresh());

  const objs = t => t.run(() => Object.fromEntries([...document.querySelectorAll('.room-l')].map(e => [e.dataset.obj, e.dataset.key.replace(/^p-\w+-/, '')])));
  google('圖', '房間：沒有紀錄的東西都是空的，藥盒照今天的次數', async t => { await t.until(() => document.querySelector('.room-pic.ok'), '圖好了'); eq(await objs(t), { nap: '0', mat: '0', plant: '0', body: '[]', plates: '0', supp: 'late,,', meal: '', water: '0', money: '0' }); }, fresh());
  demo('圖', '房間：電量、餐、水、藥盒、身體都跟旁邊的字一樣', async t => { await t.until(() => document.querySelector('.room-pic.ok'), '圖好了'); const o = await objs(t); eq([o.plant, o.meal, o.plates, o.water, o.supp], ['4', 'meal-sweet'.slice(5), '1', '3', 'ok,late,,']); has(o.body, /neck_front.*"level":0\.3/); eq(await t.count('.room-l[data-obj=supp] [data-cell]'), 3, '吃過的那格沒有藥'); eq(await t.count('.room-late polygon'), 1); await t.noScroll(); });
  demo('圖', '減少動態效果：沒有任何動畫，操作照舊', async t => {
    await t.page.emulateMedia({ reducedMotion: 'reduce' }); const still = async n => eq(await t.run(() => document.getAnimations().length), 0, n); await enter(t, 'water'); await still('喝水'); await t.btn('記下', 'dialog'); await t.tick(100); assert.equal(await t.count('dialog'), 0); await enter(t, 'nap'); await t.btn('開始午休', 'dialog'); await t.tick(300); await still('午休中'); await t.btn('起來了', 'dialog'); await t.tick(300); assert.equal(await t.count('dialog'), 0); await t.btn('吃飯', 'nav'); await t.btn('選好了'); await t.btn('吃第一口'); await t.tick(5000); await still('用餐中');
  });
  demo('圖', '切到別的分頁：動畫停下來', async t => { await t.btn('選好了'); await t.btn('吃第一口'); await t.tick(5000); const n = () => t.run(() => document.getAnimations().filter(a => a.animationName && a.playState === 'running' && a.effect.target.closest('.art')).length); assert.ok(await n() > 0); await t.run(() => document.documentElement.classList.add('art-away')); assert.equal(await n(), 0); }, { at: 'eat' });
  for (const [width, height] of [[360, 640], [384, 690]]) demo('版面', `有圖的畫面在 ${width}x${height} 不超出，按得到的都夠大`, async t => {
    await t.page.setViewportSize({ width, height }); await t.tick(200); for (const id of ['water', 'meal', 'supp', 'nap']) { await enter(t, id); await t.fits(id); eq(await t.run(() => [...document.querySelectorAll('dialog button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 36 || r.width < 36); }).map(b => b.textContent || b.title)), []); await t.page.keyboard.press('Escape'); await t.tick(200); }
    await t.btn('吃飯', 'nav'); await t.btn('選好了'); await t.btn('吃第一口'); await t.tick(5000); await t.fits('用餐中'); if (height > 650) await t.noScroll(); await t.btn('先吃到這裡'); await t.fits('收尾'); if (height > 650) await t.noScroll();
  });
};
