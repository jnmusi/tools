/* 午休鬧鐘的聲音：LIFE.track。樣子是「一條做好的長音軌」：前面是極小聲的低音，到點那一格直接接上鬧鈴。
   為什麼這樣做：Chrome 會把背景的頁面停住（Android 版一分鐘左右），正在播「聽得到的」聲音的頁面才不停；全靜音不算。
   所以前段不能是零，而且鈴聲已經在音軌裡，頁面的計時器變慢也照樣會響。
   仍然不是保證：媒體音量關掉、別的 App 搶走聲音、系統把 Chrome 關掉，都不會響。畫面要照實說 */
'use strict';
LIFE.track = (function () {
  var RATE = 8000, RAMP = 20, LOOP = 60, HUM = .0045; /* HUM 約 -47 dBFS；Chrome 認定聽得到的門檻約 -72 */
  var el = null, cur = null, url = null, timer = null, tries = 0, next = 0, last = {};
  var pcm = function (sec, fn) { var n = Math.round(sec * RATE), a = new Int16Array(n); for (var i = 0; i < n; i++) a[i] = Math.max(-1, Math.min(1, fn(i / RATE))) * 32767; return new Blob([a.buffer]); };
  var many = function (b, n) { var out = []; while (n > 0) { if (n & 1) out.push(b); n >>= 1; if (n) b = new Blob([b, b]); } return out; }; /* 重複的段落共用同一塊記憶體 */
  /* 兩秒一輪，四個短音往上爬；加泛音，手機小喇叭才夠大聲 */
  var bell = function (t) { var p = t % 2, k = Math.floor(p / .22), u = p - k * .22; if (k > 5 || u > .19) return 0; var f = [784, 988, 1175, 784, 988, 1175][k], e = Math.min(1, u / .008) * Math.min(1, (.19 - u) / .03), w = 2 * Math.PI * f * u; return e * .95 * Math.tanh(1.7 * (Math.sin(w) + .5 * Math.sin(2 * w) + .35 * Math.sin(3 * w))); };
  var parts = function () { return last.hum ? last : (last = { hum: pcm(1, function (t) { return HUM * Math.sin(2 * Math.PI * 100 * t); }), ramp: pcm(RAMP, function (t) { return bell(t) * (.16 + .84 * Math.min(1, t / (RAMP - 4))); }), full: pcm(LOOP, bell) }); };
  /* 一段聲音加上 WAV 標頭 */
  var file = function (body) {
    var size = body.reduce(function (n, b) { return n + b.size; }, 0), v = new DataView(new ArrayBuffer(44)); [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']].forEach(function (x) { for (var i = 0; i < x[1].length; i++) v.setUint8(x[0] + i, x[1].charCodeAt(i)); });
    [[4, 36 + size], [16, 16], [24, RATE], [28, RATE * 2], [40, size]].forEach(function (x) { v.setUint32(x[0], x[1], true); }); [[20, 1], [22, 1], [32, 2], [34, 16]].forEach(function (x) { v.setUint16(x[0], x[1], true); }); return new Blob([v].concat(body), { type: 'audio/wav' });
  };
  /* quiet 秒之後開始響。響的部分先放十分鐘，放完會自己接著重複 */
  var wav = function (quiet) { var P = parts(), s = Math.floor(quiet); return file(many(P.hum, s).concat([P.hum.slice(0, Math.round((quiet - s) * RATE) * 2), P.ramp], many(P.full, 10))); };
  var state = function (s) { if (cur && cur.state !== s) { cur.state = s; if (cur.o.onstate) cur.o.onstate(s); } };
  var play = function () { var me = cur; if (!me) return; var p; try { p = el.play(); } catch (e) { p = Promise.reject(e); } Promise.resolve(p).then(function () { if (cur === me) { tries = 0; state('on'); } }, function (e) { if (cur !== me) return; state(e && e.name === 'NotAllowedError' ? 'blocked' : e && e.name === 'NotSupportedError' ? 'bad' : 'cut'); }); };
  /* 每秒和聲音走到新的一格時都看一次：對時、該響了沒、被打斷就接回來 */
  var look = function () {
    if (!cur) return; var left = (cur.o.until - Date.now()) / 1000, at = el.currentTime;
    if (cur.o.onbeat && Date.now() - cur.beat > 5000 && !el.paused) { cur.beat = Date.now(); cur.o.onbeat(); }
    if (el.paused) { if (cur.state === 'blocked' || cur.state === 'bad' || el.ended || Date.now() < next) return; state('cut'); next = Date.now() + [1000, 5000, 15000, 30000][Math.min(tries++, 3)]; play(); return; }
    if (cur.rang || el.seeking) return;
    if (left <= 0 && at < cur.quiet) { el.currentTime = cur.quiet; at = cur.quiet; } else if (left > 0 && Math.abs(cur.quiet - left - at) > 1.5) { el.currentTime = Math.max(0, cur.quiet - left); return; } /* 來電暫停過，聲音落後了 */
    if (at >= cur.quiet) { cur.rang = Date.now(); if (cur.o.onring) cur.o.onring(Date.now() - cur.o.until); }
  };
  var card = function (title) {
    var M = navigator.mediaSession; if (!M || !window.MediaMetadata) return; if (!title) { M.metadata = null; M.playbackState = 'none'; ['play', 'pause', 'stop'].forEach(function (a) { try { M.setActionHandler(a, null); } catch (e) { /* 不支援就算了 */ } }); return; }
    M.metadata = new MediaMetadata({ title: title, artist: '生活節奏', artwork: [{ src: new URL('../schedule/icons/icon-192.png', location.href).href, sizes: '192x192', type: 'image/png' }] }); M.playbackState = 'playing';
    /* 鎖屏上的暫停：還沒到點就不理（免得睡著碰到，鬧鐘就沒了）；正在響就是起來了 */
    var off = function () { if (cur && cur.rang) { if (cur.o.onstop) cur.o.onstop(); } else { M.playbackState = 'playing'; if (el && el.paused) play(); } };
    [['play', function () { play(); }], ['pause', off], ['stop', off]].forEach(function (a) { try { M.setActionHandler(a[0], a[1]); } catch (e) { /* 不支援就算了 */ } });
  };
  var T = {
    /* 要在按下去的那一刻叫。o：{ until, title（鎖屏上的字）, onring(晚了幾毫秒), onstate('on'|'cut' 被打斷|'blocked' 要再按一下|'bad' 不能播), onbeat() 還活著, onstop() 鎖屏上按停 } */
    start: function (o) {
      T.stop(); if (!el) { el = new Audio(); el.preload = 'auto'; el.addEventListener('timeupdate', look); el.addEventListener('ended', function () { if (cur) { el.currentTime = cur.quiet + RAMP; play(); } }); el.addEventListener('pause', function () { if (cur && el.paused && !el.ended) { next = Date.now() + 1000; state('cut'); } }); el.addEventListener('error', function () { if (cur) state('bad'); }); }
      var q = Math.max(0, (o.until - Date.now()) / 1000); cur = { o: o, quiet: q, rang: 0, state: '', beat: 0 }; tries = 0; next = Date.now() + 1000; url = URL.createObjectURL(wav(q)); el.src = url; card(o.title); play(); timer = setInterval(look, 1000);
    },
    /* 被擋住（重新整理過）之後，在按下去的時候叫一次就接得回來 */
    again: function () { if (cur && cur.state !== 'on') { tries = 0; play(); } },
    stop: function () { clearInterval(timer); if (!cur) return; cur = null; el.pause(); el.removeAttribute('src'); if (el.load) el.load(); URL.revokeObjectURL(url); card(null); },
    live: function () { return !!cur; }, state: function () { return cur ? cur.state : 'off'; }, ringing: function () { return !!(cur && cur.rang && !el.paused); }, title: card, wav: wav,
    /* 先聽一聲：確認媒體音量夠大 */
    taste: function () { if (cur) return Promise.resolve(); var a = new Audio(), u = URL.createObjectURL(file([parts().full.slice(0, 4 * RATE)])); a.src = u; a.onended = function () { URL.revokeObjectURL(u); }; return a.play(); }
  };
  return T;
})();
