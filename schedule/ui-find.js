/* 找事件 */
'use strict';
/* ---- v1.90 找事件：搜尋框＋第 7–60 天清單。遠期資料打開面板時才讀、只存在這次開頁的記憶體；只供顯示、開連結與「改日期…」（改到 7 天內某天的待安排），不進排程模型 ---- */
var FOPEN={}, FIND={open:false,q:'',fc:'',ft:'',lim:10,far:null,from:'',loading:false,err:'',warn:'',at:'',n:0,tot:0}, FX={}, fOpen={};
function farFrom(){ return SM.addDays(state.today||SM.nowTaipei().slice(0,10),7); }
async function loadFar(){ if(FIND.loading)return; var from=farFrom(), to=SM.addDays(from,54); FIND.loading=true; FIND.fc=''; FIND.ft=''; FIND.lim=10; FIND.err=''; FIND.warn=''; FIND.n=0; FIND.tot=SM.CALS.length; FIND.far=null; findBody();
  try{ var res=await Promise.all(SM.CALS.map(function(c){ return scanCal(c.id,from,to).then(function(r){ FIND.n++; findBody(); return r; },function(e){ FIND.n++; if(c.ro)return {failed:e}; throw e; }); }));
    var far={}, w=[]; SM.CALS.forEach(function(c,i){ var r=res[i]; if(r&&r.failed){ w.push(c.name); far[c.name]=[]; } else far[c.name]=r.map(slim); });
    FIND.far=far; FIND.from=from; FIND.at=SM.nowTaipei().slice(11,16); FIND.warn=w.length?w.join('、')+'日曆讀不到，已略過':''; }
  catch(e){ FIND.err='讀取失敗：'+errText(e)+(fix(e)?'｜'+fix(e):''); }
  FIND.loading=false; findBody(); }
function findable(e){ return !e.skip&&!e.finished&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.isAlarm&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.isStarRem&&!e.isLunchOT&&!e.isEveOT&&!e.lvRec; }
function farEvents(){ if(!FIND.far)return []; var from=FIND.from, raw={}, out=[];
  SM.CALS.forEach(function(c){ (FIND.far[c.name]||[]).forEach(function(ev){ raw[ev.id]={ev:ev,c:c}; }); });
  SM.CALS.forEach(function(c){ (state.events[c.role]||[]).forEach(function(ev){ if(raw[ev.id]||SM.eventDate(ev).date>=from)raw[ev.id]={ev:ev,c:c}; }); }); /* 本頁寫過的以 state 為準：改到 7 天內的就不再列 */
  Object.keys(raw).forEach(function(id){ var x=raw[id], e=SM.parseEvent(x.ev,x.c,false); if(e.date<from||!findable(e))return; out.push(e); });
  var revs=ALL.concat(out).filter(function(r){return r.v2&&!r.v2rem&&r.taskDoc}); out.forEach(function(e){ if(e.v2rem&&!e.fork){ var r=revs.filter(function(x){return x.owner===e.owner})[0]; e.taskDoc=r?r.taskDoc:''; } });
  return out; }
function cmpE(a,b){ return a.date<b.date?-1:a.date>b.date?1:((a.allday?-1:a.s)-(b.allday?-1:b.s))||a.title.localeCompare(b.title); }
function dedupeRec(list){ var seen={}, out=[]; list.slice().sort(cmpE).forEach(function(e){ var r=e.raw&&e.raw.recurringEventId; if(r){ if(seen[r]){ seen[r].recN++; return; } seen[r]=e; } e.recN=1; out.push(e); }); return out; } /* 重複性事件同一系列只列下一次 */
function fMatch(e,terms){ var h=(e.summary+' '+(e.body||'')+' '+(e.owner||'')+' '+(e.project||'')+' '+e.cal).toLowerCase(); return terms.every(function(t){return h.indexOf(t)>=0}); }
/* v2.88 規格【三】第 10 條：任務＝行動提醒取歸屬（②），其餘取標題去掉「✓ 」「開：」「進行中：」與標註後第一個「｜」前；組依最早日期排，組內照日期 */
function fTask(e){ var t=(e.kind==='claude'&&!e.isRev&&!e.fork&&!e.liveEv&&e.owner&&!/^無$/.test(e.owner))?e.owner:dsum(e).replace(/^✓\s*/,'').replace(/^(?:開|進行中)[：:]\s*/,''); return String(t).split(/[｜|]/)[0].trim()||dsum(e); }
function fGroup(list){ var m={}, gs=[]; list.forEach(function(e){ var k=fTask(e); if(!m[k]){ m[k]={key:k,items:[]}; gs.push(m[k]); } m[k].items.push(e); }); return gs; }
function fType(e){ return e.fmtBad?'格式異常':e.liveEv?'進行中':e.isRev?'回訪':e.fork?'開對話':e.kind==='claude'?'提醒':(e.oldRev||e.legacy)?'舊對話事件':'自建行程'; }
var FT_ORD=['格式異常','回訪','開對話','提醒','自建行程','舊對話事件'], FC_ORD=SM.CALS.map(function(c){return c.name});
function findRow(e,near){ FX[e.id]=e;
  var dt=md(e.date)+' '+SM.wdName(e.date), sub=e.project||'', open=!!FOPEN[e.id];
  if(e.recur)sub=(sub?sub+'｜':'')+'重複'; var fw=wtOf(e); if(fw&&fw.k!=='open')sub=(sub?sub+'｜':'')+'等待中'; /* v3.06 規格【三】第 10 條 */
  var act=(e.movable&&!e.finished)?'<select class="mini" data-w data-fmove="'+esc(e.id)+'" aria-label="改到 7 天內哪天的待安排：'+esc(e.title)+'"><option value="">改日期…</option>'+model.days.filter(function(d){return !(e.allday&&!e.overdue&&d.date===e.date)}).map(function(d){ return '<option value="'+d.date+'">'+(d.date===model.today?'今天':md(d.date)+' 週'+SM.wdName(d.date))+(d.work?'｜剩 '+dur(Math.max(0,Math.round(d.left*60))):'｜非工作日')+'</option>'; }).join('')+(function(n){ return n&&!(e.allday&&!e.overdue&&n===e.date)?'<option value="'+n+'">'+nwLabel(n)+'</option>':''; })(nextWeekDay())+'</select>':'<span class="fd-fixed">固定</span>';
  var h='<div class="fd-r'+(open?' open':'')+'" data-fx="'+esc(e.id)+'" title="點一下顯示開對話與日曆連結"><span class="fd-dot '+e.g+'"></span><span class="fd-d'+(e.overdue?' late':'')+'"'+(e.overdue?' title="逾期"':'')+'>'+dt+'</span><span class="fd-ttl">'+(e.allday?'':hm(e.s)+' ')+esc(dsum(e))+(sub?'<span class="fd-p">'+esc(sub)+'</span>':'')+'</span>'+act+'</div>';
  if(open){ var who=e.kind==='claude'&&e.body&&e.body!==e.title?(e.isRev?'對話：':e.fork?'上游：':'歸屬：')+e.body:''; if(/^上游：無$/.test(who))who='';
    h+='<div class="fd-ex">'+evLinks(e).join('')+(who?'<span>'+esc(who)+'</span>':'')+(e.recN>1?'<span>60 天內共 '+e.recN+' 次</span>':'')+(!e.movable&&e.fixedWhy?'<span>不能改日期：'+esc(e.fixedWhy)+'</span>':'')+'</div>'; }
  return h; }
function fSel(kind,base){ var cur=kind==='c'?FIND.fc:FIND.ft, ord=kind==='c'?FC_ORD:FT_ORD, key=kind==='c'?function(e){return e.cal}:fType, other=kind==='c'?function(e){return !FIND.ft||fType(e)===FIND.ft}:function(e){return !FIND.fc||e.cal===FIND.fc};
  var pool=base.filter(other), n={}; pool.forEach(function(e){ var k=key(e); n[k]=(n[k]||0)+1; });
  var ks=ord.filter(function(k){return n[k]||k===cur}), lbl=kind==='c'?'日曆':'類型';
  return '<select data-ff="'+kind+'"'+(cur?' class="on"':'')+' aria-label="依'+lbl+'篩選"><option value="">'+lbl+'：全部 '+pool.length+'</option>'+ks.map(function(k){return '<option value="'+esc(k)+'"'+(k===cur?' selected':'')+'>'+(k===cur?lbl+'：':'')+esc(k)+' '+(n[k]||0)+'</option>'}).join('')+'</select>'; }
function findBody(){ var box=$('find-res'), cs=$('find-cs'), fl=$('find-fl'); if(!box||!model)return; FX={};
  var q=FIND.q.trim().toLowerCase(), terms=q?q.split(/\s+/):[], from=farFrom();
  if(FIND.err&&!terms.length){ box.innerHTML='<p class="fd-err">'+esc(FIND.err)+'　<button type="button" class="btn" data-freload="1">再讀一次</button></p>'; cs.textContent=''; if(fl)fl.innerHTML=''; return; }
  if(!terms.length&&(FIND.loading||!FIND.far)){ cs.textContent=FIND.loading?'讀取中 '+FIND.n+'/'+FIND.tot:''; box.innerHTML='<p class="fd-none">正在讀取第 7–60 天的事件…</p>'; if(fl)fl.innerHTML=''; return; }
  var near=ALL.filter(function(e){return findable(e)&&(e.overdue||(e.date>=model.today&&e.date<from))}); /* v3.68：7 天內與逾期，打字搜尋與沒打字的提示行共用 */
  var base=terms.length?dedupeRec(near.concat(farEvents())).filter(function(e){return fMatch(e,terms)}):dedupeRec(farEvents());
  if(fl)fl.innerHTML=fSel('c',base)+fSel('t',base);
  var list=base.filter(function(e){return (!FIND.fc||e.cal===FIND.fc)&&(!FIND.ft||fType(e)===FIND.ft)}), wk='', h='', gs=null;
  if(terms.length){ gs=fGroup(list); list=[]; gs.forEach(function(g){ list=list.concat(g.items); }); } /* v2.88 規格【三】第 10 條：有打字時依任務分組 */
  var shown=list.slice(0,FIND.lim);
  if(gs){ var at=0; gs.forEach(function(g){ var n0=at; at+=g.items.length; if(n0>=shown.length)return; var multi=g.items.length>1;
      if(multi){ var d0=g.items[0].date, d1=g.items[g.items.length-1].date; h+='<div class="fd-wk fd-gh">'+esc(g.key)+'｜'+g.items.length+' 件（'+(d0===d1?md(d0):md(d0)+'–'+md(d1))+'）</div>'; }
      g.items.slice(0,shown.length-n0).forEach(function(e){ var r=findRow(e,e.date<from&&!e.overdue); h+=multi?r.replace('<div class="fd-r','<div class="fd-r fd-in'):r; }); }); }
  else shown.forEach(function(e){ var w=weekOf(e.date<model.today?model.today:e.date), k=e.date<model.today?'逾期':md(w[0])+'–'+md(w[1]); if(k!==wk){ wk=k; h+='<div class="fd-wk">'+k+'</div>'; } h+=findRow(e,e.date<from&&!e.overdue); });
  if(list.length>shown.length)h+='<button type="button" class="fd-more" data-fmore="1">再顯示 '+(list.length-shown.length)+' 件'+(gs?'':'（到 '+md(list[list.length-1].date)+'）')+' ›</button>';
  var flt=FIND.fc||FIND.ft, nh='';
  if(!terms.length){ var nN=0, nM=0; dedupeRec(near).forEach(function(e){ if((FIND.fc&&e.cal!==FIND.fc)||(FIND.ft&&fType(e)!==FIND.ft))return; if(e.overdue&&e.date<model.today)nM++; else nN++; }); if(nN||nM)nh='<p class="fd-none fd-7">7 天內另有 '+nN+' 件、逾期 '+nM+' 件，打字可一起搜</p>'; } /* v3.68：沒打字時提示打字會多列幾件；同系列重複的最早一次必在 7 天內，只在 near 內去重即與打字搜尋同數；照日曆與類型篩選；「可開」借逾期位置但日期未過的算 7 天內，不算逾期 */
  cs.textContent=list.length+' 件'+(terms.length&&FIND.loading?'（遠期讀取中）':terms.length&&FIND.err?'（只含 7 天內與逾期）':!terms.length&&FIND.warn?'｜'+FIND.warn:'');
  box.innerHTML=nh+(h||'<p class="fd-none">'+(terms.length?'找不到符合「'+esc(FIND.q.trim())+'」'+(flt?'且符合篩選':'')+'的未結事件':flt?'沒有符合篩選的事件':'第 7–60 天沒有未結事件')+'</p>');
  lock(busy||writing); }
function findTop(){ try{ var f=$('find'); if(!f||f.hidden)return; var pin=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pin-h'))||0, ft=f.getBoundingClientRect().top, hb=($('pin')||f).getBoundingClientRect().bottom, y=Math.max(0,Math.round(ft+window.scrollY-pin-8)); if(ft>=hb-1&&ft<=hb+24)return; /* v3.87：面板已緊接頁首下緣（停在頁頂時）就不捲，避免頁首由原位切成黏住而上移 */ if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y); }catch(_){} } /* v3.32 規格【三】第 10 條：打開找事件時捲到面板頂端、貼在頁首下方 */
function renderFind(){ var f=$('find'), b=$('btn-find'); if(b){ b.classList.toggle('on',FIND.open); b.setAttribute('aria-expanded',FIND.open?'true':'false'); }
  if(!f)return; if(!FIND.open||!state.today||!model){ f.innerHTML=''; f.hidden=true; return; } f.hidden=false;
  if(!$('find-q')){ f.innerHTML='<section class="find" aria-label="找事件"><div class="fd-q"><input type="search" id="find-q" autocomplete="off" placeholder="搜尋未結事件（含 7 天內與逾期）" aria-label="搜尋未結事件" title="未輸入時列出第 7–60 天；輸入後一併搜尋 7 天內與逾期"><span class="fd-fl" id="find-fl"></span><span class="fd-cnt" id="find-cs"></span></div><div id="find-res"></div></section>'; $('find-q').value=FIND.q; }
  findBody(); }
function farMove(e,date){ if(!e||!e.movable||e.finished||!date)return; if(e.allday&&!e.overdue&&e.date===date){ hint('這件已經在 '+md(date)+' 的待安排'); return; }
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:date}}],'改到 '+md(date)+' 週'+SM.wdName(date)+' 的待安排（原 '+md(e.date)+'）'); }
document.addEventListener('click',function(ev){ var t=ev.target.closest&&ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.id==='btn-find'){ FIND.open=!FIND.open; if(!FIND.open){ FIND.fc=''; FIND.ft=''; FIND.lim=10; FOPEN={}; } if(FIND.open&&!FIND.far&&!FIND.loading&&state.today){ renderFind(); loadFar(); } else renderFind(); if(FIND.open)findTop(); return; }
  if(t.dataset.freload){ loadFar(); return; }
  if(t.dataset.fclose){ FIND.open=false; FIND.fc=''; FIND.ft=''; FIND.lim=10; renderFind(); return; }
  if(t.dataset.fmore){ FIND.lim=1e9; findBody(); return; } });
document.addEventListener('click',function(ev){ var r=ev.target.closest&&ev.target.closest('.fd-r[data-fx]'); if(!r||ev.target.closest('select,a,button,input'))return; var id=r.dataset.fx; FOPEN[id]=!FOPEN[id]; findBody(); });
document.addEventListener('input',function(ev){ if(ev.target&&ev.target.id==='lv-why'&&LVP){ LVP.why=ev.target.value; return; } if(ev.target&&ev.target.id==='find-q'){ FIND.q=ev.target.value; FIND.lim=10; findBody(); } });
document.addEventListener('change',function(ev){ var t=ev.target; if(t&&t.dataset&&t.dataset.ff){ if(t.dataset.ff==='c')FIND.fc=t.value; else FIND.ft=t.value; FIND.lim=10; findBody(); return; } if(t&&t.dataset&&t.dataset.fmove!=null){ var e=FX[t.dataset.fmove]||EVX[t.dataset.fmove], v=t.value; t.value=''; if(v)farMove(e,v); } });
