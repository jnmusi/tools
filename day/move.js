/* 手感：畫面重畫時，東西從原本的位置滑到新的位置；選到的那顆底色跟著滑；換頁、換天、換步驟有方向。
   只加動作，不改內容、不寫日曆。只動看得到的那幾件，最多 40 件；系統設定「減少動態」時全部關掉 */
'use strict';
NV.calm=function(){ return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)||!Element.prototype.animate; };
NV.EZ='cubic-bezier(.2,.9,.25,1)'; NV.SPR=(window.CSS&&CSS.supports&&CSS.supports('transition-timing-function','linear(0,1)'))?'linear(0,.035 2.1%,.281 6.7%,.723 12.9%,.938 16.7%,1.03,1.07 24.3%,1.075,1.06 32.8%,1.02 41%,.995 50%,.99 57%,1)':'cubic-bezier(.25,1.3,.4,1)';
/* 選一個的群組：底色做成一塊會滑動的 */
NV.THB=[['nav','[aria-current=page]'],['.wk','[aria-pressed=true]'],['.tabs','[aria-selected=true]'],['.vs','[aria-pressed=true]'],['.fd-q>span[role=group]','[aria-pressed=true]']];
NV.seen=function(r){ return r.width&&r.bottom>-20&&r.top<window.innerHeight+20; };
NV.fxIt=function(){ var out=[]; [].forEach.call(document.querySelectorAll('#app .ev[data-x],#app .it[data-row],#app .ag .row[data-x],#app .st .sx,#lay .it[data-x]'),function(el){ if(out.length>=40)return; var r=el.getBoundingClientRect(); if(NV.seen(r))out.push({el:el,id:el.dataset.row||el.dataset.x,k:el.classList.contains('ev')?'e':el.closest('#lay')?'l':'r',r:r}); }); return out; };
NV.fxKey=function(){ return [NV.v,NV.d,NV.ov,NV.ov==='plan'&&NV.P?NV.P.s:'',NV.ov==='plan'&&NV.P&&NV.P.s==='ask'?NV.planNextLate():'']; };
NV.fxA=function(){ if(NV.calm()||!state.today)return NV.fx0=null; var o={it:{},th:{},bar:{},k:NV.fxK||[]}; NV.fxIt().forEach(function(x){ o.it[x.k+x.id]=x.r; }); NV.fxTh(function(k,box,el,t){ o.th[k]=t?{x:t._x,y:t._y,w:t._w,h:t._h}:null; }); [].forEach.call(document.querySelectorAll('.cap div b,.pgx i'),function(b,i){ o.bar[i]=b.style.width; }); if(NV.fxDrop){ o.it['r'+NV.fxDrop.id]=o.it['e'+NV.fxDrop.id]=NV.fxDrop.r; NV.fxDrop=null; } NV.fx0=o; };
NV.fxTh=function(f){ NV.THB.forEach(function(q){ [].forEach.call(document.querySelectorAll(q[0]),function(box,i){ var el=box.querySelector(q[1]); f(q[0]+i+(box.closest('#lay')?'l':''),box,el,box.querySelector(':scope>.thb')); }); }); };
NV.thumbs=function(o){ NV.fxTh(function(k,box,el,t){ if(!el||!el.offsetWidth){ if(t)t.remove(); box.classList.remove('hasthb'); return; } if(!t){ t=document.createElement('span'); t.className='thb'; t.setAttribute('aria-hidden','true'); box.appendChild(t); } box.classList.add('hasthb');
  t._x=el.offsetLeft; t._y=el.offsetTop; t._w=el.offsetWidth; t._h=el.offsetHeight; t.style.cssText='left:'+t._x+'px;top:'+t._y+'px;width:'+t._w+'px;height:'+t._h+'px'; var p=o&&o.th[k]; if(p&&(p.x!==t._x||p.y!==t._y))t.animate([{transform:'translate('+(p.x-t._x)+'px,'+(p.y-t._y)+'px)',width:p.w+'px',height:p.h+'px'},{transform:'none',width:t._w+'px',height:t._h+'px'}],{duration:480,easing:NV.SPR}); }); };
NV.fxB=function(){ var o=NV.fx0, k=NV.fxKey(), n=0; NV.fx0=null; NV.thumbs(o); NV.fxK=k; if(!o||!o.k.length)return; var page=o.k[0]!==k[0], day=o.k[1]!==k[1], ov=o.k[2]!==k[2], step=!ov&&k[2]&&(o.k[3]!==k[3]||o.k[4]!==k[4]);
  var go=function(L,x,y,d){ [].forEach.call(L,function(el,i){ el.animate([{opacity:0,transform:'translate('+x+'px,'+y+'px)'},{opacity:1,transform:'none'}],{duration:d||360,delay:i*45,easing:NV.EZ,fill:'backwards'}); }); };
  if(page){ go(document.querySelectorAll('#app .side,#app .mid,#app .det,#app .bl,#app .bm,#app .br,#app .inb>div,#app .fpg>div'),0,16); return; }
  if(ov&&k[2]){ go(document.querySelectorAll('.ov'),0,36,420); return; }
  if(step){ var S=NV.PSTEP, b=S.indexOf(k[3])<S.indexOf(o.k[3]); go(o.k[3]===k[3]?document.querySelectorAll('.ov .big'):document.querySelectorAll('.ov .ovb'),b?-46:46,0,420); return; }
  if(day)go(document.querySelectorAll('#app .tlw,#app .ag'),(+k[1]>+o.k[1]?1:-1)*34,0);
  NV.fxIt().forEach(function(x){ var p=o.it[x.k+x.id]||(!day&&x.k!=='l'&&o.it[(x.k==='e'?'r':'e')+x.id]), dx, dy; if(day&&x.k==='e')return; if(!p){ if(!ov)x.el.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:300,delay:Math.min(n++,8)*20,easing:NV.EZ,fill:'backwards'}); return; }
    dx=p.left-x.r.left; dy=p.top-x.r.top; if(Math.abs(dx)<1&&Math.abs(dy)<1)return; x.el.animate([{transform:'translate('+dx+'px,'+dy+'px)',zIndex:5},{transform:'none',zIndex:5}],{duration:440,easing:Math.abs(dx)>4?NV.SPR:NV.EZ}); });
  [].forEach.call(document.querySelectorAll('.cap div b,.pgx i'),function(b,i){ if(o.bar[i]&&o.bar[i]!==b.style.width)b.animate([{width:o.bar[i]},{width:b.style.width}],{duration:420,easing:NV.EZ}); }); };
/* 找的那一頁自己重畫，另外掛 */
(function(){ var f0=renderFind; renderFind=function(){ var o={th:{}}; if(!NV.calm())NV.fxTh(function(k,b,e,t){ o.th[k]=t?{x:t._x,y:t._y,w:t._w,h:t._h}:null; }); var r=f0.apply(this,arguments); NV.thumbs(o); return r; }; })();
/* 拖曳：拿起來的那一塊跟著手走，放開就滑進格子，沒放成就回原位 */
NV.dg=NV.dg||{}; NV.gh=null; NV.NOIMG=(function(){ var i=new Image(); i.src='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; return i; })();
NV.ghUp=function(c,ev){ if(NV.calm()||!ev.isTrusted)return; try{ ev.dataTransfer.setDragImage(NV.NOIMG,0,0); }catch(_){ return; } NV.ghMake(c,ev); };
NV.ghMake=function(c,ev){ var r=c.getBoundingClientRect(), g=document.createElement('div'), k=c.cloneNode(true); g.className='lift'; k.removeAttribute('draggable'); k.removeAttribute('style'); [].forEach.call(k.querySelectorAll('.ic'),function(x){x.remove()}); g.style.width=Math.min(r.width,320)+'px'; if(c.classList.contains('ev'))g.style.height=Math.min(r.height,140)+'px'; g.appendChild(k); document.body.appendChild(g);
  NV.gh={g:g,c:c,r:r,dx:Math.min(ev.clientX-r.left,300),dy:Math.min(ev.clientY-r.top,130),x:r.left,y:r.top,tx:r.left,ty:r.top,on:true}; g.style.transform='translate('+r.left+'px,'+r.top+'px)'; setTimeout(function(){ c.classList.add('gone'); },0); requestAnimationFrame(NV.ghGo); };
NV.ghGo=function(){ var h=NV.gh; if(!h||!h.on)return; var v=h.tx-h.x; h.x+=v*.36; h.y+=(h.ty-h.y)*.36; h.g.style.transform='translate('+h.x+'px,'+h.y+'px) rotate('+Math.max(-4,Math.min(4,v*.1))+'deg) scale(1.03)'; requestAnimationFrame(NV.ghGo); };
NV.ghTo=function(ev){ var h=NV.gh; if(h&&(ev.clientX||ev.clientY)){ var tl=!!(ev.target.closest&&ev.target.closest('.tl')); h.g.classList.toggle('slim',tl); if(tl)h.dx=Math.min(h.dx,56); /* 到時間軸上就縮小，露出右邊的時刻 */ h.tx=ev.clientX-h.dx; h.ty=ev.clientY-h.dy; } };
NV.ghEnd=function(ok){ var h=NV.gh; if(!h)return; NV.gh=null; h.on=false; h.c.classList.remove('gone'); if(ok){ NV.fxDrop={id:h.c.dataset.dr,r:{left:h.x,top:h.y}}; setTimeout(function(){ NV.fxDrop=null; },1500); h.g.remove(); return; }
  var a=h.g.animate([{transform:h.g.style.transform},{transform:'translate('+h.r.left+'px,'+h.r.top+'px)',opacity:.3}],{duration:260,easing:NV.EZ}); a.onfinish=a.oncancel=function(){ h.g.remove(); }; };
/* 手指和筆：按住約四分之一秒拿起來，才不會跟捲動打架。原本瀏覽器的拖曳在觸控上不可靠，這裡自己做，放下後走同一段寫入 */
NV.tc=null; NV.HOLD=230;
NV.tcEnd=function(){ var t=NV.tc; if(!t)return; NV.tc=null; clearTimeout(t.t); clearTimeout(t.a); t.c.classList.remove('arm'); t.c.draggable=true; };
NV.tcZone=function(){ var t=NV.tc, el=document.elementFromPoint(t.x,t.y); return el&&el.closest(NV.DZ); };
document.addEventListener('pointerdown',function(ev){ if(ev.pointerType==='mouse'||NV.tc||drag||NV.v!=='today'||NV.phone()||!ev.target.closest||ev.target.closest('.ic'))return; var c=ev.target.closest('#app [data-dr]'); if(!c)return; c.draggable=false; var t=NV.tc={c:c,p:ev.pointerId,x:ev.clientX,y:ev.clientY,x0:ev.clientX,y0:ev.clientY,on:false}; t.a=setTimeout(function(){ c.classList.add('arm'); },90);
  t.t=setTimeout(function(){ if(NV.tc!==t)return; if(busy||writing||!c.isConnected){ NV.tcEnd(); return; } t.on=true; c.classList.remove('arm'); drag=c.dataset.dr; NV.grab=c.classList.contains('ev')?(t.y-c.getBoundingClientRect().top)/NV.geo.PX+NV.cut(drag):0; NV.ghMake(c,{clientX:t.x,clientY:t.y}); try{ navigator.vibrate(12); }catch(_){} requestAnimationFrame(NV.tcRoll); },NV.HOLD); });
document.addEventListener('pointermove',function(ev){ var t=NV.tc; if(!t||ev.pointerId!==t.p)return; t.x=ev.clientX; t.y=ev.clientY; if(!t.on){ if(Math.hypot(t.x-t.x0,t.y-t.y0)>10)NV.tcEnd(); return; } var z=NV.tcZone(); NV.ghTo({clientX:t.x,clientY:t.y,target:z||document.body}); NV.hover(z,t.y); });
document.addEventListener('scroll',function(ev){ if(ev.target.classList&&ev.target.classList.contains('sl'))NV.slEnd(); },true);
document.addEventListener('wheel',function(ev){ var l=ev.target.closest&&ev.target.closest('.tb.s1 .sl'), d=ev.deltaY; if(!l||ev.ctrlKey||Math.abs(ev.deltaX)>=Math.abs(d))return; ev.preventDefault(); l.scrollLeft+=ev.deltaMode===1?d*30:d; },{passive:false});
/* 平板直的：拉待排的把手（或標題），高度跟著手指，放開停在最近的一段 */
NV.tg=null;
document.addEventListener('pointerdown',function(ev){ var b=ev.target.closest&&ev.target.closest('.tb.port :is(.grab,.tq)'); if(!b||NV.tg||ev.button)return; var s=b.closest('.side'); NV.tg={s:s,p:ev.pointerId,y:ev.clientY,h:s.offsetHeight,on:false,n:NV.tr()}; });
document.addEventListener('pointermove',function(ev){ var g=NV.tg; if(!g||ev.pointerId!==g.p)return; var d=ev.clientY-g.y, H=NV.trMax(g.s), h=Math.max(54,Math.min(H,g.h+d)); if(!g.on){ if(Math.abs(d)<8)return; g.on=true; } var n=h<150?0:h<(240+H)/2?1:2; if(n!==g.n){ g.n=n; NV.trSet(n,0); } g.s.style.height=h+'px'; });
NV.tgUp=function(ev){ var g=NV.tg; if(!g||ev.pointerId!==g.p)return; NV.tg=null; if(!g.on)return; NV.tcOff=Date.now(); if(g.s.isConnected)NV.trSet(g.n,g.s.offsetHeight); };
document.addEventListener('pointerup',NV.tgUp); document.addEventListener('pointercancel',NV.tgUp);
/* 拖到時間軸上下邊緣時自動捲 */
NV.tcRoll=function(now){ var t=NV.tc; if(!t||!t.on)return; var m=document.querySelector('.mid'), r=m&&m.getBoundingClientRect(), v=0; if(r&&t.x>r.left&&t.x<r.right){ if(t.y>r.bottom-50&&t.y<r.bottom+8)v=7; else if(t.y<r.top+60&&t.y>r.top-8)v=-7; } if(!v)t.z=0; else if(!t.z)t.z=now||1; /* 只是路過邊緣不捲，停一下才捲 */ if(v&&(now||0)-t.z>220){ m.scrollTop+=v; NV.hover(NV.tcZone(),t.y); } requestAnimationFrame(NV.tcRoll); };
NV.tcUp=function(ok){ return function(ev){ var t=NV.tc; if(!t||ev.pointerId!==t.p)return; if(!t.on){ NV.tcEnd(); return; } var z=ok?NV.tcZone():null; NV.tcOff=Date.now(); NV.tcEnd(); NV.dropOn(z,t.y); }; };
document.addEventListener('pointerup',NV.tcUp(true)); document.addEventListener('pointercancel',NV.tcUp(false));
document.addEventListener('touchmove',function(ev){ if(NV.tc&&NV.tc.on)ev.preventDefault(); },{passive:false});
document.addEventListener('contextmenu',function(ev){ if(NV.tc)ev.preventDefault(); });
window.addEventListener('click',function(ev){ if(NV.tcOff&&Date.now()-NV.tcOff<400&&ev.isTrusted){ ev.preventDefault(); ev.stopImmediatePropagation(); } NV.tcOff=0; },true); /* 放下那一下不算點擊 */
