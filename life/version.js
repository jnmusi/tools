// 生活節奏的版本號只寫在這裡；發新版：改這一行，並在 CHANGELOG.md 最上面加一段。
window.LIFE_VERSION = '0.7.1';
document.write(['style.css', 'art.css', 'eat.css', 'log.css', 'fig.css', 'money.css', 'home-room.css'].map(function (f) { return '<link rel="stylesheet" href="./' + f + '?v=' + window.LIFE_VERSION + '">'; }).join('') + '<script type="module" src="./boot.js?v=' + window.LIFE_VERSION + '"></' + 'script>');
