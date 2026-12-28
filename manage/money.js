/* 成長管理室「理財儲蓄」分頁：投資模擬的大人這一邊（孩子那一邊是 ../money/，平板上用孩子帳號開）。v13.11.0 重做成三塊，v13.13.0 加上「看硬幣」：
   0. 看硬幣：他送出以後，硬幣在桌上分成幾堆，照同一張清單對一下，按「通過」他才放進筒裡，不對就「請他重分」（v14.2.2：沒送出、沒通過就是還沒成功，真的硬幣留在桌上）。忘了按，他下個星期六就不能分新的錢，這裡會一直放在最上面（v14.3.2）。
   1. 這次給他多少錢：金額、拿哪幾個硬幣（加起來要等於金額）、這次不給。平常是設定表的 allowance，改了只算這一次。
   2. 四個存錢筒檢查：頁面上的數字對照實際數到的，不一樣就改成數到的（對帳）。
   3. 其他：投資現況、前幾個星期、每 4 週多付的真錢、背景音樂、全部重來。
   v14.5.0 電腦版（APP.PC()）：左欄 之前還沒看的硬幣 → 看硬幣／他還沒送出 → 四個存錢筒檢查 → 這次給他多少錢，右欄 他的投資 → 前幾次、每 4 週（開合記在 V.open，重畫不收起）→ 全部重來；不寫編號，看硬幣一筒一行。
   v14.6.0 寬版（APP.WIDE()）三欄：看硬幣＋他的投資｜四個存錢筒檢查＋前幾次、每 4 週、全部重來｜這次給他多少錢；還沒開始時是 日期｜四個存錢筒｜金額＋開始。
     左選單的紅點（wait）：有送出、還沒看的硬幣才亮。這次登入已經同意過寫試算表的才在背景讀，沒同意過的不讀也不跳授權（peek）。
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
var EVERY=60000, MAXAMT=1000, VER='2.2.0';
function today(){ return MG.M?MG.M.today:E.toYmd(new Date()); }
function loadEngine(){ if(window.Engine)return Promise.resolve(); return new Promise(function(res,rej){ var s=document.createElement('script'); s.src='../money/engine.js?v='+VER; s.onload=res; s.onerror=function(){ rej(new Error('載入 ../money/engine.js 失敗')); }; document.body.appendChild(s); }); }
function load(){ if(D.busy)return; D.busy=true; D.err='';
  return Promise.all([import('../money/store.js?v='+VER),loadEngine()]).then(function(r){ ST=r[0]; E=window.Engine; if(!ST.connected()){ D.auth=true; return null; } D.auth=false; D.expired=false;
    return (D.ids?Promise.resolve():ST.loadMoney(E).then(function(m){ D.ids=m.ids; D.book=m.rulebook; D.start=m.start; })).then(function(){ return Promise.all([ST.readJson(ENV.googleFetch,D.ids.live),ST.readJson(ENV.googleFetch,D.ids.kid)]); }).then(function(r){ D.live=r[0]; D.kid=r[1]; }); })
  .catch(function(e){ console.error('理財儲蓄分頁',e); if(e&&(e.name==='AuthError'||e.status===401)){ D.auth=true; D.expired=!!D.live; return; } D.err=(e&&(e.status===403||e.status===404)?'這個帳號打不開投資模擬的資料表，可能還沒分享給它。':e&&e.name==='RulesError'?'設定表的規則有地方填錯。':'現在讀不到，可能是網路不穩。等一下再試一次；一直這樣就把下面的小字貼給 Claude。'); D.raw=(e&&e.status?e.status+'｜':'')+(e&&e.message?e.message:String(e)); })
  .then(function(){ D.busy=false; D.at=Date.now(); draw(); }); }
/* 正在打字時不重畫，免得把字蓋掉；自己按了存，一定重畫 */
function PC(){ return !!APP.PC&&APP.PC(); }
function WIDE(){ return PC()&&APP.WIDE(); }
function three(a,b,c){ return '<div class="mon3"><div class="wc">'+a+'</div><div class="wc">'+b+'</div><div class="wc">'+c+'</div></div>'; }
function draw(force){ if(PC()&&V.tab!=='money'){ APP.render(); return; } /* 左選單的紅點 */ var a=document.activeElement, m=document.getElementById('main'); if(V.tab!=='money'&&!(V.tab==='cfg'&&V.sub==='music'))return; if(!force&&a&&m&&m.contains(a)&&a.tagName==='INPUT'){ D.skip=true; return; } D.skip=false; APP.render(); }
document.addEventListener('focusout',function(){ setTimeout(function(){ if(D.skip)draw(); },700); });   // 收鍵盤後把剛才沒畫的補上；等一下才畫，免得正要按的按鈕被換掉
setInterval(function(){ if(V.tab==='money'&&document.visibilityState==='visible'&&D.live&&!D.saving&&!D.quiet&&!PEND.length&&!MU.busy&&Date.now()-D.at>EVERY)load(); else peek(); },15000);
/* 電腦版不在這一頁時，每 5 分鐘在背景讀一次；權杖裡沒有寫試算表這一項、或快到期就不讀，不會跳出任何視窗 */
var PK=0;
function peek(){ var A0=window.STAR_AUTH, st=A0&&A0.getState(); if(!PC()||V.tab==='money'||document.visibilityState!=='visible'||D.busy||D.saving||D.quiet||PEND.length||Date.now()-Math.max(PK,D.at)<300000)return; if(!st||!st.signedIn||st.minutesLeft<6||st.scopes.indexOf('https://www.googleapis.com/auth/spreadsheets')<0)return; PK=Date.now(); load().then(function(){ if(D.err&&V.tab!=='money'){ D.err=''; D.at=0; } }); /* 背景沒讀到：打開那一頁時重讀 */ }
/** 有幾次送出的硬幣在等大人看（已經請他重分、還沒分好的不算） */
function wait(){ var s; try{ if(!E||!ST||!D.live||D.auth)return 0; s=state(); return s?s.subs.filter(function(b){ var p=passOf(b,E.weekStart(s,b.week)); return b.week===s.week?!p:p!=='ok'; }).length:0; }catch(e){ return 0; } }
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
  if(WIDE()&&s)return h+three(passCard(s)+invCard(s),jarCard(s)+moreHtml(s,1),giveCard(s));
  if(PC())return h+(s?APP.pcv().two(passCard(s)+jarCard(s)+giveCard(s),moreHtml(s),'mon'):setupHtml());
  return h+(s?passCard(s)+giveCard(s)+jarCard(s)+moreHtml(s):setupHtml())+(s?'<div class="right">'+btn('sheet','全部重來','link sm',dA({s:'moreset'}))+'</div>':''); }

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
  return '<div class="hint">'+(ED.dirty?'改了還沒存。':W.own&&W.own.c?'已經存好，孩子頁會照這樣給。':'還沒存過；不存的話，會給平常的 '+E.RULES.allowance+' 元，就是上面這一組。')+'</div><div class="g2 mt">'+btn('moskip','這次不給','opt',dA({n:1}))+btn('mosave',D.saving?'存檔中…':'存','opt pri'+(ok&&(ED.dirty||!(W.own&&W.own.c))?'':' dis'))+'</div>'; }
/** 那個星期六除了零用錢，還要準備的：到期定存賺的。賣掉賺的要等他送出才知道，會寫在「看硬幣」 */
function cashLine(s,W,amt){ var n=E.nextEarn(s), win=W.w===s.week?s.earn:s.earn+n.win; if(!win)return '';
  return '<div class="lab mt">'+md(W.ymd)+' 要準備的現金'+(W.w===s.week?'':'（預計）')+(PC()?'：<b>'+((amt||0)+win)+' 元</b>（零用錢 '+(amt||0)+'，定存到期賺的 '+win+'）</div><div class="hint">賺的他會自己選放想要筒，還是種回投資筒。</div>':'</div><div class="sums">'+sum('零用錢',(amt||0)+' 元')+sum('定存到期賺的',win+' 元')+sum('合起來',((amt||0)+win)+' 元')+'</div><div class="hint">賺的他會自己選放想要筒，還是種回投資筒。</div>'); }
/* ---------- 0. 看硬幣：跟孩子頁同一張清單 ---------- */
function passOf(b,ymd){ var x=(D.live.passes||{})[ymd]; return !x||x.id!==b.id?'':x.ok?'ok':x.redo===b.redo?'again':''; }
function coinTxt(c,g){ return K.filter(function(k){ return c[k]*g>0; }).map(function(k){ return k+' 元 '+c[k]*g+' 個'; }).join('、'); }
function coinAmt(c,g){ return K.reduce(function(a,k){ return a+Math.max(0,k*c[k]*g); },0); }
function subRows(b){ var N=[['offer','分享筒（獻給神的）'],['give','分享筒（祝福別人）'],['need','需要筒'],['invest','投資筒'],['want','想要筒']], h='';
  N.forEach(function(n){ var j=b.jars[n[0]], i=coinAmt(j.c,1), o=coinAmt(j.c,-1); if(!i&&!o)return; if(PC()){ h+='<div class="pcj"><b>'+n[1]+'</b><strong>'+(i?'放進 '+i+' 元':'')+(i&&o?'<br>':'')+(o?'拿出 '+o+' 元':'')+'</strong><span>'+(i?pcCoins(coinTxt(j.c,1)):'')+(i&&o?'<br>':'')+(o?pcCoins(coinTxt(j.c,-1)):'')+'</span><em>放完共 '+j.sum+' 元</em></div>'; return; } h+='<div class="mopass"><b>'+n[1]+'</b><span>'+(i?'放進 '+i+' 元<small>'+coinTxt(j.c,1)+'</small>':'')+(o?'拿出 '+o+' 元<small>'+coinTxt(j.c,-1)+'</small>':'')+'</span><em>放完共 '+j.sum+' 元</em></div>'; });
  return h||'<div class="hsub">這次硬幣都不用動。</div>'; }
function passCard(s){ var h='', cur=E.subOf(s,s.week), now=s.week>=1?E.weekStart(s,s.week):'';
  if(cur){ var ps=passOf(cur,now); h+=card(head('✓','看硬幣',md(now)+(PC()?' 送出，'+(ps==='ok'?'已經通過':ps==='again'?'等他重分':'等你通過'):''))+passBody(cur,now),PC()&&!ps?'todo':''); }
  else if(s.week>=1)h+=tableCard(s,now);
  var old=s.subs.filter(function(b){ return b.week<s.week&&passOf(b,E.weekStart(s,b.week))!=='ok'; });   // 不管隔多久都列出來：孩子那邊要等這裡按了才能分這次的錢
  if(old.length)h=card(head('！','之前還沒看的硬幣',old.length+' 次')+'<div class="warnline">他要等你按「通過」，才能分這次的錢。那次的硬幣應該還在桌上，對過再按。</div>'+old.map(function(b){ var y=E.weekStart(s,b.week); return '<div class="lab mt">'+md(y)+'</div>'+passBody(b,y,1); }).join(''))+h;
  return h; }
/* v14.2.2 還沒送出：列出桌上應該有哪些真的硬幣，大人數過就記下來。前面幾個星期沒送出的一起算，放最上面提醒。
   記在大人的表 table：{'週六日期':{sig 那時候應該有的硬幣,ok,by,at}}；金額或硬幣改了（sig 不同）就要重數。孩子頁不看這個。 */
function tableSig(c){ return K.map(function(k){ return c[k]; }).join(','); }
function tableOf(c,y){ var x=(D.live.table||{})[y]; return x&&x.sig===tableSig(c)?x:null; }
function tableCard(s,y){ var c=E.onTable(s), t=E.sumCoins(c), u=E.unsent(s), x=tableOf(c,y), h=head('！','他還沒送出',md(y));
  if(u.n)h+='<div class="warnline">前面有 '+u.n+' 個星期沒送出，'+u.sum+' 元還留在口袋，會跟這次的一起分。那幾次想買的沒有買成。</div>';
  if(!t)return card(h+'<div class="hsub">這個星期沒有零用錢要分。</div>');
  h+='<div class="hsub">送出以前，真的硬幣都還在桌上，不能先放進筒裡，也不能先花掉。</div><div class="mopass"><b>桌上應該有</b><span>'+t+' 元<small>'+coinTxt(c,1)+'</small></span></div>';
  h+=x?x.ok?'<div class="mook">數過了，一樣（'+esc(when(x.at))+'）。</div>':'<div class="warnline">你數到的不一樣（'+esc(when(x.at))+'）。先跟他一起找，找不到就在'+(PC()?'「這次給他多少錢」':'下面第 1 塊')+'改這次的金額和硬幣；前面星期的不算了，就按「那次不給」。改完再數一次。</div>':'<div class="hint">拿桌上的硬幣對一下。</div>';
  return card(h+'<div class="g2 mt">'+btn('motable','不一樣','opt'+(D.saving||x&&!x.ok?' dis':''),dA({v:y,n:0}))+btn('motable',D.saving?'存檔中…':'數過了，一樣','opt pri'+(D.saving||x&&x.ok?' dis':''),dA({v:y,n:1}))+'</div>'); }
function passBody(b,y,old){ var st=passOf(b,y), T=[]; if(b.win)T.push('你要給他賺的 '+b.win+' 元'); if(b.lose)T.push('他要還你賠的 '+b.lose+' 元');
  b.sold.forEach(function(x){ T.push('賣'+PN[x.prod]+' '+x.units+' 份'); }); b.bought.forEach(function(x){ T.push('買'+PN[x.prod]+' '+x.units+' 份（'+x.cost+' 元）'); }); if(b.dream)T.push('從投資筒拿 '+b.dream+' 元到想要筒'); if(b.harvest)T.push('投資筒滿 '+E.RULES.treeMax+' 元，搬 '+b.harvest+' 元到想要筒');
  return (st==='ok'?'<div class="mook">已經通過，他可以把硬幣放進筒裡了。</div>':st==='again'?'<div class="warnline">已經請他重分，等他分好再看一次。</div>':b.redo?'<div class="warnline">他重分好了，再看一次。</div>':'<div class="hsub">硬幣還在桌上，他照清單分成幾堆。對過、按「通過」，他才能放進筒裡。</div>')+subRows(b)+(T.length?'<div class="hint">'+T.join('。')+'。</div>':'')+
    (st==='ok'?'':old?btn('mopass',D.saving?'存檔中…':'通過','opt pri wide mt'+(D.saving?' dis':''),dA({v:y,i:b.id,r:b.redo,n:1}))+'<div class="hint">隔了一個星期，不能再請他重分。桌上的硬幣對不上的話，先按「通過」，再用'+(WIDE()?'「四個存錢筒檢查」':'下面的檢查')+'改。</div>':'<div class="g2 mt">'+btn('mopass','請他重分','opt'+(st==='again'||D.saving?' dis':''),dA({v:y,i:b.id,r:b.redo,n:0}))+btn('mopass',D.saving?'存檔中…':'通過','opt pri'+(D.saving?' dis':''),dA({v:y,i:b.id,r:b.redo,n:1}))+'</div>'); }
function giveCard(s){ var h=head(1,'這次給他多少錢',s?'':md(SET.start)+'（星期六）'), W, P, done, all, own;
  if(!s){ ensure(null,SET.start); return card(h+amtRow()+'<div id="mo-coins">'+coinBlock()+'</div>'); }
  P=pickWeek(s); ensure(s,PICK); W=weekState(s,PICK); done=!!(W.bag&&W.bag.done);
  h+='<div class="g2">'+(P.cur?btn('mopickw','這個星期<small>'+md(P.cur)+' 起</small>','opt two'+(PICK===P.cur?' on':''),dA({v:P.cur})):'')+btn('mopickw',(P.cur?'下個星期':'第一個星期')+'<small>'+md(P.next)+' 起</small>','opt two'+(PICK===P.next?' on':''),dA({v:P.next}))+'</div>';
  if(done){ all=E.sumCoins(W.bag.c); own=W.g.skip?0:W.own&&W.own.c?E.sumCoins(W.own.c):all; return card(h+'<div class="mobig">'+all+' <small>元</small></div><div class="mook">他已經分完、送出了。</div>'+(own!==all?'<div class="warnline">'+(own?'你存的是 '+own+' 元':'你按了「這次不給」')+'，可是他先送出了 '+all+' 元，所以這次照 '+all+' 元算。'+btn('mosame','知道了，改成 '+all+' 元','opt wide mt',dA({v:PICK}))+'</div>':'')+'<div class="hint">要多給或少給，請改下一個星期的；筒裡數字不對，用'+(PC()?'「四個存錢筒檢查」':'下面的檢查')+'。</div>'); }
  if(W.g.skip)return card(h+'<div class="mobig">這次不給</div><div class="hsub">孩子頁只會寫「這個星期沒有新的零用錢」，他還是可以買賣。</div>'+btn('moskip','改回要給','opt wide mt',dA({n:0}))+oldRows(s,W)+(PC()?'<div id="mo-cash">'+cashLine(s,W,0)+'</div>':cashLine(s,W,0)));
  return card(h+amtRow()+'<div id="mo-coins">'+coinBlock()+'</div>'+(W.w===s.week&&s.draft.put.length?'<div class="hint">他正在分。你改了硬幣，他可能要重新分一次。</div>':'')+'<div id="mo-save">'+saveRow(s)+'</div>'+oldRows(s,W)+'<div id="mo-cash">'+cashLine(s,W,ED.amt||0)+'</div>'); }
/** 前幾個星期還沒分的袋子、那時候按了不給的：可以補按或改回 */
function oldRows(s,W){ if(W.w!==s.week)return ''; var h='', i, b, y; for(i=Math.max(1,s.week-12);i<s.week;i++){ b=E.bagOf(s,i); y=E.weekStart(s,i); if(b&&!b.done)h+=oldRow(y,E.sumCoins(b.c)+' 元，還沒送出','那次不給',1); else if(s.weeks[i].noAllow&&i>=s.week-4)h+=oldRow(y,'不給','改回要給',0); }
  return h?'<div class="lab mt">前幾個星期</div><div class="moold">'+h+'</div><div class="hint">沒送出的都留在他的口袋裡，下次一起分。</div>':''; }
function oldRow(y,t,b,n){ return '<div class="librow"><div class="grow"><b>'+md(y)+'</b>　'+t+'</div>'+btn('moskip',b,'mini',dA({n:n,v:y}))+'</div>'; }
function amtRow(){ return '<div class="moamt">'+btn('moamt','−','mini',dA({n:-5})+' aria-label="少 5 元"')+'<input type="number" inputmode="numeric" min="0" max="9999" id="mo-amt" aria-label="這次給多少元" value="'+(ED.amt==null?'':ED.amt)+'"><span>元</span>'+btn('moamt','＋','mini',dA({n:5})+' aria-label="多 5 元"')+'</div><div class="hint center">平常是 '+E.RULES.allowance+' 元。改了只算這一次，下次會回到 '+E.RULES.allowance+' 元。</div>'; }
function setAmt(v){ ED.amt=v; ED.dirty=true; var c=v==null||v>MAXAMT?null:E.coinsFit(v); if(c)ED.c=c; }
function patch(){ var a=document.getElementById('mo-coins'), b=document.getElementById('mo-save'), g=document.querySelector('#main [data-a=mobegin]'); if(a)a.innerHTML=coinBlock(); if(b)b.innerHTML=saveRow(state()); a=document.getElementById('mo-cash'); if(a&&ED){ b=state(); a.innerHTML=cashLine(b,weekState(b,ED.ymd),ED.amt||0); } if(g){ g.classList.toggle('dis',!!giveBad()||D.saving); document.getElementById('mo-beginhint').textContent=beginHint(); } }

/* ---------- 2. 四個存錢筒檢查 ---------- */
function jarNow(s,j){ return s?j.b.reduce(function(a,b){ return a+E.jarTotal(s,b); },0):0; }
function diffTxt(s,j){ var v=F['mo-j-'+j.k]; if(!s||v==null||v==='')return ''; if(!/^\d{1,5}$/.test(v))return '要填整數'; var d=+v-jarNow(s,j); return d?(d>0?'多 '+d:'少 '+-d)+' 元':'一樣'; }
function jarCard(s){ var h=head(2,s?'四個存錢筒檢查':'四個存錢筒現在有多少',s?'打開筒數一數，填進右邊。':'開始前筒裡本來就有的錢；空的不用填。'), cu=s?E.custody(s):0;
  h+='<div class="mojars"><div class="mojar mjh"><span></span><span>'+(s?'頁面上':'')+'</span><span>'+(s?'我數到':'現在有')+'</span></div>'+JARS.map(function(j){ var id='mo-j-'+j.k, n=jarNow(s,j), t=j.k==='share'&&s?'獻給神的 '+s.buckets.offer+'、祝福別人 '+(s.buckets.home+s.buckets.give):j.k==='invest'&&cu?'買了東西的 '+cu+'、還沒買的 '+s.buckets.invest:'';
    return '<div class="mojar"><span><b>'+j.n+'</b>'+(t?'<small>'+t+'</small>':'')+'</span><span class="mjn">'+(s?n+' 元':'')+'</span><span class="mji"><input type="number" inputmode="numeric" min="0" max="99999" id="'+id+'" aria-label="'+j.n+(s?'我數到幾元':'現在有幾元')+'" placeholder="'+(s?'':'0')+'" value="'+esc(F[id]||'')+'"><i id="'+id+'-d">'+esc(diffTxt(s,j))+'</i></span></div>'; }).join('')+'</div>';
  if(!s)return card(h);
  var kid=D.kid&&D.kid.state, on=kid&&kid.run===s.run&&D.kid.updatedAt;
  return card(h+btn('mocheck',D.saving?'存檔中…':'改成我數到的','opt pri wide mt'+(D.saving||!JARS.some(function(j){ return F['mo-j-'+j.k]; })?' dis':''))+'<div class="hint">'+(PC()?'他送出以後再數。還沒送出的硬幣在桌上，不要算進來；送出了、還沒通過的也在桌上，要一起算。只改你有填的筒，他的小帳本會留一筆「爸爸媽媽對帳」；分享筒多或少的，算在「祝福別人」。'+(on?'頁面上的數字是 '+esc(when(D.kid.updatedAt))+' 存的。':'孩子頁還沒存過，數字是從開始那天算的。'):(on?'頁面上的數字是孩子頁 '+esc(when(D.kid.updatedAt))+' 存的。':'孩子頁還沒存過，數字是從開始那天算的。')+'他送出以後再數；還沒送出的硬幣在桌上，不要算進來；送出了、還沒通過的也在桌上，要一起算。只改你有填的筒，他的小帳本會留一筆「爸爸媽媽對帳」。分享筒多或少的，算在「祝福別人」。')+'</div>'); }

/* ---------- 3. 其他 ---------- */
function moreHtml(s,noInv){ var R=E.RULES, w=s.week, cur=w>=1?E.weekStart(s,w):null, h='', old='', i, k, pm, avg, mon;
  if(!PC())  h+=card(head(3,'他的投資','')+'<div class="sums">'+sum('定存',s.dep.length+' 份')+sum('基金（一份 '+E.priceNow(s,'fund')+' 元）',s.fund.units+' 份')+sum('股票（一份 '+E.priceNow(s,'stock')+' 元）',s.stock.units+' 份')+['fund','stock'].filter(function(p){ return s[p].units; }).map(function(p){ var x=E.sellInfo(s,p,s[p].units), d=x.got-x.cost; return sum('還沒賣的'+PN[p]+'：買 '+x.cost+' 元，現在值 '+x.got+' 元',d>0?'多 '+d+' 元':d<0?'少 '+-d+' 元':'沒有變'); }).join('')+sum('投資筒裡的硬幣',E.jarTotal(s,'invest')+' 元')+sum('照現在的價錢值（最多 '+R.treeMax+' 元）',E.treeValue(s)+' 元')+'</div>'+(s.fund.units||s.stock.units?'<div class="hint">還沒賣的先不用給錢，也不用收回。他賣掉、送出以後，要給或要收幾元會寫在「看硬幣」。</div>':'')+'<div class="hint">他賠錢的時候不責備、不加罰，陪他聊這次發生了什麼；賠錢是這個商品本來的樣子。</div>');
  for(i=w-1;i>=Math.max(1,w-4);i--){ k=s.weeks[i]; old+=sum(md(E.addDays(cur,7*(i-w))),(k.noAllow?'不給':k.paid?k.given+' 元':'還沒送出')+(k.extra?'，投資'+(k.extra>0?'賺 '+k.extra:'賠 '+-k.extra)+' 元':'')); }
  pm=E.parentMonths(s); avg=pm.length?Math.round(pm.reduce(function(a,m){ return a+m.extra; },0)/pm.length):0; mon=pm.slice(-6).map(function(m){ return sum(md(m.from)+' 起'+(m.full?'':'（進行中）'),m.extra+' 元',''); }).join('')+sum('平均',avg+' 元','');
  if(PC())return (noInv?'':invCard(s))+'<div class="card rows">'+(old?pcFold('mo-old','前幾次給了多少',w>1?(s.weeks[w-1].noAllow?md(E.addDays(cur,-7))+' 沒給':s.weeks[w-1].paid?md(E.addDays(cur,-7))+' 給 '+s.weeks[w-1].given+' 元':''):'','<div class="sums">'+old+'</div>'):'')
    +(pm.length?pcFold('mo-mon','每 '+R.monthWeeks+' 週多付的真錢','平均 '+avg+' 元','<div class="sums">'+mon+'</div><div class="hint">賣出賺的與定存賺的，減掉他賠掉的；負的表示少付。平均以 '+R.budgetMonth+' 元為準，某一個月超過是正常的，看平均。</div>'):'')+btn('sheet','全部重來<span class="rv">›</span>','row red',dA({s:'moreset'}))+'</div>';
  if(old||pm.length)h+=card('<details class="prev"><summary>前幾次給了多少、每 '+R.monthWeeks+' 週多付多少</summary>'+(old?'<div class="lab mt">前幾個星期</div><div class="sums">'+old+'</div>':'')+(pm.length?'<div class="lab">每 '+R.monthWeeks+' 週多付的真錢（平均以 '+R.budgetMonth+' 元為準）</div><div class="sums">'+mon+'</div><div class="hint">賣出賺的與定存賺的，減掉他賠掉的。負的表示少付。某一個月超過是正常的，看平均。</div>':'')+'</details>');
  return h; }

/* 看硬幣：放不下要折行時，一種硬幣不拆開 */
function pcCoins(t){ return t.split('、').map(function(x){ return '<i>'+x+'</i>'; }).join('、'); }
/* 電腦版的右欄：投資一樣一行；收合列用 V.open 記著開沒開 */
function invCard(s){ var R=E.RULES, L=[['定存',s.dep.length+' 份','']]; ['fund','stock'].forEach(function(p){ var u=s[p].units, x=u?E.sellInfo(s,p,u):null, d=x?x.got-x.cost:0; L.push([PN[p]+'，一份 '+E.priceNow(s,p)+' 元',u+' 份'+(x?'，買 '+x.cost+' 元，現在 '+x.got+' 元':''),!x?'':d>0?'多 '+d+' 元':d<0?'少 '+-d+' 元':'沒有變']); });
  L.push(['投資筒裡的硬幣',E.jarTotal(s,'invest')+' 元','']);
  return card(head(3,'他的投資','照現在的價錢值 '+E.treeValue(s)+' 元')+'<div class="sums">'+L.map(function(r){ return '<div class="sum"><span>'+r[0]+'</span><span class="iv">'+r[1]+(r[2]?' <b>'+r[2]+'</b>':'')+'</span></div>'; }).join('')+'</div><div class="hint">'+(s.fund.units||s.stock.units?'還沒賣的先不用給錢，也不用收回；他賣掉、送出以後，要給或要收幾元會寫在「看硬幣」。':'')+'最多值 '+R.treeMax+' 元。他賠錢的時候不責備、不加罰，陪他聊這次發生了什麼；賠錢是這個商品本來的樣子。</div>'); }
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
  F[id]=t.value; if(id.indexOf('mo-j-')===0){ s=state(); JARS.forEach(function(j){ var x=document.getElementById('mo-j-'+j.k+'-d'); if(x)x.textContent=diffTxt(s,j); }); x=document.querySelector('#main [data-a=mocheck]'); if(x)x.classList.toggle('dis',D.saving||!JARS.some(function(j){ return F['mo-j-'+j.k]; })); } var x; });
A.moreload=function(){ D.at=0; D.err=''; D.auth=false; load(); APP.render(); };
A.moconnect=function(){ if(D.busy)return; ST.connect().then(function(){ if(ENV.moneyOn)ENV.moneyOn(); D.auth=false; D.at=0; load(); APP.render(); },function(e){ toast('沒有連上：'+(e&&e.message||e),null,'bad'); }); };
A.mostart=function(el){ SET={start:el.dataset.v}; if(ED){ ED.ymd=SET.start; EDS={}; EDS[ED.ymd]=ED; } APP.render(); };
A.moforce=function(){ D.force=true; APP.render(); };
A.mopickw=function(el){ PICK=el.dataset.v; APP.render(); };
/** 通過只代表硬幣對了；孩子重放過（redo 變了）就要重新看 */
A.mopass=function(el){ if(D.saving)return; var y=el.dataset.v, id=+el.dataset.i, r=+el.dataset.r, ok=el.dataset.n==='1'; edit(function(L){ var P=L.passes=L.passes||{}, k; P[y]={id:id,ok:ok,redo:r,by:ENV.email||'',at:new Date().toISOString()}; k=Object.keys(P).sort(); while(k.length>12)delete P[k.shift()]; },ok?'通過了，他可以把硬幣放進筒裡了':'請他重分了，孩子頁會跳出清單',function(L,kid){ var s=state(L,kid), b=s&&s.subs.filter(function(x){ return x.id===id; })[0]; return !b?'找不到這一次，請重新整理':b.redo!==r?'他剛剛又分了一次，請再看一次清單':''; }); };
A.motable=function(el){ if(D.saving)return; var y=el.dataset.v, ok=el.dataset.n==='1', s=state(), g; if(!s)return; g=tableSig(E.onTable(s)); edit(function(L){ var T=L.table=L.table||{}, k; T[y]={sig:g,ok:ok,by:ENV.email||'',at:new Date().toISOString()}; k=Object.keys(T).sort(); while(k.length>12)delete T[k.shift()]; },ok?'記下來了':'記下來了，先跟他一起找找看',function(L,kid){ var n=state(L,kid); return !n?'另一支手機按了「全部重來」，請重新整理':E.subOf(n,n.week)?'他剛剛送出了，請看「看硬幣」':tableSig(E.onTable(n))!==g?'桌上該有的錢剛剛改了，請再數一次':''; }); };
A.mosame=function(el){ var y=el.dataset.v, s=state(), b=s&&E.bagOf(s,E.dayDiff(s.startYmd,y)/7+1); if(!b)return; edit(function(L){ L.weeks[y]={c:E.cloneCoins(b.c),by:ENV.email||'',at:new Date().toISOString()}; },'改好了'); };
/** 存之前拿最新的孩子存檔看：那一次他是不是已經分完了 */
function doneCheck(y){ return function(L,kid){ var s=state(L,kid), b; if(!s)return '另一支手機按了「全部重來」，請重新整理'; b=E.bagOf(s,E.dayDiff(s.startYmd,y)/7+1); if(b&&b.done)return '他剛剛已經送出 '+E.sumCoins(b.c)+' 元了，這次沒有改'; return ''; }; }
A.moamt=function(el){ if(!ED)return; setAmt(Math.max(0,Math.min(MAXAMT,(ED.amt||0)+ +el.dataset.n))); APP.render(); };
A.mocoin=function(el){ var k=el.dataset.k; if(!ED)return; ED.c[k]=Math.max(0,Math.min(999,ED.c[k]+ +el.dataset.n)); ED.dirty=true; patch(); };
A.mofit=function(){ if(!ED)return; var c=ED.amt>MAXAMT?null:E.coinsFit(ED.amt||0); if(!c){ toast('先填要給多少元（'+3*E.RULES.minEach+' 到 '+MAXAMT+' 元）',null,'bad'); return; } ED.c=c; ED.dirty=true; patch(); };
A.mosave=function(){ if(!ED||giveBad()||D.saving)return; var y=ED.ymd, c=E.cloneCoins(ED.c), was=ED; edit(function(L){ L.weeks[y]={c:c,by:ENV.email||'',at:new Date().toISOString()}; },'存好了，'+md(y)+' 給 '+E.sumCoins(c)+' 元',doneCheck(y),false,function(L){ var x=(L.weeks||{})[y], n=x&&x.skip?0:x&&x.c?E.sumCoins(x.c):null; return n!=null&&n!==E.sumCoins(c)?'另一支手機把 '+md(y)+' 改成'+(n?' '+n+' 元':'不給')+'了，現在照那邊的':''; }).then(function(ok){ if(!ok)return; if(EDS[y]===was){ delete EDS[y]; ED=null; } draw(true); }); };
A.moskip=function(el){ var y=el.dataset.v||PICK, on=el.dataset.n==='1'; if(!y)return; delete EDS[y]; ED=null; edit(function(L){ var o=L.weeks[y]||{}, n={by:ENV.email||'',at:new Date().toISOString()}; if(o.c)n.c=o.c; if(on){ n.skip=true; L.weeks[y]=n; } else if(o.c)L.weeks[y]=n; else delete L.weeks[y]; },on?md(y)+(el.dataset.v?' 沒分的不給了':' 不給'):md(y)+' 改回要給',doneCheck(y)); };
A.mobegin=function(){ if(!SET||!ED||giveBad()||D.saving)return; var v={}, bad=false, st=SET.start, c=E.cloneCoins(ED.c); JARS.forEach(function(j){ v[j.k]=num('mo-j-'+j.k)||0; if(isNaN(num('mo-j-'+j.k)))bad=true; }); if(bad){ toast('筒裡的金額要填 0 到 99999 的整數',null,'bad'); return; }
  var rid=ST.newId(), seed=E.randomSeed(); edit(function(L){ L.run={id:rid,seed:seed,startYmd:st,by:ENV.email||'',at:new Date().toISOString(),need:v.need,home:0,give:v.share,invest:v.invest,want:v.want}; L.weeks={}; L.weeks[st]={c:c,by:ENV.email||'',at:new Date().toISOString()}; L.adjusts=[]; L.passes={}; L.table={}; },'開始了，孩子頁會自己打開',function(L){ return L.run&&L.run.id?'另一支手機已經按過開始，照那邊的':''; },true).then(function(ok){ if(ok){ F={}; EDS={}; ED=null; PICK=''; } else D.at=0; draw(true); }); };
A.mocheck=function(){ var s=state(), L=[], bad=false, at=new Date().toISOString(), id=ST.newId(); if(!s||D.saving)return;
  JARS.forEach(function(j){ var v=num('mo-j-'+j.k); if(v==null)return; if(isNaN(v)){ bad=true; return; } if(j.k!=='share'){ L.push({b:j.b[0],to:v}); return; } var f=Math.min(E.jarTotal(s,'offer'),v); L.push({b:'home',to:0},{b:'give',to:v-f},{b:'offer',to:f}); });   // 分享筒是一個筒：差額算在祝福別人，不夠才動獻給神的；home 是 v2.2.0 以前「家裡用的」，沒在用了
  if(bad){ toast('金額要填 0 到 99999 的整數',null,'bad'); return; } if(!L.length)return; if(num('mo-j-invest')!=null&&num('mo-j-invest')<E.custody(s)){ toast('他買東西用掉 '+E.custody(s)+' 元，這些硬幣都在投資筒裡，至少要有這麼多',null,'bad'); return; }
  edit(function(o){ o.adjusts=o.adjusts.filter(function(x){ return String(x.id).indexOf(id)!==0; }).concat(L.map(function(x){ return {id:id+x.b,bucket:x.b,to:x.to,day:today(),by:ENV.email||'',at:at}; })); },'改好了，孩子頁下次更新就會跟著改').then(function(ok){ if(ok){ F={}; draw(true); } }); };
A.moreset=function(){ var w=document.getElementById('mo-word'); if(!w||w.value.trim()!=='重來'){ toast('要輸入「重來」才會清掉',null,'bad'); return; } F={}; APP.closeSheet(); SET=null; ED=null; EDS={}; D.force=true; PICK=''; edit(function(L){ L.run=null; L.weeks={}; L.adjusts=[]; L.passes={}; L.table={}; },'已經清掉，可以重新設定',null,true); };
['mopass','motable','muask','mudel','muall','muset','mocoin','moamt','mofit','mosave','mosame','musync','moskip','mocheck','moreset','mobegin','mostart'].forEach(function(a){ APP.LOCKED[a]=1; });
/* v14.0.1 小小理財家的音樂：整頁在「設定 → 背景音樂」，沒連上、讀不到時也在那裡直接連、再試一次 */
function musicPart(){ return gate()||musicHtml(); }
window.MG_MONEY={html:html, music:musicPart, wait:wait, _:{D:D,state:function(){ return state(); }}};
if(V.tab==='money'||V.tab==='cfg')APP.render();
peek();
})();
