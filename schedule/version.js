// 行程頁的版本號只寫在這裡；樣式、程式的快取參數與頁尾都從它來。發新版：改這兩行，並在 CHANGELOG.md 最上面加一段。
window.SCHEDULE_VERSION = '1.2.11';
window.SCHEDULE_SPEC = '4.50';
// 在 <head> 解析途中執行，用 document.write 接上樣式與啟動程式：樣式照舊擋住第一次繪製，啟動程式照舊等頁面解析完才跑
document.write('<link rel="stylesheet" href="./style.css?v=' + window.SCHEDULE_VERSION + '"><script type="module" src="./boot.js?v=' + window.SCHEDULE_VERSION + '"></' + 'script>');
