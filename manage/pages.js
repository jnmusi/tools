/* 成長管理室「設定」分頁裡的三頁（v14.0.0）：背景音樂 music、獎勵 lib、步驟時間 times（v14.2.0）、問題回報 tickets。入口與外框在 ./app.js 的 cfgHtml；新聞那一頁在 ./news.js。
   背景音樂：駕駛艙三個主題各一首（../star/music-file.js placed／setPlace）。沒上傳就放內建的原創曲（../cockpit/a/music/<地方>.mp3）；
            「改放歌單」寫 live.json bgm[地方]='list'，換歌時 bgm.rev 換一個值，平板看到就重讀，不用重新登入。下面收著原本的歌單與駕駛艙音效。
            v14.0.1：最上面切「星星駕駛艙／小小理財家」，孩子理財頁的音樂（./money.js musicPart）整頁攤開，不再收在最下面；理財儲蓄那一頁不放音樂。
            v14.2.0：每個有設計時音樂的步驟（steps music）多一張「某步驟時的音樂」卡，存放方式跟主題曲一樣（格子的 place＝'s|M或N|步驟'）；沒上傳就照原本的。
   步驟時間：長期的參考分鐘與平日離家、聽故事、熄燈三個時刻（live.json plan，./core.js setPlan），從下一個還沒開始的格起算；抽屜在 ./app.js（planmin、when）。
   獎勵：上架、編輯（名稱、內容、層級、誰陪、圖示、注音、螢幕類）、新增、刪除。價格跟著層級走，設定表才能改，這裡只顯示。
   問題回報：工單清單、進度與處理結果、補充、還沒好（退回）、一次回報好幾件、附截圖（資料在 ./ticket.js）。
   表單都在抽屜裡，內容即時記在 V（V.lf、V.rep、V.tn），畫面在背景重畫不會洗掉打到一半的字。 */
(function(){
'use strict';
var MG=window.MG, APP=window.MG_APP, ENV=window.MANAGE_ENV||{}, TK=window.MG_TICKET;
if(!MG||!APP)return;
var ST=MG.ST, RUN=MG.RUN, V=APP.V, A=APP.A, esc=MG.esc, md=MG.md, btn=APP.btn, dA=APP.dA, H3=APP.H3, toast=APP.toast, STAR='★';
var AUDIO='audio/*,.mp3,.m4a,.ogg,.wav';
function resheet(){ if(V.sheet)V.sheet.sig=''; APP.renderSheet(); }
function warn(t){ return t?'<div class="warnline">'+esc(t)+'</div>':''; }
function fold(k,t,r,body){ var on=!!V.open[k]; return '<div class="card fold"><button type="button" class="row" data-a="toggle"'+dA({v:k})+' aria-expanded="'+on+'">'+t+'<span class="rv">'+(r||'')+(on?' ▾':' ›')+'</span></button>'+(on?'<div class="foldin">'+body()+'</div>':'')+'</div>'; }

/* ---------- 背景音樂 ---------- */
var PLC=(ENV.places||[]).slice(), BG={at:0,up:{},loaded:false,busy:'',err:'',ask:''}, PV={el:null,k:'',load:'',url:''}, G=APP.MUS, SX=APP.SX;
function mf(){ return window.MUSICFILE; }
function canPlace(){ var F=mf(); return !!(F&&F.placed); }
function bgLoad(){ BG.at=Date.now(); BG.rev=String(bgm().rev||''); if(!canPlace()){ BG.loaded=true; return; } mf().placed().then(function(o){ BG.up=o||{}; if(BG.bad)BG.err=''; BG.bad=false; },function(e){ BG.bad=true; BG.err='讀不到上傳的歌：'+MG.errText(e); }).then(function(){ BG.loaded=true; APP.render(); }); }
function bgm(){ return RUN.bgm&&typeof RUN.bgm==='object'?RUN.bgm:{}; }
function setBgm(fn){ var o=Object.assign({},bgm()); fn(o); MG.setRun('bgm',o); }
function weekPlace(n){ return ENV.placeOf?ENV.placeOf(MG.addDays(MG.nowTP().date,7*n)):''; }
/* v14.2.0 今天有設計時音樂的步驟：[place 鍵, 步驟名稱]；安靜模式的步驟平板本來就不放，不列 */
function stepSongs(){ var out=[], d=MG.nowTP().date; ['M','N'].forEach(function(sl){ MG.E.stepsOn(ST,sl,d).forEach(function(o){ if(o.music&&!o.quiet&&o.days!=='off'&&(o.kind==='timed'||o.kind==='untimed'))out.push(['s|'+sl+'|'+o.k,o.k,sl]); }); }); return out; }
function isStep(k){ return k.indexOf('s|')===0; }
function placeName(k){ if(isStep(k))return k.split('|')[2]+'時的音樂'; var p=PLC.filter(function(x){ return x[0]===k; })[0]; return p?p[1]:k; }
function stopPv(){ if(PV.el){ PV.el.pause(); PV.el.removeAttribute('src'); } if(PV.url){ URL.revokeObjectURL(PV.url); PV.url=''; } PV.k=''; PV.load=''; }
function play(k){ if(PV.k===k||PV.load===k){ stopPv(); APP.render(); return; } stopPv(); PV.load=k; APP.render(); if(!PV.el){ PV.el=new Audio(); PV.el.addEventListener('ended',function(){ stopPv(); APP.render(); }); }
  var u=BG.up[k], own=!!u, el=PV.el; if(!own){ el.src='../cockpit/a/music/'+k+'.mp3'; go(); return; }
  mf().placeUrl(u.id).then(function(url){ if(PV.load!==k){ URL.revokeObjectURL(url); return; } PV.url=url; el.src=url; go(); },bad);
  function go(){ var p=el.play(); if(p&&p.then)p.then(function(){ if(PV.load===k){ PV.load=''; PV.k=k; APP.render(); } },bad); }
  function bad(e){ if(PV.load!==k)return; stopPv(); APP.render(); toast('放不出來：'+MG.errText(e)+'。再按一次試試',null,'bad'); } }
function mb(n){ return (n/1048576).toFixed(1)+' MB'; }
function placeCard(p,now,next){ var k=p[0], u=BG.up[k], list=bgm()[k]==='list', busy=BG.busy===k, src=list?'放下面的歌單':u?esc(u.orig||'你上傳的歌')+' · '+mb(u.size):'內建的主題曲';
  return '<div class="card song"><div class="irow"><div class="grow"><div class="t">'+esc(p[1])+(now===k?' <span class="badge ok">這週</span>':next===k?' <span class="badge todo">下週</span>':'')+'</div><div class="hsub">'+(busy?'上傳中…':src)+'</div></div>'
    +(list||busy?'':'<button type="button" class="playb'+(PV.k===k?' on':'')+'" data-a="bgplay"'+dA({k:k})+' aria-label="'+(PV.k===k?'停':'聽')+esc(p[1])+'">'+(PV.load===k?'…':PV.k===k?'■ 停':'▶ 聽')+'</button>')+'</div>'
    +(busy?'':BG.ask===k?'<div class="g2 mt">'+btn('bgdel','拿掉，改回內建','opt danger',dA({k:k}))+btn('bgask','不要','opt',dA({k:''}))+'</div>'
      :'<div class="g2 mt">'+btn('bgup',u?'換一首':'上傳自己的','opt'+(BG.busy||!canPlace()?' dis':''),dA({k:k}))+(u&&!list?btn('bgask','拿掉這首','opt',dA({k:k})):btn('bglist',list?'改回主題曲':'改放歌單','opt',dA({k:k})))+'</div>')+'</div>'; }
function stepCard(s){ var k=s[0], u=BG.up[k], busy=BG.busy===k, two=stepSongs().filter(function(x){ return x[1]===s[1]; }).length>1;
  return '<div class="card song"><div class="irow"><div class="grow"><div class="t">'+esc(s[1])+'時的音樂'+(two?'<small class="dim">（'+(s[2]==='M'?'早上':'晚上')+'）</small>':'')+'</div><div class="hsub">'+(busy?'上傳中…':u?esc(u.orig||'你上傳的歌')+' · '+mb(u.size):'還沒上傳，照平常放主題曲')+'</div></div>'
    +(!u||busy?'':'<button type="button" class="playb'+(PV.k===k?' on':'')+'" data-a="bgplay"'+dA({k:k})+' aria-label="'+(PV.k===k?'停':'聽')+esc(s[1])+'時的音樂">'+(PV.load===k?'…':PV.k===k?'■ 停':'▶ 聽')+'</button>')+'</div>'
    +(busy?'':BG.ask===k?'<div class="g2 mt">'+btn('bgdel','拿掉這首','opt danger',dA({k:k}))+btn('bgask','不要','opt',dA({k:''}))+'</div>'
      :'<div class="g2 mt">'+btn('bgup',u?'換一首':'上傳一首','opt'+(BG.busy||!canPlace()?' dis':''),dA({k:k}))+(u?btn('bgask','拿掉這首','opt',dA({k:k})):'<span></span>')+'</div>')+'</div>'; }
function musicPage(){ if(!BG.busy&&(!BG.at||(BG.bad&&Date.now()-BG.at>20000)||(BG.loaded&&BG.rev!==String(bgm().rev||''))))bgLoad(); /* 另一支手機換過歌、或上次沒讀到：重讀 */ if(!V.musLoaded){ V.musLoaded=true; APP.musLoad(); APP.sfxLoad(); }
  var kid=V.musTab==='kid', h='<div class="seg nwdays">'+btn('mustab','星星駕駛艙',kid?'':'on',dA({v:''}))+btn('mustab','小小理財家',kid?'on':'',dA({v:'kid'}))+'</div>';
  if(kid){ stopPv(); var M=window.MG_MONEY; return h+(M&&M.music?M.music():'<div class="card hsub">讀取中…</div>'); }
  var now=weekPlace(0), next=weekPlace(1); h+='<div class="hsub pad">平板每週換一個主題，等待和計時都放那個主題的歌。</div>';
  h+=PLC.map(function(p){ return placeCard(p,now,next); }).join('');
  var ss=stepSongs(); if(ss.length)h+='<div class="hsub pad mt">這一步計時的時候，先放這裡的歌，一直循環到做完。</div>'+ss.map(stepCard).join('');
  h+=warn(BG.err);
  h+='<div class="card rows">'+btn('music','平板音樂'+APP.onoff(!RUN.musicOff),'row')+btn('mvol','平板音量<span class="rv">'+(RUN.musicQuiet?'小聲':'大聲')+'</span>','row')+'</div>';
  var n=(G[1].tracks.length||0)+(G[2].tracks.length||0);
  h+=fold('m-list','歌單',G[1].loaded?n+' 首':'',listHtml);
  if(window.SFXFILE)h+=fold('m-sfx','駕駛艙音效',SX.loaded?SX.list.filter(Boolean).length+'／'+window.SFXFILE.keys.length:'',sfxHtml);
  return h+'<div class="hint">每首最多 30 MB。換好以後，平板開著的話幾秒內就會去抓新的，放完目前這首就換。</div>'; }
function listHtml(){ return '<div class="hsub">某個主題按「改放歌單」時才會放這裡的歌。</div>'+[1,2].map(function(n){ var F=APP.musApi(n), g=G[n], h; if(!F)return ''; var mx=F.maxTracks||10;
    h='<div class="grp">'+(n===1?'等待時':'計時時')+' · '+g.tracks.length+' 首</div>';
    if(!g.loaded)h+='<div class="hsub">讀取中…</div>'; else if(!g.tracks.length)h+='<div class="hsub">還沒有歌</div>';
    h+=g.tracks.map(function(t){ return '<div class="librow"><div class="grow">'+esc(t.orig||'自己的音樂檔')+'<div class="hsub">'+mb(t.size)+'</div></div>'+(g.busy?'':g.ask===t.id?btn('mus','刪掉','mini on',dA({op:'go',n:n,i:t.id}))+btn('mus','不要','mini',dA({op:'x',n:n})):btn('mus','刪除','mini',dA({op:'ask',n:n,i:t.id})))+'</div>'; }).join('');
    return h+warn(g.err)+btn('musup',g.busy?'上傳中…':'加歌','opt wide mt'+(g.busy||g.tracks.length>=mx?' dis':''),dA({n:n})); }).join(''); }
function sfxHtml(){ var F=window.SFXFILE; if(!SX.loaded)return '<div class="hsub">讀取中…</div>';
  return F.names.map(function(n,i){ var f=SX.list[i]; return '<div class="librow"><div class="grow">'+(i+1)+'　'+esc(n)+'<div class="hsub">'+(f?esc(f.orig||'已放檔'):'用合成音')+'</div></div></div>'; }).join('')+warn(SX.err)
    +btn('sfxup',SX.busy?esc(SX.busy):'上傳音效檔（可一次全選）','opt wide mt'+(SX.busy?' dis':''))+'<div class="hint">檔名開頭要有號碼 01–10，會放進那一格，原本的會換掉。平板下次登入才換。</div>'; }
function musicBrief(){ return '駕駛艙、小小理財家'; }
A.mustab=function(el){ V.musTab=el.dataset.v; APP.render(); var m=document.getElementById('main'); if(m)m.scrollTop=0; };
A.bgplay=function(el){ play(el.dataset.k); };
A.bgask=function(el){ BG.ask=el.dataset.k; APP.render(); };
A.bglist=function(el){ var k=el.dataset.k, on=bgm()[k]!=='list'; if(PV.k===k)stopPv(); if(on&&G[1].loaded&&!G[1].tracks.length&&!G[2].tracks.length){ toast('歌單裡還沒有歌，先到下面「歌單」加歌'); return; } setBgm(function(o){ if(on)o[k]='list'; else delete o[k]; o.rev=Date.now().toString(36); }); toast(on?placeName(k)+'改放歌單':placeName(k)+'改回主題曲'); };
A.bgup=function(el){ if(BG.busy||!canPlace())return; var k=el.dataset.k; APP.pickFile(AUDIO,false,function(fs){ stopPv(); BG.busy=k; BG.err=''; APP.render();
  mf().setPlace(k,fs[0]).then(function(o){ BG.up=o; BG.busy=''; setBgm(function(b){ delete b[k]; b.rev=Date.now().toString(36); }); toast('「'+placeName(k)+'」換好了'); APP.render(); },function(e){ BG.busy=''; BG.err='「'+(fs[0].name||'')+'」沒有上傳：'+MG.errText(e); APP.render(); }); }); };
A.bgdel=function(el){ var k=el.dataset.k; stopPv(); BG.ask=''; BG.busy=k; APP.render(); mf().clearPlace(k).then(function(o){ BG.up=o; BG.busy=''; setBgm(function(b){ b.rev=Date.now().toString(36); }); toast(isStep(k)?'「'+placeName(k)+'」拿掉了，照平常放':'「'+placeName(k)+'」改回內建的主題曲'); APP.render(); },function(e){ BG.busy=''; BG.err='沒有拿掉：'+MG.errText(e); APP.render(); }); };
A.mus=function(el){ var d=el.dataset, n=+d.n, F=APP.musApi(n), g=G[n]; if(!F)return; if(d.op==='ask')g.ask=d.i; else if(d.op==='x')g.ask=null;
  else { g.ask=null; g.busy=true; F.removeTrack(d.i).then(function(tr){ g.busy=false; g.tracks=tr; setBgm(function(o){ o.rev=Date.now().toString(36); }); APP.render(); toast('已刪掉一首'); },function(x){ g.busy=false; g.err='刪除失敗：'+MG.errText(x); APP.render(); }); } APP.render(); };
A.musup=function(el){ var n=+el.dataset.n, F=APP.musApi(n), g=G[n]; if(!F||g.busy)return; APP.pickFile(AUDIO,true,function(fs){ var ok=0; g.busy=true; g.err=''; APP.render();
  (function next(){ var f=fs.shift(); if(!f){ g.busy=false; APP.render(); if(ok){ setBgm(function(o){ o.rev=Date.now().toString(36); }); toast('加了 '+ok+' 首'); } return; } F.addTrack(f).then(function(tr){ g.tracks=tr; ok++; next(); },function(x){ g.err='「'+(f.name||'')+'」上傳失敗：'+MG.errText(x); fs=[]; next(); }); })(); }); };
A.sfxup=function(){ if(!SX.busy)APP.pickFile(AUDIO,true,APP.sfxPut); };

/* ---------- v14.2.0 步驟時間 ---------- */
function planN(){ return RUN.plan?Object.keys(RUN.plan).filter(function(k){ return MG.E.planVal(k,MG.planFrom(k==='leave'||k.charAt(0)==='M'?'M':'N'))!=null; }).length:0; }
function timesBrief(){ var n=planN(); return n?'改過 '+n+' 項':'照設定表'; }
function timesPage(){ var E=MG.E, h='<div class="hsub pad">這裡改的是以後每天都用的時間。只想改今天，到「現在」頁點那一步的格子，或點中間那格的時刻。</div>', min=function(n){ return n<1?Math.round(n*60)+' 秒':n+' 分'; }, day=function(d){ return d===MG.nowTP().date?'今天':d===MG.addDays(MG.nowTP().date,1)?'明天':md(d); };
  var tag='<small class="tagw">改過</small>', row=function(a,l,on,v,at){ return btn(a,l+(on?' '+tag:'')+'<span class="rv">'+v+' ›</span>','row',at); };
  h+='<div class="grp cg">平日的時刻</div><div class="card rows">'+['leave','story','sleep'].map(function(g){ if(g==='sleep'&&!ST.sleepAt)return '<div class="row dim">熄燈<span class="rv">設定表填了 sleep_n 才有</span></div>';
    var f=MG.planFrom(g==='leave'?'M':'N'), p=E.planVal(g,f), v=p||MG.sheetGoal(g); return row('when',esc(g==='leave'?MG.R_NEW.out:g==='story'?MG.R_NEW.story:'熄燈'),p,v?esc(v):'沒有',dA({g:g,ever:1})); }).join('')+'</div>';
  ['M','N'].forEach(function(sl){ var f=MG.planFrom(sl), L=E.stepsOn(ST,sl,f).filter(function(o){ return o.kind==='timed'&&o.days!=='off'; });
    h+='<div class="grp cg">'+(sl==='M'?'早上':'晚上')+'<span class="rv">從'+day(f)+'起算</span></div><div class="card rows">'+L.map(function(o){ return row('planmin',esc(o.k),o.refBy==='plan',min(o.ref),dA({k:sl+'|'+o.k})); }).join('')+'</div>'; });
  return h+'<div class="hint">已經開始的那一格不會變，從下一格起算。過去的紀錄照當時的時間算星。</div>'; }

/* ---------- 獎勵 ---------- */
var L=function(){ return window.LIBRARY.state; };
function items(){ return MG.libItems(); }
function gone(it){ return it.status==='刪除'||it.status==='已兌換'; }
function tierLabel(t){ var p=ST.prices[t]||{}; return esc(p.label||t)+' '+STAR+p.price; }
function libBrief(){ var S=window.LIBRARY&&L(); return S&&S.loaded?'上架 '+items().filter(function(it){ return it.onShelf&&!gone(it); }).length+' 項':''; }
function libRow(it,ro){ var pend=(MG.UI.libPend||{})[it.id]||String(it.id).indexOf('tmp-')===0, dead=gone(it);
  return '<div class="librow rw"><button type="button" class="rwb" data-a="libed"'+dA({k:it.id})+(ro||pend||it.status==='已兌換'?' disabled':'')+'><span class="ric">'+esc(it.icon||'🎁')+'</span><span class="grow"><span class="rnm">'+esc(it.name)+(it.screen?' <small class="tag">螢幕</small>':'')+(pend?' <small class="dim">寫入中…</small>':'')+'</span><span class="hsub">'+esc([it.detail,it.who].filter(Boolean).join('｜'))+'</span></span></button>'
    +(ro||pend||it.status==='已兌換'?'':dead?btn('lib','復原','mini',dA({op:'restore',i:it.id})):btn('lib',it.onShelf?'上架中':'上架','mini shelf'+(it.onShelf?' on':''),dA({op:'shelf',i:it.id})))+'</div>'; }
function libPage(){ var S=L(), U=MG.UI, h=''; if(!S.loaded)return '<div class="card hsub">'+(U.libLoadErr?'讀取失敗：'+esc(U.libLoadErr):'讀取中…')+'</div>';
  h+=warn(S.warn)+warn(U.libErr); var ro=!S.exists;
  if(ro){ var own=String(ST.libraryOwner||'').toLowerCase(), me=String(S.email||'').toLowerCase(); h+='<div class="card"><div class="hsub">獎勵清單還沒建立，下面是設定試算表裡的內容（只能看）。</div>'+(!own?warn('設定試算表沒有 library_owner，不能建立'):me!==own?warn('要由設定試算表指定的帳號建立'):btn('libcreate','建立獎勵清單（匯入 '+S.seedCount+' 項）','primary'+(U.libBusy?' dis':'')))+'</div>'; }
  else h+=btn('libed','＋ 新增獎勵','big b-pri wide',dA({k:''}));
  var all=items();
  ST.tiers.forEach(function(t){ var list=all.filter(function(it){ return it.tier===t&&!gone(it); }), on=list.filter(function(it){ return it.onShelf; }), off=list.filter(function(it){ return !it.onShelf; });
    h+='<div class="grp cg">'+tierLabel(t)+'<span class="rv">上架 '+on.length+'／'+ST.shelfPerTier+'</span></div><div class="card libc">'+(on.length>ST.shelfPerTier?warn('上架超過 '+ST.shelfPerTier+' 項，平板只會顯示前 '+ST.shelfPerTier+' 項'):'')
      +(on.map(function(it){ return libRow(it,ro); }).join('')||'<div class="hsub py">還沒有上架的，從下面挑。</div>')
      +(off.length?'<button type="button" class="row" data-a="toggle"'+dA({v:'l-'+t})+'>還沒上架<span class="rv">'+off.length+' 項'+(V.open['l-'+t]?' ▾':' ›')+'</span></button>'+(V.open['l-'+t]?off.map(function(it){ return libRow(it,ro); }).join(''):''):'')+'</div>'; });
  [['已兌換','l-red','換過的'],['刪除','l-del','刪掉的']].forEach(function(x){ var g=all.filter(function(it){ return it.status===x[0]; }); if(g.length)h+=fold(x[1],x[2],g.length+' 項',function(){ return g.map(function(it){ return libRow(it,ro); }).join(''); }); });
  return h+'<div class="hint">點獎勵可以改內容。星星數跟著層級走，要改價格得改設定表。</div>'; }
/* 編輯與新增（V.lf＝表單） */
function libForm(k){ var F=V.lf; if(F&&F.k===k)return F; var it=k?items().filter(function(x){ return x.id===k; })[0]:null; return V.lf={k:k,tier:it?it.tier:ST.tiers[0],name:it?it.name:'',detail:it?it.detail||'':'',who:it?it.who||'':'',icon:it?it.icon||'':'',zhuyin:it?it.zhuyin||'':'',screen:!!(it&&it.screen)}; }
function zyNote(F){ var Z=window.ZY; if(!Z)return ''; var n=Z.count(F.name), m=String(F.zhuyin||'').trim().split(/\s+/).filter(Boolean).length; return !m?'沒填的話，平板只顯示字，沒有注音。':m===n?'':'名稱 '+n+' 個字，注音 '+m+' 個，數量要一樣。'; }
function libEdSheet(){ var k=V.sheet.k||'', it=k?items().filter(function(x){ return x.id===k; })[0]:null, F; if(k&&!it)return ''; F=libForm(k); var Z=window.ZY, note=zyNote(F), ok=F.zhuyin&&!note;
  var f=function(id,l,v,mx,ph){ return '<div class="field"><label for="lf-'+id+'">'+l+'</label><input type="text" id="lf-'+id+'" maxlength="'+mx+'" value="'+esc(v)+'" placeholder="'+esc(ph||'')+'" autocomplete="off"></div>'; };
  var h=H3(k?'改獎勵':'新增獎勵')+f('name','名稱',F.name,40)+f('detail','內容（可不填）',F.detail,120,'一句話說明要做什麼');
  h+='<div class="field"><label>層級</label><div class="seg wrap">'+ST.tiers.map(function(t){ return btn('lftier',tierLabel(t),F.tier===t?'on':'',dA({v:t})); }).join('')+'</div></div>';
  h+='<div class="g2">'+f('who','誰陪（可不填）',F.who,20,'爸爸、全家…')+f('icon','圖示（一個表情符號）',F.icon,8,'🎁')+'</div>';
  h+='<div class="field"><label for="lf-zhuyin">注音（一個字一個，用空白隔開）</label><input type="text" id="lf-zhuyin" maxlength="200" value="'+esc(F.zhuyin)+'" autocomplete="off"><div class="irow"><span class="hsub grow" id="lf-zn">'+esc(note)+'</span>'+btn('lfzy','幫我填','mini')+'</div>'+(ok&&Z?'<div class="zyprev">'+Z.html(F.name,F.zhuyin)+'</div>':'')+'</div>';
  h+='<label class="cbx"><input type="checkbox" id="lf-screen"'+(F.screen?' checked':'')+'>這是螢幕類（影片、遊戲）</label>'+btn('lfsave',k?'存起來':'加進去（先不上架）','primary');
  if(k)h+='<div class="g2 mt">'+btn('lfshelf',it.onShelf?'下架':'上架','opt',dA({i:k}))+(V.sheet.del?btn('lfdel','確定刪掉','opt danger',dA({i:k})):btn('lfask','刪掉這項','opt danger'))+'</div>';
  return h; }
/* 已經有注音的名稱與平板固定字，一個字只有一種念法時才幫忙填（一、不 會變調，不幫填） */
function known(){ var Z=window.ZY, o={}, add=function(t,z){ var c=Array.from(String(t||'')).filter(function(x){ return Z.count(x); }), s=String(z||'').trim().split(/\s+/); if(!z||c.length!==s.length)return; c.forEach(function(x,i){ if('一不'.indexOf(x)>=0)return; (o[x]=o[x]||{})[s[i]]=1; }); };
  Object.keys(Z.FIXED).forEach(function(t){ add(t,Z.FIXED[t]); }); items().forEach(function(it){ add(it.name,it.zhuyin); }); ST.tiers.forEach(function(t){ var p=ST.prices[t]||{}; add(p.label,p.zhuyin); }); ['M','N'].forEach(function(sl){ ((ST.steps['new']||{})[sl]||[]).forEach(function(x){ add(x.k,x.zy||x.zhuyin); }); });
  if(window.MG_NEWS)window.MG_NEWS.state.items.forEach(function(x){ add(x.text,x.zhuyin); }); return o; }
A.lib=function(el){ MG.libAction(el.dataset.op,el.dataset.i); };
A.libed=function(el){ V.lf=null; MG.UI.libErr=''; APP.openSheet('libed',{k:el.dataset.k||''}); };
A.lftier=function(el){ if(V.lf){ V.lf.tier=el.dataset.v; resheet(); } };
A.lfzy=function(){ var F=V.lf, Z=window.ZY; if(!F||!Z)return; if(!F.name.trim()){ toast('先填名稱'); return; } var K=known(), miss=[], out=Array.from(F.name).filter(function(c){ return Z.count(c); }).map(function(c){ var r=Object.keys(K[c]||{}); if(r.length===1)return r[0]; miss.push(c); return '？'; });
  F.zhuyin=out.join(' '); resheet(); toast(miss.length?'「'+miss.join('、')+'」要自己填，先放「？」':'填好了，看一下對不對'); };
A.lfsave=function(){ var F=V.lf; if(!F)return; var nm=F.name.trim(), z=F.zhuyin.replace(/\s+/g,' ').trim(), n=zyNote(F); if(!nm){ toast('先填名稱'); return; } if(z&&n){ toast(n); return; } if(z.indexOf('？')>=0||/[^\u3105-\u312F\u02CA\u02C7\u02CB\u02C9\u02D9 ]/.test(z)){ toast('注音還有沒填好的字'); return; }
  var o={tier:F.tier,name:nm,detail:F.detail.trim(),who:F.who.trim(),icon:F.icon.trim(),zhuyin:z,screen:F.screen}; var back=function(e,saved){ if(!e){ toast(F.k?'「'+nm+'」改好了':'「'+nm+'」加進去了，要給他選再按上架'); return; } var again=!saved&&!V.sheet; toast(saved?e:'「'+nm+'」沒有存進去：'+e+(again?'。字還在，再按一次「存」':'，請再改一次'),null,'bad'); if(again){ V.lf=F; APP.openSheet('libed',{k:F.k}); } };
  if(F.k)MG.libEdit(F.k,o,back); else { V.open['l-'+F.tier]=true; MG.libAdd(Object.assign(o,{onShelf:false,status:''}),back); } V.lf=null; APP.closeSheet(); APP.render(); };
A.lfshelf=function(el){ APP.closeSheet(); V.lf=null; MG.libAction('shelf',el.dataset.i); };
A.lfask=function(){ V.sheet.del=true; resheet(); };
A.lfdel=function(el){ APP.closeSheet(); V.lf=null; MG.libAction('del',el.dataset.i); };

/* ---------- 問題回報 ---------- */
var TL={at:0,busy:false,list:[],err:'',ng:false,pick:{},mode:false,open:''};
function tkLoad(){ if(TL.busy)return; TL.busy=true; TL.at=Date.now(); TK.list().then(function(l){ TL.list=l; TL.err=''; TL.ng=false; },function(e){ var r=TK.errOf(e); TL.err=r.msg; TL.ng=r.ng; }).then(function(){ TL.busy=false; APP.render(); }); }
function tkOf(id){ return TL.list.filter(function(t){ return t.id===id; })[0]||null; }
var STN={'新':['還沒處理','todo'],'已收':['處理中','run'],'已修':['修好了','ok'],'不修':['不修','todo']};
function stBadge(t){ var s=STN[t.status]||[t.status||'還沒處理','todo'], back=(t.status==='新'||!t.status)&&/｜還沒好｜/.test(t.more); return '<span class="badge '+s[1]+'">'+(back?'退回重修':esc(s[0]))+'</span>'; }
function lastLog(t){ var l=t.log.split('\n').filter(Boolean).pop()||''; return l; }
function tkRow(t){ var on=!!TL.pick[t.id], s=t.text.replace(/\s+/g,' '), a=Array.from(s);
  return '<button type="button" class="tkr'+(on?' on':'')+'" data-a="'+(TL.mode?'tkpick':'tkopen')+'"'+dA({k:t.id})+'>'+(TL.mode?'<span class="bx">'+(on?'✓':'')+'</span>':'')+'<span class="grow"><span class="tkh"><b>'+esc(t.id)+'</b> '+esc(t.part)+(t.shots.length?' · 圖 '+t.shots.length:'')+'</span><span class="tkt">'+esc(a.slice(0,56).join('')+(a.length>56?'…':''))+'</span></span>'+stBadge(t)+'</button>'; }
function ticketBrief(){ if(!TL.at)return ''; var n=TL.list.filter(TK.isOpen).length; return n?n+' 張還沒好':'都處理完了'; }
function tkPage(){ if(!TL.at||(!TL.busy&&Date.now()-TL.at>120000))tkLoad(); var open=TL.list.filter(TK.isOpen), done=TL.list.filter(function(t){ return !TK.isOpen(t); }), n=Object.keys(TL.pick).length, pend=TK.pending();
  var h=pend?'<div class="alert">上次有沒送出的回報，內容還在'+btn('report','打開 ›','alink')+'</div>':''; h+=btn('report','＋ 回報問題','big b-pri wide');
  if(TL.err)h+='<div class="card">'+warn('讀不到工單：'+TL.err)+(TL.ng?btn('repgrant','去選檔授權','opt wide'):btn('tkreload','再試一次','opt wide'))+'</div>';
  else if(!TL.list.length)return h+'<div class="card hsub">'+(TL.busy?'讀取中…':'還沒有工單')+'</div>';
  if(TL.list.length){ h+='<div class="grp cg">還沒好<span class="rv">'+open.length+' 張</span></div><div class="card libc">'+(open.map(tkRow).join('')||'<div class="hsub py">都處理完了</div>')+'</div>';
    if(open.length)h+=TL.mode?'<div class="g2">'+btn('tkstart',n?'修這 '+n+' 張':'勾要一起修的','opt pri'+(n?'':' dis'))+btn('tkmode','取消','opt')+'</div>':btn('tkmode','挑幾張一起修','opt wide');
    if(done.length)h+=fold('t-done','處理完的',done.length+' 張',function(){ return done.map(tkRow).join(''); }); }
  return h+'<div class="hint">按「開始修」會複製一段開場白，貼到 Claude 新對話就會開始處理。工單不會自己被處理。</div>'; }
function shotLinks(t){ return t.shots.length?'<div class="chips">'+t.shots.map(function(u,i){ return '<a class="mini" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">截圖 '+(i+1)+' ↗</a>'; }).join('')+'</div>':''; }
function lines(s){ return esc(s).replace(/\n/g,'<br>'); }
function tkSheet(){ var t=tkOf(V.sheet.k); if(!t)return ''; var open=TK.isOpen(t);
  return H3(esc(t.id)+' '+esc(t.part))+'<div class="irow">'+stBadge(t)+'<span class="hsub">'+esc(t.at)+' 送出</span></div><p class="tkbody">'+lines(t.text)+'</p>'+shotLinks(t)
    +'<div class="grp">處理結果</div><p class="tkbody">'+(t.log?lines(t.log):'<span class="hsub">還沒有紀錄</span>')+'</p>'+(t.more?'<div class="grp">後來補充的</div><p class="tkbody">'+lines(t.more)+'</p>':'')
    +(open?btn('tkone','開始修（複製開場白）','primary',dA({k:t.id})):'')+'<div class="g2 mt">'+btn('tknote','補充說明','opt',dA({k:t.id}))+(open?'<span></span>':btn('tknote','還沒好，退回重修','opt danger',dA({k:t.id,v:'back'})))+'</div>'; }
/* 截圖（表單共用）：f.files＝[{f, u}] */
function shotsHtml(f,i){ return '<div class="shots">'+f.files.map(function(x,j){ return '<button type="button" class="shot" data-a="shotx"'+dA({i:i,j:j})+' aria-label="拿掉這張"><img src="'+x.u+'" alt=""><span>✕</span></button>'; }).join('')+(f.files.length<TK.MAX_SHOTS?btn('shotadd','＋ 截圖','shotadd',dA({i:i})):'')+'</div>'; }
function noteSheet(){ var t=tkOf(V.sheet.k), F=V.tn; if(!t||!F)return ''; return H3((F.back?'還沒好 · ':'補充 · ')+esc(t.id))+'<div class="field"><label for="tn-text">'+(F.back?'哪裡還沒好？':'補充什麼？')+'</label><textarea id="tn-text" rows="4">'+esc(F.text)+'</textarea></div>'+shotsHtml(F,'n')+btn('tnsend',F.busy?'送出中…':F.back?'退回重修':'加上去','primary'+(F.busy?' dis':'')); }
function rep(){ if(V.rep)return V.rep; var p=TK.pending(); if(p&&!p.items)p={items:[{part:p.part,text:p.text}],fix:p.fix,at:p.at}; return V.rep={at:p&&p.at||'',fix:!!(p&&p.fix),items:(p&&p.items||[{}]).map(function(x){ return {part:x.part||'',text:x.text||'',files:[]}; })}; }
function reportSheet(){ var F=rep(), ps=TK.parts(), n=F.items.length, h=H3('回報問題')+(F.at?warn('上次 '+F.at+' 沒有寫成，文字還在（截圖要重選），可以重送。'):'');
  h+=F.items.map(function(f,i){ return '<div class="repi">'+(n>1?'<div class="irow"><b class="grow">第 '+(i+1)+' 件</b>'+btn('repdel','拿掉','mini',dA({i:i}))+'</div>':'')+'<div class="field"><label for="rp-part-'+i+'">哪個部分</label><select id="rp-part-'+i+'"><option value="">選一個</option>'+ps.map(function(p){ return '<option'+(f.part===p.name?' selected':'')+'>'+esc(p.name)+'</option>'; }).join('')+'</select></div>'
    +'<div class="field"><label for="rp-text-'+i+'">問題</label><textarea id="rp-text-'+i+'" rows="3" placeholder="發生什麼事？本來應該怎樣？">'+esc(f.text)+'</textarea></div>'+shotsHtml(f,i)+'</div>'; }).join('');
  h+=(n<8?btn('repadd','＋ 還有別的問題（另開一張）','opt wide'):'')+'<label class="cbx mt"><input type="checkbox" id="rp-fix"'+(F.fix?' checked':'')+'>送出後馬上開始修</label>'+btn('repsend',F.busy?'送出中…':n>1?'送出 '+n+' 張':'送出','primary'+(F.busy?' dis':''))+(F.ng?btn('repgrant','先選檔授權工單表','opt wide mt'):'');
  return h; }
/* 送出後的結果：維修開場白 */
function openSheet(){ var o=V.tkOut; if(!o)return ''; var u=String((ST.meta||{}).report_url||'').trim(); return H3(esc(o.title))+(o.warn?warn(o.warn):'')+'<div class="meta">'+(o.copied?'開場白已經複製。':'沒辦法自動複製，請長按下面全選複製。')+'打開 '+esc(TK.reportProject()||'Claude')+' 的新對話貼上，就會開始修。</div><div class="field"><textarea readonly rows="7">'+esc(o.opening)+'</textarea></div>'
  +'<div class="g2">'+btn('tkcopy','再複製一次','opt')+(/^https:\/\//.test(u)?'<a class="opt pri" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">去開新對話 ↗</a>':btn('close','好了','opt pri'))+'</div>'; }
function out(title,r,w){ V.tkOut={title:title,opening:r.opening,copied:r.copied,warn:w||''}; APP.openSheet('tkout'); }
function drop(files){ (files||[]).forEach(function(x){ URL.revokeObjectURL(x.u); }); }
A.tkreload=function(){ TL.at=0; APP.render(); };
A.tkopen=function(el){ APP.openSheet('tk',{k:el.dataset.k}); };
A.tkmode=function(){ TL.mode=!TL.mode; TL.pick={}; APP.render(); };
A.tkpick=function(el){ var k=el.dataset.k; if(TL.pick[k])delete TL.pick[k]; else TL.pick[k]=1; APP.render(); };
function start(L2){ toast('準備開場白…'); TK.start(L2).then(function(r){ TL.mode=false; TL.pick={}; out('開始修 '+(L2.length>1?L2.length+' 張':L2[0].id),r); tkLoad(); },function(e){ tkLoad(); toast('沒有改成處理中：'+TK.errOf(e).msg,null,'bad'); }); }
A.tkstart=function(){ var l=TL.list.filter(function(t){ return TL.pick[t.id]; }); if(l.length)start(l); };
A.tkone=function(el){ var t=tkOf(el.dataset.k); if(t){ APP.closeSheet(); start([t]); } };
A.tkcopy=function(){ if(!V.tkOut)return; navigator.clipboard.writeText(V.tkOut.opening).then(function(){ toast('複製好了'); },function(){ toast('這台不讓網頁複製，請長按全選'); }); };
A.tknote=function(el){ V.tn={k:el.dataset.k,back:el.dataset.v==='back',text:'',files:[]}; APP.openSheet('tknote',{k:el.dataset.k}); };
A.tnsend=function(){ var F=V.tn, t=F&&tkOf(F.k); if(!t||F.busy)return; if(!F.text.trim()){ toast(F.back?'寫一下哪裡還沒好':'先寫補充的內容'); return; } F.busy=true; resheet();
  TK.upload(F.files.map(function(x){ return x.f; })).then(function(u){ return TK.addNote(t,F.text.trim(),u,F.back); }).then(function(){ drop(F.files); V.tn=null; APP.closeSheet(); toast(F.back?t.id+' 退回了，要開始修就打開它按「開始修」':'加上去了'); tkLoad(); },function(e){ F.busy=false; resheet(); tkLoad(); toast('沒有送出：'+TK.errOf(e).msg+'。內容還在，等幾秒再按一次',null,'bad'); }); };
function formOf(i){ return i==='n'?V.tn:rep().items[+i]; }
A.shotadd=function(el){ var i=el.dataset.i, f=formOf(i); if(!f)return; APP.pickFile('image/*',true,function(fs){ fs.slice(0,TK.MAX_SHOTS-f.files.length).forEach(function(x){ f.files.push({f:x,u:URL.createObjectURL(x)}); }); resheet(); }); };
A.shotx=function(el){ var f=formOf(el.dataset.i), x=f&&f.files.splice(+el.dataset.j,1); drop(x); resheet(); };
A.report=function(){ rep(); APP.openSheet('report'); };
A.repadd=function(){ var F=rep(); F.items.push({part:'',text:'',files:[]}); resheet(); };
A.repdel=function(el){ var x=rep().items.splice(+el.dataset.i,1)[0]; if(x)drop(x.files); resheet(); };
A.repgrant=function(){ TK.grant().then(function(r){ if(r&&r.action==='picked'){ if(V.rep)V.rep.ng=false; toast('授權好了'); TL.at=0; } else if(!r)toast('設定表還沒有選檔用的金鑰，請到 ../setup/ 選檔'); resheet(); APP.render(); },function(e){ toast('選檔沒有完成：'+MG.errText(e),null,'bad'); }); };
A.repsend=function(){ var F=rep(); if(F.busy)return; var bad=F.items.filter(function(f){ return !f.part||!f.text.trim(); }).length; if(bad){ toast('每一件都要選部分、寫問題'); return; } F.busy=true; resheet();
  TK.submit(F.items.map(function(f){ return {part:f.part,text:f.text.trim(),files:f.files.map(function(x){ return x.f; })}; }),F.fix,APP.scene()).then(function(r){ F.busy=false; var ids=r.made.map(function(x){ return x.id; }).join('、');
    F.items=F.items.slice(r.made.length); if(r.ok){ V.rep=null; } else { F.ng=!!r.notGranted; }
    var w=[r.shotErr?'截圖沒有傳上去（'+r.shotErr+'），可以打開工單按「補充說明」再附':'',r.ok?'':'還有 '+r.left.length+' 件沒寫成：'+r.err].filter(Boolean).join('；');
    if(r.opening)out(ids?ids+' 送出了':'工單沒有寫成',r,w); else if(r.ok){ APP.closeSheet(); toast(ids+' 送出了'+(w?'。'+w:''),null,w?'bad':''); } else { resheet(); toast((ids?ids+' 送出了。':'')+w+'，內容還在',null,'bad'); }
    TL.at=0; APP.render(); },function(e){ F.busy=false; resheet(); toast('沒有送出：'+MG.errText(e)+'。內容還在',null,'bad'); }); };

/* ---------- 打字就記下來 ---------- */
document.addEventListener('input',function(e){ var el=e.target, id=el&&el.id||'', m; if(id.indexOf('lf-')===0&&V.lf&&el.type!=='checkbox'){ V.lf[id.slice(3)]=el.value; if(id==='lf-name'||id==='lf-zhuyin'){ var z=document.getElementById('lf-zn'); if(z)z.textContent=zyNote(V.lf); } }
  else if(id==='tn-text'&&V.tn)V.tn.text=el.value; else if((m=/^rp-text-(\d+)$/.exec(id))&&V.rep&&V.rep.items[+m[1]])V.rep.items[+m[1]].text=el.value; });
document.addEventListener('change',function(e){ var el=e.target, id=el&&el.id||'', m; if(id==='lf-screen'&&V.lf)V.lf.screen=el.checked; else if(id==='rp-fix'&&V.rep)V.rep.fix=el.checked; else if((m=/^rp-part-(\d+)$/.exec(id))&&V.rep&&V.rep.items[+m[1]])V.rep.items[+m[1]].part=el.value; });
['tnsend','tkone','tkstart','bglist','bgup','bgdel','mus','musup','sfxup','lib','libcreate','lfsave','lfshelf','lfdel'].forEach(function(a){ APP.LOCKED[a]=1; });
Object.assign(APP.SHEETS,{libed:libEdSheet,tk:tkSheet,tknote:noteSheet,report:reportSheet,tkout:openSheet});
window.MG_PAGES={titles:{music:'背景音樂',lib:'獎勵',times:'步驟時間',tickets:'問題回報'}, times:timesPage, timesBrief:timesBrief, music:musicPage, lib:libPage, tickets:tkPage, musicBrief:musicBrief, libBrief:libBrief, ticketBrief:ticketBrief,
  leave:function(to){ if(to!=='music'&&(PV.k||PV.load))stopPv(); if(to!=='lib')MG.UI.libErr=''; }, _:{BG:BG,TL:TL,PV:PV}};
APP.render();
})();
