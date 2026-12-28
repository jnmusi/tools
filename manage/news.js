/* 成長管理室「設定 → 新聞」整頁（v14.0.0 起；算法在 ../star/news.js v12.25.0）：每天三則、每天換新。
   排程每晚照搜尋關鍵字找隔天的 6 則（設定表 news 分頁 kind=cand，week 欄＝哪一天要用）。這一頁分「今天／明天」：點候選就是挑，馬上存（news.picks[那一天]）；
   沒挑滿三則的由排在前面的補上，標「自動」。每天 meta news_auto_at（預設 06:00）平板換成那一天的三則。
   貼連結或原文：存進 live.json news.req，排程晚上改寫成一句話、注音、插圖；轉好在「轉好了，等你看」，按「現在就上」或「明天上」（news.ok，明天的帶 day）。
   每週一次的跳出提醒拿掉了，改由排程每晚推播一則。畫面上的字：固定的在 K（可由設定表 texts 的 mnews_* 改），這一版新的字直接寫在這裡。 */
(function(){
'use strict';
var MG=window.MG, APP=window.MG_APP, NW=window.STAR_NEWS, ENV=window.MANAGE_ENV||{};
if(!MG||!APP||!NW)return;
var ST=MG.ST, RUN=MG.RUN, V=APP.V, esc=MG.esc, md=MG.md, btn=APP.btn, dA=APP.dA, toast=APP.toast, CONF=NW.conf||NW.DEF_CONF;
var RELOAD_MS=60000, EVERY_MS=10*60000, SLOTS=NW.SLOTS;
/* 畫面上的字：texts 有填用 texts，沒填用這裡的中性預設 */
var K={
  mnews_title:'新聞', mnews_add:'貼連結或原文',
 
  mnews_preview:'預覽', mnews_drop:'不要', mnews_warn:'⚠ 屬於：{type}',
  mnews_src_url:'{who}貼的連結・{when} 轉好', mnews_src_raw:'{who}貼的原文・{when} 轉好',
  mnews_fail:'排程讀不到這個網頁，請改貼原文', mnews_fail_why:'原因：{why}', mnews_repaste:'改貼原文',
  mnews_queue:'等排程轉', mnews_q_url:'{url}（{who} {when} 貼）', mnews_q_raw:'貼的原文：{t}…（{who} {when} 貼）', mnews_q_edit:'重貼', mnews_del:'刪掉',
 
  mnews_editing:'重貼中', mnews_off:'下架',
 
 
  mnews_kw:'搜尋關鍵字', mnews_kw_n:'{n} 個', mnews_week_row:'新聞',
  mnews_loading:'讀取中…', mnews_read_err:'新聞分頁讀不到：{err}', mnews_no_tab:'設定表還沒有新聞分頁，排程第一次寫入後才會有。',
  mnews_paste_title:'貼連結或原文', mnews_repaste_title:'改貼原文', mnews_edit_title:'重貼這一則',
  mnews_paste_orig:'原本：{src}',
  mnews_paste_label:'連結或新聞原文', mnews_paste_ph:'https://… 或貼上整段文字', mnews_note_label:'想讓他知道的重點（可不填）', mnews_note_ph:'',
  mnews_kw_label:'關鍵字（可不選）', mnews_submit:'送出', mnews_paste_hint:'有些網頁排程讀不到，直接貼文字最穩。', mnews_edit_keep:'原本那則先留在平板上，新的轉好、核可後換在同一格。',
  mnews_t_empty:'還沒貼東西',
  mnews_t_drop:'這則不上平板', mnews_t_off:'已下架，平板剩 {n} 則', mnews_t_del:'已刪掉',
  mnews_t_kw_min:'至少留一個關鍵字', mnews_t_kw_dup:'已經有「{k}」', mnews_t_kw_max:'最多 {n} 個關鍵字', mnews_t_kw_empty:'先打字', mnews_t_kw_add:'加了「{k}」', mnews_t_kw_save:'改成「{k}」', mnews_t_kw_del:'刪掉「{k}」',
 
 
  mnews_kw_title:'搜尋關鍵字', mnews_kw_add_ph:'例如：恐龍', mnews_kw_add:'新增',
  mnews_kw_edit_title:'改關鍵字', mnews_kw_save:'存', mnews_kw_del:'刪掉這個', mnews_kw_seed:'還沒改過，這是照原本勾的興趣類別換來的。',
  mnews_prev_title:'平板上會長這樣', mnews_prev_hint:'示意：注音在字右邊由上往下、聲調在右側。實際字級照平板。', mnews_prev_wait:'等候中', mnews_edit:'重貼',
  mnews_me:'你'
};
function t(k,vars){ return APP.T(k,vars||{},K[k]); }
function nowIso(){ return new Date().toISOString(); }
function me(){ return String(ENV.email||'').trim()||'phone'; }

/* ---------- 讀設定表 news、news_cats ---------- */
var D={items:[],cats:[],has:{news:true,cats:true},at:0,busy:false,err:''};
function load(){ if(D.busy||!MG.tokenOk())return; D.busy=true;
  NW.read().then(function(r){ D.items=r.items||[]; D.cats=r.cats||[]; D.has=r.has||{}; D.err=''; },function(e){ D.err=MG.errText(e); })
    .then(function(){ D.busy=false; D.at=Date.now(); APP.render(); }); }
function stale(){ return Date.now()-D.at>RELOAD_MS; }
setInterval(function(){ if(document.visibilityState==='visible'&&Date.now()-D.at>EVERY_MS)load(); },30000);
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'&&stale())load(); });

/* ---------- 算好的狀態 ---------- */
function st(){ var n=RUN.news, now=Date.now(); return { n:NW.normNews(n), P:NW.pending(D.items,n), L:NW.timeline(D.items,n,now,CONF) }; }
function item(id){ return D.items.filter(function(x){ return x.id===id; })[0]||null; }
function reqOf(n,id){ return n.req.filter(function(r){ return r.id===id; })[0]||null; }
function when(iso){ var ms=Date.parse(iso||''); if(!ms)return ''; var p=NW.tp(ms); return md(p.date)+' '+p.hm; }
/* 誰貼的：meta news_by_labels（選填，「帳號=稱呼」用「,」或「、」分隔）；沒有就這支手機＝texts mnews_me，別人＝帳號 @ 前面 */
var LABELS=(function(){ var o={}; String((ST.meta||{}).news_by_labels||'').split(/[,，、]/).forEach(function(x){ var m=x.split('='); if(m.length===2&&m[0].trim()&&m[1].trim())o[m[0].trim().toLowerCase()]=m[1].trim(); }); return o; })();
function who(by){ by=String(by||'').trim(); if(!by)return ''; var l=LABELS[by.toLowerCase()]; if(l)return l; if(by===me())return t('mnews_me'); return by.split('@')[0]; }
function art(a,cls){ var sa=NW.safeArt(a); return sa?'<img class="'+(cls||'pa')+'" alt="" src="'+NW.artSrc(sa)+'">':'<span class="'+(cls||'pa')+' noart" aria-hidden="true"></span>'; }
function catName(id){ var c=D.cats.filter(function(x){ return x.id===id; })[0]; return c?c.name:''; }
function kws(){ return NW.kwOn(D.cats,RUN.news); } /* v13.6.0 現在的搜尋關鍵字 */
function short(s,n){ s=String(s||'').replace(/\s+/g,' ').trim(); return Array.from(s).slice(0,n).join(''); }
function waitName(){ var o=null; ['M','N'].forEach(function(sl){ (ST.steps['new'][sl]||[]).forEach(function(x){ if(!o&&x.news&&x.kind==='wait')o=x; }); }); return o?o.k:''; }

/* ---------- 「設定」分頁的入口與整頁（v14.0.0） ---------- */
function today(){ return MG.nowTP().date; }
function dayName(d){ var t0=today(); return d===t0?'今天':d===NW.addDays(t0,1)?'明天':md(d); }
function curDay(){ var t0=today(), n=NW.nextDay(Date.now(),CONF); if(V.nwDay!==t0&&V.nwDay!==NW.addDays(t0,1))V.nwDay=n; return V.nwDay; }
function plan(d){ return NW.dayPlan(D.items,RUN.news,d,null,CONF); }
function todo(){ return D.at?NW.pending(D.items,RUN.news).ready.length:0; }
function brief(){ if(!D.at){ if(!D.busy)load(); return ''; } var n=todo(); if(n)return '<span class="tagw">'+n+' 則等你看</span>'; var d=NW.nextDay(Date.now(),CONF), P=plan(d); return P.plan.length?dayName(d)+(P.picked.length?'挑好 '+P.picked.length+' 則':'還沒挑'):''; }
function rowTags(tags){ return tags.length?'<span class="ntags">'+tags.join('')+'</span>':''; }
function candRow(c,P,d){ var x=P.plan.filter(function(y){ return y.id===c.id; })[0], pick=P.picked.indexOf(c.id)>=0, on=!!x&&!x.off, tag=[];
  if(on&&!pick)tag.push('<span class="badge todo">自動</span>'); if(x&&x.off)tag.push('<span class="badge todo">拿下來了</span>'); if(c.warn)tag.push('<span class="tagw">'+esc(t('mnews_warn',{type:c.warn}))+'</span>');
  return '<div class="ncard'+(pick&&on?' on':on?' auto':'')+'"><button type="button" class="nmain" data-a="nwtap"'+dA({k:c.id,d:d})+' aria-pressed="'+(pick&&on)+'"><span class="bx">'+(pick&&on?'✓':'')+'</span>'+art(c.art)+'<span class="grow"><span class="nct">'+esc(c.text)+'</span><span class="hsub">'+esc([c.srcName,c.srcDate].filter(Boolean).join('・'))+'</span>'+rowTags(tag)+'</span></button>'+btn('sheet',esc(t('mnews_preview')),'mini',dA({s:'nwprev',k:c.id}))+'</div>'; }
function page(){ if(!D.at||stale())load(); var X=st(), n=X.n, d=curDay(), P=plan(d), h='', t0=today();
  if(D.err)h+='<div class="card"><div class="warnline">'+esc(t('mnews_read_err',{err:D.err}))+'</div></div>';
  else if(!D.at)return '<div class="card hsub">'+esc(t('mnews_loading'))+'</div>';
  else if(D.has.news===false)h+='<div class="card hsub">'+esc(t('mnews_no_tab'))+'</div>';
  var W=APP.WIDE(); if(W)h+='<div class="cg2 nwtwo"><section>'; /* v14.6.0 寬版：左邊等你看和候選，右邊你們貼的和平板上的 */
  if(X.P.ready.length)h+='<div class="grp cg">轉好了，等你看<span class="rv">'+X.P.ready.length+' 則</span></div><div class="card libc">'+X.P.ready.map(function(it){ var rq=reqOf(n,it.reqId);
    return '<div class="nready">'+'<div class="nmain">'+art(it.art)+'<span class="grow"><span class="nct">'+esc(it.text)+'</span><span class="hsub">'+(it.warn?'<span class="tagw">'+esc(t('mnews_warn',{type:it.warn}))+'</span> ':'')+esc(srcLine(it,rq))+'</span></span></div><div class="nbtns">'+readyBtns(it,rq,X.L)+btn('sheet',esc(t('mnews_preview')),'mini',dA({s:'nwprev',k:it.id}))+btn('nwdrop',esc(t('mnews_drop')),'mini',dA({k:it.id}))+'</div></div>'; }).join('')+'</div>';
  h+='<div class="seg nwdays">'+[t0,NW.addDays(t0,1)].map(function(x){ return btn('nwday',dayName(x)+' '+md(x),x===d?'on':'',dA({v:x})); }).join('')+'</div>';
  h+='<div class="hsub pad">'+(Date.now()>=P.start?'現在平板放這天的，改了馬上換。':md(d)+' 早上 '+esc(CONF.autoHm)+' 換上平板。')+'點一下就是挑，最多 '+SLOTS+' 則；沒挑滿的，用排在前面的補。</div>';
  if(P.pastes.length)h+='<div class="hsub pad">你們貼的先占 '+P.pastes.length+' 則：'+P.pastes.map(function(id){ var it=item(id); return '「'+esc(short(it&&it.text,14))+'…」'+btn('nwundo','不要這則','mini',dA({k:id})); }).join('、')+'</div>';
  h+=P.list.length?P.list.map(function(c){ return candRow(c,P,d); }).join(''):'<div class="card hsub">'+(d===t0?'今天沒有新的候選，平板先放上一次的。':'還沒找。每天晚上九點多會找好 6 則放在這裡。')+'</div>';
  if(W)h+='</section><section>';
  h+=btn('sheet','＋ '+esc(t('mnews_add')),'opt wide',dA({s:'nwpaste'}));
  if(X.P.fail.length||X.P.queue.length)h+='<div class="grp cg">你們貼的</div><div class="card libc">'+X.P.fail.map(function(it){ var rq=reqOf(n,it.reqId);
      return '<div class="librow"><div class="grow"><div class="hsub">'+esc(qLine(rq,it))+'</div><div class="warnline nwfail">'+esc(t('mnews_fail'))+(it.fail?'<br><small>'+esc(t('mnews_fail_why',{why:it.fail}))+'</small>':'')+'</div></div>'+btn('sheet',esc(t('mnews_repaste')),'mini',dA({s:'nwpaste',k:it.id}))+btn('nwdrop',esc(t('mnews_drop')),'mini',dA({k:it.id}))+'</div>'; }).join('')
    +X.P.queue.map(function(rq){ return '<div class="librow"><div class="grow"><div class="hsub">'+(rq.edit?'<span class="tag">'+esc(t('mnews_q_edit'))+'</span> ':'')+esc(qLine(rq,null))+'</div></div><span class="badge todo">'+esc(t('mnews_queue'))+'</span>'+btn('nwdelq',esc(t('mnews_del')),'mini',dA({k:rq.id}))+'</div>'; }).join('')+'</div>';
  h+='<div class="grp cg">現在平板上<span class="rv">'+X.L.length+'／'+SLOTS+'</span></div><div class="card libc">'+(X.L.length?X.L.map(function(x,i){ var it=x.item, ed=X.P.queue.some(function(r){ return r.edit===x.id; });
    return '<div class="librow nrow">'+art(it.art)+'<div class="grow"><div>'+esc(it.text)+'</div><div class="hsub">'+(ed?'<span class="tag">'+esc(t('mnews_editing'))+'</span> ':'')+'第 '+(i+1)+' 則 · '+(x.from!=='cand'?'你們貼的':x.auto?'自動補的':'你們挑的')+(x.day&&x.day!==t0?' · '+md(x.day)+' 的':'')+'</div></div>'+btn('sheet',esc(t('mnews_preview')),'mini',dA({s:'nwprev',k:x.id}))+btn('nwoff',esc(t('mnews_off')),'mini',dA({k:x.id}))+'</div>'; }).join(''):'<div class="hsub py">還沒有，平板會放設定表裡的預設新聞。</div>')+'</div>';
  return h+'<div class="card rows">'+btn('sheet',esc(t('mnews_kw'))+'<span class="rv">'+esc(t('mnews_kw_n',{n:kws().length}))+' ›</span>','row',dA({s:'nwkw'}))+'</div>'+(W?'</section></div>':''); }
/* 等你看的那則能按什麼：重貼的而且原本那則還在平板上，直接換；其他的選今天或明天 */
function readyBtns(it,rq,on){ var rep=rq&&rq.edit&&on.some(function(x){ return x.id===rq.edit; }); return rep?btn('nwapprove','換掉原本那則','mini on',dA({k:it.id})):btn('nwapprove','現在就上','mini on',dA({k:it.id}))+btn('nwapprove','明天上','mini',dA({k:it.id,d:NW.addDays(today(),1)})); }

/* ---------- 抽屜 ---------- */
function H3b(title,back){ return '<div class="sh">'+(back?btn('sheet','‹','link nwback',dA({s:back})):'')+'<h3>'+esc(title)+'</h3><button type="button" class="x" data-a="close" aria-label="關閉">'+'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'; }
function srcLine(it,rq){ var raw=rq?!rq.url&&!!rq.raw:!it.srcUrl; return t(raw?'mnews_src_raw':'mnews_src_url',{who:rq?who(rq.by):'',when:when(it.at)}); }
function qLine(rq,it){ if(!rq)return it&&it.srcUrl?short(it.srcUrl,48):''; var w={who:who(rq.by),when:when(rq.at)};
  return rq.url?t('mnews_q_url',Object.assign({url:short(rq.url,40)},w)):t('mnews_q_raw',Object.assign({t:short(rq.raw,14)},w)); }

/* 貼連結或原文（k＝要重貼的那一則：讀不到的、待核可的、平板上的） */
function pasteSheet(){ var k=V.sheet.k||'', it=k?item(k):null, F=form(k,it), onTab=it&&NW.timeline(D.items,RUN.news,Date.now(),CONF).some(function(x){ return x.id===k; });
  var title=!it?t('mnews_paste_title'):NW.usable(it)?t('mnews_edit_title'):t('mnews_repaste_title'), rq=it?reqOf(NW.normNews(RUN.news),it.reqId):null;
  var src=it?(NW.usable(it)?it.text:(rq&&rq.url)||it.srcUrl||(rq&&short(rq.raw,40))||''):'';
  var h=H3b(title)+'<div class="meta">貼網址或整段新聞都可以。晚上九點多會改寫成一句話，加注音和插圖，轉好再給你看過才上平板。</div>'+(src?'<div class="hsub nworig">'+esc(t('mnews_paste_orig',{src:src}))+'</div>':'');
  h+='<div class="field"><label for="nw-text">'+esc(t('mnews_paste_label'))+'</label><textarea id="nw-text" rows="5" placeholder="'+esc(t('mnews_paste_ph'))+'">'+esc(F.text)+'</textarea></div>'
    +'<div class="field"><label for="nw-note">'+esc(t('mnews_note_label'))+'</label><input type="text" id="nw-note" maxlength="80" value="'+esc(F.note)+'" placeholder="'+esc(t('mnews_note_ph'))+'"></div>';
  var KW=kws(); if(F.cat&&KW.indexOf(F.cat)<0)KW=KW.concat([F.cat]); /* 重貼舊的那則：原本選的（舊類別或已刪的關鍵字）照樣列出來 */
  if(KW.length)h+='<div class="field"><label>'+esc(t('mnews_kw_label'))+'</label><div class="chips">'+KW.map(function(k){ return btn('nwpcat',esc(catName(k)||k),'opt'+(F.cat===k?' on':''),dA({v:k})); }).join('')+'</div></div>';
  return h+btn('nwsubmit',esc(t('mnews_submit')),'primary',dA({k:k}))+'<div class="hint">'+esc(t(onTab?'mnews_edit_keep':'mnews_paste_hint'))+'</div>'; }
/* 表單內容記在 V.nw（抽屜重畫不會洗掉打到一半的字） */
function form(k,it){ var F=V.nw; if(!F||F.k!==k)F=V.nw={k:k,text:'',note:'',cat:it&&it.cat||''}; return F; }
document.addEventListener('input',function(e){ var el=e.target, F=V.nw; if(!F||!el)return; if(el.id==='nw-text')F.text=el.value; else if(el.id==='nw-note')F.note=el.value; });

/* 搜尋關鍵字（v13.6.0）：點一個改字或刪掉，下面新增 */
function kwSheet(){ var K=kws(), seed=!NW.normNews(RUN.news).kw, h=H3b(t('mnews_kw_title'))+'<div class="meta">每天晚上照這些字找適合他的新聞。點一個可以改字或刪掉。</div><div class="chips">';
  K.forEach(function(k,i){ h+=btn('sheet',esc(k),'opt on',dA({s:'nwkwed',k:String(i)})); });
  h+='</div>'+(seed&&K.length?'<div class="hint">'+esc(t('mnews_kw_seed'))+'</div>':'');
  return h+'<div class="field mt"><input type="text" id="nw-kw" aria-label="新的關鍵字" maxlength="'+NW.KW_LEN+'" placeholder="'+esc(t('mnews_kw_add_ph'))+'"></div>'+btn('nwkwadd',esc(t('mnews_kw_add')),'primary')
    +'<div class="hint">'+esc(t('mnews_kw_n',{n:K.length}))+'</div>'; }
function kwEditSheet(){ var K=kws(), i=+V.sheet.k, k=K[i]; if(k==null)return kwSheet();
  return H3b(t('mnews_kw_edit_title'),'nwkw')+'<div class="field"><input type="text" id="nw-kwe" aria-label="關鍵字" maxlength="'+NW.KW_LEN+'" value="'+esc(k)+'"></div>'
    +'<div class="g2 mt">'+btn('nwkwsave',esc(t('mnews_kw_save')),'opt pri',dA({k:String(i)}))+btn('nwkwdel',esc(t('mnews_kw_del')),'opt danger',dA({k:String(i)}))+'</div>'; }
/* 預覽（照駕駛艙等候畫面的排法，注音用 ../star/zhuyin.js） */
function prevSheet(){ var k=V.sheet.k, it=item(k); if(!it)return H3b(t('mnews_prev_title'));
  var X=st(), onTab=X.L.some(function(x){ return x.id===k; }), pend=X.P.ready.some(function(x){ return x.id===k; }), wn=waitName(), Z=window.ZY;
  var txt=Z?Z.html(it.text,it.zhuyin):'<span class="zt"><span class="zp">'+esc(it.text)+'</span></span>';
  var h=H3b(t('mnews_prev_title'))+'<div class="tabprev"><div class="tp-top">'+esc((wn?wn+'・':'')+t('mnews_prev_wait'))+'</div><div class="tp-body">'+art(it.art,'tp-art')+'<p class="tp-txt">'+txt+'</p></div></div>'
    +'<div class="hint">'+esc(t('mnews_prev_hint'))+'</div>';
  if(it.srcUrl&&/^https?:\/\//.test(it.srcUrl))h+='<a class="link sm nwsrc" href="'+esc(it.srcUrl)+'" target="_blank" rel="noopener noreferrer">看原本的新聞：'+esc(it.srcName||short(it.srcUrl,40))+' ↗</a>';
  if(pend)h+='<div class="nbtns mt">'+readyBtns(it,reqOf(X.n,it.reqId),X.L)+'</div><div class="g2 mt">'+btn('sheet',esc(t('mnews_edit')),'opt',dA({s:'nwpaste',k:k}))+btn('nwdrop',esc(t('mnews_drop')),'opt danger',dA({k:k}))+'</div>';
  else if(onTab)h+='<div class="g2 mt">'+btn('sheet',esc(t('mnews_edit')),'opt',dA({s:'nwpaste',k:k}))+btn('nwoff',esc(t('mnews_off')),'opt danger',dA({k:k}))+'</div>';
  return h; }
/* ---------- 動作（寫 live.json news；改完 core 會立刻寫） ---------- */
/* 改 live.json news 一律經這裡：順手把轉過的舊原文拿掉（../star/news.js compact） */
function edit(fn){ MG.newsEdit(function(n){ fn(n); NW.compact(n,D.items,Date.now()); }); }
function rerender(){ if(V.sheet)V.sheet.sig=''; APP.renderSheet(); }
var A=APP.A;
function done(){ if(V.sheet)APP.closeSheet(); APP.render(); }
A.nwday=function(el){ V.nwDay=el.dataset.v; APP.render(); };
/* 點候選：挑了的取消、沒挑的加進來（自動補的點一下＝變成自己挑的）；馬上存 */
A.nwtap=function(el){ var k=el.dataset.k, d=el.dataset.d, P=plan(d), x=P.plan.filter(function(y){ return y.id===k; })[0], ids=P.picked.filter(function(q){ return q===k||!P.plan.some(function(y){ return y.id===q&&y.off; }); }).filter(function(q){ return q===k||P.plan.some(function(y){ return y.id===q; }); }) /* 下架過的不跟著重存，免得又上去 */, i=ids.indexOf(k), room=SLOTS-P.pastes.length, back=x&&x.off;
  if(i>=0&&!back)ids.splice(i,1); else { if(i<0){ if(ids.length>=room){ toast(room>0?'最多挑 '+room+' 則，先點掉一則':'這天已經排滿你們貼的'); return; } ids.push(k); } }
  edit(function(n){ NW.setPick(n,d,ids,nowIso(),me()); }); APP.render(); };
A.nwundo=function(el){ var k=el.dataset.k; edit(function(n){ n.ok=n.ok.filter(function(o){ return o.id!==k; }); n.off.push({id:k,at:nowIso(),by:me()}); }); APP.render(); toast(t('mnews_t_drop')); };
A.nwapprove=function(el){ var k=el.dataset.k, d=el.dataset.d||'', it=item(k); if(!NW.usable(it))return; var rq=reqOf(NW.normNews(RUN.news),it.reqId), before=NW.timeline(D.items,RUN.news,Date.now(),CONF), rep=!d&&rq&&rq.edit&&before.some(function(x){ return x.id===rq.edit; })?rq.edit:'';
  if(d&&plan(d).pastes.length>=SLOTS){ toast('明天已經排滿 '+SLOTS+' 則'); return; }
  edit(function(n){ var at=nowIso(), o={id:k,at:at,by:me()}; if(d)o.day=d; n.ok.push(o); if(rep)n.off.push({id:rep,at:at,by:me()}); });
  var after=NW.timeline(D.items,RUN.news,Date.now(),CONF), gone=before.filter(function(x){ return x.id!==rep&&!after.some(function(y){ return y.id===x.id; }); })[0]; done();
  toast(d?'排好了，'+md(d)+' 早上換上平板':rep?'換好了':'上去了，放第 1 則'+(gone?'；「'+short(gone.item.text,8)+'…」下來了':'')); };
function dropOf(k){ edit(function(n){ n.off.push({id:k,at:nowIso(),by:me()}); }); }
A.nwdrop=function(el){ dropOf(el.dataset.k); done(); toast(t('mnews_t_drop')); };
A.nwoff=function(el){ dropOf(el.dataset.k); done(); toast(t('mnews_t_off',{n:NW.timeline(D.items,RUN.news,Date.now(),CONF).length})); };
A.nwdelq=function(el){ var k=el.dataset.k; edit(function(n){ n.off.push({id:k,at:nowIso(),by:me()}); }); done(); toast(t('mnews_t_del')); };
A.nwpcat=function(el){ var F=V.nw; if(!F)return; var tx=document.getElementById('nw-text'), nt=document.getElementById('nw-note'); if(tx)F.text=tx.value; if(nt)F.note=nt.value; F.cat=F.cat===el.dataset.v?'':el.dataset.v; rerender(); };
A.nwsubmit=function(el){ var k=el.dataset.k||'', it=k?item(k):null, tx=document.getElementById('nw-text'), nt=document.getElementById('nw-note'), F=form(k,it);
  if(tx)F.text=tx.value; if(nt)F.note=nt.value; var v=String(F.text||'').trim(); if(!v){ toast(t('mnews_t_empty')); return; }
  var onTab=it&&NW.timeline(D.items,RUN.news,Date.now(),CONF).some(function(x){ return x.id===k; });
  edit(function(n){ var at=nowIso(), r={id:NW.newId('r'),at:at,by:me()};
    if(/^https?:\/\/\S+$/i.test(v))r.url=v.slice(0,2000); else r.raw=v.slice(0,NW.RAW_MAX);
    if(F.cat)r.cat=F.cat; if(String(F.note||'').trim())r.note=String(F.note).trim().slice(0,200); if(it)r.edit=k;
    n.req.push(r); if(it&&!onTab)n.off.push({id:k,at:at,by:me()}); /* 讀不到的、還沒核可的重貼：原本那筆收起來；平板上的留著，等新的核可再換 */ });
  V.nw=null; done(); toast('收到，晚上九點多轉好，會放在這一頁最上面'); };
/* 搜尋關鍵字（v13.6.0）：整份清單一起寫（news.kw＋kw_at，兩台同時改取後寫的） */
function kwDup(K,k,skip){ var l=k.toLowerCase(); return K.some(function(x,j){ return j!==skip&&x.toLowerCase()===l; }); }
function kwWrite(K){ var L=NW.kwClean(K); edit(function(n){ n.kw=L; n.kw_at=nowIso(); }); }
A.nwkwadd=function(){ var el=document.getElementById('nw-kw'), k=NW.kwOne(el&&el.value), K=kws().slice();
  if(!k){ toast(t('mnews_t_kw_empty')); return; } if(kwDup(K,k,-1)){ toast(t('mnews_t_kw_dup',{k:k})); return; } if(K.length>=NW.KW_MAX){ toast(t('mnews_t_kw_max',{n:NW.KW_MAX})); return; }
  K.push(k); kwWrite(K); if(el)el.value=''; rerender(); toast(t('mnews_t_kw_add',{k:k})); };
A.nwkwsave=function(el){ var i=+el.dataset.k, K=kws().slice(), inp=document.getElementById('nw-kwe'), k=NW.kwOne(inp&&inp.value); if(K[i]==null)return;
  if(!k){ toast(t('mnews_t_kw_empty')); return; } if(kwDup(K,k,i)){ toast(t('mnews_t_kw_dup',{k:k})); return; }
  K[i]=k; kwWrite(K); APP.openSheet('nwkw'); toast(t('mnews_t_kw_save',{k:k})); };
A.nwkwdel=function(el){ var i=+el.dataset.k, K=kws().slice(), k=K[i]; if(k==null)return; if(K.length<=1){ toast(t('mnews_t_kw_min')); return; }
  K.splice(i,1); kwWrite(K); APP.openSheet('nwkw'); toast(t('mnews_t_kw_del',{k:k})); };
['nwtap','nwundo','nwapprove','nwdrop','nwoff','nwdelq','nwsubmit','nwkwadd','nwkwsave','nwkwdel'].forEach(function(a){ APP.LOCKED[a]=1; }); /* 「只看」時擋下會寫入的 */
Object.assign(APP.SHEETS,{nwpaste:pasteSheet,nwkw:kwSheet,nwkwed:kwEditSheet,nwprev:prevSheet});

window.MG_NEWS={title:function(){ return t('mnews_title'); }, page:page, brief:brief, todo:todo, load:load, state:D};
load(); APP.render();
})();
