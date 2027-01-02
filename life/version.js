// 生活節奏的版本號只寫在這裡；發新版：改這一行，並在 CHANGELOG.md 最上面加一段。
window.LIFE_VERSION = '0.16.0';
(function (v) {
  var css = ['house/fonts.css', 'house/house.css', 'style.css', 'art.css', 'eat.css', 'log.css', 'fig.css', 'money.css', 'paper.css'], early = document.documentElement.dataset.at === 'page' ? [] : ['house/index.js', 'house/load.js', 'house/files.js', 'house/ui.js', 'house/weather.js', 'house/table.js', 'house/desk.js', 'body3d/three.min.js'];
  document.write(css.map(function (f) { return '<link rel="stylesheet" href="./' + f + '?v=' + v + '">'; }).join('') + early.map(function (f) { return '<link rel="modulepreload" href="./' + f + '?v=' + v + '">'; }).join('') + '<script type="module" src="./boot.js?v=' + v + '"></' + 'script>');
})(window.LIFE_VERSION);
