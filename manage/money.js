/* 星星管理室「錢」分頁（v13.8.0 起）：投資模擬的大人這一邊（孩子那一邊是 ../money/，平板上用孩子帳號開）。
   大人在這裡：按開始（開始的星期六、四個筒現有幾元）、填每週給哪幾顆硬幣、按「這週不給」、看星期六要給多少現金、對帳。
   資料：投資模擬自己的設定表（規則數字）與兩個雲端檔——money-live.json 只有這裡寫、money-kid.json 只有孩子頁寫（../money/store.js）。
   第一次按到這個分頁才載入規則引擎與讀檔；出錯只影響這個分頁，不影響星星的紀錄。 */
(function(){
'use strict';
var MG=window.MG, APP=window.MG_APP, ENV=window.MANAGE_ENV||{};
if(!MG||!APP)return;
var esc=MG.esc, md=MG.md, btn=APP.btn, dA=APP.dA, toast=APP.toast, V=APP.V, A=APP.A, E=null, ST=null;
var D={at:0,busy:false,err:'',need:false,ids:null,book:'',live:null,kid:null,saving:false}, ED=null, SET=null;
var K=[50,10,5,1], BN={need:'需要筒',home:'分享筒・家裡用的',give:'分享筒・給別人的',invest:'投資筒',want:'想要筒'}, PN={dep:'定存',fund:'基金',stock:'股票'};
var EVERY=60000;
function today(){ return MG.M?MG.M.today:E.toYmd(new Date()); }
function loadEngine(){ if(window.Engine)return Promise.resolve(); return new Promise(function(res,rej){ var s=document.createElement('script'); s.src='../money/engine.js?v=1.3.0'; s.onload=res; s.onerror=function(){ rej(new Error('載入 ../money/engine.js 失敗')); }; document.body.appendChild(s); }); }
function load(){ if(D.busy)return; D.busy=true; D.err='';
  Promise.all([import('../money/store.js?v=1.3.0'),loadEngine()]).then(function(r){ ST=r[0]; E=window.Engine; return D.ids?null:ST.loadMoney(E).then(function(m){ D.ids=m.ids; D.book=m.rulebook; }); })
  .then(function(){ return Promise.all([ST.readJson(ENV.googleFetch,D.ids.live),ST.readJson(ENV.googleFetch,D.ids.kid)]); })
  .then(function(r){ D.live=r[0]; D.kid=r[1]; D.need=false; },function(e){ if(e&&(e.status===404||e.status===403)&&D.ids)D.need=true; else D.err=e&&e.message?e.message:String(e); console.error('錢分頁',e); })
  .then(function(){ D.busy=false; D.at=Date.now(); draw(); }); }
/* 正在打字時不重畫，免得把字蓋掉 */
function draw(){ var a=document.activeElement, m=document.getElementById('main'); if(V.tab!=='money')return; if(a&&m&&m.contains(a)&&a.tagName==='INPUT')return; APP.render(); }
setInterval(function(){ if(V.tab==='money'&&document.visibilityState==='visible'&&D.at&&!D.saving&&Date.now()-D.at>EVERY)load(); },15000);
/** 寫之前先讀最新的檔，只改要改的那一格，兩支手機不會互相蓋掉 */
function edit(fn,msg){ if(D.saving){ toast('上一筆還在存，等一下再按'); return; } D.saving=true; draw();
  ST.readJson(ENV.googleFetch,D.ids.live).then(function(o){ o=o||{}; o.v=1; o.weeks=o.weeks||{}; o.adjusts=o.adjusts||[]; fn(o); o.updatedAt=new Date().toISOString(); return ST.writeJson(ENV.googleFetch,D.ids.live,o).then(function(){ D.live=o; if(msg)toast(msg); }); })
  .catch(function(e){ console.error(e); toast('沒有存進去：'+MG.errText(e)+'，再按一次',null,'bad'); }).then(function(){ D.saving=false; draw(); }); }
/** 孩子頁最後存的狀態，補到今天、套上大人剛改的（只在這裡算來看，不寫） */
function state(){ var L=D.live, s=D.kid&&D.kid.state; if(!L||!L.run||!L.run.id)return null;
  s=s&&s.run===L.run.id&&E.checkState(s)?JSON.parse(JSON.stringify(s)):E.fromRun(L.run); E.applyLive(s,L,today()); return s; }
function yuan(n){ return '<b>'+n+'</b> 元'; }
function coinsTxt(c){ return K.filter(function(k){ return c[k]; }).map(function(k){ return k+' 元 × '+c[k]; }).join('、')||'沒有'; }
function sum(l,r,cls){ return '<div class="sum"><span>'+l+'</span><b class="'+(cls||'')+'">'+r+'</b></div>'; }

/* ---------- 畫面 ---------- */
function html(){
  if(!D.at&&!D.busy)load();
  if(D.need)return card('<div class="hname">先選一次檔</div><div class="hsub">每個帳號第一次用都要選：在跳出的視窗把 money 開頭的檔全部勾起來，再按「選取」。看不到檔案，表示還沒分享給這個帳號。</div><div class="g2 mt">'+btn('mopick','選檔','opt pri')+btn('moreload','再試一次','opt')+'</div>');
  if(D.err)return card('<div class="hname">讀不到投資模擬的資料</div><div class="warnline">'+esc(D.err)+'</div>'+btn('moreload','再試一次','opt wide'));
  if(!D.live)return card('<div class="hsub">讀取中…</div>');
  var s=state(), h='';
  if(D.book!==ST.RULEBOOK)h+='<div class="warnline">設定表的規則書版次是 '+esc(D.book||'沒填')+'，這版程式照 '+ST.RULEBOOK+' 做的。規則書改過的話，請確認數字與頁面都跟上。</div>';
  return h+(s?mainHtml(s):setupHtml())+musicHtml()+(s?'<div class="right">'+btn('sheet','全部重來','link sm',dA({s:'moreset'}))+'</div>':''); }
function card(x,cls){ return '<div class="card '+(cls||'')+'">'+x+'</div>'; }
/* 打過的數字先記在 F，抽屜重畫時不會不見 */
var F={};
document.addEventListener('click',function(e){ var b=e.target&&e.target.closest&&e.target.closest('[data-s=moadj],[data-s=mobegin]'); if(b)F={}; },true);   // 重新打開抽屜就從現在的數字開始，不留上次沒存的
document.addEventListener('input',function(e){ var t=e.target; if(t&&/^mo-/.test(t.id||''))F[t.id]=t.value; });
function numIn(id,v){ return '<input type="number" inputmode="numeric" min="0" max="99999" id="'+id+'" value="'+esc(String(F[id]!=null?F[id]:v))+'">'; }
function setupHtml(){ var sat=E.nextSaturday(today()), i, o=''; SET=SET||{start:sat};
  for(i=0;i<4;i++){ var d=E.addDays(sat,i*7); o+=btn('mostart',md(d),'opt'+(SET.start===d?' on':''),dA({v:d})); }
  return card('<div class="hname">還沒開始</div><div class="hsub">選第一個星期六。那天起孩子頁每週六自己出結果。</div><div class="g4 mt">'+o+'</div>'+btn('sheet','從 '+md(SET.start)+' 開始','opt pri wide mt',dA({s:'mobegin'}))); }
function weekState(s,ymd){ var x=(D.live.weeks||{})[ymd], w=E.dayDiff(s.startYmd,ymd)/7+1, g=E.coinsFor(s,D.live.weeks,w); return {ymd:ymd,w:w,own:x||null,g:g}; }
function coinCard(s,ymd,name){ var W=weekState(s,ymd), bag=E.bagOf(s,W.w), used=bag?bag.put.length:0, on=ED&&ED.ymd===ymd, h='<div class="irow"><div class="grow"><div class="lab">'+name+'（'+md(ymd)+' 起）</div><div class="hname">'+(W.g.skip?'這週不給':coinsTxt(W.g.c))+'</div><div class="hsub">'+(W.own?(W.g.skip?'孩子頁只會寫「這個星期沒有新的零用錢」':'你填的'):W.g.from?'還沒填，沿用 '+md(E.weekStart(s,W.g.from))+' 那一組':'還沒填，用設定表的預設')+(used?'・他已經丟了 '+used+' 顆':'')+'</div></div></div>';
  if(bag&&bag.clash)h+='<div class="warnline">他已經丟進筒的硬幣跟你改的不合，孩子頁會請他先拿回來；拿回來之後才會換。</div>';
  if(!on)return card(h+'<div class="g2 mt">'+btn('moedit','改硬幣','opt',dA({v:ymd}))+(W.g.skip?btn('moskip','改回要給','opt',dA({v:ymd,n:0})):btn('moskip','這週不給','opt',dA({v:ymd,n:1})))+'</div>');
  var t=E.sumCoins(ED.c), p=E.coinsProblem(ED.c), a=E.RULES.allowance;
  h+='<div class="mocoins">'+K.map(function(k){ return '<div class="mocoin"><span>'+k+' 元</span>'+btn('mocoin','−','mini',dA({k:k,n:-1}))+'<b>'+ED.c[k]+'</b>'+btn('mocoin','＋','mini',dA({k:k,n:1}))+'</div>'; }).join('')+'</div>'
    +'<div class="'+(p?'warnline':'hint')+'">'+(p==='sum'?'現在 '+t+' 元，要剛好 '+a+' 元。':p==='split'?'這一組分不出「三個筒各至少 '+E.RULES.minEach+' 元」，要換零錢才能存。':'合計 '+t+' 元，可以存。')+'</div>'
    +'<div class="g2 mt">'+btn('moedit','先不改','opt',dA({v:''}))+btn('mosave','存','opt pri'+(p||D.saving?' dis':''))+'</div>';
  return card(h,'accl'); }
function payLines(L){ return L.map(function(x){ return sum((x.kind==='dep'?'定存到期 '+x.units+' 份':'賣'+PN[x.prod]+' '+x.units+' 份'),x.toWant?'放 '+x.toWant+' 元進想要筒':x.lose?'從投資筒拿出 '+x.lose+' 元':'不用動'); }).join(''); }
function tot(L,k){ return L.reduce(function(a,x){ return a+x[k]; },0); }
function mainHtml(s){ var R=E.RULES, t=today(), h='', w=s.week, cur=w>=1?E.weekStart(s,w):null, next=w>=1?E.addDays(cur,7):s.startYmd, pay, cash, wk, nc, kid=D.kid&&D.kid.state;
  if(w>=1){ pay=w>=2?s.weeks[w-1].payouts:[]; wk=weekState(s,cur); cash=tot(pay,'toWant')+(wk.g.skip?0:R.allowance);
    h+=card('<div class="lab">'+md(cur)+' 星期六要給他的現金</div><div class="wbig">'+cash+' <small>元</small></div><div class="sums">'+sum('零用錢',wk.g.skip?'這週不給':R.allowance+' 元')+payLines(pay)+'</div>'+(tot(pay,'lose')?'<div class="warnline">他賣掉的賠了，從投資筒拿出 '+tot(pay,'lose')+' 元給你。</div>':'')+(pay.length?'<div class="hint">'+(tot(pay,'lose')?'其他的錢留在投資筒裡，不用動。':'本金一直在投資筒裡，不用動。')+'</div>':'')); }
  else h+=card('<div class="hname">'+md(s.startYmd)+' 開始</div><div class="hsub">在那之前孩子頁看得到四個筒，還不能丟硬幣。</div>');
  if(w>=2){ var old='', i, c; for(i=w-1;i>=Math.max(1,w-4);i--){ pay=i>=2?s.weeks[i-1].payouts:[]; c=tot(pay,'toWant')+(s.weeks[i].noAllow?0:s.weeks[i].given!=null?s.weeks[i].given:R.allowance); old+=sum(md(E.addDays(cur,7*(i-w))),c+' 元'+(tot(pay,'lose')?'，拿出 '+tot(pay,'lose')+' 元':'')); }
    h+=card('<div class="lab">前幾個星期六該給的（零用錢加賺的）</div><div class="sums">'+old+'</div>'); }
  if(w>=1)h+=coinCard(s,cur,'這個星期的硬幣'); h+=coinCard(s,next,w>=1?'下個星期六的硬幣':'第一個星期六的硬幣');
  var b=s.buckets; h+=card('<div class="lab">四個筒'+(kid&&kid.run===s.run&&D.kid.updatedAt?'（孩子頁 '+esc(when(D.kid.updatedAt))+' 存的）':'（孩子頁還沒開過）')+'</div><div class="sums">'+E.BUCKETS.map(function(k){ return sum(BN[k]+(k==='invest'&&E.custody(s)?'（可以用 '+b.invest+'、投資中 '+E.custody(s)+'）':''),E.jarTotal(s,k)+' 元'); }).join('')+'</div>'+btn('sheet','對帳（改成實際數到的）','opt wide',dA({s:'moadj'})));
  nc=E.nextCash(s); h+=card('<div class="lab">投資</div><div class="sums">'+sum('定存',s.dep.length+' 份')+sum('基金（一份 '+E.priceNow(s,'fund')+' 元）',s.fund.units+' 份')+sum('股票（一份 '+E.priceNow(s,'stock')+' 元）',s.stock.units+' 份')+sum('投資中的錢（留在投資筒裡）',E.custody(s)+' 元')+'</div>'
    +(nc.list.length?'<div class="lab mt">'+md(next)+' 預計（零用錢以外）</div><div class="sums">'+payLines(nc.list)+'</div>':''));
  var pm=E.parentMonths(s); if(pm.length)h+=card('<div class="lab">每 '+R.monthWeeks+' 週多付的真錢（目標 '+R.budgetMonth+' 元以內）</div><div class="sums">'+pm.slice(-6).map(function(m){ return sum(md(m.from)+' 起'+(m.full?'':'（進行中）'),m.extra+' 元',m.extra>R.budgetMonth?'red':''); }).join('')+'</div><div class="hint">賣出賺的與定存利息，減掉他賠掉的。負的表示少付。</div>');
  h+=card('<div class="lab">他賠錢的時候</div><div class="hsub">不責備、不加罰，陪他聊這次發生了什麼；賠錢是這個商品本來的樣子。</div>');
  return h; }
function when(iso){ var d=new Date(iso); return isNaN(d)?'':(d.getMonth()+1)+'/'+d.getDate()+' '+('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2); }

/* ---------- 背景音樂：歌放在四個雲端格子（../star/music-file.js），開關、大小聲、放在哪裡寫在 money-live.json 的 music ---------- */
var MU={at:0,busy:false,loaded:false,need:false,tracks:[],err:'',ask:null,f:null}, PLACE=[['all','到處'],['room','房間和筒'],['market','市集和店']];
function muLoad(){ if(MU.busy||!D.ids.music.length)return; MU.busy=true; MU.at=Date.now(); MU.f=MU.f||ST.musicFile(ENV.googleFetch,D.ids); MU.f.tracks().then(function(t){ MU.tracks=t; MU.need=false; MU.err=''; },function(e){ if(e&&e.code==='file_not_granted')MU.need=true; else MU.err='讀不到歌單：'+MG.errText(e); }).then(function(){ MU.busy=false; MU.loaded=true; draw(); }); }
function musicHtml(){ if(!D.ids.music.length)return ''; if(!MU.at)muLoad(); var m=D.live.music||{}, w=m.where||{}, mx=D.ids.music.length, full=MU.tracks.length>=mx, h='<div class="lab">孩子頁的背景音樂 · '+MU.tracks.length+'／'+mx+' 首</div>';
  if(!MU.loaded)return card(h+'<div class="hsub">讀取中…</div>');
  if(MU.need)return card(h+'<div class="hsub">這個帳號還沒選過音樂的檔，選一次就能上傳。</div>'+btn('mopick','選檔','opt wide mt'));
  h+=MU.tracks.length?MU.tracks.map(function(t){ var on=w[t.id]||'all', ask=MU.ask===t.id; return '<div class="librow"><div class="grow">'+esc(t.orig||'音樂檔')+'<div class="hsub">'+(t.size/1048576).toFixed(1)+' MB</div></div>'+(MU.busy?'':ask?btn('mudel','刪掉','mini on',dA({v:t.id}))+btn('muask','不要','mini',dA({v:''})):btn('muask','刪除','mini',dA({v:t.id})))+'</div><div class="chips" style="padding:6px 0 10px">'+PLACE.map(function(p){ return btn('muwhere',p[1],'mini'+(on===p[0]?' on':''),dA({v:t.id,p:p[0]})); }).join('')+'</div>'; }).join(''):'<div class="hsub">還沒有歌，孩子頁沒有背景音樂。</div>';
  if(MU.err)h+='<div class="warnline">'+esc(MU.err)+'</div>';
  h+='<label class="opt wide filebtn mt'+(MU.busy||full?' dis':'')+'">'+(MU.busy?'上傳中…':full?'已滿 '+mx+' 首':'新增音樂檔')+'<input type="file" class="mufile" accept="audio/*,.mp3,.m4a,.ogg,.wav" multiple hidden'+(MU.busy||full?' disabled':'')+'></label>';
  if(MU.tracks.length)h+='<div class="g2 mt">'+btn('muset',m.off?'現在關著，按這裡打開':'關掉音樂','opt',dA({k:'off',n:m.off?0:1}))+btn('muset',m.quiet?'現在小聲，調回一般':'調小聲','opt'+(m.off?' dis':''),dA({k:'quiet',n:m.quiet?0:1}))+'</div>';
  return card(h+'<div class="hint">孩子頁開著時，大約 20 秒內會跟著改。每首最多 30 MB。</div>'); }
function muNote(msg,fn){ var t=MU.tracks; edit(function(L){ var m=L.music=L.music||{}, w=m.where||{}, k={}; if(fn)fn(m,w); t.forEach(function(x){ if(w[x.id])k[x.id]=w[x.id]; }); m.where=k; m.n=t.length; },msg); }
function rev(m){ m.rev=ST.newId(); }
A.muask=function(el){ MU.ask=el.dataset.v||null; APP.render(); };
A.mudel=function(el){ if(MU.busy||D.saving)return; MU.busy=true; MU.ask=null; APP.render(); var id=el.dataset.v; MU.f.removeTrack(id).then(function(t){ MU.tracks=t; MU.busy=false; muNote('刪掉了',function(m,w){ delete w[id]; rev(m); }); },function(e){ MU.busy=false; MU.err='沒有刪掉：'+MG.errText(e); draw(); }); };
A.muwhere=function(el){ var id=el.dataset.v, p=el.dataset.p; muNote('改好了',function(m,w){ w[id]=p; }); };
A.muset=function(el){ var k=el.dataset.k, on=el.dataset.n==='1'; muNote(k==='off'?(on?'音樂關掉了':'音樂打開了'):(on?'調小聲了':'調回一般'),function(m){ if(on)m[k]=true; else delete m[k]; }); };
document.addEventListener('change',function(e){ var t=e.target, fs, ok=0; if(!t||!t.classList||!t.classList.contains('mufile'))return; fs=[].slice.call(t.files||[]); if(!fs.length||MU.busy)return; if(D.saving){ toast('上一筆還在存，等一下再選'); t.value=''; return; }
  MU.busy=true; MU.err=''; APP.render(); (function next(){ if(!fs.length){ MU.busy=false; if(ok)muNote('加了 '+ok+' 首',rev); else draw(); return; } var f=fs.shift(); MU.f.addTrack(f).then(function(l){ MU.tracks=l; ok++; next(); },function(x){ MU.err='「'+(f.name||'')+'」沒有上傳：'+MG.errText(x); fs=[]; next(); }); })(); });

/* ---------- 抽屜 ---------- */
function beginSheet(){ if(!SET||!E)return ''; return APP.H3('從 '+md(SET.start)+' 開始')+'<div class="meta">四個存錢筒現在各有多少元，數一數再填；空的就 0。</div><div class="mogrid">'+E.BUCKETS.map(function(b){ return '<label>'+BN[b]+numIn('mo-i-'+b,0)+'</label>'; }).join('')+'</div><div class="hint">開始後要換日期，只能「全部重來」。</div><div class="g2 mt">'+btn('close','先不要','opt')+btn('mobegin','開始','opt pri')+'</div>'; }
function adjSheet(){ var s=state(); if(!s)return ''; return APP.H3('對帳')+'<div class="meta">把頁面的數字改成實際數到的。星期六先把這個星期的錢給完再數。投資筒連投資中的一起數。從開始數到按「存」，請他先不要動平板。會在孩子的小帳本留一筆「爸爸媽媽對帳」。</div><div class="mogrid">'+E.BUCKETS.map(function(b){ return '<label>'+BN[b]+numIn('mo-a-'+b,E.jarTotal(s,b))+'</label>'; }).join('')+'</div>'+btn('moadj','存','opt pri wide mt'); }
function resetSheet(){ return APP.H3('全部重來')+'<div class="warnline">四個筒、買賣、目標、記帳全部清掉，不能復原。</div><label class="hsub">要重來就輸入「重來」<input type="text" id="mo-word" autocomplete="off"></label>'+btn('moreset','清掉全部紀錄','opt danger wide mt'); }
Object.assign(APP.SHEETS,{mobegin:beginSheet,moadj:adjSheet,moreset:resetSheet});

/* ---------- 動作 ---------- */
function val(id){ var el=document.getElementById(id), v=el?String(el.value).trim():''; return /^\d{1,5}$/.test(v)?+v:null; }
A.moreload=function(){ D.at=0; D.need=false; D.err=''; load(); APP.render(); };
A.mopick=function(){ ENV.pick([D.ids.live,D.ids.kid].concat(D.ids.music),'選取投資模擬的檔（全部勾起來）').then(function(r){ if(!r){ toast('設定表還沒有選檔用的金鑰',null,'bad'); return; } if(r.action==='picked'){ MU.at=0; A.moreload(); } },function(e){ toast('選檔沒有完成：'+(e&&e.message||e),null,'bad'); }); };
A.mostart=function(el){ SET={start:el.dataset.v}; APP.render(); };
A.mobegin=function(){ var o={start:SET.start,init:{}}; E.BUCKETS.forEach(function(b){ o.init[b]=val('mo-i-'+b); }); if(E.BUCKETS.some(function(b){ return o.init[b]==null; })){ toast('金額要填 0 到 99999 的整數',null,'bad'); return; } F={}; APP.closeSheet(); edit(function(L){ if(L.run&&L.run.id)return; L.run=Object.assign({id:ST.newId(),seed:E.randomSeed(),startYmd:o.start,by:ENV.email||'',at:new Date().toISOString()},o.init); L.adjusts=[]; },'開始了，孩子頁打開就看得到'); };
A.moedit=function(el){ var y=el.dataset.v, s; if(!y){ ED=null; APP.render(); return; } s=state(); ED={ymd:y,c:E.cloneCoins(weekState(s,y).g.skip?E.coinsFor(s,D.live.weeks,Math.max(1,weekState(s,y).w-1)).c:weekState(s,y).g.c)}; if(!E.sumCoins(ED.c))ED.c=E.cloneCoins(E.DEF_COINS); APP.render(); };
A.mocoin=function(el){ var k=el.dataset.k; if(!ED)return; ED.c[k]=Math.max(0,Math.min(99,ED.c[k]+ +el.dataset.n)); APP.render(); };
A.mosave=function(){ if(!ED||E.coinsProblem(ED.c))return; var y=ED.ymd, c=E.cloneCoins(ED.c); ED=null; edit(function(L){ L.weeks[y]={c:c,by:ENV.email||'',at:new Date().toISOString()}; },'存好了'); };
A.moskip=function(el){ var y=el.dataset.v, on=el.dataset.n==='1'; ED=null; edit(function(L){ var o=L.weeks[y]||{}, n={by:ENV.email||'',at:new Date().toISOString()}; if(o.c)n.c=o.c; if(on){ n.skip=true; L.weeks[y]=n; } else if(o.c)L.weeks[y]=n; else delete L.weeks[y]; },on?'這週不給，他的小袋子是空的':'改回要給'); };
A.moadj=function(){ var s=state(), L=[], bad=false; E.BUCKETS.forEach(function(b){ var v=val('mo-a-'+b); if(v==null)bad=true; else if(v!==E.jarTotal(s,b)||F['mo-a-'+b]!=null)L.push({id:ST.newId()+b,bucket:b,to:v,day:today(),by:ENV.email||'',at:new Date().toISOString()}); });
  if(bad){ toast('金額要填 0 到 99999 的整數',null,'bad'); return; } if(val('mo-a-invest')<E.custody(s)){ toast('投資中的有 '+E.custody(s)+' 元，投資筒至少要有這麼多',null,'bad'); return; } F={}; APP.closeSheet(); if(!L.length){ toast('數字都一樣，沒有要改的'); return; } edit(function(o){ o.adjusts=o.adjusts.concat(L); },'對好了，孩子頁下次更新就會改'); };
A.moreset=function(){ var w=document.getElementById('mo-word'); if(!w||w.value.trim()!=='重來'){ toast('要輸入「重來」才會清掉',null,'bad'); return; } F={}; APP.closeSheet(); SET=null; ED=null; edit(function(L){ L.run=null; L.weeks={}; L.adjusts=[]; },'已經清掉，可以重新設定'); };
['muask','mudel','muwhere','muset','moedit','mocoin','mosave','moskip','moadj','moreset','mobegin','mostart'].forEach(function(a){ APP.LOCKED[a]=1; });
window.MG_MONEY={html:html, _:{D:D,state:function(){ return state(); }}};
if(V.tab==='money')APP.render();
})();
