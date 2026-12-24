/* 待辦四個分頁、當天設定面板的開合、下拉改按鈕 */
'use strict';
var SEC={}, SLOT={}, UZO=null; /* v3.63：用量列手動開合（null＝沒點過，照預設） */ document.addEventListener('toggle',function(ev){ var d=ev.target; if(d&&d.dataset&&d.dataset.sec)SEC[d.dataset.sec]=d.open; },true);
/* v3.23 規格【三】第 18 條 (2)(4)：休假列；要處理、待安排、等待中、已完成合成「待辦」，裡面用分頁切換｜v3.27：休假列所有寬度都不放關閉鈕、整天顯示，先前的關閉紀錄不套用（第 18 條 (2)） */ 
try{ localStorage.removeItem('tools-schedule-peer-ack-v1'); }catch(_){}
function uzFix(){ try{ return !!(window.matchMedia&&matchMedia('(min-width:900px)').matches); }catch(_){ return false; } }
function midTop(day){ var a=nowHtml(day), b=peerBlock(day)+uzRowHtml(day); if(!a)return b; return '<div class="mid2"><div class="mid2-l">'+a+'</div>'+(b?'<div class="mid2-r">'+b+'</div>':'')+'</div>'; } /* v3.25 規格【三】第 18 條：寬 900px 以上現在區在左、休假與用量在右欄（2026-12-01 第 11 步重做-3 3B）；窄螢幕照順序往下排 */
function peerBlock(day){ var o=nuOn(day.date).filter(function(e){return !e.nuSelf}).sort(function(a,b){return (a.allday?-1:a.s)-(b.allday?-1:b.s)}); if(!o.length)return '';
  /* v3.23 規格【三】第 18 條 (2)：休假改成區塊列；一人時右邊寫英文名，多人寫人數；點開每人一行（名字、時段、假別同一行）｜v3.69 同一人多筆先歸組（對照表比對，表上沒有的以姓名原字串），數字改人數 */
  var en=function(e){ var t=String(e.nuName||''); var m=t.match(/[A-Za-z][A-Za-z.'-]*/); return m?m[0]:t; };
  var G=[], gi={}; o.forEach(function(e){ var p=PEERS.filter(function(p){ return p.a.some(function(a){ return peerHit(e.nuName,a); }); })[0], k=p?'P:'+p.n:'N:'+String(e.nuName||'').trim(); if(!(k in gi)){ gi[k]=G.length; G.push([]); } G[gi[k]].push(e); });
  var meta=G.length===1?esc(en(G[0][0])):G.length+' 人';
  return '<details class="sec peerrow" data-sec="pr"'+(SEC.pr?' open':'')+'><summary><span class="car"></span><h2>休假</h2><span class="n">'+G.length+'</span><span class="prm">'+meta+'</span></summary><div class="sec-b">'+G.map(function(L){ var r=nuMerge(L,day.date); return '<p class="pr-r"><span class="pr-n">'+esc(L[0].nuName)+'</span><span class="pr-t">'+r.t+'</span><span class="pr-k">'+esc(r.k)+'</span></p>'; }).join('')+'</div></details>'; }
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('.uzrow>summary input,.uzrow>summary button,.peerrow>summary button'); if(t)ev.preventDefault(); else if(ev.target&&ev.target.closest){ var us=ev.target.closest('.uzrow>summary'); if(us&&us.parentNode)UZO=!us.parentNode.open; } },true); /* v3.63：寬螢幕也可收合；記下手動開合 */
var HUB_TAB='';
function hubHtml(day,stripOut,sOpen,sDone,sCnt){ var ib=inboxHtml(day)||[], ibN=ib.filter(function(h){ return h.indexOf('mt-st')<0; }).length, wt=wtaHtml(day)||{n:0,html:''}, nS=sOpen.length, nD=sDone.length;
  var tabs=[['ib','要處理',ibN],['st','待安排',nS],['wt','等待中',wt.n],['dn','已完成',nD]].filter(function(t){return t[2]||t[0]==='st'});
  var cur=tabs.filter(function(t){return t[0]===HUB_TAB})[0]; if(!cur)cur=ibN?tabs[0]:tabs.filter(function(t){return t[0]==='st'})[0]; var k=cur[0];
  var ov=sCnt(function(e){return e.overdue&&!e.openNow}), st=sCnt(function(e){return e.stale}), td=sCnt(function(e){return (!e.overdue&&!e.stale)||e.openNow});
  var meta=[]; if(ibN)meta.push('<b class="hot">要處理 '+ibN+'</b>'); if(ov)meta.push('<b class="hot">逾期 '+ov+'</b>'); if(st)meta.push('<b class="hot">逾時 '+st+'</b>'); if(td)meta.push('今天 '+td); if(wt.n)meta.push('等待 '+wt.n);
  var body=k==='ib'?ib.join(''):k==='wt'?wt.html:k==='dn'?'<div class="row">'+sDone.map(function(e){return card(e,'all',day,true)}).join('')+'</div>':(nS?stripOut:'<p class="hub-none">沒有待安排的事</p>');
  return '<details class="sec hub" data-sec="hub" data-drop="all"'+(SEC.hub?' open':'')+'><summary><span class="car"></span><h2>待辦</h2><span class="n">'+(ibN+nS)+'</span><span class="cs">'+meta.join('・')+'</span></summary><div class="sec-b"><div class="hubtabs" role="tablist">'+tabs.map(function(t){ return '<button type="button" role="tab" class="hubt" data-hub="'+t[0]+'" aria-selected="'+(t[0]===k?'true':'false')+'">'+t[1]+' '+t[2]+'</button>'; }).join('')+'</div><div class="hubp hub-'+k+'">'+body+'</div></div></details>'; }
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('[data-hub]'); if(!t)return; HUB_TAB=t.dataset.hub; SEC.hub=true; render(); });
function curSlotK(day){ var n=nowMin(), ss=(day.slots||[]).filter(function(x){return x.w[1]>x.w[0]}); for(var i=0;i<ss.length;i++){ if(n<ss[i].w[1])return ss[i].k; } return ss.length?ss[ss.length-1].k:''; }
function slotShut(day,k){ var key=day.date+'|'+k; if(SLOT[key]!=null)return !SLOT[key]; if(!model||day.date!==model.today)return false; if(k===curSlotK(day))return false; return !(day.events||[]).some(function(e){ return e.live&&!e.finished&&liveSlotK(e,day)===k; }); } /* v3.36 規格【三】第 18 條 (5)：看今天時，有進行中對話的時段也預設展開 */
document.addEventListener('click',function(ev){ var h=ev.target&&ev.target.closest&&ev.target.closest('header[data-slot]'); if(!h||ev.target.closest('button,a,select,input,label'))return; var day=view.day; if(!day)return; var k=h.dataset.slot; SLOT[day.date+'|'+k]=slotShut(day,k); render(); });
function dtPanel(day){ if(!dtOpen&&!PSEL)return ''; var td=day.date===model.today;
  return '<section class="dtp" id="dtp" aria-label="當天設定"><div class="dtp-h"><b>當天設定</b><span>'+(td?'今天 ':'')+md(day.date)+' 週'+SM.wdName(day.date)+'</span></div>'
    +dtBody(day,td)+'</section>'; } /* v3.30：今天工時移進右欄 */
function cpGroup(day){ if(!CP)return ''; var k=CP.kind; if(k==='lv'&&(CP.mode==='fill'||CP.mode==='fillall')&&day.date!==model.today)return 'todo'; if(k==='lv'||k==='lvx'||k==='mk')return 'work'; return 'op'; } /* v3.31：確認面板屬於哪一組（記錄、補記、切換路線、提前下班→加班；請假、取消請假→請假與上班；看其他天的補建→要處理） */
function dtBody(day,td){ var o={panel:true,cap:td?capBar(day,true):''}, cph=cpHtml(), lvh=lvHtml(); if(uzFix())return dayTools(day,o)+cph+lvh; o.cps=[{at:cpGroup(day),h:cph},{at:'fam',h:lvh}]; var b=dayTools(day,o); o.cps.forEach(function(q){ if(q.h&&!q.done)b+=q.h; }); return b; } /* v3.31 規格【三】第 4 條：寬 900px 以上確認面板在兩欄下方全寬；以下接在按下去那一組正下方，找不到那一組時放最後 */
function dtLockBtn(){ var b=$('btn-dt'); if(!b)return; b.disabled=!!smLock; b.title=smLock?'規劃中；今天的設定在題目頁「今天的設定」':'加班、請假、上班起點、起床睡覺、家人請假與今天工時'; } /* v3.32 規格【三】第 4 條、【十三】第 13 條：規劃排程開著時當天設定停用 */
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('#btn-dt,[data-wtaopen]'); if(!t)return;
  if(t.id==='btn-dt'){ if(t.disabled||smLock)return; dtOpen=!dtOpen; if(!dtOpen)PSEL=null; render(); if(dtOpen)window.scrollTo(0,0); return; }
  var hid=t.dataset.wtaopen; HUB_TAB='wt'; SEC.hub=true; if(hid&&hid!=='1')WTHL=hid; render(); var hr=(hid&&hid!=='1')?document.querySelector('.wt-r.hl'):null; if(hr){ try{ hr.scrollIntoView({behavior:'smooth',block:'center'}); }catch(_){ hr.scrollIntoView(); } return; } /* v3.85：該追了的「看」捲到那一行並標亮 */ var w=document.querySelector('.hub'); if(w)w.scrollIntoView({block:'start'}); }); /* 規格【三】第 18 條 (4)：「看」切到等待中分頁 */
/* v3.23 規格【三】第 4 條：當天設定與確認面板的下拉改成按鈕——時刻清單超過 8 項用「− 值 ＋」加附近整刻按鈕，其餘每個選項一顆按鈕；底下的 select 保留當資料來源，按了就設值並送出 change，沿用原本的處理 */
/* v3.25 規格【三】第 4 條：點當天設定面板外任何地方就收起（那一下不按到底下的東西）、Esc 也收起；確認面板開著或寫入中不收（2026-12-01 第 11 步重做-3 5A） */
function dtCanClose(){ if(!dtOpen||PSEL||CP||writing||smLock)return false; try{ if(lvInfo())return false; }catch(_){} return !!$('dtp'); }
document.addEventListener('click',function(ev){ if(!dtCanClose())return; var t=ev.target; if(!t||!t.closest||t.closest('#dtp,#btn-dt,.upk'))return; ev.preventDefault(); ev.stopPropagation(); dtOpen=false; render(); },true);
document.addEventListener('keydown',function(ev){ if(ev.key!=='Escape'||!dtCanClose()||document.querySelector('.upk'))return; dtOpen=false; render(); });
function chipify(){ try{ document.querySelectorAll('.dtp select, .cpp select').forEach(function(sel){ if(sel.dataset.ck)return; sel.dataset.ck='1';
    var ops=[].slice.call(sel.options).filter(function(o){ return o.value!==''||sel.options.length<3; }), isT=ops.length>8&&(ops.every(function(o){ return /^\d{1,2}:\d{2}/.test(o.text); })||ops.every(function(o){ return /^\d+ 分$/.test(o.text); })); /* v3.27：分鐘清單超過 8 項也用「− 值 ＋」，快選 15 的倍數 */
    var box=document.createElement('span'); box.className='ck'; box.setAttribute('role','group'); box.setAttribute('aria-label',sel.getAttribute('aria-label')||'');
    function set(v){ sel.value=v; sel.dispatchEvent(new Event('change',{bubbles:true})); if(document.body.contains(box))draw(); }
    function idx(){ var i=ops.findIndex(function(o){ return o.value===sel.value; }); return i<0?0:i; }
    function b(txt,on,fn,lab){ var x=document.createElement('button'); x.type='button'; x.className='ck-b'; x.textContent=txt; if(on!=null)x.setAttribute('aria-pressed',on?'true':'false'); if(lab)x.setAttribute('aria-label',lab); x.addEventListener('click',function(ev){ ev.preventDefault(); ev.stopPropagation(); fn(); }); return x; }
    function draw(){ box.innerHTML=''; var i=idx();
      if(isT){ box.appendChild(b('−',null,function(){ if(i>0)set(ops[i-1].value); },'往前一格')); var v=document.createElement('span'); v.className='ck-v'; v.textContent=ops[i].text.replace(/（.*$/,''); box.appendChild(v); box.appendChild(b('＋',null,function(){ if(i<ops.length-1)set(ops[i+1].value); },'往後一格'));
        var q=ops.map(function(o,k){return k;}).filter(function(k){ return (/:(00|15|30|45)/.test(ops[k].text)||/^(\d+) 分$/.test(ops[k].text)&&+ops[k].text.match(/^(\d+)/)[1]%15===0)&&k!==i; }).sort(function(a,c){ return Math.abs(a-i)-Math.abs(c-i); }).slice(0,4).sort(function(a,c){return a-c;});
        q.forEach(function(k){ box.appendChild(b(ops[k].text.replace(/（.*$/,''),false,function(){ set(ops[k].value); })); }); }
      else ops.forEach(function(o){ box.appendChild(b(o.text,o.value===sel.value,function(){ set(o.value); })); }); }
    draw(); sel.classList.add('ck-hide'); sel.tabIndex=-1; sel.parentNode.insertBefore(box,sel.nextSibling); }); }catch(_){} }
