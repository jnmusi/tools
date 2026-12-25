/* 星星管理室「理財儲蓄」分頁：投資模擬的大人這一邊（孩子那一邊是 ../money/，平板上用孩子帳號開）。v13.11.0 重做成三塊：
   1. 這次給他多少錢：金額、拿哪幾個硬幣（加起來要等於金額）、這次不給。平常是設定表的 allowance，改了只算這一次。
   2. 四個存錢筒檢查：頁面上的數字對照實際數到的，不一樣就改成數到的（對帳）。
   3. 其他：投資現況、前幾個星期、每 4 週多付的真錢、背景音樂、全部重來。
   還沒開始時同一頁多一塊「從哪一天開始」，填完一次按「開始」。
   資料：投資模擬的設定表（規則數字）與兩張資料表（../money/store.js）——大人的表只有這裡寫、孩子的表只有孩子頁寫。不用選檔；第一次要按「連上」同意寫試算表。
   第一次按到這個分頁才載入規則引擎與讀資料；出錯只影響這個分頁，不影響星星的紀錄。 */
(function(){
'use strict';
var MG=window.MG, APP=window.MG_APP, ENV=window.MANAGE_ENV||{};
if(!MG||!APP)return;
var esc=MG.esc, md=MG.md, btn=APP.btn, dA=APP.dA, toast=APP.toast, V=APP.V, A=APP.A, E=null, ST=null;
var D={at:0,busy:false,err:'',auth:false,ids:null,book:'',start:'',live:null,kid:null,saving:false,quiet:false,skip:false,raw:'',expired:false,more:false,force:false}, SET=null, PICK='', ED=null, EDS={}, F={};
var K=[50,10,5,1], PN={dep:'定存',fund:'基金',stock:'股票'};
var JARS=[{k:'need',n:'需要筒',b:['need']},{k:'share',n:'分享筒',b:['home','give']},{k:'invest',n:'投資筒',b:['invest']},{k:'want',n:'想要筒',b:['want']}];
var EVERY=60000, MAXAMT=1000, VER='1.5.2';
function today(){ return MG.M?MG.M.today:E.toYmd(new Date()); }
function loadEngine(){ if(window.Engine)return Promise.resolve(); return new Promise(function(res,rej){ var s=document.createElement('script'); s.src='../money/engine.js?v='+VER; s.onload=res; s.onerror=function(){ rej(new Error('載入 ../money/engine.js 失敗')); }; document.body.appendChild(s); }); }
function load(){ if(D.busy)return; D.busy=true; D.err='';
  Promise.all([import('../money/store.js?v='+VER),loadEngine()]).then(function(r){ ST=r[0]; E=window.Engine; if(!ST.connected()){ D.auth=true; return null; } D.auth=false; D.expired=false;
    return (D.ids?Promise.resolve():ST.loadMoney(E).then(function(m){ D.ids=m.ids; D.book=m.rulebook; D.start=m.start; })).then(function(){ return Promise.all([ST.readJson(ENV.googleFetch,D.ids.live),ST.readJson(ENV.googleFetch,D.ids.kid)]); }).then(function(r){ D.live=r[0]; D.kid=r[1]; }); })
  .catch(function(e){ console.error('理財儲蓄分頁',e); if(e&&(e.name==='AuthError'||e.status===401)){ D.auth=true; D.expired=!!D.live; return; } D.err=(e&&(e.status===403||e.status===404)?'這個帳號打不開投資模擬的資料表，可能還沒分享給它。':e&&e.name==='RulesError'?'設定表的規則有地方填錯。':'現在讀不到，可能是網路不穩。等一下再試一次；一直這樣就把下面的小字貼給 Claude。'); D.raw=(e&&e.status?e.status+'｜':'')+(e&&e.message?e.message:String(e)); })
  .then(function(){ D.busy=false; D.at=Date.now(); draw(); }); }
/* 正在打字時不重畫，免得把字蓋掉；自己按了存，一定重畫 */
function draw(force){ var a=document.activeElement, m=document.getElementById('main'); if(V.tab!=='money')return; if(!force&&a&&m&&m.contains(a)&&a.tagName==='INPUT'){ D.skip=true; return; } D.skip=false; APP.render(); }
document.addEventListener('focusout',function(){ setTimeout(function(){ if(D.skip)draw(); },700); });   // 收鍵盤後把剛才沒畫的補上；等一下才畫，免得正要按的按鈕被換掉
setInterval(function(){ if(V.tab==='money'&&document.visibilityState==='visible'&&D.live&&!D.saving&&!D.quiet&&!PEND.length&&!MU.busy&&Date.now()-D.at>EVERY)load(); },15000);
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
function head(n,t,sub){ return '<div class="mohead"><i>'+n+'</i><div><b>'+t+'</b>'+(sub?'<span>'+sub+'</span>':'')+'</div></div>'; }

/* ---------- 畫面 ---------- */
function html(){
  if(!D.at&&!D.busy)load();
  if(D.auth)return card((D.expired?'<div class="hname">登入過期了</div><div class="hsub mt">按「連上」就能繼續，剛才沒存的還在。</div>':'<div class="hname">「理財儲蓄」要多同意一項</div><div class="hsub mt">按「連上」。Google 第一次會問能不能編輯試算表，按允許就好，不用選檔。之後在這支手機用「繼續」登入，就不用再按。</div>')+btn('moconnect',D.busy?'連線中…':'連上','opt pri wide mt'+(D.busy?' dis':'')));
  if(D.err)return card('<div class="hname">讀不到投資模擬的資料</div><div class="warnline">'+esc(D.err)+'</div>'+btn('moreload','再試一次','opt wide')+'<div class="hint">'+esc(D.raw||'')+'</div>');
  if(!D.live)return card('<div class="hsub">讀取中…</div>');
  var s=state(), h='';
  if(!s&&!D.live.updatedAt&&D.kid&&D.kid.state&&D.kid.state.run&&!D.force)return card('<div class="hname">大人的資料表是空的</div><div class="warnline">可是孩子頁有紀錄，資料可能不見了。先不要重新開始：到 Google 試算表「投資模擬｜資料｜大人寫的」，用「檔案 → 版本記錄」還原，或把這個畫面貼給 Claude。</div>'+btn('moreload','再看一次','opt wide')+'<div class="right">'+btn('moforce','我要重新開始','link sm')+'</div>');
  if(D.book!==ST.RULEBOOK)h+='<div class="warnline">設定表的規則書版次是 '+esc(D.book||'沒填')+'，這版程式照 '+ST.RULEBOOK+' 做的。規則書改過的話，請確認數字與頁面都跟上。</div>';
  return h+(s?giveCard(s)+jarCard(s)+moreHtml(s):setupHtml())+musicHtml()+(s?'<div class="right">'+btn('sheet','全部重來','link sm',dA({s:'moreset'}))+'</div>':''); }

/* ---------- 還沒開始：日期、第一次給多少、四個筒現在有多少，一頁填完 ---------- */
function setupHtml(){ var sat=E.nextSaturday(today()), i, o='', L=[]; for(i=0;i<4;i++)L.push(E.addDays(sat,i*7));
  if(!SET||SET.start<sat)SET={start:D.start>=sat&&E.dayDiff(sat,D.start)%7===0?D.start:sat}; if(L.indexOf(SET.start)<0)L[3]=SET.start;
  L.forEach(function(d){ o+=btn('mostart',md(d),'opt'+(SET.start===d?' on':''),dA({v:d})); });
  return card('<div class="hname">還沒開始</div><div class="hsub">把日期和下面兩塊填好，再按「開始」。那天起孩子頁就能丟硬幣，每個星期六自己出結果。</div><div class="lab mt">從哪一個星期六開始</div><div class="g4 mt">'+o+'</div>')
    +giveCard(null)+jarCard(null)
    +card(btn('mobegin',D.saving?'存檔中…':'從 '+md(SET.start)+' 開始','opt pri wide'+(D.saving||giveBad()?' dis':''))+'<div class="hint" id="mo-beginhint">'+beginHint()+'</div>','accl'); }

function beginHint(){ return giveBad()?'第 1 塊的金額或硬幣還沒配好，配好才能開始。':(function(){ var n=E.dayDiff(today(),SET.start); return n>0?'還有 '+n+' 天才到 '+md(SET.start)+'，那之前他還不能丟硬幣。':'今天就開始。'; })()+'開始之後要換日期，只能「全部重來」。'; }

/* ---------- 1. 這次給他多少錢 ---------- */
function weekState(s,ymd){ var x=(D.live.weeks||{})[ymd], w=E.dayDiff(s.startYmd,ymd)/7+1; return {ymd:ymd,w:w,own:x||null,g:E.coinsFor(s,D.live.weeks,w),bag:E.bagOf(s,w)}; }
/** 正在編的那一次；沒動過就跟著存檔走 */
function pickWeek(s){ var cur=s.week>=1?E.weekStart(s,s.week):null, next=cur?E.addDays(cur,7):s.startYmd, b; if(PICK!==cur&&PICK!==next){ b=cur&&E.bagOf(s,s.week); PICK=cur&&!(b&&b.done)?cur:next; } return {cur:cur,next:next}; }
function ensure(s,ymd){ if(EDS[ymd]&&EDS[ymd].dirty){ ED=EDS[ymd]; return; } var g=s?weekState(s,ymd).g:{skip:false,c:E.cloneCoins(E.DEF_COINS)}, c=g.skip?E.cloneCoins(E.DEF_COINS):E.cloneCoins(g.c); ED=EDS[ymd]={ymd:ymd,c:c,amt:E.sumCoins(c),dirty:false}; }
/** 他在那一袋已經丟了的（正在編的那一次） */
function bagNow(){ var s=ED&&state(); return s?E.bagOf(s,E.dayDiff(s.startYmd,ED.ymd)/7+1):null; }
function giveBad(){ return !ED||ED.amt==null||ED.amt>MAXAMT?'amt':E.coinsProblem(ED.c,ED.amt)||(E.bagFits(bagNow(),ED.c)==='done'?'done':''); }
function coinRows(){ var h=''; K.forEach(function(k){ h+='<div class="mocoin"><span>'+k+' 元硬幣</span>'+btn('mocoin','−','mini'+(ED.c[k]?'':' dis'),dA({k:k,n:-1})+' aria-label="少一個 '+k+' 元"')+'<b>'+ED.c[k]+'</b>'+btn('mocoin','＋','mini',dA({k:k,n:1})+' aria-label="多一個 '+k+' 元"')+'<em>'+(ED.c[k]?'＝ '+k*ED.c[k]+' 元':'')+'</em></div>'; }); return h; }
function coinFoot(){ var t=E.sumCoins(ED.c), a=ED.amt||0, p=giveBad(), m=E.RULES.minEach, b=bagNow(), put=b?b.put.reduce(function(x,y){ return x+y.v; },0):0; if(ED.amt==null)return '<div class="warnline">填要給多少元，要整數。</div>'; if(a>MAXAMT)return '<div class="warnline">一次最多填 '+MAXAMT+' 元。</div>'; if(p==='done')return '<div class="warnline">他已經分完 '+put+' 元，只能再多給，不能改少，也不能換掉他拿走的硬幣。按「幫我配好」會自動留著。</div>'; if(a<3*m)return '<div class="warnline">至少要 '+3*m+' 元，三個筒才能各放 '+m+' 元。不想給就按「這次不給」。</div>';
  return p==='sum'?'<div class="warnline">硬幣加起來 '+t+' 元，'+(t<a?'還差 '+(a-t):'多了 '+(t-a))+' 元。</div>':p==='split'?'<div class="warnline">這一組分不出「三個筒各至少 '+m+' 元」，要多一點零錢。</div>':'<div class="mook">硬幣加起來 '+t+' 元，剛好。</div>'+(ED.dirty&&E.bagFits(b,ED.c)==='back'?'<div class="warnline">他已經丟了 '+put+' 元進筒，跟這一組合不起來。存了以後，孩子頁會請他先把丟進去的拿回來。</div>':''); }
function coinBlock(){ return '<div class="irow"><div class="lab grow">拿哪幾個硬幣給他</div>'+btn('mofit','幫我配好','mini')+'</div><div class="mocoins">'+coinRows()+'</div>'+coinFoot(); }
function saveRow(s){ var W=s?weekState(s,ED.ymd):null, ok=!giveBad()&&!D.saving; if(!s)return '';
  return '<div class="hint">'+(ED.dirty?'改了還沒存。':W.own&&W.own.c?'已經存好，孩子頁會照這樣給。':'還沒存過；不存的話，會給平常的 '+E.RULES.allowance+' 元，就是上面這一組。')+'</div><div class="g2 mt">'+(D.more?btn('monomore','先不要','opt'):btn('moskip','這次不給','opt',dA({n:1})))+btn('mosave',D.saving?'存檔中…':'存','opt pri'+(ok&&(ED.dirty||!(W.own&&W.own.c))?'':' dis'))+'</div>'; }
function payLines(L){ return L.map(function(x){ return sum((x.kind==='dep'?'定存到期 '+x.units+' 份':'賣'+PN[x.prod]+' '+x.units+' 份'),x.toWant?'放 '+x.toWant+' 元進想要筒':x.lose?'從投資筒拿出 '+x.lose+' 元':'不用動'); }).join(''); }
function tot(L,k){ return L.reduce(function(a,x){ return a+x[k]; },0); }
/** 那個星期六一共要準備多少現金：這次給的，加投資賺的；賠的從投資筒拿出來 */
function cashLine(s,W,amt){ var L=[], al=amt||0, i, r, b, from=W.w!==s.week?s.week:s.seen<s.week?s.seen:s.seenFrom!=null&&s.seenFrom<s.week?s.seenFrom:s.week-1, n=W.w-from, win, lose;
  if(W.w!==s.week)L=E.nextCash(s).list; else { for(i=Math.max(1,from);i<s.week;i++){ r=s.weeks[i]; if(r)L=L.concat(r.payouts); } for(i=from+1;i<s.week;i++){ b=E.bagOf(s,i); if(b)al+=E.sumCoins(b.all); } }   // 算法同孩子頁星期六那張紙條：從他上次看結果之後算起
  win=tot(L,'toWant'); lose=tot(L,'lose'); if(n>1)return '<div class="lab mt">'+(s.seen<s.week?'他 '+n+' 個星期沒看結果，一起算':'他這次一起看了 '+n+' 個星期的結果')+'</div><div class="sums">'+sum('這 '+n+' 個星期給他的',al+' 元')+payLines(L)+sum('一共要準備的現金',(al+win)+' 元')+'</div>'+(lose?'<div class="hint">他賠掉的 '+lose+' 元，從投資筒拿出來給你。</div>':'')+'<div class="hint">跟孩子頁寫的一樣。之前有先給過他的，要扣掉。</div>';
  if(!L.length)return '';
  return '<div class="lab mt">'+md(W.ymd)+' 投資的結果'+(W.w===s.week?'':'（預計）')+'</div><div class="sums">'+payLines(L)+sum('一共要準備的現金',(amt+win)+' 元')+'</div>'+(lose?'<div class="hint">他賠掉的 '+lose+' 元，從投資筒拿出來給你。</div>':''); }
function giveCard(s){ var h=head(1,'這次給他多少錢',s?'':md(SET.start)+'（星期六）'), W, P, put, done;
  if(!s){ ensure(null,SET.start); return card(h+amtRow()+'<div id="mo-coins">'+coinBlock()+'</div>'); }
  P=pickWeek(s); ensure(s,PICK); W=weekState(s,PICK); put=W.bag?W.bag.put.reduce(function(a,p){ return a+p.v; },0):0; done=!!(W.bag&&W.bag.done);
  h+='<div class="g2">'+(P.cur?btn('mopickw','這個星期<small>'+md(P.cur)+' 起</small>','opt two'+(PICK===P.cur?' on':''),dA({v:P.cur})):'')+btn('mopickw',(P.cur?'下個星期':'第一個星期')+'<small>'+md(P.next)+' 起</small>','opt two'+(PICK===P.next?' on':''),dA({v:P.next}))+'</div>';
  if(W.g.skip&&!done)return card(h+'<div class="mobig">這次不給</div><div class="hsub">孩子頁只會寫「這個星期沒有新的零用錢」。</div>'+(W.bag&&W.bag.clash?'<div class="warnline">他已經丟了 '+put+' 元進筒，'+(E.canTakeBack(s,['need','home','give','invest'])>=0?'孩子頁會請他先拿回來。':'可是已經用掉或拿去買東西，現在拿不回來。按「改回要給」，或等下一個星期，這 '+put+' 元就算這次給的。')+'</div>':'')+btn('moskip','改回要給','opt wide mt',dA({n:0}))+oldRows(s,W)+cashLine(s,W,0));
  if(done&&!D.more){ var all=E.sumCoins(W.bag.all), own=W.g.skip?0:W.own&&W.own.c?E.sumCoins(W.own.c):all; return card(h+'<div class="mobig">'+all+' <small>元</small></div><div class="mook">他已經分完了。</div>'+(own!==all?'<div class="warnline">'+(own?'你存的是 '+own+' 元':'你按了「這次不給」')+'，可是他先分完了 '+all+' 元，所以這次照 '+all+' 元算。'+btn('mosame','知道了，改成 '+all+' 元','opt wide mt',dA({v:PICK}))+'</div>':'')+btn('momore','這次再多給一些','opt wide mt')+'<div class="hint">多給的會放進他的小袋子讓他接著分。要改少，請改下一個星期的；筒裡數字不對，用下面的檢查。</div>'+cashLine(s,W,all)); }
  return card(h+amtRow()+'<div id="mo-coins">'+coinBlock()+'</div>'+(put?'<div class="hint">他已經丟了 '+put+' 元進筒，'+(done?'分完了。':'還剩 '+E.sumCoins(W.bag.c)+' 元沒分。')+'</div>':'')+(W.bag&&W.bag.clash?'<div class="warnline">他已經丟進筒的硬幣跟你改的不合，'+(E.canTakeBack(s,['need','home','give','invest'])>=0?'孩子頁會請他先拿回來；拿回來之後才會換。':'可是丟進去的已經用掉或拿去買東西，現在拿不回來。把金額改大一點，按「幫我配好」再存。')+'</div>':'')+'<div id="mo-save">'+saveRow(s)+'</div>'+oldRows(s,W)+'<div id="mo-cash">'+cashLine(s,W,ED.amt||0)+'</div>'); }
/** 前幾個星期還沒分的袋子、那時候按了不給的：可以補按或改回 */
function oldRows(s,W){ if(W.w!==s.week)return ''; var h='', i, b, y; for(i=Math.max(1,s.week-12);i<s.week;i++){ b=E.bagOf(s,i); y=E.weekStart(s,i); if(b&&!b.done)h+=oldRow(y,E.sumCoins(b.all)+' 元，'+(b.put.length?'還剩 '+E.sumCoins(b.c)+' 元沒分':'還沒分'),b.put.length?'剩下的不給':'那次不給',1); else if(s.weeks[i].noAllow&&i>=s.week-4)h+=oldRow(y,'不給','改回要給',0); }
  return h?'<div class="lab mt">前幾個星期</div><div class="moold">'+h+'</div><div class="hint">沒分的會留在小袋子裡，他先分最早的那一袋。</div>':''; }
function oldRow(y,t,b,n){ return '<div class="librow"><div class="grow"><b>'+md(y)+'</b>　'+t+'</div>'+btn('moskip',b,'mini',dA({n:n,v:y}))+'</div>'; }
function amtRow(){ return '<div class="moamt">'+btn('moamt','−','mini',dA({n:-5})+' aria-label="少 5 元"')+'<input type="number" inputmode="numeric" min="0" max="9999" id="mo-amt" aria-label="這次給多少元" value="'+(ED.amt==null?'':ED.amt)+'"><span>元</span>'+btn('moamt','＋','mini',dA({n:5})+' aria-label="多 5 元"')+'</div><div class="hint center">平常是 '+E.RULES.allowance+' 元。改了只算這一次，下次會回到 '+E.RULES.allowance+' 元。</div>'; }
function setAmt(v){ ED.amt=v; ED.dirty=true; var c=v==null||v>MAXAMT?null:E.coinsKeep(v,bagNow()); if(c)ED.c=c; }
function patch(){ var a=document.getElementById('mo-coins'), b=document.getElementById('mo-save'), g=document.querySelector('#main [data-a=mobegin]'); if(a)a.innerHTML=coinBlock(); if(b)b.innerHTML=saveRow(state()); a=document.getElementById('mo-cash'); if(a&&ED){ b=state(); a.innerHTML=cashLine(b,weekState(b,ED.ymd),ED.amt||0); } if(g){ g.classList.toggle('dis',!!giveBad()||D.saving); document.getElementById('mo-beginhint').textContent=beginHint(); } }

/* ---------- 2. 四個存錢筒檢查 ---------- */
function jarNow(s,j){ return s?j.b.reduce(function(a,b){ return a+E.jarTotal(s,b); },0):0; }
function diffTxt(s,j){ var v=F['mo-j-'+j.k]; if(!s||v==null||v==='')return ''; if(!/^\d{1,5}$/.test(v))return '要填整數'; var d=+v-jarNow(s,j); return d?(d>0?'多 '+d:'少 '+-d)+' 元':'一樣'; }
function jarCard(s){ var h=head(2,s?'四個存錢筒檢查':'四個存錢筒現在有多少',s?'打開筒數一數，填進右邊。':'開始前筒裡本來就有的錢；空的不用填。'), cu=s?E.custody(s):0;
  h+='<div class="mojars"><div class="mojar mjh"><span></span><span>'+(s?'頁面上':'')+'</span><span>'+(s?'我數到':'現在有')+'</span></div>'+JARS.map(function(j){ var id='mo-j-'+j.k, n=jarNow(s,j), t=j.k==='share'&&s?'家裡用的 '+s.buckets.home+'、給別人的 '+s.buckets.give:j.k==='invest'&&cu?'可以用的 '+s.buckets.invest+'、投資中的 '+cu:'';
    return '<div class="mojar"><span><b>'+j.n+'</b>'+(t?'<small>'+t+'</small>':'')+'</span><span class="mjn">'+(s?n+' 元':'')+'</span><span class="mji"><input type="number" inputmode="numeric" min="0" max="99999" id="'+id+'" aria-label="'+j.n+(s?'我數到幾元':'現在有幾元')+'" placeholder="'+(s?'':'0')+'" value="'+esc(F[id]||'')+'"><i id="'+id+'-d">'+esc(diffTxt(s,j))+'</i></span></div>'; }).join('')+'</div>';
  if(!s)return card(h);
  var kid=D.kid&&D.kid.state, on=kid&&kid.run===s.run&&D.kid.updatedAt;
  return card(h+btn('mocheck',D.saving?'存檔中…':'改成我數到的','opt pri wide mt'+(D.saving||!JARS.some(function(j){ return F['mo-j-'+j.k]; })?' dis':''))+'<div class="hint">'+(on?'頁面上的數字是孩子頁 '+esc(when(D.kid.updatedAt))+' 存的。':'孩子頁還沒存過，數字是從開始那天算的。')+'星期六先把錢給完再數，數的時候請他先不要動平板。只改你有填的筒，他的小帳本會留一筆「爸爸媽媽對帳」。分享筒多或少的，算在「家裡用的」。</div>'); }

/* ---------- 3. 其他 ---------- */
function moreHtml(s){ var R=E.RULES, w=s.week, cur=w>=1?E.weekStart(s,w):null, h='', old='', i, pay, c, pm;
  h+=card(head(3,'他的投資','')+'<div class="sums">'+sum('定存',s.dep.length+' 份')+sum('基金（一份 '+E.priceNow(s,'fund')+' 元）',s.fund.units+' 份')+sum('股票（一份 '+E.priceNow(s,'stock')+' 元）',s.stock.units+' 份')+sum('投資中的錢（留在投資筒裡）',E.custody(s)+' 元')+'</div><div class="hint">他賠錢的時候不責備、不加罰，陪他聊這次發生了什麼；賠錢是這個商品本來的樣子。</div>');
  for(i=w-1;i>=Math.max(1,w-4);i--){ pay=i>=2?s.weeks[i-1].payouts:[]; c=tot(pay,'toWant')+(s.weeks[i].noAllow?0:s.weeks[i].given!=null?s.weeks[i].given:R.allowance); old+=sum(md(E.addDays(cur,7*(i-w))),c+' 元'+(tot(pay,'lose')?'，拿出 '+tot(pay,'lose')+' 元':'')); }
  pm=E.parentMonths(s); if(old||pm.length)h+=card('<details class="prev"><summary>前幾次給了多少、每 '+R.monthWeeks+' 週多付多少</summary>'+(old?'<div class="lab mt">前幾個星期六該給的（給他的加賺的）</div><div class="sums">'+old+'</div>':'')+(pm.length?'<div class="lab">每 '+R.monthWeeks+' 週多付的真錢（目標 '+R.budgetMonth+' 元以內）</div><div class="sums">'+pm.slice(-6).map(function(m){ return sum(md(m.from)+' 起'+(m.full?'':'（進行中）'),m.extra+' 元',m.extra>R.budgetMonth?'red':''); }).join('')+'</div><div class="hint">賣出賺的與定存利息，減掉他賠掉的。負的表示少付。</div>':'')+'</details>');
  return h; }

/* ---------- 背景音樂：歌在大人的表 m1～m6 分頁，開關、大小聲、放在哪裡寫在 music ---------- */
var MU={at:0,busy:false,loaded:false,tracks:[],err:'',ask:null,f:null,pct:0}, PLACE=[['all','到處'],['room','房間和筒'],['market','市集'],['dep','貓頭鷹銀行'],['stock','狐狸玩具工坊'],['fund','兔子合作社']];
function muLoad(){ if(MU.busy)return; MU.busy=true; MU.at=Date.now(); MU.f=MU.f||ST.musicBox(ENV.googleFetch,D.ids.live); MU.f.tracks().then(function(t){ MU.tracks=t; MU.err=''; },function(e){ MU.err='讀不到歌單：'+MG.errText(e); }).then(function(){ MU.busy=false; MU.loaded=true; draw(); }); }
function musicHtml(){ if(!MU.at)muLoad(); var m=D.live.music||{}, w=m.where||{}, mx=6, full=MU.tracks.length>=mx, h='<div class="lab">孩子頁的背景音樂 · '+MU.tracks.length+'／'+mx+' 首</div>';
  if(!MU.loaded)return card(h+'<div class="hsub">讀取中…</div>');
  h+=MU.tracks.length?MU.tracks.map(function(t){ var on=w[t.id]||'all', ask=MU.ask===t.id; return '<div class="librow"><div class="grow">'+esc(t.orig||'音樂檔')+'<div class="hsub">'+(t.size/1048576).toFixed(1)+' MB</div></div>'+(MU.busy?'':ask?btn('mudel','刪掉','mini on',dA({v:t.id}))+btn('muask','不要','mini',dA({v:''})):btn('muask','刪除','mini',dA({v:t.id})))+'</div><div class="chips" style="padding:6px 0 10px">'+PLACE.map(function(p){ return btn('muwhere',p[1],'mini'+(on===p[0]?' on':''),dA({v:t.id,p:p[0]})); }).join('')+'</div>'; }).join(''):'<div class="hsub">還沒有歌，孩子頁沒有背景音樂。</div>';
  if(MU.err)h+='<div class="warnline">'+esc(MU.err)+'</div>';
  if(!MU.busy&&!D.saving&&(m.n||0)!==MU.tracks.length)h+='<div class="warnline">歌單改了，可是還沒通知孩子頁。'+btn('musync','再通知一次','opt wide mt')+'</div>';
  h+='<label class="opt wide filebtn mt'+(MU.busy||full?' dis':'')+'"><span id="mu-pct">'+(MU.busy?'上傳中… '+MU.pct+'%':full?'已滿 '+mx+' 首':'新增音樂檔')+'</span><input type="file" class="mufile" accept="audio/*,.mp3,.m4a,.ogg,.wav" multiple hidden'+(MU.busy||full?' disabled':'')+'></label>';
  if(MU.tracks.length)h+='<div class="g2 mt">'+btn('muset',m.off?'現在關著，按這裡打開':'關掉音樂','opt',dA({k:'off',n:m.off?0:1}))+btn('muset',m.quiet?'現在小聲，調回一般':'調小聲','opt'+(m.off?' dis':''),dA({k:'quiet',n:m.quiet?0:1}))+'</div>';
  return card(h+'<div class="hint">孩子頁開著時，大約 20 秒內會跟著改。每首 8 MB 以內。店沒有指定自己的歌，就放市集的歌。</div>'); }
function muNote(msg,fn){ var t=MU.tracks; return edit(function(L){ var m=L.music=L.music||{}, w=m.where||{}, k={}; if(fn)fn(m,w); t.forEach(function(x){ if(w[x.id])k[x.id]=w[x.id]; }); m.where=k; m.n=t.length; },msg); }
function rev(m){ m.rev=ST.newId(); }
A.musync=function(){ muNote('通知孩子頁了',rev); };
A.muask=function(el){ MU.ask=el.dataset.v||null; APP.render(); };
A.mudel=function(el){ if(MU.busy||D.saving)return; MU.busy=true; MU.ask=null; APP.render(); var id=el.dataset.v; MU.f.removeTrack(id).then(function(t){ MU.tracks=t; MU.busy=false; muNote('刪掉了',function(m,w){ delete w[id]; rev(m); }); },function(e){ MU.busy=false; MU.err='沒有刪掉：'+MG.errText(e); draw(true); }); };
A.muwhere=function(el){ var id=el.dataset.v, p=el.dataset.p; muNote('改好了',function(m,w){ w[id]=p; }); };
A.muset=function(el){ var k=el.dataset.k, on=el.dataset.n==='1'; muNote(k==='off'?(on?'音樂關掉了':'音樂打開了'):(on?'調小聲了':'調回一般'),function(m){ if(on)m[k]=true; else delete m[k]; }); };
document.addEventListener('change',function(e){ var t=e.target, fs, ok=0; if(!t||!t.classList||!t.classList.contains('mufile'))return; fs=[].slice.call(t.files||[]); if(!fs.length||MU.busy)return; if(APP.lockOn()){ toast('只看中，先按「解鎖」才能操作'); t.value=''; return; } if(D.saving){ toast('上一筆還在存，等一下再選'); t.value=''; return; }
  MU.busy=true; MU.err=''; MU.pct=0; APP.render(); (function next(){ if(!fs.length){ MU.busy=false; if(ok)muNote('加了 '+ok+' 首',rev); else draw(true); return; } var f=fs.shift(); MU.f.addTrack(f,function(p){ MU.pct=p; var x=document.getElementById('mu-pct'); if(x)x.textContent='上傳中… '+p+'%'; }).then(function(l){ MU.tracks=l; ok++; MU.pct=0; next(); },function(x){ MU.err='「'+(f.name||'')+'」沒有上傳：'+MG.errText(x); fs=[]; next(); }); })(); });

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
A.mopickw=function(el){ PICK=el.dataset.v; D.more=false; APP.render(); };
A.momore=function(){ D.more=true; APP.render(); };
A.monomore=function(){ D.more=false; delete EDS[PICK]; ED=null; APP.render(); };
A.mosame=function(el){ var y=el.dataset.v, s=state(), b=s&&E.bagOf(s,E.dayDiff(s.startYmd,y)/7+1); if(!b)return; edit(function(L){ L.weeks[y]={c:E.cloneCoins(b.all),by:ENV.email||'',at:new Date().toISOString()}; },'改好了'); };
/** 存之前拿最新的孩子存檔看：那一次他是不是已經分完了 */
function doneCheck(y,c){ return function(L,kid){ var s=state(L,kid), b; if(!s)return '另一支手機按了「全部重來」，請重新整理'; b=E.bagOf(s,E.dayDiff(s.startYmd,y)/7+1); if(b&&b.done&&(!c||E.bagFits(b,c)==='done'))return '他剛剛已經分完 '+E.sumCoins(b.all)+' 元了，這次沒有改'; return ''; }; }
A.moamt=function(el){ if(!ED)return; setAmt(Math.max(0,Math.min(MAXAMT,(ED.amt||0)+ +el.dataset.n))); APP.render(); };
A.mocoin=function(el){ var k=el.dataset.k; if(!ED)return; ED.c[k]=Math.max(0,Math.min(999,ED.c[k]+ +el.dataset.n)); ED.dirty=true; patch(); };
A.mofit=function(){ if(!ED)return; var c=ED.amt>MAXAMT?null:E.coinsKeep(ED.amt||0,bagNow()); if(!c){ toast('先填要給多少元（'+3*E.RULES.minEach+' 到 '+MAXAMT+' 元）',null,'bad'); return; } ED.c=c; ED.dirty=true; patch(); };
A.mosave=function(){ if(!ED||giveBad()||D.saving)return; var y=ED.ymd, c=E.cloneCoins(ED.c), was=ED; edit(function(L){ L.weeks[y]={c:c,by:ENV.email||'',at:new Date().toISOString()}; },'存好了，'+md(y)+' 給 '+E.sumCoins(c)+' 元',doneCheck(y,c),false,function(L){ var x=(L.weeks||{})[y], n=x&&x.skip?0:x&&x.c?E.sumCoins(x.c):null; return n!=null&&n!==E.sumCoins(c)?'另一支手機把 '+md(y)+' 改成'+(n?' '+n+' 元':'不給')+'了，現在照那邊的':''; }).then(function(ok){ if(!ok)return; if(EDS[y]===was){ delete EDS[y]; ED=null; } D.more=false; draw(true); }); };
A.moskip=function(el){ var y=el.dataset.v||PICK, on=el.dataset.n==='1'; if(!y)return; delete EDS[y]; ED=null; edit(function(L){ var o=L.weeks[y]||{}, n={by:ENV.email||'',at:new Date().toISOString()}; if(o.c)n.c=o.c; if(on){ n.skip=true; L.weeks[y]=n; } else if(o.c)L.weeks[y]=n; else delete L.weeks[y]; },on?md(y)+(el.dataset.v?' 沒分的不給了':' 不給'):md(y)+' 改回要給',on?doneCheck(y,null):null); };
A.mobegin=function(){ if(!SET||!ED||giveBad()||D.saving)return; var v={}, bad=false, st=SET.start, c=E.cloneCoins(ED.c); JARS.forEach(function(j){ v[j.k]=num('mo-j-'+j.k)||0; if(isNaN(num('mo-j-'+j.k)))bad=true; }); if(bad){ toast('筒裡的金額要填 0 到 99999 的整數',null,'bad'); return; }
  var rid=ST.newId(), seed=E.randomSeed(); edit(function(L){ L.run={id:rid,seed:seed,startYmd:st,by:ENV.email||'',at:new Date().toISOString(),need:v.need,home:v.share,give:0,invest:v.invest,want:v.want}; L.weeks={}; L.weeks[st]={c:c,by:ENV.email||'',at:new Date().toISOString()}; L.adjusts=[]; },'開始了，孩子頁會自己打開',function(L){ return L.run&&L.run.id?'另一支手機已經按過開始，照那邊的':''; },true).then(function(ok){ if(ok){ F={}; EDS={}; ED=null; PICK=''; } else D.at=0; draw(true); }); };
A.mocheck=function(){ var s=state(), L=[], bad=false, at=new Date().toISOString(), id=ST.newId(); if(!s||D.saving)return;
  JARS.forEach(function(j){ var v=num('mo-j-'+j.k), g; if(v==null)return; if(isNaN(v)){ bad=true; return; } if(j.k!=='share'){ L.push({b:j.b[0],to:v}); return; } g=Math.min(E.jarTotal(s,'give'),v); L.push({b:'home',to:v-g},{b:'give',to:g}); });   // 分享筒是一個筒：差額算在家裡用的，不夠才動給別人的
  if(bad){ toast('金額要填 0 到 99999 的整數',null,'bad'); return; } if(!L.length)return; if(num('mo-j-invest')!=null&&num('mo-j-invest')<E.custody(s)){ toast('投資中的有 '+E.custody(s)+' 元，投資筒至少要有這麼多',null,'bad'); return; }
  edit(function(o){ o.adjusts=o.adjusts.filter(function(x){ return String(x.id).indexOf(id)!==0; }).concat(L.map(function(x){ return {id:id+x.b,bucket:x.b,to:x.to,day:today(),by:ENV.email||'',at:at}; })); },'改好了，孩子頁下次更新就會跟著改').then(function(ok){ if(ok){ F={}; draw(true); } }); };
A.moreset=function(){ var w=document.getElementById('mo-word'); if(!w||w.value.trim()!=='重來'){ toast('要輸入「重來」才會清掉',null,'bad'); return; } F={}; APP.closeSheet(); SET=null; ED=null; EDS={}; D.force=true; PICK=''; edit(function(L){ L.run=null; L.weeks={}; L.adjusts=[]; },'已經清掉，可以重新設定',null,true); };
['muask','mudel','muwhere','muset','mocoin','moamt','mofit','mosave','mosame','musync','moskip','mocheck','moreset','mobegin','mostart'].forEach(function(a){ APP.LOCKED[a]=1; });
window.MG_MONEY={html:html, _:{D:D,state:function(){ return state(); }}};
if(V.tab==='money')APP.render();
})();
