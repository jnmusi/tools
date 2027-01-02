/* 早晚復健：今天的狀況 → 器材 → 每一段（看懂動作、倒數 7 秒、計時、記感受）→ 收尾。動作、流程、台詞、課表都從試算表讀，這裡沒有內容。
   算法在 rehab-rules.js，語音在 rehab-voice.js。每做完一段就記一列，中途關掉也不會少 */
'use strict';
(function (h) {
  var R = LIFE.rehab, V = R.voice, G = LIFE.log, D = { moves: {}, flows: [], ready: false }, SIDE = { R: '右邊', L: '左邊', both: '兩邊一起' }, LEVEL = { rest: '休息', recovery: '只做恢復', lighter: '減量', normal: '照常' };
  var WHY = { none: '還沒有今天的手錶數據，先照「只做恢復」', unknown: '今天的手錶判讀看不懂，先照「只做恢復」', worse: '你覺得比數據累，降一級', better: '你覺得比數據好，升一級', tight: '肩頸緊痛，往下調', treated: '今天做過外部復健，最多只做恢復', symptom: '有不舒服的症狀，先休息' };
  var FEELS = [['easy', '很輕鬆'], ['justRight', '剛剛好'], ['tight', '有點緊'], ['stuck', '卡住'], ['pain', '會痛'], ['tooHard', '太難'], ['dizzy', '頭暈']], HOW = { easy: '幅度大一點點', tight: '只到緊之前就停', stuck: '停在卡住之前', pain: '幅度減半，還是痛就停', tooHard: '改做替代動作', dizzy: '先休息，好一點再做' }, CUE = { easy: 'adjDoneEasy', justRight: 'adjDoneJustRight', tight: 'adjDoneTight', stuck: 'adjDoneStuck', pain: 'adjDonePain', tooHard: 'adjDoneTooHard', dizzy: 'adjDoneDizzy' };
  var say = function (k, end) { V.say(k, end); }, lines = function (t) { return String(t || '').split(/\n|；/).map(function (x) { return x.trim(); }).filter(Boolean); };
  /* 讀三張清單。分頁還沒開好就當沒有，照樣可以做起身伸展 */
  var load = function () {
    return LIFE.store.read(['rehab_moves', 'rehab_flows', 'rehab_cues', 'watch_daily'], { from: LIFE.date() }).then(function (d) {
      D.moves = {}; (d.rehab_moves || []).forEach(function (m) { D.moves[m.move_code] = m; }); D.flows = (d.rehab_flows || []).filter(function (f) { return D.moves[f.move_code]; }); D.watch = (d.watch_daily || []).filter(function (w) { return w.local_date === LIFE.date(); }).sort(function (a, b) { return a.occurred_at < b.occurred_at ? 1 : -1; })[0] || null; V.load(d.rehab_cues); D.ready = D.flows.length > 0; return D.ready;
    }, function () { return false; });
  };
  /* 只做起身伸展也要：把台詞表和語音包接好，讀不到就照舊用內建語音 */
  R.deskReady = async function () { await load(); if (!V.has('desk.first')) return false; if (await R.pack.open() !== 'ready') return false; R.pack.warm(V.deskFiles()); return true; };
  var modes = function () { var o = [], seen = {}; D.flows.forEach(function (f) { if (!seen[f.flow_mode]) { seen[f.flow_mode] = 1; o.push({ value: f.flow_mode, label: f.flow_name, slot: f.slot }); } }); return o; };
  var steps = function (mode, lv) { return D.flows.filter(function (f) { return f.flow_mode === mode && f.readiness_level === lv; }).sort(function (a, b) { return a.step_no - b.step_no; }); };
  /* 課表：settings 的 rehab.week，代號 0–6（週日是 0），值像 morning=甲|evening=乙|manual=1|neckOff=丙 */
  var week = function () { var o = []; LIFE.cfgList('rehab.week').forEach(function (x) { var d = {}; String(x.value).split('|').forEach(function (p) { var i = p.indexOf('='); if (i > 0) d[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }); if (d.offMorning || d.offEvening) d.off = { morning: d.offMorning, evening: d.offEvening }; o[+x.code] = d; }); return o; };
  var total = function (L) { return L.reduce(function (n, s) { return n + s.duration_sec; }, 0); };

  /* ---- 第一頁：今天的狀況 ---- */
  R.open = function (small) {
    load().then(function (ok) {
      if (!ok) { small(); return; }
      var slot = new Date().getHours() < 14 ? 'morning' : 'evening', W = week(), day = W[new Date().getDay()] || {}, st = { tight: 0, symptom: [], feeling: 'same', went: {}, pick: null }, out = h('div', { class: 'log-rh-sum', 'aria-live': 'polite' }), plan = null, box = h('div', { class: 'log-rh-ask' });
      var done = { manual: LIFE.cfg('rehab.manual_done') === true, neck: LIFE.cfg('rehab.neck_done') === true }, ALL = [['manual', '徒手治療', '徒手治療次數已用完'], ['neck', '頸部治療', '頸部治療已經結束']];
      var calc = function () {
        var b = R.base(new Date().getDay(), slot, { week: Array.from({ length: 7 }, function (_, i) { return W[i] || {}; }), went: st.went, done: done, pick: st.pick }), l = R.level(R.fromWatch(D.watch, LIFE.date()), { tight: st.tight, symptom: st.symptom.length > 0, feeling: st.feeling, treated: st.went.manual === true || st.went.neck === true });
        var mode = b.change && steps(b.change, l.level).length ? b.change : b.mode, L = steps(mode, l.level); plan = { mode: mode, level: l.level, L: L };
        LIFE.fill(out, h('small', null, (L.length ? L[0].slot : slot) === 'morning' ? '早上這一套' : '晚上這一套'), h('b', null, L.length ? L[0].flow_name : '這個級別沒有排流程'), h('span', null, LEVEL[l.level] + (L.length ? '・' + L.length + ' 段・約 ' + LIFE.mins(total(L) / 60) : '')), l.why.length ? h('p', { class: 'm' }, l.why.filter(function (w, i, A) { return WHY[w] && A.indexOf(w) === i; }).map(function (w) { return WHY[w]; }).join('；') + '。') : null);
        go.disabled = !L.length; go.textContent = st.symptom.length ? '先休息，晚點再說' : '準備器材';
      };
      var go = LIFE.btn('準備器材', function () { if (st.symptom.length) { V.say('stopSafety'); LIFE.toast('先坐下或躺著休息，不要突然站起來。'); s.close(); return; } LIFE.sound.ready(); s.close(true); ready(plan, st); }, 'p'), ear = LIFE.toggle({ label: '戴著耳機（友善版語氣）', value: false, onchange: function (v) { V.friend(v); } }); V.friend(false);
      var line = function (label, c) { var f = LIFE.field(label, c); f.classList.add('log-rh-line'); return f; }, yn = function (k, name) { return line('今天的' + name, LIFE.seg({ label: '今天的' + name, value: null, options: [{ value: true, label: '有去' }, { value: false, label: '沒有' }], onchange: function (v) { st.went[k] = v; calc(); } })); };
      /* 今天有排、還沒整個結束的才問；說結束就不再問，改照沒有治療的日子排。按錯可以關回來 */
      var asked = h('div', { class: 'log-rh-ask' }), ask = function () { LIFE.fill(asked, ALL.filter(function (x) { return day[x[0]] && !done[x[0]]; }).map(function (x) { return yn(x[0], x[1]); })); asked.hidden = !asked.children.length; }; ask();
      var ended = function (x) { return LIFE.toggle({ label: x[2], value: done[x[0]], onchange: function (v) { done[x[0]] = v; delete st.went[x[0]]; ask(); calc(); LIFE.setCfg('rehab.' + x[0] + '_done', v, null, { value_type: 'boolean', unit: null, description: x[2] + '；true 之後不再問有沒有去' }); } }); };
      var other = LIFE.select({ label: '做哪一套', value: null, options: [{ value: null, label: '照課表' }].concat(modes()), onchange: function (v) { st.pick = v; calc(); } });
      LIFE.put(box, [LIFE.field('肩頸緊痛', LIFE.chips({ label: '肩頸緊痛 0 到 10', grid: 11, value: 0, options: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], onchange: function (v) { st.tight = v; calc(); } })), LIFE.field('有沒有這些症狀', LIFE.chips({ label: '症狀', multi: true, value: [], options: ['頭暈', '手麻', '噁心', '心悸'], onchange: function (v) { st.symptom = v; calc(); } }), '沒有就不用按'), line('跟手錶的判讀比', LIFE.seg({ label: '感覺', value: 'same', options: [{ value: 'worse', label: '比較累' }, { value: 'same', label: '差不多' }, { value: 'better', label: '比較好' }], onchange: function (v) { st.feeling = v; calc(); } })), asked, line('做哪一套', other), ear, ALL.filter(function (x) { return W.some(function (d) { return d && d[x[0]]; }); }).map(ended)]);
      /* 語音包：選過就不出現；沒選過、讀不到時說清楚，不擋著做 */
      var voice = h('div', { class: 'log-rh-pack', 'aria-live': 'polite' }), K = R.pack, pack = function (st) { LIFE.fill(voice, st === 'pick' ? [h('p', { class: 'm' }, '語音還差一步：選一次語音包，以後就不用再選。'), LIFE.btn('選語音包', function () { K.pick().then(function (ok) { pack(ok ? 'ready' : K.state); }, function (e) { LIFE.toast(e.message, { bad: true }); }); }, 's')] : st === 'off' ? h('p', { class: 'm' }, '現在讀不到語音，先看字做。') : null); }; K.open().then(pack);
      var s = LIFE.sheet({ title: '伸展', paper: true, body: [out, box, voice], foot: [LIFE.btn('起身動一動', function () { s.close(); small(); }), go] }); calc();
    });
  };

  /* 這一套會念到哪些情境，照出場順序 */
  var need = function (plan) {
    var o = ['gearCheck', 'countIntro', 'countFull', 'sideRight', 'sideLeft', 'sideBoth']; plan.L.forEach(function (x) { var m = D.moves[x.move_code], c = R.pairs(m.cycle_cues).concat(R.pairs(m.low_cycle_cues), R.pairs(m.marks)).map(function (y) { return y[1]; }); o.push('intro-' + x.move_code, 'start-' + x.move_code, 'mcount-' + x.move_code + (x.side === 'both' ? '' : '-' + x.side), 'mid-' + x.move_code); o = o.concat(c, String(m.swap_cues || '').split('|')); });
    return o.concat(['remain30', 'final10', 'segmentDone', 'saved', 'sessionDone', 'pauseAsk', 'resume', 'skipSegment']).filter(function (g, i, A) { return g && V.has(g) && A.indexOf(g) === i; });
  };

  /* ---- 第二頁：器材 ---- */
  var ready = function (plan, st) {
    R.pack.warm(V.files(need(plan)));
    var all = []; plan.L.forEach(function (x) { lines(String(D.moves[x.move_code].gear || '').replace(/、/g, '；')).forEach(function (g) { if (!all.includes(g)) all.push(g); }); });
    var s = LIFE.sheet({ title: '器材放手邊', paper: true, sub: plan.L[0].flow_name, body: all.length ? LIFE.chips({ label: '器材', multi: true, value: [], options: all.map(function (g) { var f = plan.L.findIndex(function (x) { return String(D.moves[x.move_code].gear || '').indexOf(g) >= 0; }); return { value: g, label: g, note: '第 ' + (f + 1) + ' 段' }; }) }) : h('p', null, '這一套不用器材。'), foot: [LIFE.btn('齊了，開始', function () { V.hush(); s.close(); run(plan, st); }, 'p')], onclose: function () { V.hush(); } }); V.say('gearCheck');
  };

  /* ---- 一段一段做 ---- */
  var run = function (plan, st) {
    var L = plan.L.map(function (x) { return Object.assign({}, x); }), i = 0, sid = null, last = null, n = 0, c = null, over = false, tempo = 1, alt = false, low = plan.L[0].slot === 'morning' && LIFE.cfg('rehab.low_mode') === plan.mode, feels = [], caption = h('p', { class: 'log-rh-say', 'aria-live': 'polite' }), segs = L.map(function () { return h('i'); }), bar = h('div', { class: 'fig-seg', role: 'img' }, segs), main = h('div', { class: 'log-rh-main' });
    LIFE.wake.on('rehab'); V.show = function (t) { caption.textContent = t; };
    var stop = function () { if (c) c.stop(); c = null; V.hush(); };
    var s = LIFE.sheet({ title: '伸展', paper: true, stay: true, body: h('div', { class: 'log-rh' }, bar, main, caption), foot: [], onclose: function () { over = true; stop(); V.show = null; LIFE.wake.off('rehab'); if (n) LIFE.toast('記下了 ' + n + ' 段'); LIFE.refresh(); G.tell(); } }), foot = function (B) { LIFE.fill(s.foot, B); }, head = function (t) { s.el.querySelector('h2').textContent = t; };
    /* 示範：圖放在自己的雲端；影片按了才連 YouTube，只放要看的那一段 */
    var shown = function (m) {
      var pic = h('div', { class: 'log-rh-pic' }); if (m.image_file_id && R.image) R.image(m.image_file_id).then(function (u) { if (u && !over) LIFE.fill(pic, h('img', { src: u, alt: m.move_name + '的示範圖' })); }); return pic;
    }, film = function (m) {
      if (!m.video_id) return null; return LIFE.btn('看影片', function () { V.pause(); var held = c && !c.paused(); if (held) c.pause(); var q = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(m.video_id) + '?rel=0&playsinline=1&start=' + (m.video_start_sec || 0) + (m.video_end_sec ? '&end=' + m.video_end_sec : ''); LIFE.sheet({ title: m.move_name, sub: m.video_note, wide: true, body: h('iframe', { class: 'log-rh-film', src: q, title: m.move_name + '的示範影片', allow: 'autoplay; encrypted-media; fullscreen', referrerpolicy: 'strict-origin-when-cross-origin' }), onclose: function () { if (over) return; V.resume(); if (held && c) c.resume(); } }); }, '', 'play');
    };
    var learn = function () {
      stop(); feels = []; var x = L[i], m = D.moves[x.move_code], who = alt && m.alt_name ? m.alt_name : m.move_name; bar.setAttribute('aria-label', '第 ' + (i + 1) + ' 段，共 ' + L.length + ' 段'); head('第 ' + (i + 1) + ' 段，共 ' + L.length + ' 段');
      LIFE.fill(main, shown(m), h('div', { class: 'log-rh-t' }, h('span', { class: 'log-rh-side', 'data-side': x.side }, SIDE[x.side]), h('h3', null, who), h('p', { class: 'm' }, LIFE.clock(x.duration_sec * 1000) + (x.dose ? '・' + x.dose : ''))), alt && m.alt_how ? h('p', null, m.alt_how) : [m.setup ? h('p', null, m.setup) : null, h('ol', null, lines(m.steps).map(function (t) { return h('li', null, t); }))], m.caution ? h('p', { class: 'log-rh-care' }, m.caution) : null);
      foot([LIFE.btn('跳過', function () { segs[i].className = 'fig-skip'; V.say('skipSegment'); step(); }), film(m), LIFE.btn('會了，開始', function () { count(); }, 'p')]); V.say([{ R: 'sideRight', L: 'sideLeft', both: 'sideBoth' }[x.side], 'intro-' + x.move_code]);
    };
    var count = function () {
      stop(); var x = L[i], dial = LIFE.dial({ size: 200, label: '準備' }), t = alt ? 'mcount-alt' : 'mcount-' + x.move_code + (x.side === 'both' ? '' : '-' + x.side), own = low && V.has(t), pre = own ? [t] : ['start-' + x.move_code, 'countIntro', 'countFull']; if (!own && !V.has(pre[0])) pre.shift(); LIFE.fill(main, h('div', { class: 'log-rh-dial' }, dial.el), h('h3', { class: 'log-act' }, D.moves[x.move_code].move_name)); dial.set(1, '7', '秒');
      foot([LIFE.btn('回去看動作', learn), LIFE.btn('直接開始', function () { time(); }, 'p')]); var fin = false, end = function () { if (!fin && !over && c === mine) { fin = true; time(); } }, mine = c = LIFE.countdown({ ms: 7000, tick: function (l) { dial.set(l / 7000, String(Math.ceil(l / 1000)), '秒'); }, done: function () { end(); } });
      /* 語音自己會數到開始：語音比 7 秒長就等它數完 */
      if (V.has(pre[pre.length - 1]) && V.real) { c.stop(); c = mine = { stop: function () {}, paused: function () { return false; }, pause: function () {}, resume: function () {} }; V.say(pre, end); } else V.say(pre);
    };
    var time = function () {
      stop(); var x = L[i], m = D.moves[x.move_code], sec = x.duration_sec, began = new Date(), lowly = low && m.low_cycle_sec, P = R.cues({ move: x.move_code, cycle: alt ? 0 : lowly ? m.low_cycle_sec : m.cycle_sec, cues: R.pairs(lowly ? m.low_cycle_cues : m.cycle_cues), marks: alt ? [] : R.pairs(m.marks), swap: m.swap_cues ? m.swap_cues.split('|') : null }, sec, { low: low, tempo: tempo, has: V.has, tail: V.friend() ? 9.3 : 7.5 }), k = 0, dial = LIFE.dial({ size: 200, label: SIDE[x.side] }), quick = LIFE.chips({ label: '現在感覺', multi: true, value: [], options: FEELS.map(function (f) { return { value: f[0], label: f[1] }; }), onchange: function (v) { var add = v.find(function (y) { return !feels.includes(y); }); feels = v; if (add) V.say('fb' + add[0].toUpperCase() + add.slice(1)); if (add === 'dizzy') rest(true); } });
      LIFE.beep('go'); LIFE.fill(main, h('div', { class: 'log-rh-two' }, shown(m), h('div', { class: 'log-rh-dial' }, dial.el)), h('h3', { class: 'log-act' }, alt && m.alt_name ? m.alt_name : m.move_name), m.caution ? h('p', { class: 'm' }, m.caution) : null, quick);
      var hold = LIFE.btn('休息一下', function () { rest(false); }), rest = function (bad) { if (c.paused()) { c.resume(); V.say('resume'); hold.textContent = '休息一下'; dial.tone(''); return; } c.pause(); if (!bad) V.say('pauseAsk'); hold.textContent = '繼續'; dial.tone('rest'); }; foot([hold, film(m), LIFE.btn('提早做完', function () { var used = Math.round(sec - c.left() / 1000); ended(began, used); })]);
      c = LIFE.countdown({ ms: sec * 1000, tick: function (l) { var t = sec - l / 1000; dial.set(l / sec / 1000, String(Math.ceil(l / 1000)), '秒'); segs[i].style.setProperty('--v', Math.min(1, t / sec)); while (k < P.length && t >= P[k].at) { var q = P[k], late = t - q.at; if (V.busy && q.must && late < 5) return; k++; if (late > (q.must ? 6 : 1.5) || V.busy && !q.must) continue; V.say(q.key); } }, done: function () { ended(began, sec); } });
    };
    var ended = function (began, used) {
      stop(); LIFE.beep('done'); LIFE.buzz(80); segs[i].style.setProperty('--v', 1); var x = L[i], m = D.moves[x.move_code], nx = L[i + 1], tell = h('p', { class: 'log-rh-next', 'aria-live': 'polite' }), a = null;
      if (used > 0) try { var r = LIFE.store.add('stretches', { session_id: sid, action_code: x.move_code, action_name: alt && m.alt_name ? m.alt_name : m.move_name, duration_sec: used, is_timed: true, occurred_at: began, flow_code: plan.mode, readiness_level: plan.level, side: x.side, tight_before: st.tight }); sid = sid || r.id; last = r; n++; } catch (e) { LIFE.toast(e.message, { bad: true }); }
      var calc = function () { a = nx ? R.next(nx.duration_sec, feels) : null; tell.textContent = !nx ? '這是最後一段。' : a.feel === 'justRight' ? '下一段照原本的做。' : '下一段：' + HOW[a.feel] + (a.sec === nx.duration_sec ? '' : '，' + nx.duration_sec + ' 秒改成 ' + a.sec + ' 秒') + '。'; };
      LIFE.fill(main, h('div', { class: 'log-rh-t' }, h('h3', null, '這一段做完了'), h('p', { class: 'm' }, m.move_name + '・' + SIDE[x.side])), LIFE.field('感覺怎麼樣', LIFE.chips({ label: '這一段的感覺', multi: true, value: feels, options: FEELS.map(function (f) { return { value: f[0], label: f[1] }; }), onchange: function (v) { feels = v; V.say('saved'); calc(); } }), '可以多選'), tell); calc(); V.say('segmentDone');
      foot([nx ? LIFE.btn('先到這裡', function () { keepFeel(); finish(); }) : null, LIFE.btn(nx ? '下一段' : '收尾', function () { keepFeel(); if (nx && a) { nx.duration_sec = a.sec; tempo = a.tempo; alt = a.alt; if (a.feel !== 'justRight') { var said = CUE[a.feel]; step(said); return; } } step(); }, 'p')]);
    };
    var keepFeel = function () { if (last && feels.length) try { last = LIFE.store.correct('stretches', last.id, { feel: feels.join(',') }) || last; } catch (e) { LIFE.toast(e.message, { bad: true }); } };
    /* 沒有調整就回到原本的節奏，上一段的調整不會留到再下一段 */
    var step = function (said) { var was = L[i]; if (!said) { tempo = 1; alt = false; } i++; if (i >= L.length) { finish(); return; } if (said) { stop(); V.say(said, function () { if (!over) learn(); }); LIFE.fill(main, h('div', { class: 'log-rh-t' }, h('h3', null, '調整好了'), h('p', null, HOW[feels.length ? R.worst(feels, R.FEEL) : 'justRight'] || ''))); foot([LIFE.btn('看下一個動作', learn, 'p')]); return; } void was; learn(); };
    var finish = function () {
      stop(); if (!n) { s.close(); return; } head('做完了'); var end = {}, ten = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], q = function (k, t, hint) { return LIFE.field(t, LIFE.chips({ label: t, grid: 11, none: true, value: null, options: ten, onchange: function (v) { end[k] = v; } }), hint); }, note = LIFE.text({ label: '備註', placeholder: '可以不寫' });
      LIFE.fill(main, h('div', { class: 'log-rh-t' }, h('h3', null, n + ' 段都記下了'), h('p', { class: 'm' }, '下面可以不填。')), q('pain_after', '現在痛幾分', '0 是不痛'), q('chest_open', '胸口打開的感覺', '10 是很開'), q('neck_relax', '脖子放鬆的感覺', '10 是很鬆'), LIFE.field('備註', note)); caption.textContent = ''; V.say('sessionDone');
      foot([LIFE.btn('回報問題', function () { LIFE.feedback('伸展・' + plan.L[0].flow_name); }), LIFE.btn('存好，結束', function () { var v = note.get(); if (v) end.note = v; Object.keys(end).forEach(function (k) { if (end[k] === null) delete end[k]; }); if (Object.keys(end).length) try { LIFE.store.correct('stretches', last.id, end); } catch (e) { LIFE.toast(e.message, { bad: true }); return; } s.close(); }, 'p')]);
    };
    learn();
  };
})(LIFE.h);
