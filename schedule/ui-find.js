/* 找事件 */
'use strict';
/* ---- v1.90 找事件：搜尋框＋第 7–60 天清單。遠期資料打開面板時才讀、只存在這次開頁的記憶體；只供顯示、開連結與「改日期…」（改到 7 天內某天的待安排），不進排程模型 ---- */
/* FIND.by：沒打字時的排法，w 按週、p 按專案；FIND.po：按專案時展開了哪幾組。兩者關掉面板就還原，下次打開一律從按週開始 */
var FOPEN={}, FIND={open:false,q:'',fc:'',ft:'',lim:10,far:null,from:'',loading:false,err:'',warn:'',at:'',n:0,tot:0,by:'w',po:{}}, FX={}, fOpen={};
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
/* 一個任務的組標題與各列；打字搜尋與按專案展開後共用，兩邊的組標題與縮排才不會走樣。max＝這組最多列幾筆（標題的件數仍是全部） */
function fGrpHtml(g,from,max){ var multi=g.items.length>1, h='';
  if(multi){ var d0=g.items[0].date, d1=g.items[g.items.length-1].date; h+='<div class="fd-wk fd-gh">'+esc(g.key)+'｜'+g.items.length+' 件（'+(d0===d1?md(d0):md(d0)+'–'+md(d1))+'）</div>'; }
  g.items.slice(0,max).forEach(function(e){ var r=findRow(e,e.date<from&&!e.overdue); h+=multi?r.replace('<div class="fd-r','<div class="fd-r fd-in'):r; });
  return h; }
/* 按專案的歸組：Claude 事件看專案名；舊對話事件沒有可靠的專案名，合成一組；其餘（含格式異常）依日曆。key 加字首，避免專案剛好取名「舊對話事件」時混在一起 */
function fProj(e){ return e.kind==='claude'?{key:'p:'+e.project,name:e.project}:(e.oldRev||e.legacy)?{key:'o:',name:'舊對話事件'}:{key:'c:'+e.cal,name:'自建｜'+e.cal}; }
function fProjs(list){ var m={}, ps=[]; list.forEach(function(e){ var k=fProj(e), p=m[k.key]; if(!p){ p=m[k.key]={key:k.key,name:k.name,items:[],late:0}; ps.push(p); } p.items.push(e); if(e.overdue&&e.date<model.today)p.late++; }); /* 逾期數與按週提示行同一算法：「可開」借逾期位置但日期未過的不算 */
  return ps.sort(function(a,b){ return b.items.length-a.items.length||a.name.localeCompare(b.name); }); }
function fProjHtml(p,from){ var open=!!FIND.po[p.key];
  return '<button type="button" class="fd-more" data-fpj="'+esc(p.key)+'" aria-expanded="'+(open?'true':'false')+'" style="display:flex;align-items:baseline;gap:8px;color:var(--fg)"><span aria-hidden="true" style="flex:none;color:var(--muted)">'+(open?'▾':'▸')+'</span><span class="fd-ttl" style="flex:0 1 auto;font-weight:600">'+esc(p.name)+'</span><span class="fd-cnt">'+p.items.length+' 件'+(p.late?'，<span style="color:var(--crit)">逾期 '+p.late+' 件</span>':'')+'</span></button>'
    +(open?fGroup(p.items).map(function(g){ return fGrpHtml(g,from,g.items.length); }).join(''):''); }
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
  document.querySelectorAll('#find [data-fby]').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.fby===FIND.by?'true':'false'); }); /* 只改屬性不重畫按鈕，鍵盤焦點才留得住 */
  var q=FIND.q.trim().toLowerCase(), terms=q?q.split(/\s+/):[], from=farFrom(), byP=!terms.length&&FIND.by==='p'; /* 有打字時一律走搜尋結果，不看切換鈕 */
  if(FIND.err&&!terms.length){ box.innerHTML='<p class="fd-err">'+esc(FIND.err)+'　<button type="button" class="btn" data-freload="1">再讀一次</button></p>'; cs.textContent=''; if(fl)fl.innerHTML=''; return; }
  if(!terms.length&&(FIND.loading||!FIND.far)){ cs.textContent=FIND.loading?'讀取中 '+FIND.n+'/'+FIND.tot:''; box.innerHTML='<p class="fd-none">正在讀取第 7–60 天的事件…</p>'; if(fl)fl.innerHTML=''; return; }
  var near=ALL.filter(function(e){return findable(e)&&(e.overdue||(e.date>=model.today&&e.date<from))}); /* v3.68：7 天內與逾期，打字搜尋與沒打字的提示行共用 */
  var base=terms.length?dedupeRec(near.concat(farEvents())).filter(function(e){return fMatch(e,terms)}):dedupeRec(byP?near.concat(farEvents()):farEvents());
  if(fl)fl.innerHTML=fSel('c',base)+fSel('t',base);
  var list=base.filter(function(e){return (!FIND.fc||e.cal===FIND.fc)&&(!FIND.ft||fType(e)===FIND.ft)}), wk='', h='', gs=null;
  if(terms.length){ gs=fGroup(list); list=[]; gs.forEach(function(g){ list=list.concat(g.items); }); } /* v2.88 規格【三】第 10 條：有打字時依任務分組 */
  var shown=byP?list:list.slice(0,FIND.lim); /* 按專案預設收合，不必再限 10 件 */
  if(byP)h=fProjs(list).map(function(p){ return fProjHtml(p,from); }).join('');
  else if(gs){ var at=0; gs.forEach(function(g){ var n0=at; at+=g.items.length; if(n0<shown.length)h+=fGrpHtml(g,from,shown.length-n0); }); }
  else shown.forEach(function(e){ var w=weekOf(e.date<model.today?model.today:e.date), k=e.date<model.today?'逾期':md(w[0])+'–'+md(w[1]); if(k!==wk){ wk=k; h+='<div class="fd-wk">'+k+'</div>'; } h+=findRow(e,e.date<from&&!e.overdue); });
  if(list.length>shown.length)h+='<button type="button" class="fd-more" data-fmore="1">再顯示 '+(list.length-shown.length)+' 件'+(gs?'':'（到 '+md(list[list.length-1].date)+'）')+' ›</button>';
  var flt=FIND.fc||FIND.ft, nh='';
  if(!terms.length&&!byP){ var nN=0, nM=0; dedupeRec(near).forEach(function(e){ if((FIND.fc&&e.cal!==FIND.fc)||(FIND.ft&&fType(e)!==FIND.ft))return; if(e.overdue&&e.date<model.today)nM++; else nN++; }); if(nN||nM)nh='<p class="fd-none fd-7">7 天內另有 '+nN+' 件、逾期 '+nM+' 件，打字可一起搜</p>'; } /* v3.68：沒打字時提示打字會多列幾件；同系列重複的最早一次必在 7 天內，只在 near 內去重即與打字搜尋同數；照日曆與類型篩選；「可開」借逾期位置但日期未過的算 7 天內，不算逾期 */
  cs.textContent=list.length+' 件'+(terms.length&&FIND.loading?'（遠期讀取中）':terms.length&&FIND.err?'（只含 7 天內與逾期）':!terms.length&&FIND.warn?'｜'+FIND.warn:'');
  box.innerHTML=nh+(h||'<p class="fd-none">'+(terms.length?'找不到符合「'+esc(FIND.q.trim())+'」'+(flt?'且符合篩選':'')+'的未結事件':flt?'沒有符合篩選的事件':byP?'60 天內沒有未結事件':'第 7–60 天沒有未結事件')+'</p>');
  lock(busy||writing); }
function findTop(){ try{ var f=$('find'); if(!f||f.hidden)return; var pin=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pin-h'))||0, ft=f.getBoundingClientRect().top, hb=($('pin')||f).getBoundingClientRect().bottom, y=Math.max(0,Math.round(ft+window.scrollY-pin-8)); if(ft>=hb-1&&ft<=hb+24)return; /* v3.87：面板已緊接頁首下緣（停在頁頂時）就不捲，避免頁首由原位切成黏住而上移 */ if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y); }catch(_){} } /* v3.32 規格【三】第 10 條：打開找事件時捲到面板頂端、貼在頁首下方 */
/* 切換鈕的 flex 寬：窄於 620px 自成一行，兩個篩選才不會被拆到兩行；更寬時縮到字寬、跟搜尋框同一行 */
function renderFind(){ var f=$('find'), b=$('btn-find'); if(b){ b.classList.toggle('on',FIND.open); b.setAttribute('aria-expanded',FIND.open?'true':'false'); }
  if(!f)return; if(!FIND.open||!state.today||!model){ f.innerHTML=''; f.hidden=true; return; } f.hidden=false;
  if(!$('find-q')){ f.innerHTML='<section class="find" aria-label="找事件"><div class="fd-q"><input type="search" id="find-q" autocomplete="off" placeholder="搜尋未結事件（含 7 天內與逾期）" aria-label="搜尋未結事件" title="未輸入時列出第 7–60 天；輸入後一併搜尋 7 天內與逾期"><span role="group" aria-label="沒打字時的排法" style="display:flex;gap:4px;white-space:nowrap;flex:0 0 max(0px,(620px - 100vw)*999);max-width:100%"><button type="button" class="sf" data-fby="w" aria-pressed="true" title="沒打字時依週列出第 7–60 天">按週</button><button type="button" class="sf" data-fby="p" aria-pressed="false" title="沒打字時一個專案一行，含逾期與 7 天內">按專案</button></span><span class="fd-fl" id="find-fl"></span><span class="fd-cnt" id="find-cs"></span></div><div id="find-res"></div></section>'; $('find-q').value=FIND.q; }
  findBody(); }
function farMove(e,date){ if(!e||!e.movable||e.finished||!date)return; if(e.allday&&!e.overdue&&e.date===date){ hint('這件已經在 '+md(date)+' 的待安排'); return; }
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:date}}],'改到 '+md(date)+' 週'+SM.wdName(date)+' 的待安排（原 '+md(e.date)+'）'); }
document.addEventListener('click',function(ev){ var t=ev.target.closest&&ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.id==='btn-find'){ FIND.open=!FIND.open; if(!FIND.open){ FIND.fc=''; FIND.ft=''; FIND.lim=10; FIND.by='w'; FIND.po={}; FOPEN={}; } if(FIND.open&&!FIND.far&&!FIND.loading&&state.today){ renderFind(); loadFar(); } else renderFind(); if(FIND.open)findTop(); return; }
  if(t.dataset.freload){ loadFar(); return; }
  if(t.dataset.fclose){ FIND.open=false; FIND.fc=''; FIND.ft=''; FIND.lim=10; FIND.by='w'; FIND.po={}; renderFind(); return; }
  if(t.dataset.fby){ FIND.by=t.dataset.fby; findBody(); return; }
  if(t.dataset.fpj){ var pk=t.dataset.fpj, had=document.activeElement===t; FIND.po[pk]=!FIND.po[pk]; findBody(); if(had)document.querySelectorAll('#find [data-fpj]').forEach(function(b){ if(b.dataset.fpj===pk)b.focus({preventScroll:true}); }); return; } /* 清單整塊重畫，焦點要還給同一行，鍵盤才能接著收合 */
  if(t.dataset.fmore){ FIND.lim=1e9; findBody(); return; } });
document.addEventListener('click',function(ev){ var r=ev.target.closest&&ev.target.closest('.fd-r[data-fx]'); if(!r||ev.target.closest('select,a,button,input'))return; var id=r.dataset.fx; FOPEN[id]=!FOPEN[id]; findBody(); });
document.addEventListener('input',function(ev){ if(ev.target&&ev.target.id==='lv-why'&&LVP){ LVP.why=ev.target.value; return; } if(ev.target&&ev.target.id==='find-q'){ FIND.q=ev.target.value; FIND.lim=10; findBody(); } });
document.addEventListener('change',function(ev){ var t=ev.target; if(t&&t.dataset&&t.dataset.ff){ if(t.dataset.ff==='c')FIND.fc=t.value; else FIND.ft=t.value; FIND.lim=10; findBody(); return; } if(t&&t.dataset&&t.dataset.fmove!=null){ var e=FX[t.dataset.fmove]||EVX[t.dataset.fmove], v=t.value; t.value=''; if(v)farMove(e,v); } });
