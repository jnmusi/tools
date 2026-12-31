/* 畫面組裝（render）、按鈕、拖曳與開頁。共用程式寫完日曆會呼叫 render()，所以名稱不能改 */
'use strict';
function render(){ NV.fxA(); RRC=null; PENDR=false; SSEL=null; var A=$('app'), Y=NV.lay(false);
  NV.findOut(); if(!state.today){ A.innerHTML='<main class="inb"><div><h1>每日行程</h1><p class="m">正在讀取未來 7 天的行程。讀不到時，按「重新讀取」。</p><button type="button" class="b p" data-nv="scan">重新讀取</button></div></main>'; return; }
  model=build(); if(NV.d>6)NV.d=0;
  if(NV.sid){ NV.sj=NV.where(NV.sid); if(NV.sj<0)NV.sid=''; }
  sel=NV.ov==='plan'?NV.P.j:NV.ov==='shut'?0:NV.pop==='day'?NV.d:NV.sid?NV.sj:NV.v!=='today'?0:NV.d;
  if(NV.ov==='plan'&&NV.P.s==='see'&&plan&&Object.keys(plan.noteEd||{}).length&&!writing){ view=NV.mkView(sel); sendR2(null); return; } /* 改了排程備註：立刻重排 */
  view=NV.mkView(sel); NV.vj=sel; view.uzP=uzDayP(); try{ view.early=earlyCands(view.day); }catch(_){}
  var stale=state.today!==SM.nowTaipei().slice(0,10), key=NV.v+NV.d+HUB_TAB+NV.fz+NV.nd(), sc0=NV.sk===key&&!NV.ov?[].map.call(A.querySelectorAll('.side,.sl,.mid,.det,.inb,.today,.bl,.bm,.br'),function(x){return [x.className.split(' ')[0],x.scrollTop,x.scrollLeft]}):null;
  A.innerHTML=(stale?'<div class="warn">這是 '+md(state.today)+' 的資料，不是今天的。<button type="button" class="lk" data-nv="scan">重新讀取</button></div>':'')+NV.nav()+(NV.v==='inbox'?NV.inbox():NV.v==='find'?NV.findPg():NV.v==='meet'?'<main></main>':NV.today()); A.classList.toggle('stale',stale);
  if(sc0)sc0.forEach(function(x){ var el=A.querySelector('.'+x[0]); if(el){ el.scrollTop=x[1]; el.scrollLeft=x[2]; } }); else NV.toNow(); NV.sk=key;
  NV.trFit(); NV.lay(true,Y); NV.findIn(); NV.meet(); chipify(); $('undo').hidden=!undo;
  lock(busy||writing); NV.fxB(); if(NV.tkMark)NV.tkMark(); }
/* 詳情從旁邊（手機從下面）滑出的時候 */
NV.shd=function(){ return NV.phone()||(NV.v==='today'?!!NV.tab():!NV.wide()); };
/* 換天或開頁時，時間軸捲到現在（或第一件）附近 */
NV.toNow=function(){ var m=document.querySelector('.mid'), g=NV.geo; if(!m||!g||NV.v!=='today'||NV.phone())return; m.scrollTop=NV.d===0?Math.max(0,(nowMin()-g.T0-90)*g.PX):0; };
/* 浮在上面的：點開看詳情（手機從下面滑出）、更多、新增、這天、用量 */
NV.lay=function(draw,y){ var L=$('lay'), p=L.querySelector('.pal,.sheet,.ov section'); if(!draw)return p?p.scrollTop:0; var h='', t='';
  var ak=NV.ask();
  if(ak)h='<div class="scr" data-nv="askx"></div><div class="pal" role="dialog" aria-modal="true" aria-label="確認">'+ak+'</div>'; else if(NV.ov)h=NV[NV.ov]();
  else if(NV.pop){ t={add:'新增',more:'更多',fix:'這頁有問題',day:NV.dname(NV.d)+' '+md(model.days[NV.d].date),usage:'',runs:'同時在跑的對話'}[NV.pop]; var b={add:NV.addPop,more:NV.morePop,fix:NV.fixPop,day:NV.dayPop,usage:NV.uPop,runs:NV.runPop}[NV.pop](); h='<div class="scr" data-nv="close"></div><div class="pal pal-'+NV.pop+'" role="dialog" aria-modal="true" aria-label="'+(t||'Claude 用量')+'">'+(t?'<div class="dh2"><h2>'+t+'</h2><button type="button" class="ic" data-nv="close" aria-label="關閉">'+NV.ic('x')+'</button></div>':'')+b+'</div>'; }
  else if(NV.sid&&NV.shd())h='<div class="scr" data-nv="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="詳情">'+NV.det()+'</div>';
  var k=(ak?'ask':'')+NV.ov+(NV.ov==='plan'?NV.P.s+NV.planNextLate():'')+NV.pop+'|'+(NV.shd()?NV.sid:''); L.innerHTML=h; document.body.classList.toggle('has-lay',!!h); var q=L.querySelector('.pal,.sheet,.ov section'); if(q){ if(NV.lk===k)q.scrollTop=y||0; else q.classList.add('pop'); if(NV.lk!==k&&NV.pop==='add'&&NV.addK==='me'){ var i=$('nv-new'); if(i)i.focus(); } } NV.lk=k; };
NV.morePop=function(){ var st=state.stampTime?(state.stampTime.slice(0,10)===model.today?state.stampTime.slice(11):state.stampTime):'—', a=function(u,t){ return /^https:\/\//.test(u||'')?'<a target="_blank" rel="noopener" href="'+esc(u)+'">'+t+' ↗</a>':''; };
  return '<div class="ml"><button type="button" data-w data-nv="scan">重新讀取<span class="m">'+esc(st)+' 讀的，切回來會自動讀</span></button><button type="button" data-w data-nv="undo"'+(undo?'':' disabled data-off="1"')+'>回到上一步<span class="m">'+(undo?undo.length+' 筆':'還沒有可以復原的')+'</span></button>'
    +a(new URL('../manage/',location.href).href,'成長管理室')+a(S.urls.specDoc?'https://docs.google.com/document/d/'+encodeURIComponent(S.urls.specDoc)+'/edit':'','說明與規則')+'<button type="button" data-nv="pop" data-x="fix">這頁有問題</button>'
    +(NV.openPref()&&!IS_PHONE?'<button type="button" data-nv="opn">開對話用'+(NV.openPref()==='dk'?'桌面版':'瀏覽器')+'<span class="m">按一下改用'+(NV.openPref()==='dk'?'瀏覽器':'桌面版')+'</span></button>':'')
    +'<button type="button" data-nv="th">'+(NV.dark()?'換成淺色':'換成深色')+'</button><button type="button" id="btn-signout">登出</button></div><p class="m ver">每日行程 v'+esc(window.DAY_VERSION)+'（讀寫日曆 v'+esc(window.SCHEDULE_VERSION)+'）</p>'; };

/* ---- 按鈕 ---- */
NV.cur=function(){ return EVX[NV.sid]; };
NV.A={
  v:function(x){ NV.v=x; if(x==='meet'){ NV.meetLoad(); NV.meetGo(); } NV.sid=''; NV.pop=''; if(x==='inbox')HUB_TAB=''; WTHL=''; }, d:function(x){ NV.ncOpen=false; NV.d=+x; NV.sid=''; NV.fz=''; }, fz:function(x){ NV.fz=x; }, nd:function(x){ NV.nd(+x); }, sel:function(x){ NV.pop=''; if(NV.sid===x&&!NV.shd())NV.sid=''; else { NV.sid=x; } NV.ed=''; NV.cust=false; NV.fixArm=''; HOLDF=null; },
  lost:function(){ NV.lostOn=!NV.lostOn; }, endall:function(){ var L=NV.lostAll(); if(!L.length)return; return commit(L.map(function(e){ return {type:'endpatch',calId:e.calId,id:e.id,ev:e}; }),'結束 '+L.length+' 條對話'); },
  shut:function(){ NV.sid=''; HOLDF=null; }, close:function(){ if(NV.pop==='day'){ PSEL=null; NV.askX(); } if(NV.pop==='fix')fixClose(); NV.pop=''; }, askx:function(){ NV.askX(); }, pop:function(x){ NV.pop=x; }, main:function(x){ NV.main=x; if(NV.pop==='runs')NV.pop=''; }, sld:function(x){ var l=document.querySelector('.tb .sl'); l.scrollBy({left:+x*Math.max(286,Math.floor(l.clientWidth/286)*286),behavior:NV.calm()?'auto':'smooth'}); return 1; }, tray:function(x){ var n=NV.tr(); NV.trSet(x==='t'?(n?0:1):n===2?1:n+1); return 1; }, ed:function(x){ NV.ed=NV.ed===x?'':x; NV.cust=false; HOLDF=null; },
  pick:function(){ NV.v='inbox'; HUB_TAB='st'; NV.sid=''; }, dn:function(){ NV.v='inbox'; HUB_TAB='dn'; NV.sid=''; },
  vw:function(x){ NV.look(x); NV.smAll=false; NV.flTop(); }, sall:function(){ NV.smAll=true; }, fc:function(x){ var o=NV.off; if(o[x])delete o[x]; else o[x]=1; NV.flTop(); }, fx:function(){ NV.look('all'); NV.off={}; }, nc:function(){ NV.ncOpen=true; },
  scan:function(){ NV.pop=''; render(); scan(); return 1; }, undo:function(){ NV.pop=''; doUndo(); return 1; }, th:function(){ var t=NV.dark()?'light':'dark'; NV.theme(t); try{ localStorage.setItem(NV.THEME_KEY,t); }catch(_){} },
  opn:function(){ NV.openPref(NV.openPref()==='dk'?'web':'dk'); hint('之後開對話用'+(NV.openPref()==='dk'?'桌面版':'瀏覽器')); },
  fit:function(x){ if(NV.sid!==x&&NV.v==='today'&&sel!==NV.d){ NV.sid=''; render(); } var g=NV.fillAt(x); if(g!=null)NV.put(EVX[x],sel,g,needMin(EVX[x])); else NV.fit(x); return 1; }, done:function(x){ NV.done(EVX[x],true); return 1; }, undone:function(x){ NV.done(EVX[x],false); return 1; }, sent:function(x){ var e=EVX[x]; commit([{type:'lvsent',calId:e.calId,id:e.id,ev:e}],'請假訊息已送出：'+e.title); return 1; },
  back:function(x){ moveTo(x,'all'); return 1; }, pp:function(x){ applyPp(x); return 1; },
  wd:function(x){ NV.cust=false; moveDate(NV.sid,x); return 1; }, nw:function(x){ moveToDay(NV.sid,x); return 1; }, cust:function(){ NV.cust=!NV.cust; }, dgo:function(x){ var v=($('nv-date')||{}).value; if(!v){ hint('先選一天'); return 1; } NV.cust=false; moveDate(x,v); return 1; },
  nud:function(x){ var e=NV.cur(), s=e.s+ +x; if(s<0){ hint('已經是最早了'); return 1; } NV.put(e,sel,s,e.dur); return 1; },
  ln:function(x){ var e=NV.cur(); if(e.allday)setEstimate(e.id,String(+x/60)); else NV.put(e,sel,e.s,+x); return 1; },
  rem:function(x){ var e=NV.cur(), r=x==='none'?'none':+x; commit([{type:'rem',calId:e.calId,id:e.id,ev:e,rem:r}],'改提醒（'+(r==='none'?'不提醒':r===0?'準時提醒':'提醒 '+r+' 分前')+'）'); return 1; },
  imp:function(x){ var e=NV.cur(); if((e.impSet||'')===x)return 1; commit([{type:'imp',calId:e.calId,id:e.id,ev:e,imp:x}],'重要度：'+(x||'照規則')); return 1; },
  hold:function(x){ HOLDF={id:x,who:'',why:'',ch:SM.addDays(model.today,3)}; },
  fix:function(x){ if(NV.fixArm!==x){ NV.fixArm=x; return; } NV.fixArm=''; var e=EVX[x]; commit([{type:'fixdate',calId:e.calId,id:e.id,ev:e}],'固定日期：'+e.summary); return 1; }, unfix:function(x){ var e=EVX[x]; commit([{type:'unfixdate',calId:e.calId,id:e.id,ev:e}],'取消固定：'+e.summary); return 1; },
  addcal:function(x){ NV.addPick=x; }, cal:function(x){ NV.toCal(NV.sid,x); return 1; }, calback:function(x){ var i=x.lastIndexOf('|'); $('toast').hidden=true; NV.toCal(x.slice(0,i),x.slice(i+1),true); return 1; }, addgo:function(){ NV.addGo(); return 1; }, addundo:function(){ $('toast').hidden=true; NV.addUndo(); return 1; }, toastx:function(){ $('toast').hidden=true; return 1; } };
Object.assign(NV.A,NV.PA,NV.CA);
window.addEventListener('click',function(ev){ if(ev.target.closest&&ev.target.closest('[data-wtaopen]')){ NV.v='inbox'; NV.sid=''; } },true);
window.addEventListener('click',function(ev){ var r=ev.target.closest&&ev.target.closest('[data-resume]'); if(!r||r.disabled)return; ev.preventDefault(); ev.stopImmediatePropagation(); NV.planResume(); render(); },true);
document.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-nv]'); if(!b||b.disabled)return; var f=NV.A[b.dataset.nv]; if(f&&!f(b.dataset.x))render(); });
document.addEventListener('change',function(ev){ var t=ev.target; if(t.id==='nv-srt'){ NV.sort(t.value); NV.flTop(); render(); return; } if(t.id!=='nv-tm'||!t.value)return; var e=EVX[t.dataset.x]; if(e)NV.put(e,sel,SM.toMin(t.value),needMin(e),e.allday?SM.REM_DEFAULT:undefined); });
document.addEventListener('input',function(ev){ if(ev.target.id!=='nv-new')return; NV.addV=ev.target.value; var p=$('nv-newp'), q=$('nv-newc'), c=NV.addCal(); if(q)q.innerHTML=NV.addChips(c); if(p)p.innerHTML=NV.addHint(NV.addParse(NV.addV)); });
document.addEventListener('keydown',function(ev){ var t=ev.target; if(ev.key==='Enter'&&!ev.isComposing){ if(t.id==='nv-new'){ ev.preventDefault(); return void NV.addGo(); } if(t.dataset&&t.dataset.uzlf){ var r=t.parentNode.querySelector('[data-uzl]'); if(r)r.click(); return; } }
  if(ev.key==='Escape'&&!document.querySelector('.upk')){ if(LVP||CP)NV.askX(); else if(NV.ov)NV.PA.ovx(); else if(NV.pop)NV.A.close(); else if(NV.sid)NV.A.shut(); else return; render(); } });
/* 等：某件——點了打開那件；不在這七天的，照舊在原地展開說明 */
window.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-depgo]'); if(!b)return; var e=EVX[b.dataset.depgo], w=e&&wtOf(e), sp=w&&!w.topic&&w.e?depSpot(w.e):null; if(!sp)return; ev.preventDefault(); ev.stopImmediatePropagation(); DEPV='';
  if(sp.wt){ NV.v='inbox'; HUB_TAB='wt'; NV.sid=''; WTHL=w.e.id; render(); var r=document.querySelector('.wt-r.hl'); if(r)r.scrollIntoView({block:'center'}); return; } NV.v='today'; NV.d=sp.i; NV.sid=w.e.id; NV.ed=''; render(); },true);
/* 開對話：第一次問桌面版或瀏覽器，選了就記住；之後自動照上次的開 */
window.addEventListener('click',function(ev){ var t=ev.target, k=t&&t.closest&&t.closest('[data-dkpick]'); if(k){ if(k.dataset.dkpick!=='x'&&ev.isTrusted!==undefined&&!(k.closest('.dkc')||{dataset:{}}).dataset.pc)NV.openPref(k.dataset.dkpick); return; } var p=NV.openPref(), sp=document.querySelector('.dkc'); if(sp&&NV.pcAsk(sp))return; if(!p||!sp||sp.dataset.nvk)return; sp.dataset.nvk='1'; var b=sp.querySelector('[data-dkpick="'+p+'"]'); if(b)Promise.resolve().then(function(){ b.click(); }); /* 等這一下按完再按，否則同一顆連結不會打開 */ },true);

/* ---- 拖曳（電腦）：放到時間軸、左邊的待排、上面的日期 ---- */
NV.clr=function(z){ document.querySelectorAll('.over').forEach(function(x){ if(x!==z)x.classList.remove('over'); }); var g=document.querySelector('.ghost'); if(g&&g.parentNode!==z)g.remove(); };
NV.dropAt=function(z,y){ var g=NV.geo, e=EVX[drag], m=needMin(e), s=g.T0+Math.round(((y-z.getBoundingClientRect().top)/g.PX-(NV.grab||0))/15)*15; return Math.max(0,Math.min(1440-m,s)); };
document.addEventListener('dragstart',function(ev){ var c=ev.target.closest&&ev.target.closest('[data-dr]'); if(!c)return; if(busy||writing){ ev.preventDefault(); return; } drag=c.dataset.dr; NV.grab=c.classList.contains('ev')?(ev.clientY-c.getBoundingClientRect().top)/NV.geo.PX+NV.cut(drag):0; try{ ev.dataTransfer.setData('text/plain',drag); ev.dataTransfer.effectAllowed='move'; }catch(_){} NV.ghUp(c,ev); });
/* 滑鼠拖曳和手指、筆按住拖（move.js）共用這兩段 */
NV.DZ='.tl,[data-side],[data-dropday]';
NV.hover=function(z,y){ NV.clr(z); if(!z)return; z.classList.add('over'); if(!z.classList.contains('tl'))return; var s=NV.dropAt(z,y), g=z.querySelector('.ghost')||document.createElement('div'), m=needMin(EVX[drag]), hit=NV.timed(+z.dataset.j).some(function(x){ return x.id!==drag&&!x.finished&&!x.noCount&&!x.isLeave&&x.s<s+m&&x.e>s; }); g.className='ghost'+(hit?' hit':''); g.style.top=(s-NV.geo.T0)*NV.geo.PX+'px'; g.style.height=m*NV.geo.PX+'px'; g.textContent=hm(s)+(hit?'，和別的事重疊':''); if(!g.parentNode)z.appendChild(g); };
/* 從待排拿起來又放回待排，等於沒拖，不寫日曆 */
NV.dropOn=function(z,y){ var id=drag, e=id&&EVX[id]; if(!z||!e||(z.dataset.side&&NV.inStrip(e))){ drag=null; NV.clr(); NV.ghEnd(false); return; } NV.ghEnd(true); var s=z.classList.contains('tl')?NV.dropAt(z,y):0; drag=null; NV.clr(); NV.sid='';
  if(z.dataset.dropday!=null)return void moveToDay(id,model.days[+z.dataset.dropday].date); if(z.dataset.side){ sel=NV.d; moveTo(id,'all'); return; } NV.put(e,+z.dataset.j,s,needMin(e)); };
document.addEventListener('dragover',function(ev){ if(!drag)return; NV.ghTo(ev); var z=ev.target.closest&&ev.target.closest(NV.DZ); NV.hover(z,ev.clientY); if(z)ev.preventDefault(); });
document.addEventListener('dragend',function(){ drag=null; NV.clr(); NV.ghEnd(false); });
document.addEventListener('drop',function(ev){ var z=ev.target.closest&&ev.target.closest(NV.DZ); if(!z||!drag)return; ev.preventDefault(); NV.dropOn(z,ev.clientY); });
/* 手機：左右滑換一天 */
(function(){ var x0=null, y0=0; document.addEventListener('touchstart',function(ev){ x0=NV.v==='today'&&!NV.pop&&!NV.sid&&NV.phone()?ev.touches[0].clientX:null; y0=ev.touches[0].clientY; },{passive:true}); document.addEventListener('touchend',function(ev){ if(x0==null)return; var x=ev.changedTouches[0].clientX-x0, y=ev.changedTouches[0].clientY-y0; x0=null; if(Math.abs(x)>70&&Math.abs(y)<50){ var n=NV.d+(x<0?1:-1); if(n>=0&&n<=6){ NV.d=n; NV.fz=''; render(); } } },{passive:true}); })();

/* ---- 提示條：寫好之後附「復原」；沒寫成的留著，按叉叉才收 ---- */
(function(){ var note0=note; note=function(html){ html=String(html).replace(/｜\d{4}-\d\d-\d\d \d\d:\d\d/g,'').replace(/的待安排/g,'的待排'); note0(html); var t=$('toast'); if(!t)return; if(/class="err"/.test(html)){ clearTimeout(toastT); t.insertAdjacentHTML('beforeend','<button type="button" class="ic" data-nv="toastx" aria-label="關閉">'+NV.ic('x')+'</button>'); return; }
    if(/^<span class="ok">已寫入/.test(html))Promise.resolve().then(function(){ if(undo&&!$('tundo')){ t.insertAdjacentHTML('beforeend','<button type="button" class="btn tundo" id="tundo">復原</button>'); clearTimeout(toastT); toastT=setTimeout(function(){t.hidden=true},8000); } }); }; })();

/* ---- 每半分鐘更新現在的位置與倒數；正在輸入、選東西、拖曳時不動 ---- */
NV.tick=function(){ if(!state.today||busy||writing||drag||NV.pop||NV.ov||NV.ed||LVP||CP||NV.v==='find'||NV.v==='meet'||document.visibilityState==='hidden'||document.querySelector('.dkc,.gatec,.chatbtn.go,.upk'))return; var a=document.activeElement; if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return; render(); };
setInterval(NV.tick,30000);
(function(){ var w=window.innerWidth, h=window.innerHeight, t; window.addEventListener('resize',function(){ clearTimeout(t); t=setTimeout(function(){ var a=document.activeElement, typing=a&&/^(INPUT|TEXTAREA)$/.test(a.tagName); if(window.innerWidth!==w||(window.innerHeight!==h&&!typing&&!NV.phone()))render(); w=window.innerWidth; h=window.innerHeight; },150); }); })();

/* 登入過期時，切回頁面不重讀；續期後會自動重讀 */
(function(){ var r0=lightReady; lightReady=function(){ var t=window.DAYTK; return (!t||!t.ok||t.ok())&&r0(); }; })();

/* ---- 開頁：同一天、5 分鐘內讀過就先用快取（同 schedule/） ---- */
var FRESH_MIN=5;
function ageMin(st){ var t=Date.parse(String(st||'').replace(' ','T')+':00+08:00'); return isNaN(t)?1e9:Math.max(0,Math.floor((Date.now()-t)/60000)); }
/* 第一次讀完全部日曆之前，載入畫面一直蓋著；讀不到也會掀開，讓人看到原因。等超過 12 秒，有上次的結果就讓他先看 */
NV.first=function(last){ var D=window.DAYLOAD, s0=status, h0=shTry, t; if(!D||!D.on())return function(){};
  status=function(h){ s0(h); var m=String(h).match(/讀取 (\d+)\/(\d+)/); if(/正在檢查星星提醒/.test(h))D.to(40,'檢查提醒',48); else if(m)D.to(48+44*m[1]/m[2],'讀取日曆 '+m[1]+'／'+m[2],48+44*(+m[1]+1)/m[2]); };
  shTry=function(f){ D.to(93,'讀取會議資料',99); return h0(f); };
  t=setTimeout(function(){ if(last)D.slow('網路比較慢，還在讀。','先看 '+last+' 讀到的',D.off); else D.slow('網路比較慢，還在讀，請再等一下。'); },12000);
  return function(){ clearTimeout(t); status=s0; shTry=h0; if(/class="err"/.test($('scan').innerHTML)&&/讀取失敗/.test($('scan').textContent)){ D.off(); return; }
    /* 日曆好了，等會議的四張表；讀不到就不等，最多再等 8 秒，之後在背後繼續讀 */
    var t2, end=function(){ clearTimeout(t2); NV.meetCb=null; if(D.on())D.done(); }, go=function(){ if(NV.meetSt)return end(); D.to(94,'準備會議 '+NV.meetN+'／4',99); };
    t2=setTimeout(end,8000); NV.meetCb=go; go(); }; };
(function(){ var m=location.hash.match(/^#meet(?:=(.+))?$/); if(m){ NV.v='meet'; NV.meetId=m[1]||''; NV.meetWant=true; history.replaceState(null,'',location.pathname); } SH=shLoad(); var c=load(), age=c?ageMin(c.fullTime||c.stampTime):1e9;
  if(c&&c.today){ state=c; if(!state.events.company)state.events.company=[]; render(); if(c.today===SM.nowTaipei().slice(0,10)&&age<FRESH_MIN){ status('<span class="ok">已更新</span><span>'+esc(c.stampTime||'')+'（'+age+' 分鐘前）</span>'); NV.meetLoad(); window.DAYLOAD.done(); return; } status('<span class="st">先顯示上次的結果，正在重新讀取</span>'); }
  else render(); NV.meetLoad(); var end=NV.first(c&&c.today?(c.today===SM.nowTaipei().slice(0,10)?'':md(c.today)+' ')+String(c.stampTime||'').slice(11,16):''); scan().then(end,end); })();
