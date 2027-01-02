/* 成長管理室「理財儲蓄」分頁：投資模擬的大人這一邊（孩子那一邊是 ../money/，平板上用孩子帳號開）。v13.11.0 重做成三塊，v13.13.0 加上「看硬幣」：
   0. 這個星期（v14.12.0，SK-032～039）：跟他數好按「清點好了」，他的口袋才有錢 → 他每投一筆這裡幾秒內看得到 → 都投好、買好，大人按「結束」，平板出現結束的畫面。拿掉「看硬幣」的通過、請他重分。
   0-1. 他可以用多少錢（v14.13.0）：平日查有多少、登記花了多少；一登記可以用的就變少，真的硬幣星期六才從筒裡拿出來還給大人（大人的表 spends）。
   1. 這次給他多少錢：金額、拿哪幾個硬幣（加起來要等於金額）、這次不給。平常是設定表的 allowance，改了只算這一次。
   2. 四個存錢筒檢查：頁面上的數字對照實際數到的，不一樣就改成數到的（對帳）。
   3. 其他：投資現況、前幾個星期、每 4 週多付的真錢、背景音樂、全部重來。
   v14.5.0 電腦版（APP.PC()）：左欄 這個星期 → 四個存錢筒檢查 → 這次給他多少錢，右欄 他的投資 → 前幾次、每 4 週（開合記在 V.open，重畫不收起）→ 全部重來；不寫編號，這個星期一筒一行。
   v14.6.0 寬版（APP.WIDE()）三欄：這個星期＋他的投資｜四個存錢筒檢查＋前幾次、每 4 週、全部重來｜這次給他多少錢；還沒開始時是 日期｜四個存錢筒｜金額＋開始。
     左選單的紅點（wait）：他都弄好了、等大人按「結束」才亮。這次登入已經同意過寫試算表的才在背景讀，沒同意過的不讀也不跳授權（peek）。
   還沒開始時同一頁多一塊「從哪一天開始」，填完一次按「開始」。
   資料：投資模擬的設定表（規則數字）與兩張資料表（../money/store.js）——大人的表只有這裡寫、孩子的表只有孩子頁寫。不用選檔；第一次要按「連上」同意寫試算表。
   第一次按到這個分頁才載入規則引擎與讀資料；出錯只影響這個分頁，不影響星星的紀錄。 */
(function(){
'use strict';
var MG=window.MG, APP=window.MG_APP, ENV=window.MANAGE_ENV||{};
if(!MG||!APP)return;
var esc=MG.esc, md=MG.md, btn=APP.btn, dA=APP.dA, toast=APP.toast, V=APP.V, A=APP.A, E=null, ST=null;
var D={at:0,busy:false,err:'',auth:false,ids:null,book:'',start:'',live:null,kid:null,saving:false,quiet:false,skip:false,raw:'',expired:false,force:false}, SET=null, PICK='', ED=null, EDS={}, F={};
var K=[50,10,5,1], PN={dep:'定存',fund:'基金',stock:'股票'};
var JARS=[{k:'need',n:'需要筒',b:['need']},{k:'share',n:'分享筒',b:['offer','home','give']},{k:'invest',n:'投資筒',b:['invest']},{k:'want',n:'想要筒',b:['want']}];
var EVERY=60000, FAST=5000, MAXAMT=1000, VER='2.5.0';
function today(){ return MG.M?MG.M.today:E.toYmd(new Date()); }
function loadEngine(){ if(window.Engine)return Promise.resolve(); return new Promise(function(res,rej){ var s=document.createElement('script'); s.src='../money/engine.js?v='+VER; s.onload=res; s.onerror=function(){ rej(new Error('載入 ../money/engine.js 失敗')); }; document.body.appendChild(s); }); }
function sigNow(){ return JSON.stringify([D.live,D.kid,D.err,D.auth]); }
function load(){ if(D.busy)return; D.busy=true; var was=D.at?sigNow():''; D.err='';
  return Promise.all([import('../money/store.js?v='+VER),loadEngine()]).then(function(r){ ST=r[0]; E=window.Engine; if(!ST.connected()){ D.auth=true; return null; } D.auth=false; D.expired=false;
    return (D.ids?Promise.resolve():ST.loadMoney(E).then(function(m){ D.ids=m.ids; D.book=m.rulebook; D.start=m.start; })).then(function(){ return Promise.all([ST.readJson(ENV.googleFetch,D.ids.live),ST.readJson(ENV.googleFetch,D.ids.kid)]); }).then(function(r){ D.live=r[0]; D.kid=r[1]; }); })
  .catch(function(e){ console.error('理財儲蓄分頁',e); if(e&&(e.name==='AuthError'||e.status===401)){ D.auth=true; D.expired=!!D.live; return; } D.err=(e&&(e.status===403||e.status===404)?'這個帳號打不開投資模擬的資料表，可能還沒分享給它。':e&&e.name==='RulesError'?'設定表的規則有地方填錯。':'現在讀不到，可能是網路不穩。等一下再試一次；一直這樣就把下面的小字貼給 Claude。'); D.raw=(e&&e.status?e.status+'｜':'')+(e&&e.message?e.message:String(e)); })
  .then(function(){ D.busy=false; D.at=Date.now(); if(sigNow()!==was)draw(); }); }   // 沒有變就不重畫，正要按的按鈕才不會被換掉
/* 正在打字時不重畫，免得把字蓋掉；自己按了存，一定重畫 */
function PC(){ return !!APP.PC&&APP.PC(); }
function WIDE(){ return PC()&&APP.WIDE(); }
function three(a,b,c){ return '<div class="mon3"><div class="wc">'+a+'</div><div class="wc">'+b+'</div><div class="wc">'+c+'</div></div>'; }
function draw(force){ if(PC()&&V.tab!=='money'){ APP.render(); return; } /* 左選單的紅點 */ var a=document.activeElement, m=document.getElementById('main'); if(V.tab!=='money'&&!(V.tab==='cfg'&&V.sub==='music'))return; if(!force&&a&&m&&m.contains(a)&&a.tagName==='INPUT'){ D.skip=true; return; } D.skip=false; APP.render(); }
document.addEventListener('focusout',function(){ setTimeout(function(){ if(D.skip)draw(); },700); });   // 收鍵盤後把剛才沒畫的補上；等一下才畫，免得正要按的按鈕被換掉
/** 星期六正在分錢：每 5 秒讀一次，他投了馬上看得到；其他時候每分鐘一次 */
function every(){ var s; try{ s=E&&D.live&&!D.auth?state():null; }catch(e){ s=null; } return s&&s.week>=1&&E.open(s)&&E.step(s)!=='count'?FAST:EVERY; }
var tick5=0;
setInterval(function(){ if(V.tab==='money'&&document.visibilityState==='visible'&&D.live&&!D.saving&&!D.quiet&&!PEND.length&&!MU.busy&&Date.now()-D.at>every()-500)load(); else if(++tick5%3===0)peek(); },5000);
/* 電腦版不在這一頁時，每 5 分鐘在背景讀一次；權杖裡沒有寫試算表這一項、或快到期就不讀，不會跳出任何視窗 */
var PK=0;
function peek(){ var A0=window.STAR_AUTH, st=A0&&A0.getState(); if(!PC()||V.tab==='money'||document.visibilityState!=='visible'||D.busy||D.saving||D.quiet||PEND.length||Date.now()-Math.max(PK,D.at)<300000)return; if(!st||!st.signedIn||st.minutesLeft<6||st.scopes.indexOf('https://www.googleapis.com/auth/spreadsheets')<0)return; PK=Date.now(); load().then(function(){ if(D.err&&V.tab!=='money'){ D.err=''; D.at=0; } }); /* 背景沒讀到：打開那一頁時重讀 */ }
/** 他都弄好了，等大人按「結束」 */
function wait(){ var s; try{ if(!E||!ST||!D.live||D.auth)return 0; s=state(); return s&&s.week>=1&&E.step(s)==='trade'&&s.draft.put.length?1:0; }catch(e){ return 0; } }
/** 寫之前先讀兩張表最新的，只改要改的那一格。check(大人的表, 孩子的表) 回傳文字＝現在不能這樣改，不寫、告訴他原因。
    兩支手機剛好同時存時，後寫的會蓋掉先寫的，所以寫完 1.8 秒再讀一次：不見了就重做（fn 重做幾次結果都一樣）。回傳有沒有存成 */
var PEND=[], pendT=0, pendN=0, pendE=0;
function guard(fn,wid,chk){ if(!fn)return; PEND.push({fn:fn,wid:wid,chk:chk}); pendN=pendE=0; later(1800); }
function later(ms){ clearTimeout(pendT); pendT=setTimeout(verify,ms); }
/* 在背景核對，不佔用「存檔中」：按鈕照常能按，按了會等核對完再存 */
function verify(){ if(!PEND.length||D.quiet)return; if(D.saving){ later(1000); return; } var L=PEND.slice(); D.quiet=true;
  ST.readJson(ENV.googleFetch,D.ids.live).then(function(o){ var has=[o.wid].concat(o.was||[]), at=-1; pendE=0; L.some(function(x,i){ if(has.indexOf(x.wid)<0){ at=i; return true; } return false; });
    if(at<0){ var c=L[L.length-1].chk, t=c?c(o):''; PEND=PEND.filter(function(x){ return L.indexOf(x)<0; }); D.live=o; if(t)toast(t,null,'bad'); return; }
    if(++pendN>4){ PEND=[]; D.live=o; toast('另一支手機一直在存，剛剛那一筆可能沒有留住，請看一下數字對不對',null,'bad'); return; }
    var redo=L.slice(at);   // 不見的那一筆，連同它後面的都照順序重做，後改的才不會被先改的蓋掉
    return write(o,function(q){ redo.forEach(function(x){ x.fn(q); }); }).then(function(w){ redo.forEach(function(x){ x.wid=w; }); D.live=o; later(1800); }); })
  .catch(function(e){ console.warn(e); if(++pendE<4)later(4000); else { PEND=[]; toast('剛剛那一筆存了，可是讀不回來確認。網路好了以後看一下數字對不對',null,'bad'); } }).then(function(){ D.quiet=false; draw(); }); }
function idle(){ return new Promise(function(res){ (function w(){ if(D.quiet)setTimeout(w,80); else res(); })(); }); }
function write(o,fn){ o.v=1; o.weeks=o.weeks||{}; o.adjusts=o.adjusts||[]; fn(o); o.was=(o.wid?[o.wid]:[]).concat(o.was||[]).slice(0,20); o.wid=ST.newId(); o.updatedAt=new Date().toISOString(); return ST.writeJson(ENV.googleFetch,D.ids.live,o).then(function(){ return o.wid; }); }
function edit(fn,msg,check,once,chk){ if(D.saving){ toast('上一筆還在存，等一下再按'); return Promise.resolve(false); } D.saving=true; draw(true);
  return idle().then(function(){ return Promise.all([ST.readJson(ENV.googleFetch,D.ids.live),check?ST.readJson(ENV.googleFetch,D.ids.kid):D.kid]); }).then(function(r){ var o=r[0]||{}, no; D.kid=r[1]; no=check?check(o,r[1]):''; if(no){ D.live=o; toast(no,null,'bad'); return false; }
    return write(o,fn).then(function(w){ D.live=o; if(msg)toast(msg); guard(once?null:fn,w,chk); return true; }); })
  .catch(function(e){ console.error(e); if(e&&(e.name==='AuthError'||e.status===401)){ D.auth=true; D.expired=true; toast('登入過期了，沒有存進去。連上之後再按一次',null,'bad'); return false; } toast('沒有存進去，可能是網路不穩，再按一次（'+MG.errText(e)+'）',null,'bad'); return false; }).then(function(ok){ D.saving=false; draw(true); return ok; }); }
/** 孩子頁最後存的狀態，補到今天、套上大人剛改的（只在這裡算來看，不寫）。還沒開始回 null */
function state(L,kid){ L=L||D.live; kid=kid||D.kid; var s=kid&&kid.state; if(!L||!L.run||!L.run.id)return null;
  s=s&&s.run===L.run.id&&E.checkState(s)?JSON.parse(JSON.stringify(s)):E.fromRun(L.run); E.applyLive(s,L,today()); return s; }
function when(iso){ var d=new Date(iso); return isNaN(d)?'':(d.getMonth()+1)+'/'+d.getDate()+' '+('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2); }
function sum(l,r,cls){ return '<div class="sum"><span>'+l+'</span><b class="'+(cls||'')+'">'+r+'</b></div>'; }
function card(x,cls){ return '<div class="card '+(cls||'')+'">'+x+'</div>'; }
function head(n,t,sub){ return PC()?APP.pcv().h2(t,sub):'<div class="mohead"><i>'+n+'</i><div><b>'+t+'</b>'+(sub?'<span>'+sub+'</span>':'')+'</div></div>'; }

/* ---------- 畫面 ---------- */
/* v14.0.1 還沒連上／讀不到／讀取中的卡片，這一頁與「背景音樂 → 小小理財家」共用；可以用了回空字串 */
function gate(){
  if(!D.at&&!D.busy)load();
  if(D.auth)return card((D.expired?'<div class="hname">登入過期了</div><div class="hsub mt">按「連上」就能繼續，剛才沒存的還在。</div>':'<div class="hname">「理財儲蓄」要多同意一項</div><div class="hsub mt">按「連上」。Google 第一次會問能不能編輯試算表，按允許就好，不用選檔。之後在'+APP.devName()+'用「繼續」登入，就不用再按。</div>')+btn('moconnect',D.busy?'連線中…':'連上','opt pri wide mt'+(D.busy?' dis':'')));
  if(D.err)return card('<div class="hname">讀不到投資模擬的資料</div><div class="warnline">'+esc(D.err)+'</div>'+btn('moreload','再試一次','opt wide')+'<div class="hint">'+esc(D.raw||'')+'</div>');
  if(!D.live)return card('<div class="hsub">讀取中…</div>');
  return ''; }
function html(){ var g=gate(); if(g)return PC()?'<div class="solo">'+g+'</div>':g;
  var s=state(), h='';
  if(!s&&!D.live.updatedAt&&D.kid&&D.kid.state&&D.kid.state.run&&!D.force)return card('<div class="hname">大人的資料表是空的</div><div class="warnline">可是孩子頁有紀錄，資料可能不見了。先不要重新開始：到 Google 試算表「投資模擬｜資料｜大人寫的」，用「檔案 → 版本記錄」還原，或把這個畫面貼給 Claude。</div>'+btn('moreload','再看一次','opt wide')+'<div class="right">'+btn('moforce','我要重新開始','link sm')+'</div>');
  if(D.book!==ST.RULEBOOK)h+='<div class="warnline">設定表的規則書版次是 '+esc(D.book||'沒填')+'，這版程式照 '+ST.RULEBOOK+' 做的。規則書改過的話，請確認數字與頁面都跟上。</div>';
  if(WIDE()&&s)return h+three(passCard(s)+spendCard(s)+invCard(s),jarCard(s)+moreHtml(s,1),giveCard(s));
  if(PC())return h+(s?APP.pcv().two(top2(s)+jarCard(s)+giveCard(s),moreHtml(s),'mon'):setupHtml());
  return h+(s?top2(s)+giveCard(s)+jarCard(s)+moreHtml(s):setupHtml())+(s?'<div class="right">'+btn('sheet','全部重來','link sm',dA({s:'moreset'}))+'</div>':''); }

/* ---------- 還沒開始：日期、第一次給多少、四個筒現在有多少，一頁填完 ---------- */
function setupHtml(){ var sat=E.nextSaturday(today()), i, o='', L=[]; for(i=0;i<4;i++)L.push(E.addDays(sat,i*7));
  if(!SET||SET.start<sat)SET={start:D.start>=sat&&E.dayDiff(sat,D.start)%7===0?D.start:sat}; if(L.indexOf(SET.start)<0)L[3]=SET.start;
  L.forEach(function(d){ o+=btn('mostart',md(d),'opt'+(SET.start===d?' on':''),dA({v:d})); });
  var top=card('<div class="hname">還沒開始</div><div class="hsub">把日期和'+(PC()?'金額、四個筒':'下面兩塊')+'填好，再按「開始」。那天起孩子頁就能分錢，每個星期六自己出結果。</div><div class="lab mt">從哪一個星期六開始</div><div class="g4 mt">'+o+'</div>'), give=giveCard(null), /* 要先畫：開始鈕看它配好了沒 */
    go=card(btn('mobegin',D.saving?'存檔中…':'從 '+md(SET.start)+' 開始','opt pri wide'+(D.saving||giveBad()?' dis':''))+'<div class="hint" id="mo-beginhint">'+beginHint()+'</div>','accl');
  if(WIDE())return three(top,jarCard(null),give+go);
  return PC()?APP.pcv().two(top+give+go,jarCard(null),'mon'):top+give+jarCard(null)+go; }

function beginHint(){ return giveBad()?(PC()?'':'第 1 塊的')+'金額或硬幣還沒配好，配好才能開始。':(function(){ var n=E.dayDiff(today(),SET.start); return n>0?'還有 '+n+' 天才到 '+md(SET.start)+'，那之前他還不能分錢。':'今天就開始。'; })()+'開始之後要換日期，只能「全部重來」。'; }

/* ---------- 1. 這次給他多少錢 ---------- */
function weekState(s,ymd){ var x=(D.live.weeks||{})[ymd], w=E.dayDiff(s.startYmd,ymd)/7+1; return {ymd:ymd,w:w,own:x||null,g:E.coinsFor(s,D.live.weeks,w),bag:E.bagOf(s,w)}; }
/** 正在編的那一次；沒動過就跟著存檔走 */
function pickWeek(s){ var cur=s.week>=1?E.weekStart(s,s.week):null, next=cur?E.addDays(cur,7):s.startYmd, b; if(PICK!==cur&&PICK!==next){ b=cur&&E.bagOf(s,s.week); PICK=cur&&!(b&&b.done)?cur:next; } return {cur:cur,next:next}; }
function ensure(s,ymd){ if(EDS[ymd]&&EDS[ymd].dirty){ ED=EDS[ymd]; return; } var g=s?weekState(s,ymd).g:{skip:false,c:E.cloneCoins(E.DEF_COINS)}, c=g.skip?E.cloneCoins(E.DEF_COINS):E.cloneCoins(g.c); ED=EDS[ymd]={ymd:ymd,c:c,amt:E.sumCoins(c),dirty:false}; }
function giveBad(){ return !ED||ED.amt==null||ED.amt>MAXAMT?'amt':E.coinsProblem(ED.c,ED.amt); }
function coinRows(){ var h=''; K.forEach(function(k){ h+='<div class="mocoin"><span>'+k+' 元硬幣</span>'+btn('mocoin','−','mini'+(ED.c[k]?'':' dis'),dA({k:k,n:-1})+' aria-label="少一個 '+k+' 元"')+'<b>'+ED.c[k]+'</b>'+btn('mocoin','＋','mini',dA({k:k,n:1})+' aria-label="多一個 '+k+' 元"')+'<em>'+(ED.c[k]?'＝ '+k*ED.c[k]+' 元':'')+'</em></div>'; }); return h; }
function coinFoot(){ var t=E.sumCoins(ED.c), a=ED.amt||0, p=giveBad(), m=E.RULES.minEach; if(ED.amt==null)return '<div class="warnline">填要給多少元，要整數。</div>'; if(a>MAXAMT)return '<div class="warnline">一次最多填 '+MAXAMT+' 元。</div>'; if(a<3*m)return '<div class="warnline">至少要 '+3*m+' 元，三個筒才能各放 '+m+' 元。不想給就按「這次不給」。</div>';
  return p==='sum'?'<div class="warnline">硬幣加起來 '+t+' 元，'+(t<a?'還差 '+(a-t):'多了 '+(t-a))+' 元。</div>':p==='split'?'<div class="warnline">這一組分不出「獻給神的 '+E.offerOf(a)+' 元、三個筒各至少 '+m+' 元」，要多一點零錢。</div>':'<div class="mook">硬幣加起來 '+t+' 元，剛好。</div>'; }
function coinBlock(){ return '<div class="irow"><div class="lab grow">拿哪幾個硬幣給他</div>'+btn('mofit','幫我配好','mini')+'</div><div class="mocoins">'+coinRows()+'</div>'+coinFoot(); }
function saveRow(s){ var W=s?weekState(s,ED.ymd):null, ok=!giveBad()&&!D.saving; if(!s)return '';
  return '<div class="hint">'+(ED.dirty?'改了還沒存。':W.own&&W.own.c?W.own.ok?'已經清點好了。改了要再清點一次。':'已經存好。跟他數過、按「清點好了」才會進他的口袋。':'這是平常的 '+E.RULES.allowance+' 元。不用改的話，星期六直接按「清點好了」。')+'</div><div class="g2 mt">'+btn('moskip','這次不給','opt',dA({n:1}))+btn('mosave',D.saving?'存檔中…':'存','opt pri'+(ok&&(ED.dirty||!(W.own&&W.own.c))?'':' dis'))+'</div>'; }
/** 那個星期六除了零用錢，還要準備的：到期定存賺的。賣掉賺的要等他賣了才知道，會寫在「這個星期」 */
function cashLine(s,W,amt){ var n=E.nextEarn(s), win=W.w===s.week?s.earn:s.earn+n.win; if(!win)return '';
  return '<div class="lab mt">'+md(W.ymd)+' 要準備的現金'+(W.w===s.week?'':'（預計）')+(PC()?'：<b>'+((amt||0)+win)+' 元</b>（零用錢 '+(amt||0)+'，定存到期賺的 '+win+'）</div><div class="hint">賺的他會自己選放想要筒，還是放回投資筒。</div>':'</div><div class="sums">'+sum('零用錢',(amt||0)+' 元')+sum('定存到期賺的',win+' 元')+sum('合起來',((amt||0)+win)+' 元')+'</div><div class="hint">賺的他會自己選放想要筒，還是放回投資筒。</div>'); }
/* ---------- 0. 這個星期：清點 → 他投 → 結束 ---------- */
function coinTxt(c,g){ return K.filter(function(k){ return c[k]*g>0; }).map(function(k){ return k+' 元 '+c[k]*g+' 個'; }).join('、'); }
function coinAmt(c,g){ return K.reduce(function(a,k){ return a+Math.max(0,k*c[k]*g); },0); }
function subRows(b){ var N=[['offer','分享筒（獻給神的）'],['give','分享筒（祝福別人）'],['need','需要筒'],['invest','投資筒'],['want','想要筒']], h='';
  N.forEach(function(n){ var j=b.jars[n[0]], i=coinAmt(j.c,1), o=coinAmt(j.c,-1); if(!i&&!o)return; if(PC()){ h+='<div class="pcj"><b>'+n[1]+'</b><strong>'+(i?'放進 '+i+' 元':'')+(i&&o?'<br>':'')+(o?'拿出 '+o+' 元':'')+'</strong><span>'+(i?pcCoins(coinTxt(j.c,1)):'')+(i&&o?'<br>':'')+(o?pcCoins(coinTxt(j.c,-1)):'')+'</span><em>放完共 '+j.sum+' 元</em></div>'; return; } h+='<div class="mopass"><b>'+n[1]+'</b><span>'+(i?'放進 '+i+' 元<small>'+coinTxt(j.c,1)+'</small>':'')+(o?'拿出 '+o+' 元<small>'+coinTxt(j.c,-1)+'</small>':'')+'</span><em>放完共 '+j.sum+' 元</em></div>'; });
  return h||'<div class="hsub">這次硬幣都不用動。</div>'; }
/** 他投進去的：一格一行，還沒按「投進去」的不算 */
function liveRows(s){ var h=''; [['offer','分享筒（獻給神的）'],['give','分享筒（祝福別人）'],['need','需要筒'],['invest','投資筒']].forEach(function(n){ var L=s.draft.put.filter(function(p){ return p.f&&p.b===n[0]; }), c=E.noCoins(), t; L.forEach(function(p){ c[p.v]++; }); t=E.sumCoins(c);
  h+=PC()?'<div class="pcj"><b>'+n[1]+'</b><strong>'+(t?'投了 '+t+' 元':'還沒投')+'</strong><span>'+(t?pcCoins(coinTxt(c,1)):'')+'</span><em></em></div>':'<div class="mopass"><b>'+n[1]+'</b><span>'+(t?'投了 '+t+' 元<small>'+coinTxt(c,1)+'</small>':'還沒投')+'</span></div>'; }); return h; }
/** 除了零用錢，真的錢還要怎麼動、這次買賣了什麼 */
function moves(b){ var T=[], M=[]; if(b.win)M.push('給他賺的 '+b.win+' 元：'+[b.win-b.keep>0?'想要筒 '+(b.win-b.keep)+' 元':'',b.keep?'投資筒 '+b.keep+' 元':''].filter(Boolean).join('、')); if(b.lose)M.push('從投資筒拿出他賠的 '+b.lose+' 元'); if(b.dream)M.push('從投資筒搬 '+b.dream+' 元到想要筒'); if(b.moved)M.push('從投資筒搬 '+b.moved+' 元到別的筒'); if(b.harvest)M.push('投資筒滿 '+E.RULES.treeMax+' 元，搬 '+b.harvest+' 元到想要筒');
  b.sold.forEach(function(x){ T.push('賣'+PN[x.prod]+' '+x.units+' 份'); }); b.bought.forEach(function(x){ T.push('買'+PN[x.prod]+' '+x.units+' 份（'+x.cost+' 元）'); });
  return '<div class="hint">'+(T.length?'這次'+T.join('、')+'。':'這次沒有買賣。')+'</div>'+(M.length?'<div class="warnline">真的錢還要動：'+M.join('；')+'。</div>':''); }
function endOf(s,y){ var x=(D.live.ends||{})[y]; return !x?'':x.sig===E.endSig(s)?'ok':'old'; }
var STEPS={offer:'分享筒',share:'分享筒',order2:'分享筒',need:'需要筒',order:'需要筒',see:'投資筒（先看結果）',invest:'投資筒',loose:'選好了，等他按「投進去」'};
function passCard(s){ if(s.week<1)return ''; var y=E.weekStart(s,s.week), st=E.step(s), g, n, b, gn, e, u=E.unsent(s), prev=E.subOf(s,s.week-1), skip=s.weeks[s.week].noAllow, h;
  h=function(t){ return head('✓','這個星期',md(y)+'，'+t)+(prev&&prev.auto?'<div class="hint">上次沒有按「結束」，頁面已經'+(prev.auto===1?'照他選的算完。':'把他沒分完的算進投資筒，買賣沒有算。')+'</div>':''); };
  if(st==='settle'){ var J={}; s.out.forEach(function(o){ J[o.b]=(J[o.b]||0)+o.a; });
    return card(h('先把花掉的拿出來')+'<div class="hsub">這些是平日你先付的。跟他一起從筒裡拿出來還你，他在平板按「拿好了」，再給這個星期的錢。</div>'+SB.filter(function(x){ return J[x[0]]; }).map(function(x){ return '<div class="mopass"><b>'+(x[0]==='give'?'分享筒（祝福別人）':x[1])+'</b><span>拿出 '+J[x[0]]+' 元<small>'+esc(s.out.filter(function(o){ return o.b===x[0]; }).map(function(o){ return (o.what||'買東西')+' '+o.a+' 元'; }).join('、'))+'</small></span></div>'; }).join('')+'<div class="hint">硬幣湊不剛好就換零錢。</div>'); }
  if(st==='count'){ g=E.coinsFor(s,D.live.weeks,s.week); n=E.sumCoins(g.c); e=ED&&ED.ymd===y&&ED.dirty;
    return card(h('還沒清點')+'<div class="hsub">跟他一起數，一樣再按。按了以後，他的口袋才有錢。</div><div class="mopass"><b>要給他</b><span>'+n+' 元<small>'+coinTxt(g.c,1)+'</small></span></div>'+(u.n?'<div class="hint">上次還有 '+u.sum+' 元沒分，這次一起分。</div>':'')+(e?'<div class="warnline">金額改了還沒存，先到「這次給他多少錢」按「存」。</div>':'')+btn('mocount',D.saving?'存檔中…':'清點好了，給他 '+n+' 元','opt pri wide mt'+(D.saving||e?' dis':''),dA({v:y,g:tableSig(g.c)})),PC()?'todo':''); }
  if(st==='closed'){ b=E.subOf(s,s.week); gn=E.offerReady(s); return card(h('已經結束')+subRows(b)+moves(b)+(gn?'<div class="mook">獻給神的滿 '+E.RULES.monthWeeks+' 次了，這 '+gn+' 元可以帶去教會。帶去以後，在「他可以用多少錢」按一下。</div>':'')+'<div class="hint">存錢筒可以收起來了。平日要用錢，看「他可以用多少錢」。</div>'); }
  if(st==='trade'){ b=E.preview(s); e=endOf(s,y); return card(h(e==='ok'?'等平板收到':'等你按結束')+(skip?'':liveRows(s))+(b?moves(b):'')+(e==='ok'?'<div class="mook">已經按了結束，平板開著的話幾秒內就會出現結束的畫面。</div>':(e==='old'?'<div class="warnline">他剛剛又改了買賣，看過再按一次。</div>':'')+'<div class="hint">他還可以改買賣；按了「結束」就不能改，平板會鎖到下個星期六。</div>'+btn('moend',D.saving?'存檔中…':'結束這個星期','opt pri wide mt'+(D.saving||!b?' dis':''),dA({v:y,g:E.endSig(s)}))),PC()&&e!=='ok'?'todo':''); }
  return card(h('他正在分')+(skip?'<div class="hsub">這次不給零用錢，他還是可以看結果、買賣。</div>':liveRows(s)+'<div class="mopass"><b>口袋剩下</b><span>'+E.shown(s).bag+' 元</span></div>')+'<div class="hint">現在：'+(STEPS[st]||'')+'。他按了「投進去」，這裡幾秒內就會出現。</div>'); }
function tableSig(c){ return K.map(function(k){ return c[k]; }).join(','); }
/* ---------- 他可以用多少錢、登記花掉的 ---------- */
/** 平日（這個星期已經結束）最常用的是查錢和登記，放最上面；星期六分錢時排在後面 */
function top2(s){ return s.week>=1&&E.step(s)==='closed'?spendCard(s)+passCard(s):passCard(s)+spendCard(s); }
var SB=[['need','需要筒'],['give','祝福別人'],['want','想要筒']], SP={b:'need',ask:''}, WHAT=['文具','吃的','玩具','書','禮物'];
function avail(s,b){ return b==='give'?s.buckets.give+s.buckets.home:s.buckets[b]; }
function spendBad(s){ var n=num('mo-sp-n'); return n==null||isNaN(n)||n<1||n>s.buckets[SP.b]; }
function spendLive(s){ var n=num('mo-sp-n'), m=s.buckets[SP.b]; return n==null?'':isNaN(n)||n<1?'要填 1 以上的整數。':n>m?'只有 '+m+' 元可以用，不夠。':'登記以後剩 '+(m-n)+' 元。'; }
function outOf(s){ var ids=(s.out||[]).map(function(o){ return o.id; }); return (D.live.spends||[]).filter(function(x){ return !x.off&&ids.indexOf(x.id)>=0; }); }
function spendCard(s){ if(s.week<1)return ''; var L=outOf(s), gn=E.offerReady(s), fix=E.open(s)&&E.hasFixed(s);
  var h=head('＄','他可以用多少錢',L.length?'已經扣掉登記的':'')+'<div class="mosp">'+SB.map(function(x){ return btn('mospb','<span>'+x[1]+'</span><b>'+avail(s,x[0])+' 元</b>','opt two'+(SP.b===x[0]?' on':''),dA({v:x[0]})); }).join('')+'</div>';
  if(fix)h+='<div class="hint">他正在分錢，上面還沒有算進這次投的。按「結束」以後再登記。</div>';
  else h+='<div class="lab mt">從'+SB.filter(function(x){ return x[0]===SP.b; })[0][1]+'花了多少</div><div class="moamt"><input type="number" inputmode="numeric" min="1" max="99999" id="mo-sp-n" aria-label="花了多少元" value="'+esc(F['mo-sp-n']||'')+'"><span>元</span></div><div class="hint center" id="mo-sp-h">'+spendLive(s)+'</div><label class="hsub">買了什麼<input type="text" id="mo-sp-w" maxlength="12" autocomplete="off" value="'+esc(F['mo-sp-w']||'')+'"></label><div class="mowh">'+WHAT.map(function(w){ return btn('mospw',w,'mini',dA({v:w})); }).join('')+'</div>'+btn('mospend',D.saving?'存檔中…':'登記','opt pri wide mt'+(D.saving||spendBad(s)?' dis':''))+'<div class="hint">先由大人付錢。真的硬幣星期六才從筒裡拿出來還你，這個星期的零用錢另外給。</div>';
  if(L.length)h+='<div class="lab mt">還沒從筒裡拿出來的</div><div class="moold">'+L.map(function(x){ var o=s.out.filter(function(q){ return q.id===x.id; })[0], n=SB.filter(function(q){ return q[0]===x.bucket; })[0][1]; return '<div class="librow"><div class="grow"><b>'+esc(when(x.at))+'</b>　'+n+' '+o.a+' 元'+(x.what?'，'+esc(x.what):'')+'</div>'+(SP.ask===x.id?btn('mospdel','刪掉','mini on',dA({v:x.id}))+btn('mospask','不要','mini',dA({v:''})):btn('mospask','刪除','mini',dA({v:x.id})))+'</div>'; }).join('')+'</div>';
  if(gn&&!fix)h+='<div class="lab mt">獻給神的滿 '+E.RULES.monthWeeks+' 次了</div>'+btn('mosoffer',D.saving?'存檔中…':'已經帶 '+gn+' 元去教會了','opt wide'+(D.saving?' dis':''),dA({n:gn}))+'<div class="hint">這個要先從筒裡拿出來、帶去以後再按。</div>';
  return card(h); }
function giveCard(s){ var h=head(1,'這次給他多少錢',s?'':md(SET.start)+'（星期六）'), W, P, done, all, own;
  if(!s){ ensure(null,SET.start); return card(h+amtRow()+'<div id="mo-coins">'+coinBlock()+'</div>'); }
  P=pickWeek(s); ensure(s,PICK); W=weekState(s,PICK); done=!!(W.bag&&W.bag.done);
  h+='<div class="g2">'+(P.cur?btn('mopickw','這個星期<small>'+md(P.cur)+' 起</small>','opt two'+(PICK===P.cur?' on':''),dA({v:P.cur})):'')+btn('mopickw',(P.cur?'下個星期':'第一個星期')+'<small>'+md(P.next)+' 起</small>','opt two'+(PICK===P.next?' on':''),dA({v:P.next}))+'</div>';
  if(done){ all=E.sumCoins(W.bag.c); own=W.g.skip?0:W.own&&W.own.c?E.sumCoins(W.own.c):all; return card(h+'<div class="mobig">'+all+' <small>元</small></div><div class="mook">這次已經結束了。</div>'+(own!==all?'<div class="warnline">'+(own?'你存的是 '+own+' 元':'你按了「這次不給」')+'，可是平板先照 '+all+' 元結束了，所以這次照 '+all+' 元算。'+btn('mosame','知道了，改成 '+all+' 元','opt wide mt',dA({v:PICK}))+'</div>':'')+'<div class="hint">要多給或少給，請改下一個星期的；筒裡數字不對，用'+(PC()?'「四個存錢筒檢查」':'下面的檢查')+'。</div>'); }
  if(W.w===s.week&&E.hasFixed(s))return card(h+'<div class="mobig">'+E.sumCoins(E.pocket(s).has&&W.bag?W.bag.c:W.g.c)+' <small>元</small></div><div class="hint">他已經開始投了，這次不能再改。要多給或少給，請改下一個星期的。</div>'+oldRows(s,W));
  if(W.g.skip)return card(h+'<div class="mobig">這次不給</div><div class="hsub">孩子頁只會寫「這個星期沒有新的零用錢」，他還是可以買賣。</div>'+btn('moskip','改回要給','opt wide mt',dA({n:0}))+oldRows(s,W)+(PC()?'<div id="mo-cash">'+cashLine(s,W,0)+'</div>':cashLine(s,W,0)));
  return card(h+amtRow()+'<div id="mo-coins">'+coinBlock()+'</div><div id="mo-save">'+saveRow(s)+'</div>'+oldRows(s,W)+'<div id="mo-cash">'+cashLine(s,W,ED.amt||0)+'</div>'); }
/** 前幾個星期還沒分的袋子、那時候按了不給的：可以補按或改回 */
function oldRows(s,W){ if(W.w!==s.week)return ''; var h='', i, b, y; for(i=Math.max(1,s.week-12);i<s.week;i++){ b=E.bagOf(s,i); y=E.weekStart(s,i); if(b&&!b.done)h+=oldRow(y,E.sumCoins(b.c)+' 元，還沒分','那次不給',1); else if(!b&&!s.weeks[i].paid&&!s.weeks[i].noAllow&&s.weeks[i].open)h+=oldRow(y,'沒有清點，還沒給','補給他',2); else if(s.weeks[i].noAllow&&i>=s.week-4)h+=oldRow(y,'不給','改回要給',0); }
  return h?'<div class="lab mt">前幾個星期</div><div class="moold">'+h+'</div><div class="hint">沒分的都留在他的口袋裡，下次一起分。</div>':''; }
function oldRow(y,t,b,n){ return '<div class="librow"><div class="grow"><b>'+md(y)+'</b>　'+t+'</div>'+btn(n===2?'mocount':'moskip',b,'mini',dA({n:n,v:y}))+'</div>'; }
function amtRow(){ return '<div class="moamt">'+btn('moamt','−','mini',dA({n:-5})+' aria-label="少 5 元"')+'<input type="number" inputmode="numeric" min="0" max="9999" id="mo-amt" aria-label="這次給多少元" value="'+(ED.amt==null?'':ED.amt)+'"><span>元</span>'+btn('moamt','＋','mini',dA({n:5})+' aria-label="多 5 元"')+'</div><div class="hint center">平常是 '+E.RULES.allowance+' 元。改了只算這一次，下次會回到 '+E.RULES.allowance+' 元。</div>'; }
function setAmt(v){ ED.amt=v; ED.dirty=true; var c=v==null||v>MAXAMT?null:E.coinsFit(v); if(c)ED.c=c; }
function patch(){ var a=document.getElementById('mo-coins'), b=document.getElementById('mo-save'), g=document.querySelector('#main [data-a=mobegin]'); if(a)a.innerHTML=coinBlock(); if(b)b.innerHTML=saveRow(state()); a=document.getElementById('mo-cash'); if(a&&ED){ b=state(); a.innerHTML=cashLine(b,weekState(b,ED.ymd),ED.amt||0); } if(g){ g.classList.toggle('dis',!!giveBad()||D.saving); document.getElementById('mo-beginhint').textContent=beginHint(); } }

/* ---------- 2. 四個存錢筒檢查 ---------- */
/** 打開筒會數到的：登記花掉、還沒拿出來的硬幣也還在筒裡 */
function jarNow(s,j){ return s?j.b.reduce(function(a,b){ return a+E.jarTotal(s,b)+E.outSum(s,b); },0):0; }
function diffTxt(s,j){ var v=F['mo-j-'+j.k]; if(!s||v==null||v==='')return ''; if(!/^\d{1,5}$/.test(v))return '要填整數'; var d=+v-jarNow(s,j); return d?(d>0?'多 '+d:'少 '+-d)+' 元':'一樣'; }
function jarCard(s){ var h=head(2,s?'四個存錢筒檢查':'四個存錢筒現在有多少',s?'打開筒數一數，填進右邊。':'開始前筒裡本來就有的錢；空的不用填。'), cu=s?E.custody(s):0;
  h+='<div class="mojars"><div class="mojar mjh"><span></span><span>'+(s?'頁面上':'')+'</span><span>'+(s?'我數到':'現在有')+'</span></div>'+JARS.map(function(j){ var id='mo-j-'+j.k, n=jarNow(s,j), o=s?j.b.reduce(function(a,b){ return a+E.outSum(s,b); },0):0, t=j.k==='share'&&s?'獻給神的 '+s.buckets.offer+'、祝福別人 '+(s.buckets.home+s.buckets.give):j.k==='invest'&&cu?'買了東西的 '+cu+'、還沒買的 '+s.buckets.invest:''; if(o)t+=(t?'；':'')+'花掉還沒拿出來 '+o;
    return '<div class="mojar"><span><b>'+j.n+'</b>'+(t?'<small>'+t+'</small>':'')+'</span><span class="mjn">'+(s?n+' 元':'')+'</span><span class="mji"><input type="number" inputmode="numeric" min="0" max="99999" id="'+id+'" aria-label="'+j.n+(s?'我數到幾元':'現在有幾元')+'" placeholder="'+(s?'':'0')+'" value="'+esc(F[id]||'')+'"><i id="'+id+'-d">'+esc(diffTxt(s,j))+'</i></span></div>'; }).join('')+'</div>';
  if(!s)return card(h);
  var kid=D.kid&&D.kid.state, on=kid&&kid.run===s.run&&D.kid.updatedAt;
  if(E.open(s)&&E.hasFixed(s))return card(h+'<div class="hint">他正在分錢，上面還沒有算進這次投的。按「結束」以後再檢查。</div>');
  return card(h+btn('mocheck',D.saving?'存檔中…':'改成我數到的','opt pri wide mt'+(D.saving||!JARS.some(function(j){ return F['mo-j-'+j.k]; })?' dis':''))+'<div class="hint">'+(on?'頁面上的數字是 '+esc(when(D.kid.updatedAt))+' 存的。':'孩子頁還沒存過，數字是從開始那天算的。')+'只改你有填的筒，他的小帳本會留一筆「爸爸媽媽對帳」。分享筒多或少的，算在「祝福別人」。平日花了錢不用在這裡改，到「他可以用多少錢」登記。</div>'); }

/* ---------- 3. 其他 ---------- */
function moreHtml(s,noInv){ var R=E.RULES, w=s.week, cur=w>=1?E.weekStart(s,w):null, h='', old='', i, k, pm, avg, mon;
  if(!PC())  h+=card(head(3,'他的投資','')+'<div class="sums">'+sum('定存',s.dep.length+' 份')+sum('基金（一份 '+E.priceNow(s,'fund')+' 元）',s.fund.units+' 份')+sum('股票（一份 '+E.priceNow(s,'stock')+' 元）',s.stock.units+' 份')+['fund','stock'].filter(function(p){ return s[p].units; }).map(function(p){ var x=E.sellInfo(s,p,s[p].units), d=x.got-x.cost; return sum('還沒賣的'+PN[p]+'：買 '+x.cost+' 元，現在值 '+x.got+' 元',d>0?'多 '+d+' 元':d<0?'少 '+-d+' 元':'沒有變'); }).join('')+sum('投資筒裡的硬幣',E.jarTotal(s,'invest')+' 元')+sum('照現在的價錢值（最多 '+R.treeMax+' 元）',E.treeValue(s)+' 元')+'</div>'+(s.fund.units||s.stock.units?'<div class="hint">還沒賣的先不用給錢，也不用收回。他賣掉以後，要給或要收幾元會寫在「這個星期」。</div>':'')+'<div class="hint">他賠錢的時候不責備、不加罰，陪他聊這次發生了什麼；賠錢是這個商品本來的樣子。</div>');
  for(i=w-1;i>=Math.max(1,w-4);i--){ k=s.weeks[i]; old+=sum(md(E.addDays(cur,7*(i-w))),(k.noAllow?'不給':k.paid?k.given+' 元':E.bagOf(s,i)?'還沒分':'沒有清點')+(k.extra?'，投資'+(k.extra>0?'賺 '+k.extra:'賠 '+-k.extra)+' 元':'')); }
  pm=E.parentMonths(s); avg=pm.length?Math.round(pm.reduce(function(a,m){ return a+m.extra; },0)/pm.length):0; mon=pm.slice(-6).map(function(m){ return sum(md(m.from)+' 起'+(m.full?'':'（進行中）'),m.extra+' 元',''); }).join('')+sum('平均',avg+' 元','');
  if(PC())return (noInv?'':invCard(s))+'<div class="card rows">'+(old?pcFold('mo-old','前幾次給了多少',w>1?(s.weeks[w-1].noAllow?md(E.addDays(cur,-7))+' 沒給':s.weeks[w-1].paid?md(E.addDays(cur,-7))+' 給 '+s.weeks[w-1].given+' 元':''):'','<div class="sums">'+old+'</div>'):'')
    +(pm.length?pcFold('mo-mon','每 '+R.monthWeeks+' 週多付的真錢','平均 '+avg+' 元','<div class="sums">'+mon+'</div><div class="hint">賣出賺的與定存賺的，減掉他賠掉的；負的表示少付。平均以 '+R.budgetMonth+' 元為準，某一個月超過是正常的，看平均。</div>'):'')+btn('sheet','全部重來<span class="rv">›</span>','row red',dA({s:'moreset'}))+'</div>';
  if(old||pm.length)h+=card('<details class="prev"><summary>前幾次給了多少、每 '+R.monthWeeks+' 週多付多少</summary>'+(old?'<div class="lab mt">前幾個星期</div><div class="sums">'+old+'</div>':'')+(pm.length?'<div class="lab">每 '+R.monthWeeks+' 週多付的真錢（平均以 '+R.budgetMonth+' 元為準）</div><div class="sums">'+mon+'</div><div class="hint">賣出賺的與定存賺的，減掉他賠掉的。負的表示少付。某一個月超過是正常的，看平均。</div>':'')+'</details>');
  return h; }

/* 這個星期：放不下要折行時，一種硬幣不拆開 */
function pcCoins(t){ return t.split('、').map(function(x){ return '<i>'+x+'</i>'; }).join('、'); }
/* 電腦版的右欄：投資一樣一行；收合列用 V.open 記著開沒開 */
function invCard(s){ var R=E.RULES, L=[['定存',s.dep.length+' 份','']]; ['fund','stock'].forEach(function(p){ var u=s[p].units, x=u?E.sellInfo(s,p,u):null, d=x?x.got-x.cost:0; L.push([PN[p]+'，一份 '+E.priceNow(s,p)+' 元',u+' 份'+(x?'，買 '+x.cost+' 元，現在 '+x.got+' 元':''),!x?'':d>0?'多 '+d+' 元':d<0?'少 '+-d+' 元':'沒有變']); });
  L.push(['投資筒裡的硬幣',E.jarTotal(s,'invest')+' 元','']);
  return card(head(3,'他的投資','照現在的價錢值 '+E.treeValue(s)+' 元')+'<div class="sums">'+L.map(function(r){ return '<div class="sum"><span>'+r[0]+'</span><span class="iv">'+r[1]+(r[2]?' <b>'+r[2]+'</b>':'')+'</span></div>'; }).join('')+'</div><div class="hint">'+(s.fund.units||s.stock.units?'還沒賣的先不用給錢，也不用收回；他賣掉以後，要給或要收幾元會寫在「這個星期」。':'')+'最多值 '+R.treeMax+' 元。他賠錢的時候不責備、不加罰，陪他聊這次發生了什麼；賠錢是這個商品本來的樣子。</div>'); }
function pcFold(k,t,r,body){ var on=!!V.open[k]; return '<button type="button" class="row" data-a="toggle"'+dA({v:k})+' aria-expanded="'+on+'">'+t+'<span class="rv">'+r+(on?' ▾':' ›')+'</span></button>'+(on?'<div class="foldin">'+body+'</div>':''); }

/* ---------- 背景音樂：歌在大人的表 m1～m6 分頁，開關、大小聲、放在哪裡寫在 music ----------
   v13.13.2：一格一格的上傳位置——背景音樂兩首輪流放（where＝all）、三家店各一首（where＝dep／stock／fund）。背景音樂排第幾格寫在 music.slot（只有這裡用）。
   換一首：先把新的傳好，再刪舊的；傳到一半失敗，舊的還在。 */
var MU={at:0,busy:false,loaded:false,tracks:[],err:'',ask:null,f:null,pct:0,slot:'',lost:null}, SLOTS=[['bg1','all','第 1 首'],['bg2','all','第 2 首'],['dep','dep','貓頭鷹銀行（定存）'],['stock','stock','狐狸玩具工坊（股票）'],['fund','fund','兔子合作社（基金）']], ONLYAT={room:'只在房間和筒裡放',market:'只在市集放'};
function muLoad(){ if(MU.busy)return; MU.busy=true; MU.at=Date.now(); MU.f=MU.f||ST.musicBox(ENV.googleFetch,D.ids.live); MU.f.tracks().then(function(t){ MU.tracks=t; MU.err=''; },function(e){ MU.err='讀不到歌單：'+MG.errText(e); }).then(function(){ MU.busy=false; MU.loaded=true; draw(); }); }
/** 每一格現在放哪一首；放不進格子的（以前上傳的、多出來的）放在 rest */
function muSlots(){ var m=D.live.music||{}, w=m.where||{}, sl=m.slot||{}, left=MU.tracks.slice(), o={rest:[]};
  function take(k,ok){ if(o[k])return; for(var i=0;i<left.length;i++)if(ok(left[i])){ o[k]=left.splice(i,1)[0]; return; } }
  function place(t){ return w[t.id]||'all'; } function bg(t){ return ['dep','stock','fund'].indexOf(place(t))<0; }
  ['bg1','bg2'].forEach(function(k){ take(k,function(t){ return bg(t)&&sl[t.id]===k; }); }); ['bg1','bg2'].forEach(function(k){ take(k,bg); });
  ['dep','stock','fund'].forEach(function(k){ take(k,function(t){ return place(t)===k&&sl[t.id]===k; }); take(k,function(t){ return place(t)===k; }); }); o.rest=left; return o; }
function muSize(t){ return (t.size/1048576).toFixed(1)+' MB'; }
function muUp(k,p,old,label){ return btn('mupick',label,'mini'+(MU.busy?' dis':''),dA({k:k,p:p,old:old||''})); }
function muDel(t){ return MU.ask===t.id?btn('mudel','刪掉','mini on',dA({v:t.id}))+btn('muask','不要','mini',dA({v:''})):btn('muask','刪除','mini',dA({v:t.id})); }
function muRow(x,t){ var k=x[0], up=MU.slot===k, w=((D.live.music||{}).where||{})[t?t.id:'']||'', only=t&&ONLYAT[w];
  return '<div class="librow murow"><div class="grow"><div class="munm">'+x[2]+'</div><div class="hsub">'+(up?'<span id="mu-pct">上傳中… '+MU.pct+'%</span>':t?esc(t.orig||'音樂檔')+' · '+muSize(t):'還沒有歌')+'</div>'+(only&&!up?'<div class="hsub">'+only+' '+(MU.busy?'':btn('muall','改成到處都放','mini',dA({v:t.id})))+'</div>':'')+'</div>'+(up?'':MU.ask&&t&&MU.ask===t.id?muDel(t):muUp(k,x[1],t&&t.id,t?'換一首':'上傳')+(t&&!MU.busy?muDel(t):''))+'</div>'; }
function musicHtml(){ if(!MU.at)muLoad(); var m=D.live.music||{}, h='<div class="hname">小小理財家的音樂</div>', o, own;
  if(!MU.loaded)return card(h+'<div class="hsub">讀取中…</div>');
  o=muSlots(); own=['dep','stock','fund'].filter(function(k){ return !o[k]; }).length;
  h+='<div class="lab mt">背景音樂：首頁、存錢筒、市集都放，兩首輪流</div>'+SLOTS.slice(0,2).map(function(x){ return muRow(x,o[x[0]]); }).join('')+
    '<div class="lab mt">店裡的音樂：走進那家店才放</div>'+SLOTS.slice(2).map(function(x){ return muRow(x,o[x[0]]); }).join('')+(own?'<div class="hint">還沒有歌的店，會繼續放背景音樂。</div>':'');
  if(o.rest.length)h+='<div class="lab mt">多出來的歌：用不到就刪掉</div>'+o.rest.map(function(t){ var p=(m.where||{})[t.id]||'all', n=SLOTS.filter(function(x){ return x[1]===p&&p!=='all'; })[0]; return '<div class="librow murow"><div class="grow"><div class="munm">'+esc(t.orig||'音樂檔')+'</div><div class="hsub">'+muSize(t)+' · 現在會跟'+(n?n[2]:'背景音樂')+'一起輪流放</div></div>'+(MU.busy?'':muDel(t))+'</div>'; }).join('');
  if(MU.err)h+='<div class="warnline">'+esc(MU.err)+'</div>';
  if(!MU.busy&&!D.saving&&(MU.lost||(m.n||0)!==MU.tracks.length))h+='<div class="warnline">歌單改了，可是還沒通知孩子頁。'+btn('musync','再通知一次','opt wide mt')+'</div>';
  if(MU.tracks.length)h+='<div class="g2 mt">'+btn('muset',m.off?'現在關著，按這裡打開':'關掉音樂','opt',dA({k:'off',n:m.off?0:1}))+btn('muset',m.quiet?'現在小聲，調回一般':'調小聲','opt'+(m.off?' dis':''),dA({k:'quiet',n:m.quiet?0:1}))+'</div>';
  return card(h+'<div class="hint">每首 8 MB 以內，沒有秒數限制；mp3 最省空間。孩子頁開著時，大約 20 秒內會開始下載，下載好就會放。</div>'); }
/** 改 music 並存檔。沒存成功的（放哪一格）先記在 lost，按「再通知一次」時補上 */
function muNote(msg,fn){ var t=MU.tracks, back=MU.lost; function put(m,w){ if(back)back(m,w); if(fn)fn(m,w); }
  function go(L){ var m=L.music=L.music||{}, w=m.where||{}, s=m.slot||{}, k={}, q={}; m.slot=s; put(m,w); t.forEach(function(x){ if(w[x.id])k[x.id]=w[x.id]; if(s[x.id])q[x.id]=s[x.id]; }); m.where=k; m.slot=q; m.n=t.length; }
  D.live=JSON.parse(JSON.stringify(D.live)); go(D.live);   // 畫面先照新的排，存檔完再換成真的那一份
  return edit(go,msg).then(function(ok){ MU.lost=ok===false?put:null; draw(true); return ok; }); }
function rev(m){ m.rev=ST.newId(); }
A.musync=function(){ muNote('通知孩子頁了',rev); };
A.muask=function(el){ MU.ask=el.dataset.v||null; APP.render(); };
A.mudel=function(el){ if(MU.busy||D.saving)return; MU.busy=true; MU.ask=null; APP.render(); var id=el.dataset.v; MU.f.removeTrack(id).then(function(t){ MU.tracks=t; MU.busy=false; muNote('刪掉了',function(m,w){ delete w[id]; delete m.slot[id]; rev(m); }); },function(e){ MU.busy=false; MU.err='沒有刪掉：'+MG.errText(e); draw(true); }); };
A.muall=function(el){ var id=el.dataset.v; muNote('改好了',function(m,w){ w[id]='all'; }); };
A.muset=function(el){ var k=el.dataset.k, on=el.dataset.n==='1'; muNote(k==='off'?(on?'音樂關掉了':'音樂打開了'):(on?'調小聲了':'調回一般'),function(m){ if(on)m[k]=true; else delete m[k]; }); };
/** 選檔的欄位放在畫面外、固定同一個：選檔時畫面在背景重畫，也不會把選好的歌弄丟 */
A.mupick=function(el){ if(MU.busy)return; if(APP.lockOn()){ toast('只看中，先按「解鎖」才能操作'); return; } var t=document.getElementById('mu-file'), d=el.dataset;
  if(!t){ t=document.createElement('input'); t.type='file'; t.id='mu-file'; t.accept='audio/*,.mp3,.m4a,.ogg,.wav'; t.style.display='none'; document.body.appendChild(t); }
  t.value=''; t.onchange=function(){ var f=(t.files||[])[0]; if(f)muSend(f,d.k,d.p,d.old); }; t.click(); };
function muSend(f,k,p,old){ if(MU.busy||D.saving){ setTimeout(function(){ muSend(f,k,p,old); },300); return; }   // 上一筆還在存：等它存完再傳
  var had=MU.tracks.map(function(x){ return x.id; }), stay=false; if(old&&had.indexOf(old)<0)old=''; MU.busy=true; MU.err=''; MU.ask=null; MU.pct=0; MU.slot=k; APP.render();
  MU.f.addTrack(f,function(n){ MU.pct=n; var x=document.getElementById('mu-pct'); if(x)x.textContent='上傳中… '+n+'%'; }).then(function(l){ var id=(l.filter(function(x){ return had.indexOf(x.id)<0; })[0]||{}).id; MU.tracks=l;
    return (old?MU.f.removeTrack(old).then(function(q){ MU.tracks=q; },function(x){ stay=true; MU.err='新的傳好了，可是舊的沒有刪掉：'+MG.errText(x); }):Promise.resolve()).then(function(){ MU.busy=false; MU.slot=''; return muNote(old?'換好了':'傳好了',function(m,w){ if(old){ if(!stay)delete w[old]; delete m.slot[old]; } if(id){ w[id]=p; m.slot[id]=k; } rev(m); }); });
  },function(x){ MU.busy=false; MU.slot=''; MU.err='「'+(f.name||'')+'」沒有上傳：'+MG.errText(x); draw(true); }); }

/* ---------- 抽屜 ---------- */
function resetSheet(){ return APP.H3('全部重來')+'<div class="warnline">四個筒、買賣、目標、記帳全部清掉，不能復原。音樂不會動。</div><label class="hsub">要重來就輸入「重來」<input type="text" id="mo-word" autocomplete="off"></label>'+btn('moreset','清掉全部紀錄','opt danger wide mt'); }
Object.assign(APP.SHEETS,{moreset:resetSheet});

/* ---------- 動作 ---------- */
function num(id){ var v=String(F[id]==null?'':F[id]).trim(); return v===''?null:/^\d{1,5}$/.test(v)?+v:NaN; }
document.addEventListener('input',function(e){ var t=e.target, id=t&&t.id||'', v, s; if(id.indexOf('mo-')!==0)return;
  if(id==='mo-amt'){ v=String(t.value).trim(); setAmt(/^\d{1,6}$/.test(v)?+v:null); patch(); return; }
  F[id]=t.value; if(id==='mo-sp-n'){ s=state(); x=document.getElementById('mo-sp-h'); if(x)x.textContent=spendLive(s); x=document.querySelector('#main [data-a=mospend]'); if(x)x.classList.toggle('dis',D.saving||spendBad(s)); return; } if(id.indexOf('mo-j-')===0){ s=state(); JARS.forEach(function(j){ var x=document.getElementById('mo-j-'+j.k+'-d'); if(x)x.textContent=diffTxt(s,j); }); x=document.querySelector('#main [data-a=mocheck]'); if(x)x.classList.toggle('dis',D.saving||!JARS.some(function(j){ return F['mo-j-'+j.k]; })); } var x; });
A.moreload=function(){ D.at=0; D.err=''; D.auth=false; load(); APP.render(); };
A.moconnect=function(){ if(D.busy)return; ST.connect().then(function(){ if(ENV.moneyOn)ENV.moneyOn(); D.auth=false; D.at=0; load(); APP.render(); },function(e){ toast('沒有連上：'+(e&&e.message||e),null,'bad'); }); };
A.mostart=function(el){ SET={start:el.dataset.v}; if(ED){ ED.ymd=SET.start; EDS={}; EDS[ED.ymd]=ED; } APP.render(); };
A.moforce=function(){ D.force=true; APP.render(); };
A.mopickw=function(el){ PICK=el.dataset.v; APP.render(); };
/** 清點好了：那幾顆硬幣真的給他了。之前漏掉的星期補給也走這裡 */
A.mocount=function(el){ if(D.saving)return; var y=el.dataset.v, s=state(), w, c; if(!s)return; w=E.dayDiff(s.startYmd,y)/7+1; c=E.coinsFor(s,D.live.weeks,w).c; if(el.dataset.g&&el.dataset.g!==tableSig(c)){ draw(true); return; }
  edit(function(L){ L.weeks[y]={c:c,ok:true,by:ENV.email||'',at:new Date().toISOString()}; },w===s.week?'清點好了，他可以開始分了':'補給他了，'+E.sumCoins(c)+' 元',function(L,kid){ var n=state(L,kid), g; if(!n)return '另一支手機按了「全部重來」，請重新整理'; if(E.hasFixed(n))return w===n.week?'已經清點過了，他正在分':'他已經開始投了，下個星期六再補'; if(w===n.week&&!E.open(n))return '這個星期已經結束了'; g=E.coinsFor(n,L.weeks,w); return g.skip||tableSig(g.c)!==tableSig(c)?'另一支手機剛剛改了金額，請再看一次':''; }); };
/** 結束：sig 是大人看到的買賣，他之後又改了平板就不會結束，要再按一次 */
A.moend=function(el){ if(D.saving)return; var y=el.dataset.v, g=el.dataset.g; edit(function(L){ var N=L.ends=L.ends||{}, k; N[y]={sig:g,by:ENV.email||'',at:new Date().toISOString()}; k=Object.keys(N).sort(); while(k.length>12)delete N[k.shift()]; },'結束了，平板會出現結束的畫面',function(L,kid){ var n=state(L,kid); return !n||E.weekStart(n,n.week)!==y?'已經換到下一個星期了，請再看一次':E.step(n)==='closed'?'已經結束了':E.step(n)!=='trade'||E.endSig(n)!==g?'他剛剛又改了，看過再按一次':''; }); };
A.mospb=function(el){ SP.b=el.dataset.v; APP.render(); };
A.mospw=function(el){ var x=document.getElementById('mo-sp-w'); F['mo-sp-w']=el.dataset.v; if(x)x.value=el.dataset.v; };
A.mospask=function(el){ SP.ask=el.dataset.v||''; APP.render(); };
function addSpend(x,msg){ var at=new Date().toISOString(), id=ST.newId(); return edit(function(L){ L.spends=L.spends||[]; if(!L.spends.some(function(q){ return q.id===id; }))L.spends.push({id:id,bucket:x.b,amount:x.n,what:x.w||'',icon:'',by:ENV.email||'',at:at}); },msg,function(L,kid){ var n=state(L,kid); return !n?'另一支手機按了「全部重來」，請重新整理':E.open(n)&&E.hasFixed(n)?'他正在分錢，按「結束」以後再登記':x.b==='offer'?E.offerReady(n)!==x.n?'金額剛剛變了，請再看一次':'':n.buckets[x.b]<x.n?'現在只有 '+n.buckets[x.b]+' 元可以用，沒有登記':''; }); }
/** 登記花掉的：一登記可以用的就變少，硬幣星期六才拿 */
A.mospend=function(){ var s=state(), n=num('mo-sp-n'), w=String(F['mo-sp-w']||'').trim().slice(0,12); if(!s||D.saving||spendBad(s))return; addSpend({b:SP.b,n:n,w:w},'登記好了，還剩 '+(s.buckets[SP.b]-n)+' 元可以用').then(function(ok){ if(ok){ delete F['mo-sp-n']; delete F['mo-sp-w']; draw(true); } }); };
A.mosoffer=function(el){ if(!D.saving)addSpend({b:'offer',n:+el.dataset.n},'記好了，獻給神的從頭開始存'); };
A.mospdel=function(el){ if(D.saving)return; var id=el.dataset.v, at=new Date().toISOString(); SP.ask=''; edit(function(L){ (L.spends||[]).forEach(function(q){ if(q.id===id&&!q.off)q.off=at; }); },'刪掉了，錢加回去了',function(L,kid){ var n=state(L,kid); return n&&(n.out||[]).some(function(o){ return o.id===id; })?'':'這筆已經從筒裡拿出來了，不能刪'; }); };
A.mosame=function(el){ var y=el.dataset.v, s=state(), b=s&&E.bagOf(s,E.dayDiff(s.startYmd,y)/7+1); if(!b)return; edit(function(L){ L.weeks[y]={c:E.cloneCoins(b.c),by:ENV.email||'',at:new Date().toISOString()}; },'改好了'); };
/** 存之前拿最新的孩子存檔看：那一次他是不是已經分完了 */
function doneCheck(y){ return function(L,kid){ var s=state(L,kid), b; if(!s)return '另一支手機按了「全部重來」，請重新整理'; b=E.bagOf(s,E.dayDiff(s.startYmd,y)/7+1); if(b&&b.done)return '這次已經結束了，沒有改'; if(E.dayDiff(s.startYmd,y)/7+1===s.week&&E.hasFixed(s))return '他已經開始投了，這次沒有改'; return ''; }; }
A.moamt=function(el){ if(!ED)return; setAmt(Math.max(0,Math.min(MAXAMT,(ED.amt||0)+ +el.dataset.n))); APP.render(); };
A.mocoin=function(el){ var k=el.dataset.k; if(!ED)return; ED.c[k]=Math.max(0,Math.min(999,ED.c[k]+ +el.dataset.n)); ED.dirty=true; patch(); };
A.mofit=function(){ if(!ED)return; var c=ED.amt>MAXAMT?null:E.coinsFit(ED.amt||0); if(!c){ toast('先填要給多少元（'+3*E.RULES.minEach+' 到 '+MAXAMT+' 元）',null,'bad'); return; } ED.c=c; ED.dirty=true; patch(); };
A.mosave=function(){ if(!ED||giveBad()||D.saving)return; var y=ED.ymd, c=E.cloneCoins(ED.c), was=ED; edit(function(L){ L.weeks[y]={c:c,by:ENV.email||'',at:new Date().toISOString()}; },'存好了，'+md(y)+' 給 '+E.sumCoins(c)+' 元',doneCheck(y),false,function(L){ var x=(L.weeks||{})[y], n=x&&x.skip?0:x&&x.c?E.sumCoins(x.c):null; return n!=null&&n!==E.sumCoins(c)?'另一支手機把 '+md(y)+' 改成'+(n?' '+n+' 元':'不給')+'了，現在照那邊的':''; }).then(function(ok){ if(!ok)return; if(EDS[y]===was){ delete EDS[y]; ED=null; } draw(true); }); };
A.moskip=function(el){ var y=el.dataset.v||PICK, on=el.dataset.n==='1'; if(!y)return; delete EDS[y]; ED=null; edit(function(L){ var o=L.weeks[y]||{}, n={by:ENV.email||'',at:new Date().toISOString()}; if(o.c)n.c=o.c; if(on){ n.skip=true; L.weeks[y]=n; } else if(o.c)L.weeks[y]=n; else delete L.weeks[y]; },on?md(y)+(el.dataset.v?' 沒分的不給了':' 不給'):md(y)+' 改回要給',doneCheck(y)); };
A.mobegin=function(){ if(!SET||!ED||giveBad()||D.saving)return; var v={}, bad=false, st=SET.start, c=E.cloneCoins(ED.c); JARS.forEach(function(j){ v[j.k]=num('mo-j-'+j.k)||0; if(isNaN(num('mo-j-'+j.k)))bad=true; }); if(bad){ toast('筒裡的金額要填 0 到 99999 的整數',null,'bad'); return; }
  var rid=ST.newId(), seed=E.randomSeed(); edit(function(L){ L.run={id:rid,seed:seed,startYmd:st,by:ENV.email||'',at:new Date().toISOString(),need:v.need,home:0,give:v.share,invest:v.invest,want:v.want}; L.weeks={}; L.weeks[st]={c:c,by:ENV.email||'',at:new Date().toISOString()}; L.adjusts=[]; delete L.passes; delete L.table; L.ends={}; L.spends=[]; },'開始了，孩子頁會自己打開',function(L){ return L.run&&L.run.id?'另一支手機已經按過開始，照那邊的':''; },true).then(function(ok){ if(ok){ F={}; EDS={}; ED=null; PICK=''; } else D.at=0; draw(true); }); };
A.mocheck=function(){ var s=state(), L=[], bad=false, low=false, at=new Date().toISOString(), id=ST.newId(); if(!s||D.saving)return;
  JARS.forEach(function(j){ var v=num('mo-j-'+j.k); if(v==null)return; if(isNaN(v)){ bad=true; return; } v-=j.b.reduce(function(a,b){ return a+E.outSum(s,b); },0); if(v<0){ low=true; return; } if(j.k!=='share'){ L.push({b:j.b[0],to:v}); return; } var f=Math.min(E.jarTotal(s,'offer'),v); L.push({b:'home',to:0},{b:'give',to:v-f},{b:'offer',to:f}); });   // 分享筒是一個筒：差額算在祝福別人，不夠才動獻給神的；home 是 v2.2.0 以前「家裡用的」，沒在用了
  if(bad){ toast('金額要填 0 到 99999 的整數',null,'bad'); return; } if(low){ toast('數到的比花掉還沒拿出來的還少，先對一下登記的金額',null,'bad'); return; } if(!L.length)return; if(num('mo-j-invest')!=null&&num('mo-j-invest')<E.custody(s)){ toast('他買東西用掉 '+E.custody(s)+' 元，這些硬幣都在投資筒裡，至少要有這麼多',null,'bad'); return; }
  edit(function(o){ o.adjusts=o.adjusts.filter(function(x){ return String(x.id).indexOf(id)!==0; }).concat(L.map(function(x){ return {id:id+x.b,bucket:x.b,to:x.to,day:today(),by:ENV.email||'',at:at}; })); },'改好了，孩子頁下次更新就會跟著改').then(function(ok){ if(ok){ F={}; draw(true); } }); };
A.moreset=function(){ var w=document.getElementById('mo-word'); if(!w||w.value.trim()!=='重來'){ toast('要輸入「重來」才會清掉',null,'bad'); return; } F={}; APP.closeSheet(); SET=null; ED=null; EDS={}; D.force=true; PICK=''; edit(function(L){ L.run=null; L.weeks={}; L.adjusts=[]; delete L.passes; delete L.table; L.ends={}; L.spends=[]; },'已經清掉，可以重新設定',null,true); };
['mocount','moend','mospend','mosoffer','mospdel','muask','mudel','muall','muset','mocoin','moamt','mofit','mosave','mosame','musync','moskip','mocheck','moreset','mobegin','mostart'].forEach(function(a){ APP.LOCKED[a]=1; });
/* v14.0.1 小小理財家的音樂：整頁在「設定 → 背景音樂」，沒連上、讀不到時也在那裡直接連、再試一次 */
function musicPart(){ return gate()||musicHtml(); }
window.MG_MONEY={html:html, music:musicPart, wait:wait, _:{D:D,state:function(){ return state(); }}};
if(V.tab==='money'||V.tab==='cfg')APP.render();
peek();
})();
