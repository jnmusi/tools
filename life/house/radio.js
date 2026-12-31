/* 唱片機放的是網路電台 Radio Swiss Jazz（瑞士公共廣播，沒有主持人、不用帳號）。
   只有使用者點了才連線；停下時把來源清掉，真的斷線。用一般的 <audio>，聲音不經過 WebAudio（對方沒有開放跨站讀取） */
export const STATION = {name: 'Radio Swiss Jazz', page: 'https://www.radioswissjazz.ch/en', stream: 'https://stream.srg-ssr.ch/srgssr/rsj/mp3/128'};
const PATIENCE = 8000; // 這麼久沒有聲音就當作接不上，不自動重試
const FADE = 60; // 每一小步幾毫秒

/** changed() 狀態變了；level() 現在該多大聲（0 到 1，0＝讓路） */
export function makeRadio(changed, level) {
  let audio = null,
    state = 'off', // off 沒開、joining 接通中、on 播放中
    wait = 0,
    fade = 0;
  const set = (s, why) => {
    state = s;
    changed(s, why);
  };
  function stop(why) {
    clearTimeout(wait);
    clearInterval(fade);
    fade = 0;
    const a = audio;
    audio = null; // 先放掉，下面這幾步引發的事件就不會再進來
    if (a) {
      a.pause();
      a.removeAttribute('src');
      a.load();
    }
    if (state !== 'off') set('off', why);
  }
  const lost = () => stop(navigator.onLine === false ? 'offline' : 'lost');
  const watch = () => {
    clearTimeout(wait);
    wait = setTimeout(lost, PATIENCE);
  };
  function start() {
    if (audio) return;
    if (navigator.onLine === false) return changed('off', 'offline');
    const a = (audio = new Audio());
    a.preload = 'none';
    const on = (event, fn) => a.addEventListener(event, () => a === audio && fn());
    on('playing', () => {
      clearTimeout(wait);
      if (state !== 'on') set('on');
    });
    on('waiting', watch); // 播到一半斷了：等一下，還是沒有就停
    on('error', lost);
    on('ended', lost);
    on('pause', () => stop()); // 從手機的通知按了暫停
    a.volume = level();
    a.src = STATION.stream;
    set('joining');
    watch();
    a.play().catch(() => a === audio && lost());
  }
  /* 音量慢慢靠過去，不會一下子變大變小 */
  function mix() {
    if (!audio || fade) return;
    fade = setInterval(() => {
      const d = audio ? level() - audio.volume : 0;
      if (audio) audio.volume = Math.abs(d) < 0.03 ? level() : audio.volume + d * 0.35;
      if (Math.abs(d) >= 0.03) return;
      clearInterval(fade);
      fade = 0;
    }, FADE);
  }
  return {
    get state() {
      return state;
    },
    get volume() {
      return audio ? audio.volume : 0;
    },
    toggle: () => (audio ? stop() : start()),
    stop,
    mix,
  };
}
