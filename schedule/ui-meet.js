/* 會議提醒、同事、下次約定 */
'use strict';
/* v2.93 規格【二】第 7 條：同事對照——標題（去掉 ✓、依賴與凍結標註）或行動提醒的歸屬（① 專案｜後那段）出現名字就算需要她；英文名整字比對，不比說明 */
var PEERS=S.peers; /* 同事對照：設定試算表 people 分頁 key=peer 的列 */
function peerHit(t,a){ t=String(t||''); if(/^[A-Za-z]+$/.test(a))return new RegExp('(^|[^A-Za-z])'+a+'(?![A-Za-z])','i').test(t); return t.indexOf(a)>=0; }
function peersOf(e){ if(!e||e.nuLv||e.holiday)return []; var t=dsum(e).replace(/^✓\s*/,'')+'\n'+(e.v2rem&&!e.fork&&!e.liveEv&&e.body?e.body:''); /* v2.94：只有行動提醒比歸屬（① 專案｜後那段）；「開：」的上游、「進行中：」與其他事件只比標題 */ return PEERS.filter(function(p){ return p.a.some(function(a){ return peerHit(t,a); }); }); }
function peerDay(p,d){ var L=nuOn(d).filter(function(e){ return !e.nuSelf&&p.a.some(function(a){ return peerHit(e.nuName,a); }); }); if(!L.length)return null; var sum=0, all=false, segs=L.map(function(e){ var s=0, x=1440; if(e.allday)all=true; else { if(e.date===d)s=e.s; if(e.nuEnd===d)x=e.nuEnd!==e.date?((e.s+e.dur)%1440):e.e; } sum+=x-s; return {s:s,e:x}; }); return {segs:segs,full:all||sum>=420,txt:nuMerge(L,d,true).t.replace(/全天/g,'整天')}; } /* 整天＝全天請假或當天合計 7 小時以上 */
function peerOn(e,d){ var out=[]; peersOf(e).forEach(function(p){ var x=peerDay(p,d); if(!x)return; var ov=!e.allday&&!e.overdue&&!e.stale&&e.date===d&&x.segs.some(function(g){ return e.s<g.e&&e.e>g.s; }); out.push({n:p.n,txt:x.txt,full:x.full,ov:ov}); }); return out; }
function peerDate(e){ return (e.allday||e.overdue||e.stale)?((typeof view!=='undefined'&&view&&view.day&&view.day.date)||model.today):e.date; }
function peerLine(e){ if(!e||e.finished)return ''; return peerOn(e,peerDate(e)).map(function(x){ return x.ov?'<div class="conv peerov">'+esc(x.n)+' 請假中（'+esc(x.txt)+'）</div>':'<div class="conv peer">'+esc(x.n)+' 請假 '+esc(x.txt)+'</div>'; }).join(''); } /* 規格【三】第 3 條 (12)：只提示不擋 */
function peerSt(e,d){ if(!e||e.finished)return null; var q=peerOn(e,d||peerDate(e)); if(!q.length)return null; var o=q.filter(function(x){return x.ov}); return o.length?[o.map(function(x){return x.n}).join('、')+' 請假中',true]:[q.map(function(x){return x.n}).join('、')+' 請假',false]; }
function peerInfo(e){ var ps=peersOf(e); if(!ps.length)return null; return ps.map(function(p){ var lv=[]; for(var i=0;i<=10;i++){ var d=SM.addDays(model.today,i), x=peerDay(p,d); if(x)lv.push(md(d)+' '+(x.full?'整天（'+x.txt+'）':x.txt)); } return {名字:p.n,角色:p.r,請假:lv}; }); } /* 規格【十三】第 11 條 */
function peerFullN(d,list){ var n=[]; (list||[]).forEach(function(e){ peersOf(e).forEach(function(p){ var x=peerDay(p,d); if(x&&x.full&&n.indexOf(p.n)<0)n.push(p.n); }); }); return n; } /* 規格【十三】第 9 條 (3)：她整天請假的日子 */
/* v3.06 規格【十八】第 6 條：等待區——只在看今天時顯示，現在區下方；平常收成一行，讀不到試算表時強制展開 */
var MTG={past:[],unread:[],wrap:[],self:0}, WRAP_PJ={}, WRAP_PICK='';
function shAtTxt(){ if(!SH||!SH.at)return ''; var d=new Date(SH.at+288e5).toISOString(); return d.slice(5,7)+'/'+d.slice(8,10)+' '+d.slice(11,16); }
function wtRank(e){ var k=e.wt&&e.wt.k; return (k==='merged'||k==='joined')?0:k==='nf'?1:2; }
function wtMove(e){ if(!e.movable||e.finished)return ''; FX[e.id]=e; return '<select class="mini" data-w data-fmove="'+esc(e.id)+'" aria-label="改到 7 天內哪天的待安排：'+esc(dsum(e))+'"><option value="">改日期…</option>'+model.days.filter(function(d){return !(e.allday&&d.date===e.date)}).map(function(d){ return '<option value="'+d.date+'">'+(d.date===model.today?'今天':md(d.date)+' 週'+SM.wdName(d.date))+'</option>'; }).join('')+'</select>'; }
function wtaHtml(day){ if(!model||day.date!==model.today)return {n:0,html:''}; var L=WAITL.filter(function(e){ return e.wt&&!e.finished; }); if(!L.length)return {n:0,html:''}; /* 規格【十八】第 6 條：待辦的等待中分頁 */
  L.sort(function(a,b){ return wtRank(a)-wtRank(b)||String(a.date).localeCompare(String(b.date)); });
  var a=L.filter(function(e){return wtRank(e)===0}).length, b=L.filter(function(e){return wtRank(e)===1}).length;
  var H=L.filter(function(e){ return e.wt.k==='hold'; }), rows=L.filter(function(e){ return e.wt.k!=='hold'; }).map(function(e){ var w=e.wt, lk=depLk(e,w), lv=e.live&&!e.intr; /* v3.56 規格【十八】第 6 條：等什麼改在本頁跳轉 */
    return '<div class="wt-r'+(WTHL===e.id?' hl':'')+'"><div class="wt-1"><b>'+esc(dsum(e))+'</b><span class="cal">'+esc(e.cal)+'</span><span class="wt-d">'+md(e.date)+'</span>'+(lv?'<span class="wt-lv">對話進行中</span>':'')+'</div><div class="wt-2">等：'+lk+'<span class="'+(wtRank(e)<2?'hot':'na')+'">｜'+esc(w.txt)+'</span>'+ndSpan(w)+'</div>'+(e.hold?'<div class="wt-2">'+holdTxt(e.hold)+'</div>':'')+depView(e,w)+'<div class="wt-3">'+evLinks(e).join('')+wtMove(e)+'</div></div>'; }).join('');
  return {n:L.length,a:a,b:b,html:(SH_FAIL?'<p class="wt-st">會議資料讀不到，'+(SH?'沿用 '+esc(shAtTxt())+' 的資料':'議題依賴一律當未解除')+'</p>':'')+rows+holdRows(H)}; }
/* v3.06 規格【十八】第 7 條：會後收尾（會已過未補、結論未讀回、收尾還沒完；v3.49 待接手與摘要還沒發合成收尾還沒完），在待辦的要處理分頁，不建日曆事件、不算工時 */
function mtCalc(all){ MTG={past:[],unread:[],wrap:[],self:0}; if(!SH)return; var td=state.today;
  shD('會議').forEach(function(m){ var s=m['狀態']||''; if(!(String(m['日期']||'')<td)||s==='取消'||s==='已送出')return; var un=shD('議程與決策').filter(function(r){ return r['會議 id']===m['會議 id']&&((r['談到與否']||'未標')==='未標'); }).length; if(s==='準備中'||s==='進行中'||un>0)MTG.past.push({m:m,un:un}); });
  shD('登記').forEach(function(g){ if(String(g['已讀回']||'').trim())return; var cr; if(wIs(g['議題 id'])){ var ws=wState(g['議題 id']); if(!ws||!ws.done)return; cr={m:ws.last.m}; } else { cr=curRow(g['議題 id']); if(!concOk(cr))return; } var n=Math.max(0,dayDiff(cr.m['日期'],td)), /* v3.70：個人記事題目取最近一列那場日期（會議筆記規格第三節第 16 條） */ hit=all.filter(function(e){ var w=e.wt; return w&&w.topic&&w.topic.reg===g['登記編號']&&w.k==='open'&&!e.finished; })[0]; /* v3.18：排在之後日子的可開事件也算對到 */ if(hit){ hit.wt.unread=n; return; } var iss=shIssue(g['議題 id']); MTG.unread.push({g:g,n:n,name:(iss&&iss['標題'])||g['議題 id']}); });
  try{ MTG.self=wUnwritten(); }catch(_){ MTG.self=0; }
  var byM={}; shD('議程與決策').forEach(function(r){ var m=shMeet(r['會議 id']); if(!m||!/^(已結束|已送出)$/.test(m['狀態']||''))return; if(r['談到與否']!=='有'||!hasConc(r)||r['結論狀態']==='還要再談')return; var f=String(r['後續']||'').trim(); if(f==='只留紀錄'||/^已接手/.test(f))return; var tid=r['議題 id'], mid=m['會議 id'], regs=shD('登記').filter(function(g){ return g['議題 id']===tid; }); if(regs.some(function(g){ return !String(g['已讀回']||'').trim(); }))return; if(regs.some(function(g){ var p=String(g['已讀回']||'').split('｜'); return p[1]&&p[1].trim()===mid; }))return; (byM[mid]=byM[mid]||{m:m,n:0}).n++; }); /* 待接手照會議筆記規格第三節第 7 條 */
  /* v3.49 規格【十八】第 7 條 (3)：收尾還沒完（會議筆記規格第三節第 15 條）——已結束或已送出的會，待接手不是 0 件，或日期 2026-12-01 起、設定頁發會後摘要不是「不用發」而會後摘要空白；自己寫的場次讀進來時已略過 */
  shD('會議').forEach(function(m){ if(!/^(已結束|已送出)$/.test(String(m['狀態']||'').trim()))return; var mid=m['會議 id'], n=byM[mid]?byM[mid].n:0, d=ndDate(m['日期'])||String(m['日期']||''), st=shD('設定').filter(function(x){ return x['對象代號']===m['對象代號']; })[0], sm=!!(d&&d>=SUMM_FROM&&!String(m['會後摘要']||'').replace(/^'/,'').trim()&&!(st&&String(st['發會後摘要']||'').replace(/^'/,'').trim()==='不用發')); if(!n&&!sm)return; MTG.wrap.push({m:m,d:d,n:n,sm:sm,st:st}); });
  MTG.wrap.sort(function(a,b){ return String(a.d).localeCompare(String(b.d)); }); }
var SUMM_FROM='2026-12-01';
function wrapText(m){ var d=ndDate(m['日期'])||String(m['日期']||''), mid=m['會議 id']; return ['建議模型：Opus/高','指定對話名稱：會後收尾｜'+mid,'上游：會議筆記｜'+mid+'｜回報到：無','要做的一件事：照「會議筆記 規格」（ID '+S.urls.meetingSpecDoc+'）第六節（五），收尾 '+md(d)+'（'+SM.wdName(d)+'） 與 '+shName(m['對象代號'])+' 的會（會議 '+mid+'）：讀轉文字稿、查證、分流、擬摘要與附檔。','先查同名：動手前先照協尋 Skill，以本對話名稱找同名的定案報告，和個人、CTX、NDESS 三個日曆（含已打勾的）與已結案日曆裡的同名事件，找到先列給我再動手。','先看留痕：這場會議列的「會後摘要」與會議紀錄有沒有「會後收尾完成」；有的話先列給我，問要補哪段，不從頭重做。','開頭只讀：本規格第二、三、六節，與試算表「會議筆記｜資料」（ID '+SH_ID+'）這場會的會議列、議程列、對應的議題列、登記頁、設定頁這位對象、聯絡人頁與轉文字稿頁；其他文件要讀之前先說為什麼。','寫入前先列出等 '+S.owner+' 確認；不代寄；只做這件事；目標或標準不清楚先問；做完結案。'].join('\n'); } /* 照抄會議筆記規格第六節（五）第 9 條樣板 */
function wrapProj(x){ var mid=x.m['會議 id']; if(WRAP_PJ[mid]&&projId(WRAP_PJ[mid]))return WRAP_PJ[mid]; var p=String(((x.st||{})['議題範圍'])||'').replace(/^'/,'').split('\n').map(function(s){ return s.trim(); }).filter(Boolean)[0]||''; return projId(p)?p:''; } /* 【十八】第 7 條 (3)：議題範圍第一個專案，不在【二】第 5 條的表內就先選 */
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('[data-wrpick],[data-wrpj]'); if(!t)return; ev.preventDefault(); ev.stopPropagation(); if(t.dataset.wrpick!=null){ WRAP_PICK=WRAP_PICK===t.dataset.wrpick?'':t.dataset.wrpick; }else{ var p=t.dataset.wrpj.split('|'); if(p[1])WRAP_PJ[p[0]]=p[1]; WRAP_PICK=''; try{ render(); }catch(_){} var go=[].slice.call(document.querySelectorAll('.chatbtn[data-wrch]')).filter(function(b){ return b.dataset.wrch===p[0]; })[0]; if(go)go.click(); return; } try{ render(); }catch(_){} },true); /* v3.50 規格【十八】第 7 條 (3)：選了專案就記下並直接開（照會議頁 wideOpen），仍在這次點擊裡開，瀏覽器不擋新分頁 */

/* ---- v3.27 規格【十八】第 11 條、【八】第 1 條 (14)：下次約定（流程稽核第 17 步） ---- */
var NX={at:0,evs:{},fail:{}}, NX_BUSY=false;
function nxClean(v){ return String(v==null?'':v).replace(/^'/,'').trim(); }
function nxCalId(name){ var n=nxClean(name); if(n==='不建')return ''; if(n===LBL.ctx)return CTX_ID; if(n===LBL.ndess)return NDS_ID; if(n===LBL.family)return FAM_ID; return ME_ID; } /* 會議筆記設定頁「日曆」欄寫的是日曆顯示名 */
function nxParse(v){ var m=nxClean(v).match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/); if(!m)return null; var d=m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2); return {date:d,s:m[4]!=null?(+m[4])*60+(+m[5]):null}; }
function nxSet(code){ return shD('設定').filter(function(x){ return x['對象代號']===code; })[0]||null; }
function nxCals(){ var o={}; shD('設定').forEach(function(x){ var c=nxCalId(x['日曆']); if(c)o[c]=1; }); return Object.keys(o); }
function nxSrc(raw){ var m=String((raw&&raw.description)||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').match(/(?:^|\n)\s*來源會議：\s*([^\s\n]+)/); return m?m[1]:''; }
function nxShape(raw){ var s=raw.start||{}, d=(s.dateTime||s.date||'').slice(0,10); if(!s.dateTime)return {date:d,s:null}; var tm=SM.nowTaipei(new Date(Date.parse(s.dateTime))); return {date:tm.slice(0,10),s:SM.toMin(tm.slice(11,16)),e:SM.toMin(SM.nowTaipei(new Date(Date.parse((raw.end||{}).dateTime||s.dateTime))).slice(11,16))}; }
function nxMaxDate(){ var td=model?model.today:SM.nowTaipei().slice(0,10), mx=SM.addDays(td,366); shD('會議').forEach(function(m){ var p=nxParse(m['下次約定']); if(p&&p.date>=mx)mx=SM.addDays(p.date,1); }); return mx; }
async function nxKick(){ if(NX_BUSY||!SH||!model)return; NX_BUSY=true; var td=model.today, cals=nxCals(), mx=nxMaxDate(), evs={}, fail={};
  try{ for(var i=0;i<cals.length;i++){ var cid=cals[i]; try{ var out=[], tok=null, pg=0; do{ var inp={calendarId:cid,startTime:SM.addDays(td,-30)+'T00:00:00+08:00',endTime:mx+'T00:00:00+08:00',fullText:'來源會議',pageSize:250,timeZone:'Asia/Taipei'}; if(tok)inp.pageToken=tok; var p=await read('list_events',inp); out=out.concat((p&&p.events)||[]); tok=(p&&p.nextPageToken)||null; pg++; }while(tok&&pg<4); evs[cid]=out.filter(function(r){ return !!nxSrc(r)&&r.status!=='cancelled'; }); }catch(e){ fail[cid]=errText(e); logErr('下次約定','讀不到日曆 '+cid+'：'+errText(e)); } }
    NX={at:Date.now(),evs:evs,fail:fail}; var fk=Object.keys(fail); if(fk.length){ var sc=$('scan'); if(sc&&sc.innerHTML.indexOf('下次約定讀不到')<0){ sc.insertAdjacentHTML('beforeend','<span>｜下次約定讀不到'+esc(fk.map(function(c){ return nxCalName(c)+'日曆（'+fail[c]+'）'; }).join('、'))+'，這幾行沒列</span>'); stQuiet(); } } /* v3.28 規格【十八】第 11 條：讀不到那本日曆時狀態列照【二】寫出 */ }finally{ NX_BUSY=false; } render(); }
function nxIssues(mid,code){ var rows=shD('議程與決策').filter(function(r){ return r['會議 id']===mid; }), out=[];
  rows.forEach(function(r){ var it=shIssue(r['議題 id']); if(!it)return; if(nxClean(it['狀態'])!=='開放')return; if(nxClean(it['已結對象']).split(/[、,，\s]+/).indexOf(code)>=0)return; var talk=nxClean(r['談到與否']), st=nxClean(r['結論狀態']); if(talk==='有'&&hasConc(r)&&st!=='還要再談')return; out.push({r:r,it:it}); });
  out.sort(function(a,b){ return (+nxClean(a.r['順序'])||0)-(+nxClean(b.r['順序'])||0); }); return out; }
function nxDesc(m,iss){ var mid=m['會議 id']; return iss.map(function(x){ var ls=nxClean(x.r['原話與結論']).split('\n').map(function(l){return l.trim()}).filter(Boolean).slice(0,2).map(function(l){ return l.length>60?l.slice(0,60):l; }); return '・'+nxClean(x.it['標題'])+(ls.length?'：'+ls.join('；'):''); }).concat(['會議頁：'+MEET_URL+'#'+mid,'來源會議：'+mid]).join('\n'); }
var NX_KIDS=S.kid.aliases, NX_WIFE=S.wife.aliases, NX_T=S.tpl.famTitles; /* v3.43 規格【十八】第 11 條：家庭標題照參與人，名字寫死，只有這裡用（會議頁 v2.54 起不再建家庭會議事件） */
function nxFam(ppl){ var k=ppl.some(function(x){ return NX_KIDS.indexOf(x)>=0; }), l=ppl.some(function(x){ return NX_WIFE.indexOf(x)>=0; }), o=ppl.some(function(x){ return NX_KIDS.indexOf(x)<0&&NX_WIFE.indexOf(x)<0; }); if(!o&&l&&!k)return NX_T.adult; if(!o&&k&&!l)return NX_T.kid; return NX_T.all; }
function nxPpl(m){ var a=nxClean(m&&m['參與人']).split('\n').map(function(x){ return x.trim(); }).filter(Boolean); if(a.length)return a; var st=nxSet(m&&m['對象代號']); return nxClean(st&&st['預設參與人']).split('\n').map(function(x){ return x.trim(); }).filter(Boolean); }
function nxTitle(cid,name,n,ppl){ return (cid===FAM_ID?nxFam(ppl||[])+'：接著談':'與 '+name+' 接著談')+(n?'（'+n+' 件）':''); }
function nxMd(d){ return md(d)+'（'+SM.wdName(d)+'）'; }
function nxCalc(){ var out=[]; if(!model||!SH)return out; var td=model.today, ms=shD('會議').map(function(m,i){ m._i=m._i!=null?m._i:i; return m; }), best={};
  ms.forEach(function(m){ if(!/^(已結束|已送出)$/.test(nxClean(m['狀態'])))return; var p=nxParse(m['下次約定']); if(!p||p.date<td)return; var st=nxSet(m['對象代號']); if(st&&nxClean(st['日曆'])==='不建')return; var k=m['對象代號']; if(!best[k]||mtOrd(m,best[k].m)>0)best[k]={m:m,p:p,st:st}; });
  var used={};
  Object.keys(best).forEach(function(k){ var b=best[k], m=b.m, mid=m['會議 id'], cid=nxCalId(b.st?b.st['日曆']:''), name=shName(k), lim=SM.addDays(td,-30);
    if(NX.fail[cid]||!NX.evs[cid])return; /* 讀不到那本日曆：這行不列 */
    var hits=NX.evs[cid].filter(function(r){ return nxSrc(r)===mid&&nxShape(r).date>=lim; }); hits.forEach(function(r){ used[r.id]=1; });
    var cx=ms.some(function(x){ return x['對象代號']===k&&nxClean(x['狀態'])==='取消'&&nxClean(x['日期']).slice(0,10)===b.p.date; });
    var base={kind:'',mid:mid,name:name,cid:cid,m:m,p:b.p};
    if(cx){ hits.forEach(function(r){ out.push(Object.assign({},base,{kind:'cancel',ev:r})); }); return; } /* (6)｜v3.28：每筆事件各一行、各附連結 */
    hits.sort(function(a,c){ return Math.abs(Date.parse(nxShape(a).date)-Date.parse(b.p.date))-Math.abs(Date.parse(nxShape(c).date)-Date.parse(b.p.date)); });
    /* v3.44：拿掉 v3.43 的「已連到日曆的會」（規格 v3.88【十八】第 11 條，會議頁 v2.54 不再連日曆） */
    var ev=hits[0]||null; hits.slice(1).forEach(function(r){ out.push(Object.assign({},base,{kind:'dup',ev:r})); });
    if(b.p.s==null){ out.push(Object.assign({},base,{kind:'notime'})); return; } /* (1) */
    if(!ev){ out.push(Object.assign({},base,{kind:'create'})); return; } /* (2) */
    var sh=nxShape(ev); if(sh.date!==b.p.date||sh.s!==b.p.s)out.push(Object.assign({},base,{kind:'move',ev:ev,sh:sh})); /* (3)；(4) 相符不列 */ });
  var ids={}; ms.forEach(function(m){ ids[m['會議 id']]=m; }); /* (5) 約已清除 */
  Object.keys(NX.evs).forEach(function(cid){ (NX.evs[cid]||[]).forEach(function(r){ if(used[r.id])return; var sid=nxSrc(r), sh=nxShape(r); if(sh.date<td||sh.date>SM.addDays(td,365))return; var m=ids[sid]; if(m&&nxClean(m['下次約定']))return; out.push({kind:'cleared',mid:sid,name:m?shName(m['對象代號']):sid,cid:cid,m:m,ev:r,sh:sh}); }); });
  return out; }
var NXR={};
function nxRowsHtml(){ var L=[]; NXR={}; nxCalc().forEach(function(x,i){ var k='nx'+i; NXR[k]=x; var link='<a target="_blank" rel="noopener" href="'+esc(MEET_URL+'#'+encodeURIComponent(x.mid))+'">', evl=x.ev&&x.ev.htmlLink?' <a class="mini" target="_blank" rel="noopener" href="'+esc(x.ev.htmlLink)+'">事件</a>':'', txt='', btn='';
    var tsh=x.ev?nxShape(x.ev):null, tt=tsh?nxMd(tsh.date)+(tsh.s!=null?' '+hm(tsh.s):''):'';
    if(x.kind==='notime')txt='下次與 '+esc(x.name)+' '+nxMd(x.p.date)+'：還沒定幾點';
    else if(x.kind==='create'){ txt='下次與 '+esc(x.name)+' '+nxMd(x.p.date)+' '+hm(x.p.s)+'：還沒進日曆'; btn=' <button type="button" class="mini" data-w data-nxgo="'+k+'" title="在'+esc(nxCalName(x.cid))+'日曆建 60 分鐘的事件">建事件</button>'; }
    else if(x.kind==='move'){ txt='下次與 '+esc(x.name)+'：日曆是 '+md(x.sh.date)+' '+hm(x.sh.s)+'，會議頁是 '+md(x.p.date)+' '+hm(x.p.s); btn=' <button type="button" class="mini" data-w data-nxgo="'+k+'" title="日期與開始時刻改成會議頁的值，長度不變">照會議頁改</button>'; }
    else if(x.kind==='dup')txt='下次與 '+esc(x.name)+'：日曆多一筆 '+tt;
    else if(x.kind==='cleared')txt='下次與 '+esc(x.name)+' 的約已清除，日曆還有 '+tt+' 那筆';
    else if(x.kind==='cancel')txt='下次與 '+esc(x.name)+' '+nxMd(x.p.date)+' 那場已取消，日曆還有 '+tt+' 那筆';
    L.push('<p class="mt-r"><small class="mt-k">下次約定</small>'+link+txt+'</a>'+btn+evl+'</p>'); }); return L; }
function nxCalName(cid){ return cid===CTX_ID?LBL.ctx:cid===FAM_ID?LBL.family:cid===NDS_ID?LBL.ndess:LBL.personal; }
function nxGo(k){ var x=NXR[k]; if(!x)return; if(x.kind==='create'){ var iss=nxIssues(x.mid,x.m['對象代號']), ttl=nxTitle(x.cid,x.name,iss.length,nxPpl(x.m)); return commit([{type:'create',calId:x.cid,spec:{calId:x.cid,summary:ttl,description:nxDesc(x.m,iss),allday:false,date:x.p.date,s:x.p.s,e:x.p.s+60,defRem:true}}],'建下次約定「'+ttl+'」'+md(x.p.date)+' '+hm(x.p.s)).then(function(){ nxKick(); }); }
  if(x.kind==='move'){ var len=(x.sh.e!=null&&x.sh.s!=null&&x.sh.e>x.sh.s)?x.sh.e-x.sh.s:60; return commit([{type:'nxmove',calId:x.cid,id:x.ev.id,ev:{raw:x.ev,id:x.ev.id,calId:x.cid},date:x.p.date,s:x.p.s,e:x.p.s+len}],'照會議頁改下次約定 '+md(x.p.date)+' '+hm(x.p.s)).then(function(){ nxKick(); }); } }
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('[data-nxgo]'); if(!t||t.disabled)return; ev.preventDefault(); ev.stopPropagation(); nxGo(t.dataset.nxgo); });
function mtgRows(day){ if(!model||day.date!==model.today)return []; var L=[];
  if(!SH&&SH_FAIL)L.push('<p class="mt-r hot">會議資料讀不到</p>');
  MTG.past.forEach(function(x){ var m=x.m; L.push('<p class="mt-r hot"><small class="mt-k">議程沒標完</small><a target="_blank" rel="noopener" href="'+esc(MEET_URL+'#'+encodeURIComponent(m['會議 id']))+'">'+md(m['日期'])+' 與 '+esc(shName(m['對象代號']))+'：'+(x.un>0?x.un+' 件沒標有沒有談到（'+esc(m['狀態']||'')+'）':'會還是'+esc(m['狀態']||'')+'，要補按結束')+'</a></p>'); });
  MTG.unread.forEach(function(x){ L.push('<p class="mt-r"><small class="mt-k">結論沒讀回</small>'+esc(x.g['等待方']||x.g['登記編號'])+'：議題 '+esc(x.name)+'，已 '+x.n+' 天'+(x.g['專案']?'<small>'+esc(x.g['專案'])+'</small>':'')+'</p>'); });
  if(MTG.self>0)L.push('<p class="mt-r"><small class="mt-k">個人記事</small><a target="_blank" rel="noopener" href="'+esc(MEET_URL+'#self-pend')+'">個人記事：'+MTG.self+' 件還沒回寫</a></p>'); /* v3.70 規格【十八】第 7 條 (4)｜v3.73：帶 #self-pend，會議頁 v2.73 起開首頁並展開回寫清單 */
  var wrNo=ndNo(); MTG.wrap.forEach(function(x){ var m=x.m, mid=m['會議 id'], key='wrap|'+mid+'|'+model.today; if(wrNo[key])return; var miss=[x.n?x.n+' 件結論還沒交給任務':'',x.sm?'摘要還沒發':''].filter(Boolean).join('、'), pj=wrapProj(x), ch=pj?chatBtn0(pj,wrapText(m)).replace('class="chatbtn"','class="chatbtn" data-wrch="'+esc(mid)+'"')+(WRAP_PJ[mid]?'<small>開在「'+esc(pj)+'」</small>':''):'<button type="button" class="chatbtn" data-wrpick="'+esc(mid)+'" title="議題範圍沒有可開的專案，先選一個">開對話</button>';
    L.push('<p class="mt-r"><small class="mt-k">收尾還沒完</small><a target="_blank" rel="noopener" href="'+esc(MEET_URL+'#'+encodeURIComponent(mid))+'">'+md(x.d)+' 與 '+esc(shName(m['對象代號']))+'：'+esc(miss)+'</a>'+ch+' <button type="button" class="mini" data-ndno="'+esc(key)+'">今天不提醒</button></p>');
    /* v3.51：選一個開那一行併進該場那一列，不算要處理件數 */ if(!pj&&WRAP_PICK===mid)L[L.length-1]+=('<p class="mt-r"><small>議題範圍沒有可開的專案，選一個開：</small>'+Object.keys(PROJ_ID).map(function(k){ return '<button type="button" class="mini" data-wrpj="'+esc(mid+'|'+k)+'">'+esc(k)+'</button>'; }).join('')+'<button type="button" class="mini" data-wrpick="'+esc(mid)+'">取消</button></p>'); }); /* v3.49 規格【十八】第 7 條 (3)；今天不提醒以會議 id 與日期為鍵，與預計再談共用這台裝置的同一份紀錄 */
  ndRowsHtml().forEach(function(h){ L.push(h); }); /* v3.11 規格【十八】第 10 條 (2)：預計再談 */
  nxRowsHtml().forEach(function(h){ L.push(h); }); /* v3.27 規格【十八】第 11 條：下次約定 */
  if(SH&&SH_FAIL&&L.length)L.unshift('<p class="mt-r hot mt-st">會議資料讀不到，沿用 '+esc(shAtTxt())+' 的資料</p>'); /* 規格【十八】第 8 條｜v3.27：這行只是提示，不算要處理與待辦件數（class mt-st） */
  return L; }
