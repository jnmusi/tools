/* 星星管理室 v13.5.1 早餐新聞：右上選單「早餐新聞」與它的抽屜（貼連結或原文、待核可、平板上、本週候選、興趣類別、預覽、週日晚上的提醒）。
   這支手機不能寫設定試算表、也叫不到改寫：貼的東西存進 live.json 的 news.req，排程任務讀了改寫成一句話＋注音＋插圖，寫進設定表 news 分頁；
   大人在這裡按「上傳」才寫 news.ok，平板照 ../star/news.js 的 timeline 決定放哪三則（新核可的放第一、最舊的掉出去；下架＝news.off）。
   候選（news 分頁 kind=cand，排程每週照勾的興趣類別找）勾好寫 news.picks[該週一]（v13.5.1 起按週存，勾下週不會洗掉這週的）；沒勾的到該週一 meta news_auto_at（預設 06:00）自動上排在最前面的三則，
   前一天 meta news_remind_at（預設 20:00）起打開時跳一次提醒（每台手機每週一次，記在 localStorage mg-news-remind）。
   畫面上的字都可由設定表 texts 的 mnews_* 改；這裡只放鍵名與中性的預設字。類別名稱與說明只在設定表 news_cats。 */
(function(){
'use strict';
var MG=window.MG, APP=window.MG_APP, NW=window.STAR_NEWS, ENV=window.MANAGE_ENV||{};
if(!MG||!APP||!NW)return;
var ST=MG.ST, RUN=MG.RUN, V=APP.V, esc=MG.esc, md=MG.md, btn=APP.btn, dA=APP.dA, toast=APP.toast, CONF=NW.conf||NW.DEF_CONF;
var REMIND_KEY='mg-news-remind', RELOAD_MS=60000, EVERY_MS=10*60000;
/* 畫面上的字：texts 有填用 texts，沒填用這裡的中性預設 */
var K={
  mnews_menu:'新聞', mnews_title:'新聞', mnews_intro:'平板在等候步驟輪流放這幾則，一則一句話加注音和插圖。', mnews_add:'貼連結或原文',
  mnews_pending:'待核可 · {n} 則可以上', mnews_pending_tag:'待核可 {n}', mnews_none:'沒有待處理的',
  mnews_approve:'上傳', mnews_preview:'預覽', mnews_drop:'不要', mnews_warn:'⚠ 屬於：{type}',
  mnews_src_url:'{who}貼的連結・{when} 轉好', mnews_src_raw:'{who}貼的原文・{when} 轉好',
  mnews_fail:'排程讀不到這個網頁，請改貼原文', mnews_fail_why:'原因：{why}', mnews_repaste:'改貼原文',
  mnews_queue:'等排程轉', mnews_q_url:'{url}（{who} {when} 貼）', mnews_q_raw:'貼的原文：{t}…（{who} {when} 貼）', mnews_q_edit:'重貼', mnews_del:'刪掉',
  mnews_on:'平板上 · {n}／{max}', mnews_on_none:'平板上還沒有這裡的新聞，會放設定表的預設新聞。',
  mnews_on_paste:'第 {i} 則・{md} 起・你們貼的', mnews_on_cand:'第 {i} 則・{md} 起・候選', mnews_editing:'重貼中', mnews_off:'下架',
  mnews_cand_grp:'本週候選', mnews_cand_row:'{md} 找的 {n} 則', mnews_cand_picked:'已勾 {n}／{need}', mnews_cand_nopick:'還沒勾', mnews_cand_none:'還沒有候選',
  mnews_cand_next:'{md} 起換成勾的這幾則', mnews_remind_line:'候選還沒勾，{md} 會自動上排在最前面的 {n} 則',
  mnews_cats:'興趣類別', mnews_cats_n:'勾 {n} 類', mnews_hint:'候選沒勾的話，會自動上排在最前面的 {n} 則。',
  mnews_loading:'讀取中…', mnews_read_err:'新聞分頁讀不到：{err}', mnews_no_tab:'設定表還沒有新聞分頁，排程第一次寫入後才會有。',
  mnews_paste_title:'貼連結或原文', mnews_repaste_title:'改貼原文', mnews_edit_title:'重貼這一則',
  mnews_paste_meta:'貼網址或直接貼新聞文字都可以。排程改寫成一句話、注音和插圖，轉好會出現在「待核可」。', mnews_paste_orig:'原本：{src}',
  mnews_paste_label:'連結或新聞原文', mnews_paste_ph:'https://… 或貼上整段文字', mnews_note_label:'想讓他知道的重點（可不填）', mnews_note_ph:'',
  mnews_cat_label:'類別（可不選）', mnews_submit:'送出', mnews_paste_hint:'有些網頁排程讀不到，直接貼文字最穩。', mnews_edit_keep:'原本那則先留在平板上，新的轉好、核可後換在同一格。',
  mnews_t_empty:'還沒貼東西', mnews_t_sent:'收到，轉好會出現在待核可', mnews_t_on:'已上傳，放第 1 則', mnews_t_on_rep:'已上傳，換掉原本那則',
  mnews_t_pushed:'已上傳，放第 1 則；最舊的「{t}」下架', mnews_t_drop:'這則不上平板', mnews_t_off:'已下架，平板剩 {n} 則', mnews_t_del:'已刪掉',
  mnews_t_max:'最多勾 {n} 則，先取消一則', mnews_t_cand_later:'這 {n} 則 {md} 起上平板', mnews_t_cand_now:'這 {n} 則已上傳', mnews_t_cat_min:'至少勾一類',
  mnews_cand_title:'本週候選', mnews_cand_meta:'{found} 照勾的類別找的。勾 {need} 則，{md} 起換上平板。', mnews_cand_meta_live:'{found} 照勾的類別找的。勾 {need} 則，勾好就換上平板。',
  mnews_cand_go:'這 {n} 則上傳（{md} 起）', mnews_cand_go_now:'這 {n} 則上傳', mnews_cand_more:'還要勾 {n} 則',
  mnews_cats_title:'興趣類別', mnews_cats_meta:'排程照勾到的類別找候選。',
  mnews_prev_title:'平板上會長這樣', mnews_prev_hint:'示意：注音在字右邊由上往下、聲調在右側。實際字級照平板。', mnews_prev_wait:'等候中', mnews_edit:'重貼',
  mnews_remind_title:'候選還沒勾', mnews_remind_meta:'{md} 早上會自動上這 {n} 則：', mnews_remind_change:'換', mnews_remind_ok:'就這樣', mnews_me:'你'
};
function t(k,vars){ return APP.T(k,vars||{},K[k]); }
function nowIso(){ return new Date().toISOString(); }
function me(){ return String(ENV.email||'').trim()||'phone'; }

/* ---------- 讀設定表 news、news_cats ---------- */
var D={items:[],cats:[],has:{news:true,cats:true},at:0,busy:false,err:''};
function load(){ if(D.busy||!MG.tokenOk())return; D.busy=true;
  NW.read().then(function(r){ D.items=r.items||[]; D.cats=r.cats||[]; D.has=r.has||{}; D.err=''; },function(e){ D.err=MG.errText(e); })
    .then(function(){ D.busy=false; D.at=Date.now(); APP.render(); remindCheck(); }); }
function stale(){ return Date.now()-D.at>RELOAD_MS; }
setInterval(function(){ if(document.visibilityState==='visible'&&Date.now()-D.at>EVERY_MS)load(); remindCheck(); },30000);
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'&&stale())load(); });

/* ---------- 算好的狀態 ---------- */
function st(){ var n=RUN.news, now=Date.now(); return { n:NW.normNews(n), P:NW.pending(D.items,n), L:NW.timeline(D.items,n,now,CONF), C:NW.cand(D.items,n,now,CONF) }; }
function item(id){ return D.items.filter(function(x){ return x.id===id; })[0]||null; }
function reqOf(n,id){ return n.req.filter(function(r){ return r.id===id; })[0]||null; }
function when(iso){ var ms=Date.parse(iso||''); if(!ms)return ''; var p=NW.tp(ms); return md(p.date)+' '+p.hm; }
/* 誰貼的：meta news_by_labels（選填，「帳號=稱呼」用「,」或「、」分隔）；沒有就這支手機＝texts mnews_me，別人＝帳號 @ 前面 */
var LABELS=(function(){ var o={}; String((ST.meta||{}).news_by_labels||'').split(/[,，、]/).forEach(function(x){ var m=x.split('='); if(m.length===2&&m[0].trim()&&m[1].trim())o[m[0].trim().toLowerCase()]=m[1].trim(); }); return o; })();
function who(by){ by=String(by||'').trim(); if(!by)return ''; var l=LABELS[by.toLowerCase()]; if(l)return l; if(by===me())return t('mnews_me'); return by.split('@')[0]; }
function art(a,cls){ var sa=NW.safeArt(a); return sa?'<img class="'+(cls||'pa')+'" alt="" src="'+NW.artSrc(sa)+'">':'<span class="'+(cls||'pa')+' noart" aria-hidden="true"></span>'; }
function catName(id){ var c=D.cats.filter(function(x){ return x.id===id; })[0]; return c?c.name:''; }
function short(s,n){ s=String(s||'').replace(/\s+/g,' ').trim(); return Array.from(s).slice(0,n).join(''); }
function waitName(){ var o=null; ['M','N'].forEach(function(sl){ (ST.steps['new'][sl]||[]).forEach(function(x){ if(!o&&x.news&&x.kind==='wait')o=x; }); }); return o?o.k:''; }

/* ---------- 選單那一行 ---------- */
function menuRow(){ if(!D.at&&!D.busy)load(); var n=NW.pending(D.items,RUN.news).ready.length;
  return btn('sheet',esc(t('mnews_menu'))+'<span class="rv">'+(n?'<span class="tagw">'+esc(t('mnews_pending_tag',{n:n}))+'</span> ':'')+'›</span>','row nwmenu',dA({s:'news'})); }

/* ---------- 抽屜 ---------- */
function H3b(title,back){ return '<div class="sh">'+(back?btn('sheet','‹','link nwback',dA({s:back})):'')+'<h3>'+esc(title)+'</h3><button type="button" class="x" data-a="close" aria-label="關閉">'+'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'; }
function newsSheet(){ if(stale())load(); var X=st(), n=X.n, P=X.P, L=X.L, C=X.C;
  var h=H3b(t('mnews_title'),'menu')+'<div class="meta">'+esc(t('mnews_intro'))+'</div>'+btn('sheet',esc(t('mnews_add')),'opt wide',dA({s:'nwpaste'}));
  if(D.err)h+='<div class="warnline">'+esc(t('mnews_read_err',{err:D.err}))+'</div>';
  else if(!D.at)h+='<div class="meta mt">'+esc(t('mnews_loading'))+'</div>';
  else if(D.has.news===false)h+='<div class="hint">'+esc(t('mnews_no_tab'))+'</div>';
  /* 待核可：改寫好的（含不適合類型的提醒）、讀不到的、還沒轉的 */
  h+='<div class="grp">'+esc(t('mnews_pending',{n:P.ready.length}))+'</div>';
  if(!P.ready.length&&!P.fail.length&&!P.queue.length)h+='<div class="hsub nwempty">'+esc(t('mnews_none'))+'</div>';
  P.ready.forEach(function(it){ var rq=reqOf(n,it.reqId);
    h+='<div class="librow nrow">'+art(it.art)+'<div class="grow"><div>'+esc(it.text)+'</div><div class="hsub">'+(it.warn?'<span class="tagw">'+esc(t('mnews_warn',{type:it.warn}))+'</span> ':'')+esc(srcLine(it,rq))+'</div></div>'
      +'<div class="col2">'+btn('nwapprove',esc(t('mnews_approve')),'mini on',dA({k:it.id}))+btn('sheet',esc(t('mnews_preview')),'mini',dA({s:'nwprev',k:it.id}))+btn('nwdrop',esc(t('mnews_drop')),'mini',dA({k:it.id}))+'</div></div>'; });
  P.fail.forEach(function(it){ var rq=reqOf(n,it.reqId);
    h+='<div class="librow"><div class="grow"><div class="hsub">'+esc(qLine(rq,it))+'</div><div class="warnline nwfail">'+esc(t('mnews_fail'))+(it.fail?'<br><small>'+esc(t('mnews_fail_why',{why:it.fail}))+'</small>':'')+'</div></div>'+btn('sheet',esc(t('mnews_repaste')),'mini',dA({s:'nwpaste',k:it.id}))+'</div>'; });
  P.queue.forEach(function(rq){
    h+='<div class="librow"><div class="grow"><div class="hsub">'+(rq.edit?'<span class="tag">'+esc(t('mnews_q_edit'))+'</span> ':'')+esc(qLine(rq,null))+'</div></div><span class="badge todo">'+esc(t('mnews_queue'))+'</span>'+btn('nwdelq',esc(t('mnews_del')),'mini',dA({k:rq.id}))+'</div>'; });
  /* 平板上 */
  h+='<div class="grp">'+esc(t('mnews_on',{n:L.length,max:NW.SLOTS}))+'</div>';
  if(!L.length&&D.at)h+='<div class="hsub nwempty">'+esc(t('mnews_on_none'))+'</div>';
  L.forEach(function(x,i){ var it=x.item, ed=P.queue.some(function(r){ return r.edit===x.id; });
    h+='<div class="librow nrow">'+art(it.art)+'<div class="grow"><div>'+esc(it.text)+'</div><div class="hsub">'+(ed?'<span class="tag">'+esc(t('mnews_editing'))+'</span> ':'')+esc(t(x.from==='cand'?'mnews_on_cand':'mnews_on_paste',{i:i+1,md:md(NW.tp(x.on).date)}))+'</div></div>'
      +btn('sheet',esc(t('mnews_preview')),'mini',dA({s:'nwprev',k:x.id}))+btn('nwoff',esc(t('mnews_off')),'mini',dA({k:x.id}))+'</div>'; });
  /* 本週候選、興趣類別 */
  h+='<div class="grp">'+esc(t('mnews_cand_grp'))+'</div>';
  if(C){ h+=btn('sheet',esc(t('mnews_cand_row',{md:md(C.found),n:C.list.length}))+'<span class="rv">'+esc(C.picked?t('mnews_cand_picked',{n:C.picked.length,need:C.need}):t('mnews_cand_nopick'))+' ›</span>','row',dA({s:'nwcand'}));
    if(C.remind)h+='<div class="warnline">'+esc(t('mnews_remind_line',{md:md(C.week),n:C.need}))+'</div>';
    else if(C.picked&&!C.live)h+='<div class="hint">'+esc(t('mnews_cand_next',{md:md(C.week)}))+'</div>'; }
  else if(D.at)h+='<div class="hsub nwempty">'+esc(t('mnews_cand_none'))+'</div>';
  var on=NW.catsOn(D.cats,n);
  if(D.cats.length)h+=btn('sheet',esc(t('mnews_cats'))+'<span class="rv">'+esc(t('mnews_cats_n',{n:on.length}))+' ›</span>','row',dA({s:'nwcats'}));
  return h+'<div class="hint">'+esc(t('mnews_hint',{n:NW.PICK_N}))+'</div>'; }
function srcLine(it,rq){ var raw=rq?!rq.url&&!!rq.raw:!it.srcUrl; return t(raw?'mnews_src_raw':'mnews_src_url',{who:rq?who(rq.by):'',when:when(it.at)}); }
function qLine(rq,it){ if(!rq)return it&&it.srcUrl?short(it.srcUrl,48):''; var w={who:who(rq.by),when:when(rq.at)};
  return rq.url?t('mnews_q_url',Object.assign({url:short(rq.url,40)},w)):t('mnews_q_raw',Object.assign({t:short(rq.raw,14)},w)); }

/* 貼連結或原文（k＝要重貼的那一則：讀不到的、待核可的、平板上的） */
function pasteSheet(){ var k=V.sheet.k||'', it=k?item(k):null, F=form(k,it), onTab=it&&NW.timeline(D.items,RUN.news,Date.now(),CONF).some(function(x){ return x.id===k; });
  var title=!it?t('mnews_paste_title'):NW.usable(it)?t('mnews_edit_title'):t('mnews_repaste_title'), rq=it?reqOf(NW.normNews(RUN.news),it.reqId):null;
  var src=it?(NW.usable(it)?it.text:(rq&&rq.url)||it.srcUrl||(rq&&short(rq.raw,40))||''):'';
  var h=H3b(title,'news')+'<div class="meta">'+esc(t('mnews_paste_meta'))+'</div>'+(src?'<div class="hsub nworig">'+esc(t('mnews_paste_orig',{src:src}))+'</div>':'');
  h+='<div class="field"><label for="nw-text">'+esc(t('mnews_paste_label'))+'</label><textarea id="nw-text" rows="5" placeholder="'+esc(t('mnews_paste_ph'))+'">'+esc(F.text)+'</textarea></div>'
    +'<div class="field"><label for="nw-note">'+esc(t('mnews_note_label'))+'</label><input type="text" id="nw-note" maxlength="80" value="'+esc(F.note)+'" placeholder="'+esc(t('mnews_note_ph'))+'"></div>';
  if(D.cats.length)h+='<div class="field"><label>'+esc(t('mnews_cat_label'))+'</label><div class="chips">'+D.cats.map(function(c){ return btn('nwpcat',esc(c.name),'opt'+(F.cat===c.id?' on':''),dA({v:c.id})); }).join('')+'</div></div>';
  return h+btn('nwsubmit',esc(t('mnews_submit')),'primary',dA({k:k}))+'<div class="hint">'+esc(t(onTab?'mnews_edit_keep':'mnews_paste_hint'))+'</div>'; }
/* 表單內容記在 V.nw（抽屜重畫不會洗掉打到一半的字） */
function form(k,it){ var F=V.nw; if(!F||F.k!==k)F=V.nw={k:k,text:'',note:'',cat:it&&it.cat||''}; return F; }
document.addEventListener('input',function(e){ var el=e.target, F=V.nw; if(!F||!el)return; if(el.id==='nw-text')F.text=el.value; else if(el.id==='nw-note')F.note=el.value; });

/* 本週候選 */
function candSheet(){ var C=NW.cand(D.items,RUN.news,Date.now(),CONF); if(!C)return H3b(t('mnews_cand_title'),'news')+'<div class="meta">'+esc(t('mnews_cand_none'))+'</div>';
  var P=V.nwPick; if(!P||P.week!==C.week)P=V.nwPick={week:C.week,ids:(C.picked||[]).slice()};
  var h=H3b(t('mnews_cand_title'),'news')+'<div class="meta">'+esc(t(C.live?'mnews_cand_meta_live':'mnews_cand_meta',{found:md(C.found),need:C.need,md:md(C.week)}))+'</div>';
  C.list.forEach(function(c){ var on=P.ids.indexOf(c.id)>=0, meta=[catName(c.cat)||c.cat,c.srcName,c.srcDate].filter(Boolean).join('・');
    h+='<button type="button" class="ckrow nck'+(on?' on':'')+'" data-a="nwpick"'+dA({k:c.id})+'><span class="bx">'+(on?'✓':'')+'</span>'+art(c.art)+'<span class="grow"><span class="nct">'+esc(c.text)+'</span><span class="hsub">'+esc(meta)+'</span></span></button>'
      +(c.srcUrl&&/^https?:\/\//.test(c.srcUrl)?'<a class="link sm nwsrc" href="'+esc(c.srcUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(c.srcName||short(c.srcUrl,40))+' ↗</a>':''); });
  var k=P.ids.length, ok=k===C.need;
  return h+btn('nwusecand',esc(ok?t(C.live?'mnews_cand_go_now':'mnews_cand_go',{n:k,md:md(C.week)}):t('mnews_cand_more',{n:C.need-k})),'primary',ok?'':' disabled'); }
/* 興趣類別 */
function catsSheet(){ var on=NW.catsOn(D.cats,RUN.news), h=H3b(t('mnews_cats_title'),'news')+'<div class="meta">'+esc(t('mnews_cats_meta'))+'</div><div class="chips">';
  D.cats.forEach(function(c){ h+=btn('nwcat',esc(c.name),'opt'+(on.indexOf(c.id)>=0?' on':''),dA({v:c.id})+(c.note?' title="'+esc(c.note)+'"':'')); });
  return h+'</div><div class="hint">'+esc(t('mnews_cats_n',{n:on.length}))+'</div>'; }
/* 預覽（照駕駛艙等候畫面的排法，注音用 ../star/zhuyin.js） */
function prevSheet(){ var k=V.sheet.k, it=item(k); if(!it)return H3b(t('mnews_prev_title'),'news');
  var X=st(), onTab=X.L.some(function(x){ return x.id===k; }), pend=X.P.ready.some(function(x){ return x.id===k; }), wn=waitName(), Z=window.ZY;
  var txt=Z?Z.html(it.text,it.zhuyin):'<span class="zt"><span class="zp">'+esc(it.text)+'</span></span>';
  var h=H3b(t('mnews_prev_title'),it.kind==='cand'&&!onTab?'nwcand':'news')+'<div class="tabprev"><div class="tp-top">'+esc((wn?wn+'・':'')+t('mnews_prev_wait'))+'</div><div class="tp-body">'+art(it.art,'tp-art')+'<p class="tp-txt">'+txt+'</p></div></div>'
    +'<div class="hint">'+esc(t('mnews_prev_hint'))+'</div>';
  if(pend)h+='<div class="g3 mt">'+btn('nwapprove',esc(t('mnews_approve')),'opt pri',dA({k:k}))+btn('sheet',esc(t('mnews_edit')),'opt',dA({s:'nwpaste',k:k}))+btn('nwdrop',esc(t('mnews_drop')),'opt danger',dA({k:k}))+'</div>';
  else if(onTab)h+='<div class="g2 mt">'+btn('sheet',esc(t('mnews_edit')),'opt',dA({s:'nwpaste',k:k}))+btn('nwoff',esc(t('mnews_off')),'opt danger',dA({k:k}))+'</div>';
  return h; }
/* 前一天晚上的提醒：列出沒勾會自動上的那幾則，可以換 */
function remindSheet(){ var C=NW.cand(D.items,RUN.news,Date.now(),CONF); if(!C)return '';
  var h=H3b(t('mnews_remind_title'))+'<div class="meta">'+esc(t('mnews_remind_meta',{md:md(C.week),n:C.top.length}))+'</div>';
  C.top.forEach(function(c){ h+='<div class="librow nrow">'+art(c.art)+'<div class="grow"><div>'+esc(c.text)+'</div><div class="hsub">'+esc(catName(c.cat)||c.cat)+'</div></div></div>'; });
  return h+'<div class="g2 mt">'+btn('sheet',esc(t('mnews_remind_change')),'opt',dA({s:'nwcand'}))+btn('close',esc(t('mnews_remind_ok')),'opt pri')+'</div>'; }
function remindCheck(){ if(!D.at||V.sheet||V.page)return; var C=NW.cand(D.items,RUN.news,Date.now(),CONF); if(!C||!C.remind)return;
  try{ if(localStorage.getItem(REMIND_KEY)===C.week)return; localStorage.setItem(REMIND_KEY,C.week); }catch(e){ return; }
  APP.openSheet('nwremind'); }

/* ---------- 動作（寫 live.json news；改完 core 會立刻寫） ---------- */
/* 改 live.json news 一律經這裡：順手把轉過的舊原文拿掉（../star/news.js compact） */
function edit(fn){ MG.newsEdit(function(n){ fn(n); NW.compact(n,D.items,Date.now()); }); }
function rerender(){ if(V.sheet)V.sheet.sig=''; APP.renderSheet(); }
var A=APP.A;
A.nwapprove=function(el){ var k=el.dataset.k, it=item(k); if(!NW.usable(it))return; var now0=Date.now(), before=NW.timeline(D.items,RUN.news,now0,CONF), rep='';
  edit(function(n){ var at=nowIso(), rq=reqOf(n,it.reqId); n.ok.push({id:k,at:at,by:me()});
    if(rq&&rq.edit&&before.some(function(x){ return x.id===rq.edit; })){ rep=rq.edit; n.off.push({id:rq.edit,at:at,by:me()}); } });
  var after=NW.timeline(D.items,RUN.news,Date.now(),CONF), gone=before.filter(function(x){ return x.id!==rep&&!after.some(function(y){ return y.id===x.id; }); })[0];
  if(V.sheet&&V.sheet.s==='nwprev')APP.openSheet('news'); else rerender();
  toast(rep?t('mnews_t_on_rep'):gone?t('mnews_t_pushed',{t:short(gone.item.text,8)+'…'}):t('mnews_t_on')); };
A.nwdrop=function(el){ var k=el.dataset.k; edit(function(n){ n.off.push({id:k,at:nowIso(),by:me()}); }); if(V.sheet&&V.sheet.s==='nwprev')APP.openSheet('news'); else rerender(); toast(t('mnews_t_drop')); };
A.nwoff=function(el){ var k=el.dataset.k; edit(function(n){ n.off.push({id:k,at:nowIso(),by:me()}); });
  if(V.sheet&&V.sheet.s==='nwprev')APP.openSheet('news'); else rerender(); toast(t('mnews_t_off',{n:NW.timeline(D.items,RUN.news,Date.now(),CONF).length})); };
A.nwdelq=function(el){ var k=el.dataset.k; edit(function(n){ n.off.push({id:k,at:nowIso(),by:me()}); }); rerender(); toast(t('mnews_t_del')); };
A.nwpcat=function(el){ var F=V.nw; if(!F)return; var tx=document.getElementById('nw-text'), nt=document.getElementById('nw-note'); if(tx)F.text=tx.value; if(nt)F.note=nt.value; F.cat=F.cat===el.dataset.v?'':el.dataset.v; rerender(); };
A.nwsubmit=function(el){ var k=el.dataset.k||'', it=k?item(k):null, tx=document.getElementById('nw-text'), nt=document.getElementById('nw-note'), F=form(k,it);
  if(tx)F.text=tx.value; if(nt)F.note=nt.value; var v=String(F.text||'').trim(); if(!v){ toast(t('mnews_t_empty')); return; }
  var onTab=it&&NW.timeline(D.items,RUN.news,Date.now(),CONF).some(function(x){ return x.id===k; });
  edit(function(n){ var at=nowIso(), r={id:NW.newId('r'),at:at,by:me()};
    if(/^https?:\/\/\S+$/i.test(v))r.url=v.slice(0,2000); else r.raw=v.slice(0,NW.RAW_MAX);
    if(F.cat)r.cat=F.cat; if(String(F.note||'').trim())r.note=String(F.note).trim().slice(0,200); if(it)r.edit=k;
    n.req.push(r); if(it&&!onTab)n.off.push({id:k,at:at,by:me()}); /* 讀不到的、還沒核可的重貼：原本那筆收起來；平板上的留著，等新的核可再換 */ });
  V.nw=null; APP.openSheet('news'); toast(t('mnews_t_sent')); };
A.nwpick=function(el){ var C=NW.cand(D.items,RUN.news,Date.now(),CONF), P=V.nwPick, k=el.dataset.k; if(!C||!P)return; var i=P.ids.indexOf(k);
  if(i>=0)P.ids.splice(i,1); else { if(P.ids.length>=C.need){ toast(t('mnews_t_max',{n:C.need})); return; } P.ids.push(k); } rerender(); };
A.nwusecand=function(){ var C=NW.cand(D.items,RUN.news,Date.now(),CONF), P=V.nwPick; if(!C||!P)return; if(P.week!==C.week){ rerender(); return; } if(P.ids.length!==C.need)return; /* 勾選頁開著時換了一週候選：重畫成新的那週，不寫 */
  var ids=C.list.filter(function(c){ return P.ids.indexOf(c.id)>=0; }).map(function(c){ return c.id; }), live=Date.now()>=C.mon;
  edit(function(n){ NW.setPick(n,C.week,ids,nowIso(),me()); }); V.nwPick=null; APP.openSheet('news'); /* 寫 picks[C.week]（勾選頁顯示的那週） */
  toast(live?t('mnews_t_cand_now',{n:ids.length}):t('mnews_t_cand_later',{n:ids.length,md:md(C.week)})); };
A.nwcat=function(el){ var id=el.dataset.v, on=NW.catsOn(D.cats,RUN.news).slice(), i=on.indexOf(id);
  if(i>=0){ if(on.length<=1){ toast(t('mnews_t_cat_min')); return; } on.splice(i,1); } else on.push(id);
  var order=D.cats.map(function(c){ return c.id; }); on.sort(function(a,b){ return order.indexOf(a)-order.indexOf(b); });
  edit(function(n){ n.cats=on; n.cats_at=nowIso(); }); rerender(); };
['nwapprove','nwdrop','nwoff','nwdelq','nwsubmit','nwusecand','nwcat'].forEach(function(a){ APP.LOCKED[a]=1; }); /* 「只看」時擋下會寫入的 */
Object.assign(APP.SHEETS,{news:newsSheet,nwpaste:pasteSheet,nwcand:candSheet,nwcats:catsSheet,nwprev:prevSheet,nwremind:remindSheet});

window.MG_NEWS={menuRow:menuRow, load:load, state:D};
load();
})();
