/* 頁首高度與日期頁籤的貼頂量測；不靠設定，最先載入 */
(function(){ function upd(){ var p=document.getElementById('pin'); if(p)document.documentElement.style.setProperty('--pin-h',p.offsetHeight+'px'); } try{ var p=document.getElementById('pin'); if(p&&window.ResizeObserver)new ResizeObserver(upd).observe(p); }catch(_){} window.addEventListener('resize',upd); upd(); })(); /* v1.85：排法標頭貼在凍結頁首下方 */
/* v3.25 規格【三】第 1 條：日期頁籤捲過原位後縮成一行；縮小省下的高度補在下方，畫面不跳 */
function daysStick(){ try{ var d=document.querySelector('#app>.days'); if(!d)return; var pin=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pin-h'))||0, was=d.classList.contains('stuck');
  if(!was)d.dataset.h0=d.offsetHeight; var on=window.scrollY>0&&d.getBoundingClientRect().top<=pin+0.5;
  if(on!==was){ d.classList.toggle('stuck',on); d.style.marginBottom=''; }
  if(on){ var h0=+d.dataset.h0||d.offsetHeight, h1=d.offsetHeight, mb=parseFloat(getComputedStyle(d).marginBottom)||0; if(!d.style.marginBottom&&h0>h1)d.style.marginBottom=(mb+h0-h1)+'px'; document.documentElement.style.setProperty('--days-h',h1+'px'); }
  else document.documentElement.style.setProperty('--days-h',Math.min(48,d.offsetHeight)+'px'); }catch(_){} }
window.addEventListener('scroll',function(){ if(window.requestAnimationFrame)requestAnimationFrame(daysStick); else daysStick(); },{passive:true}); window.addEventListener('resize',daysStick);
