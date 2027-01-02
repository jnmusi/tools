/* 成長管理室的電腦版排法（v14.5.0，視窗寬 1024 以上；v14.6.0 寬版 1600 以上）：左邊選單固定、右邊內容分兩欄，抽屜變成中間的視窗。
   只排畫面，不碰資料：卡片、按鈕、動作都是 ./app.js、./pages.js、./news.js、./money.js 原本那一套（data-a 一樣），送出去的東西跟手機版相同。樣式在 ./pc.css（只有寬度夠才套用）。
   ./app.js 的 PC() 是真的時候才會進到這裡；視窗縮回 1023 以下就 off() 還原成手機版的骨架。
   v14.6.0 寬版（C.WIDE()，視窗寬 1600 以上）：左選單剩三項；現在、紀錄、本週合成「星星冒險」一頁四欄（star），每一塊標 data-w＝它原本在哪一頁，V.tab 跟著最後用到的那一塊走。
     每一塊分開換：只有內容變了的那一塊重畫，別塊的捲動、焦點、打到一半的字都不動。同一件事只留一份（見 star 上面的說明）。
   焦點：重畫後回到同一個按鈕或輸入框（desc／refocus 用 data-* 認）；開視窗時焦點移進去、後面的東西按不到（inert），關掉回到原本的按鈕。 */
(function(){
'use strict';
window.MG_PC=function(C){
var MG=window.MG, ST=MG.ST, E=MG.E, UI=MG.UI, V=C.V, $=C.$, MQ=C.MQ, IC=C.IC, STAR=C.STAR, btn=C.btn, dA=C.dA, esc=MG.esc, md=MG.md, wd=MG.wd, WD=MG.WD;
var S={on:false,html:null,bk:null,key:'',side:'',top:'',opener:null,pageFrom:null,page:'',defer:false,last:null};

/* ---------- 共用的小塊 ---------- */
function ph(t,r){ return '<header class="ph"><h1>'+t+'</h1>'+(r?'<div class="phr">'+r+'</div>':'')+'</header>'; }
function h2(t,r){ return '<div class="sh"><h2>'+t+'</h2>'+(r?'<span class="shr">'+r+'</span>':'')+'</div>'; }
function subhd(t){ return '<div class="subhd"><h2>'+t+'</h2></div>'; }
function two(l,r,c){ return '<div class="pc2'+(c?' '+c:'')+'"><div class="pcl">'+l+'</div><div class="pcr">'+r+'</div></div>'; }
function dayTxt(d){ return md(d)+' 週'+WD[wd(d)]; }

/* ---------- 左選單 ---------- */
var CLOCK='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5l3 2"/></svg>';
function sideHtml(){ var o=C.dots(), nw=window.MG_NEWS?window.MG_NEWS.todo():0, mo=!!(window.MG_MONEY&&window.MG_MONEY.wait&&window.MG_MONEY.wait());
  var t=function(v,ic,l,dot,why){ var on=V.tab===v||C.WIDE()&&v==='now'&&C.starTab(); return '<button type="button" class="'+(on?'on':'')+'" data-a="gotab" data-v="'+v+'"'+(on?' aria-current="page"':'')+'>'+ic+'<span>'+l+'</span>'+(dot?'<i class="dot" title="'+why+'"></i><span class="vh">，'+why+'</span>':'')+'</button>'; };
  if(C.WIDE()){ var why=[o.now||o.week?'平板送來申請':'',o.log?'有格沒登記':''].filter(Boolean).join('、');
    return '<p class="snm">成長管理室</p>'+t('now',IC.week,'星星冒險',why,why)+t('money',IC.money,'理財儲蓄',mo,'有硬幣等你看')+t('cfg',IC.cfg,'設定',nw>0,'有新聞等你看'); }
  return '<p class="snm">成長管理室</p><p class="sgp">星星冒險</p>'+t('now',CLOCK,'現在',o.now,'平板送來申請')+t('log',IC.log,'紀錄',o.log,'有格沒登記')+t('week',IC.week,'本週',o.week,'平板送來申請')
    +'<p class="sgp">其他</p>'+t('money',IC.money,'理財儲蓄',mo,'有硬幣等你看')+t('cfg',IC.cfg,'設定',nw>0,'有新聞等你看'); }

/* ---------- 現在 ---------- */
/* 步驟清單：一步一列，點了跟手機的步驟格一樣（同一個動作）；最後一列＝今天加一步 */
function stepsCard(x){ var d=x.d, offs=E.offSteps(ST,x.slot,x.date,d), off=offs.map(function(o){ return o.k; }), all=C.stripDefs(x).concat(offs).sort(function(a,b){ return a.order-b.order; }), ru=MG.runningOf(d,x), n=C.nextOf(x), nk=n.type==='step'?(n.kid?n.kid.df.k:n.t.df.k):n.type==='story'?n.df.k:'';
  var todo=C.todoList(x).filter(function(t){ return t.df.kind!=='wait'&&!t.held; }).length, done=0;
  var rows=all.map(function(df){ var k=df.k, st=MG.findSt(d,k+'|1'), c='', ic='', t='還沒做', t2='', s='', r=st?MG.sStars(x,df,st,false):null;
    if(off.indexOf(k)>=0){ c='off'; t='今天不要'; }
    else { if(st){ if(st.st){ c=st.st==='skip'?'skip':'done'; t={skip:df.kind==='story'?'沒聽':'沒做',prev:'前晚做好',adult:'大人代做',early:'早醒先做'}[st.st]||''; }
        else if(df.kind==='story'&&st.heard){ c='done'; t='有聽'; }
        else if(st.e){ var u=E.durOf(st); c='done'; t=u!=null?u+' 分':'做好了'; }
        else if(st.hold||st.pausedAt){ c='pause'; t='暫停中'; }
        else if(st.mv&&!st.s){ c='run'; t='等平板開始'; }
        else if(st.s){ c='run'; t=df.kind==='wait'?'等候中':'計時中'; } }
      if(c==='done'){ if(df.kind!=='wait')done++; ic=IC.chk; s=df.kind==='wait'||r&&r.noStar?'<small>不計星</small>':r&&r.stars!=null?STAR+' '+r.stars:''; } else if(c==='run'||c==='pause')ic=CLOCK;
      if(!c){ if(UI.kidPick===k){ c='kidp'; t='他選了'; } else if(k===nk)t=ru?'接下來':'下一步'; if(df.refBy){ t2=(df.refBy==='day'?'今天':'已改')+' '+df.ref+' 分'; if(!C.WIDE()){ t+=' · '+t2; t2=''; } } } } /* 寬版欄位窄：改過的分鐘放到下一行，步驟名稱才不折 */
    return '<li><button type="button" class="stp1 '+c+'" data-a="step"'+dA({k:k+'|1'})+'><span class="si1">'+ic+'</span><span class="sn1">'+esc(k)+'</span><span class="st1">'+esc(t)+(t2?'<small>'+esc(t2)+'</small>':'')+'</span><span class="ss1">'+s+'</span></button></li>'; }).join('');
  return '<div class="card steps">'+h2((x.slot==='M'?'今早':'今晚')+'的步驟','已做完 '+done+' 步，還有 '+todo+' 步')+'<ul id="strip">'+rows+'</ul><button type="button" class="addst" data-a="sheet"'+dA({s:'add',key:x.key})+'>＋ 今天加一步</button></div>'; }
function tryBtn(){ return btn('sheet','試跑（不寫日曆）','opt',dA({s:'try'})); }
function now(){ return nowBody(false,function(hd,l,r){ return hd+(l==null?'':two(l,r,'now')); }); }
/** wide＝寬版的星星冒險在用：同一頁別欄已經有的（本週條、沒登記提醒、週六結算）這裡不放 */
function nowBody(wide,out0){ var M=MG.M, bar=wide?function(){ return ''; }:C.weekBar, miss=wide?bar:C.missAlert; if(!M)return out0(ph(wide?'星星冒險':'現在')+'<div class="card hsub">讀取中…</div>',null);
  var lk=MG.liveKey(), kp=MG.fkParts(lk), d=MG.draftOf(lk), L='', chip=C.slotChip(), nm=kp.slot==='M'?'今早':'今晚', hd=ph(wide?'星星冒險':'現在',(chip.indexOf('data-s="day"')>0?'':'<span>'+dayTxt(M.today)+'</span>')+(chip.indexOf('data-a=')>0?chip:'')), out=function(l,r){ return out0(hd,l,r); };
  if(UI.try&&!d){ setTimeout(function(){ MG.tryLeave(); },0); return out0(hd,null); }
  if(kp.isTry)L+=C.tryNote(kp); else if(UI.tryAsk)L+=C.tryAskNote();
  if(!kp.isTry&&!wide)L+=C.settleCard(); L+=C.groundCard()+C.satCard();
  if(UI.writing===lk)return out(L+'<div class="card hero"><div class="hname">寫入中…</div><div class="hsub">已先記在畫面上，正在寫進日曆</div></div>',bar());
  if(!kp.isTry&&!MG.isNewCell(kp.date)&&!M.byKey[lk]&&!(d&&d.sys===12)){ var tl=ST.texts.label_today_old?window.STAR_TEXT(ST.texts.label_today_old,{md:(+ST.effective.slice(5,7))+'/'+(+ST.effective.slice(8,10))}):'今天是舊制登記';
    return out(L+'<div class="card idlecard"><div class="t">'+esc(tl)+'</div><div class="hsub">舊制的格照時間記，送出時由大人選星數</div>'+btn('page',(d?'繼續記':'開始記')+nm,'big b-pri wide',dA({key:lk}))+'</div>'+miss()+tryBtn(),C.otherSlotCard(lk)+bar()); }
  if(d&&!(kp.isTry&&d.submitted)){ var x=MG.nctx(lk); if(!x.live)return out(L+C.editorHtml(lk),C.otherSlotCard(lk)+miss()+bar());
    return out(L+C.sentBar(x)+C.lockHero(C.heroHtml(x))+C.liveLate(x)+C.numsHtml(x)+C.nextCard(x)+C.feedHtml(x),stepsCard(x)); }
  if(kp.isTry&&d&&d.submitted)return out(L+C.trySentCard(lk),bar());
  var rc=C.recapCard(lk), oth=rc?'':C.otherSlotCard(lk); L=rc+L; /* v14.11.2 平板還留著早上的總結：那張卡放最上面（工單 SK-031） */
  if(M.byKey[lk])return out(L+C.resultCard(lk)+miss(),oth+bar());
  if(!kp.isTry&&kp.date===M.today&&C.noRegDay(M.today))return L?out(L,C.weekendCard(M.today)+miss()+bar()+tryBtn()):out(C.weekendCard(M.today)+miss()+tryBtn(),bar());
  return out(L+C.idleCard(lk)+miss()+tryBtn(),oth+bar()); }

/* ---------- 紀錄：左邊兩週表，右邊直接看明細 ---------- */
function logSel(){ var M=MG.M, r=''; if(!M)return ''; if(V.logSel&&M.byKey[V.logSel])return V.logSel; M.days14.some(function(x){ r=x.N?x.date+'|N':x.M?x.date+'|M':''; return !!r; }); return r; }
function wideStar(){ return C.WIDE()&&C.starTab(); }
function selCls(key){ return (V.tab==='log'||wideStar())&&logSel()===key?' sel':''; }
function log(){ return MG.M?ph('紀錄','點左邊的星數，右邊直接看明細')+two(C.logHtml(),detailCard(),'log'):ph('紀錄')+'<div class="card hsub">讀取中…</div>'; }
function detailCard(){ var k=logSel(); return '<div class="card detail">'+(k?C.detailSheet(k):h2('還沒有紀錄')+'<div class="hsub">送出一格以後，明細會放在這裡。</div>')+'</div>'; }

/* ---------- 本週 ---------- */
function starsCard(P){ return '<div class="card">'+h2('本週拿到的星',md(P.ws)+'–'+md(P.we))+'<div class="wkn"><div class="wbig">'+STAR+' '+P.n+'</div><div class="hsub">'+P.sub+'</div></div>'+P.notes+'</div>'; }
function goalCard(P,wide){ var g=P.g; return '<div class="card">'+h2(g?'目標：'+esc(g.name):'還沒選目標',g?g.price+STAR+'，'+P.lack:'')+C.goalBar(g,P.av)+(P.kid?'<div class="hint">他在平板把目標換成這一項。</div>':'')+(wide?'':'<div class="hint">目標由他在週六結算時在平板選，一直有效到兌換或換掉；進度看可用星數。</div>')+'<div class="pbtns">'+btn('sheet','試算到週六','opt',dA({s:'sim'}))+btn('sheet','大人改目標','opt',dA({s:'goal'}))+'</div></div>'; }
function week(){ if(!MG.M)return ph('本週')+'<div class="card hsub">讀取中…</div>'; var P=C.weekParts();
  return ph('本週')+two(starsCard(P)+goalCard(P),P.settle+P.sat+P.more,'week'); }

/* ---------- v14.6.0 寬版：星星冒險一頁四欄 ----------
   只留一份的：本週條 → 第 1 欄的「本週拿到的星」和「目標」；沒登記提醒 → 兩週表上面那條（有「補登」鈕、寫哪一格）；週六當天的結算 → 現在頁那張（多了可用星數、還沒上架的警告），放第 3 欄；
   「週六加星」的跳頁列拿掉，加星卡就在第 1 欄。說明小字「點星數看…」「目標由他…」不放。 */
function starBlocks(){ return nowBody(true,function(hd,l,r){ if(l==null)return {hd:hd,cols:null}; var P=C.weekParts(), kp=MG.fkParts(MG.liveKey()), sat=kp.isTry?'':C.settleCard(true);
  return {hd:hd,cols:[[['now',l],['week',starsCard(P)],['week',goalCard(P,true)]],[['now',r],['week',P.more]],[['log',C.missAlert()+C.logTable()],['week',sat||P.settle]],[['log',detailCard()]]]}; }); }
function paintStar(main,act){ var b=starBlocks(), L=b.cols?[].concat.apply([],b.cols):[], sy=main.scrollTop, old=S.key==='star'&&main.querySelector('.star')?S.bk:null;
  S.html=null; S.key='star'; if(!b.cols){ S.bk=null; main.innerHTML='<div class="pcw">'+b.hd+'</div>'; return; }
  if(!old){ var i=0; main.innerHTML='<div class="pcw"><div class="wh">'+b.hd+'</div><div class="star">'+b.cols.map(function(c){ return '<div class="wc">'+c.map(function(x){ return '<div class="wb" data-w="'+x[0]+'" data-i="'+(i++)+'">'+x[1]+'</div>'; }).join('')+'</div>'; }).join('')+'</div></div>'; }
  else { var hd=main.querySelector('.wh'); if(old.hd!==b.hd)hd.innerHTML=b.hd;
    L.forEach(function(x,n){ var el=main.querySelector('.wb[data-i="'+n+'"]'), dirty=[].some.call(el.querySelectorAll('input:not([type=checkbox]),textarea'),function(q){ return q.value!==q.defaultValue; });
      if(x[1]===old.L[n]&&!dirty)return; if(isText(act)&&el.contains(act)){ S.defer=true; x[1]=old.L[n]; return; } /* 正在這一塊打字：離開再補畫 */ el.innerHTML=x[1]; }); }
  S.bk={hd:b.hd,L:L.map(function(x){ return x[1]; })}; main.scrollTop=sy; }
/** 跳到某一塊：捲進畫面、框起來、焦點放那裡（再按 Tab 就到裡面第一個按鈕） */
function go(v){ var m=$('main'), n=m.querySelector(v==='detail'?'.wc:last-child .wb':'.wb[data-w="'+v+'"]'); if(!n)return; n.tabIndex=-1; n.addEventListener('blur',function(){ n.removeAttribute('tabindex'); },{once:true}); n.focus({preventScroll:true}); if(v==='now')m.scrollTop=0; else n.scrollIntoView({block:'nearest'}); }

/* ---------- 設定：左邊項目，右邊直接開（沒選過就先放步驟時間） ---------- */
function cfgSub(){ return V.tab==='cfg'?V.sub||'times':''; }
function cfg(){ var sv=V.sub, r; if(cfgSub()==='remind')r=MG.M?C.remindSheet(true):subhd('平板定時提醒')+'<div class="hsub">讀取中…</div>'; else { V.sub=cfgSub(); r=C.cfgHtml(); V.sub=sv; }
  return ph('設定',C.WIDE()?'':'左邊選項目，右邊直接改')+two('<div class="card cfgl">'+C.cfgList()+'</div>','<div class="card cfgr s-'+cfgSub()+'">'+r+'</div>','cfg'); }
function money(){ var h=C.moneyHtml(); return ph('理財儲蓄',!C.WIDE()&&h.indexOf('class="pc2')>=0&&h.indexOf('mobegin')<0?'左邊每週處理一次，右邊有需要再看':'')+h; }

/* ---------- 焦點 ---------- */
var ROOTS=['sheet','page','main','side','trybar','statusline','top'], FOC='button,input,select,textarea,a[href],summary';
function kOf(el,all){ var a=el.dataset||{}; return el.tagName+'#'+(el.id||'')+(all?Object.keys(a).sort().map(function(k){ return k+'='+a[k]; }).join('&'):a.a||a['in']||''); }
function desc(el){ if(!el||el===document.body)return null; var r=ROOTS.filter(function(id){ var n=$(id); return n&&n.contains(el)&&n!==el; })[0]; if(!r)return null;
  var L=[].slice.call($(r).querySelectorAll(FOC)), at=function(all){ var k=kOf(el,all); return {k:k,i:L.filter(function(q){ return kOf(q,all)===k; }).indexOf(el)}; }, o={r:r,full:at(true),loose:at(false)};
  if(isText(el))try{ o.a=el.selectionStart; o.b=el.selectionEnd; }catch(e){} return o; }
function refocus(o){ if(!o)return false; var n=$(o.r); if(!n)return false; var L=[].slice.call(n.querySelectorAll(FOC)), pick=function(all,w){ return L.filter(function(q){ return kOf(q,all)===w.k; })[w.i]; }, el=pick(true,o.full)||pick(false,o.loose);
  if(!el||el.disabled||el.offsetParent===null)return false; el.focus({preventScroll:true}); if(o.a!=null)try{ el.setSelectionRange(o.a,o.b); }catch(e){} return document.activeElement===el; }
function lost(){ var a=document.activeElement; return !a||a===document.body||!a.isConnected; }
function isText(el){ return !!el&&(/TEXTAREA|SELECT/.test(el.tagName)||(el.tagName==='INPUT'&&el.type!=='checkbox')); }
/* 滑鼠點的按鈕：有的瀏覽器點了不會給焦點，另外記著，關視窗時才回得去 */
document.addEventListener('click',function(e){ var b=wideStar()&&e.target&&e.target.closest?e.target.closest('#main .wb'):null; if(b)V.tab=b.dataset.w; /* 寬版：記住最後用到哪一塊 */ if(S.on)S.last=e.target&&e.target.closest?desc(e.target.closest(FOC)):null; },true);
function behind(on){ [].forEach.call($('app').children,function(n){ if(n.id!=='sheet'&&n.id!=='scrim')n.inert=on||(n.id==='main'&&!!V.page); }); }
function land(id){ var n=$(id); if(n)n.focus({preventScroll:true}); }
/** 畫抽屜（draw＝./app.js 原本那個）前後管焦點 */
function sheet(draw){ var sh=$('sheet'), was=sh.classList.contains('on'), f=desc(document.activeElement); if(!was&&V.sheet)S.opener=f||S.last; draw(); var on=sh.classList.contains('on');
  if(on){ if(!was)behind(true); if(!was&&!sh.contains(document.activeElement))land('sheet'); else if(lost()&&!refocus(f))land('sheet'); }
  else if(was){ behind(false); if(lost()||sh.contains(document.activeElement)){ if(!refocus(S.opener))land(V.page?'page':'main'); } S.opener=null; } }

/* ---------- 畫面組合 ---------- */
function put(el,h,k){ if(S[k]!==h||!el.innerHTML){ S[k]=h; el.innerHTML=h; } }
function on(){ if(S.on)return; S.on=true; S.html=null; S.bk=null; S.key=''; S.side=''; S.top=''; var n=$('side'); if(!n){ n=document.createElement('nav'); n.id='side'; n.setAttribute('aria-label','選單'); $('app').insertBefore(n,$('app').firstChild); }
  ['main','page','sheet'].forEach(function(id){ $(id).tabIndex=-1; }); $('subtabs').hidden=true; $('subtabs').innerHTML=''; $('tabs').innerHTML=''; }
/** 回到手機版：拿掉電腦版加的東西，骨架跟原本一樣 */
function off(){ if(!S.on)return; S.on=false; V.cfgSig=null; var n=$('side'); if(n)n.remove(); [].forEach.call($('app').children,function(q){ q.inert=false; }); ['main','page','sheet'].forEach(function(id){ $(id).removeAttribute('tabindex'); }); S.opener=null; S.defer=false; }
function render(){ on(); var main=$('main'), act=document.activeElement, f=desc(act), star=wideStar(), key=star?'star':(C.WIDE()?'w':'')+V.tab+'|'+(V.sub||''), typing=!star&&isText(act)&&main.contains(act)&&key===S.key, h;
  C.tryBar(); put($('side'),sideHtml(),'side'); put($('top'),C.pillHtml(),'top');
  main.className='main pc t-'+(star?'star':V.tab);
  if(star){ V.tick=[]; S.defer=false; paintStar(main,act); } else
  if(typing)S.defer=true; /* 正在內容區打字：先不換，離開那一格再補畫 */
  else { V.tick=[]; S.bk=null; h='<div class="pcw">'+(V.tab==='now'?now():V.tab==='log'?log():V.tab==='week'?week():V.tab==='money'?money():cfg())+'</div>'; S.defer=false;
    var dirty=[].some.call(main.querySelectorAll('input:not([type=checkbox]),textarea'),function(i){ return i.value!==i.defaultValue; });
    if(h!==S.html||dirty||!main.firstChild){ var sy=main.scrollTop; main.innerHTML=h; main.scrollTop=sy; } S.html=h; S.key=key; }
  var pk=V.page?V.page.key:'', from=f; if(pk&&!S.page)S.pageFrom=f&&f.r!=='sheet'?f:S.last&&S.last.r!=='sheet'?S.last:null;
  C.drawPage(); if(pk!==S.page){ $('page').scrollTop=0; if(!$('sheet').classList.contains('on'))behind(false); if(pk)land('page'); else { from=null; if(lost()&&!refocus(S.pageFrom))land('main'); } S.page=pk; }
  C.renderSheet();
  if(lost()&&from&&!refocus(from))land(V.sheet?'sheet':V.page?'page':'main'); }
document.addEventListener('focusout',function(){ if(S.defer)setTimeout(function(){ if(S.defer&&MQ.matches&&!(isText(document.activeElement)&&$('main').contains(document.activeElement)))C.render(); },700); }); /* 等一下才畫，免得正要按的按鈕被換掉 */

/* ---------- 紀錄的明細、定時提醒：電腦版在原地看，不開視窗 ---------- */
function inPlace(s,o){ if(V.sheet||V.page)return false;
  if(s==='detail'&&(V.tab==='log'||wideStar())){ var far=V.tab!=='log'; V.logSel=o.key; V.tab='log'; C.render(); if(far)go('detail'); return true; } /* 寬版在別塊按「看明細」：跳到明細那一欄 */
  if(s==='remind'&&V.tab==='cfg'){ V.sub='remind'; if(window.MG_PAGES)window.MG_PAGES.leave('remind'); C.render(); $('main').scrollTop=0; return true; }
  return false; }

/* ---------- 視窗大小跨過 1024：換排法，打到一半的字留著 ---------- */
function fields(){ var o=[]; ['main','page','sheet'].forEach(function(r){ [].forEach.call($(r).querySelectorAll('input:not([type=file]),textarea,select'),function(el){ o.push({r:r,k:kOf(el,true),v:el.value,c:el.checked}); }); }); return o; }
function refill(o){ var used={}; o.forEach(function(x){ var L=[].filter.call($(x.r).querySelectorAll('input:not([type=file]),textarea,select'),function(el){ return kOf(el,true)===x.k; }), i=used[x.r+x.k]||0, el=L[i]; used[x.r+x.k]=i+1; if(!el)return; if(el.type==='checkbox')el.checked=x.c; else if(el.value!==x.v)el.value=x.v; }); }
MQ.addEventListener('change',function(){ var keep=fields(), f=desc(document.activeElement), s=V.sheet;
  if(MQ.matches){ if(s&&s.s==='detail'&&V.tab==='log'){ V.logSel=s.key; V.sheet=null; } else if(s&&s.s==='remind'&&V.tab==='cfg'){ V.sub='remind'; V.sheet=null; } }
  else if(V.sub==='remind'){ V.sub=null; if(V.tab==='cfg'&&!s)V.sheet={s:'remind'}; }
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur(); /* 不然有焦點的輸入框會擋住重畫 */
  if(V.sheet)V.sheet.sig=''; C.render(); refill(keep); if(MQ.matches&&V.sheet)behind(true); refocus(f); });

/* v14.6.0 跨過 1600：欄數變了整頁重排，同樣留著字、焦點、選的格 */
C.WQ.addEventListener('change',function(){ if(!MQ.matches)return; var keep=fields(), f=desc(document.activeElement), s=V.sheet; if(s&&s.s==='detail'&&wideStar()){ V.logSel=s.key; V.tab='log'; V.sheet=null; }
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur(); if(V.sheet)V.sheet.sig=''; C.render(); refill(keep); if(V.sheet)behind(true); if(!refocus(f)&&lost())land(V.sheet?'sheet':V.page?'page':'main'); });

return {go:go,render:render,off:off,sheet:sheet,h2:h2,ph:ph,two:two,subhd:subhd,selCls:selCls,cfgSub:cfgSub,inPlace:inPlace,again:function(){ S.html=null; S.bk=null; }};
};
})();
