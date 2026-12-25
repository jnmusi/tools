/* 寫入後把做完的事歸檔到已結案日曆 */
'use strict';
/* ===== v2.35 規格【八】第 1 條 (11)：歸檔到「已結案」日曆（整日規劃全部寫入成功後自動跑；另有一次性大掃除面板，做完下一版移除） ===== */
var ARC_CAL=S.cal.archive.id, ARC_SKIP_KEY='tools-schedule-arcskip-v1', arcBusy=false;
function arcCals(){ return SM.CALS.filter(function(c){ return !c.ro; }); } /* 公司、個人、品牌（v2.65：小孩日曆唯讀，不歸檔） */
function arcSkipGet(){ try{ var o=JSON.parse(localStorage.getItem(ARC_SKIP_KEY)||'{}')||{}, c=Date.now()-30*864e5, n={}; Object.keys(o).forEach(function(k){ if(o[k]>c)n[k]=o[k]; }); return n; }catch(_){ return {}; } }
function arcSkipAdd(id){ try{ var o=arcSkipGet(); o[id]=Date.now(); localStorage.setItem(ARC_SKIP_KEY,JSON.stringify(o)); }catch(_){} }
function arcPlain(d){ return String(d||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'); }
function arcLastDay(raw){ var s=raw.start||{}, en=raw.end||{}; if(s.date){ var ed=en.date?String(en.date).slice(0,10):SM.addDays(String(s.date).slice(0,10),1); return SM.addDays(ed,-1); } if(en.dateTime)return SM.nowTaipei(new Date(Date.parse(en.dateTime)-1)).slice(0,10); return ''; }
function arcReviewed(desc){ /* 同 case-close 第二節：最後一行「待回對話覆核」之後要有「已覆核」；沒有待覆核行也算 */ var ls=arcPlain(desc).split('\n'), p=-1, r=-1; ls.forEach(function(l,i){ if(/待回對話覆核/.test(l))p=i; if(/已覆核/.test(l))r=i; }); return p<0||r>p; }
function arcSelfDone(desc){ var t=arcPlain(desc), re=/(?:^|\n)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+\d{1,2}:\d{2}[ \t]*行程管理器(標記完成|取消標記)/g, m, last=''; while((m=re.exec(t)))last=m[1]; return last==='標記完成'; }
function arcLeaveDay(title,raw){ var m=frzStrip(title).match(/(\d{1,2})\/(\d{1,2})(?:-\d+)?\s*$/); /* v2.71：同日第二段起標題加 -2、-3 */ if(!m)return ''; var base=SM.eventDate(raw).date||SM.nowTaipei().slice(0,10), y=+base.slice(0,4), d=y+'-'+pad2(+m[1])+'-'+pad2(+m[2]); if(d<SM.addDays(base,-180))d=(y+1)+d.slice(4); return d; }
function pad2(n){ return String(n).padStart(2,'0'); }
/* 回傳 a／b／c 或空字串；cal 為 SM.CALS 的一筆 */
function arcKind(raw,cal,today){
  if(!raw||cal.ro)return '';
  var ld=arcLastDay(raw); if(!ld||ld>=today)return '';
  if(raw.recurringEventId||raw.recurrence)return '';
  if((raw.attendees||[]).some(function(a){ return !a.self&&!a.resource&&a.email!==SM.S.selfEmail; }))return '';
  if(raw.organizer&&raw.organizer.self===false&&raw.organizer.email!==cal.id)return '';
  var e=SM.parseEvent(raw,cal,false); if(!e)return '';
  if(e.isUzLog||e.liveEv||e.isStarRem||e.isStarDup)return '';
  if(cal.role==='kid'&&e.skip)return ''; /* 星數紀錄 M+／N+、S-、免登、B+、剩餘 */
  if(/^\s*週用量｜/.test(e.summary)||/^\s*(?:✓\s*)?進行中[：:]/.test(e.summary))return '';
  if(e.kind==='claude'){
    var visit=e.isRev||(e.v2&&!e.v2rem&&!e.fork&&!e.liveEv); if(visit)return (e.check&&e.v2&&!e.v2rem&&!e.fork&&!e.liveEv)?'d':''; /* v2.62 規格 v2.92 (d)：打勾的傳接球舊棒＝標題「✓ 」、不是「✓ 開：」、說明有一行以 ③ 開頭；舊格式回訪不搬 */
    if(e.fork){ if(e.lvFork){ if(e.lvSent){ var lvd=arcLeaveDay(e.title,raw); return lvd&&lvd<today?'b':''; } return ''; } return e.check?'e':''; } /* v2.62 (e)：已打勾的「開：」事件；「開：請假」只照 (b) */
    return (e.check&&arcReviewed(raw.description))?'a':''; }
  if(e.check&&!e.oldRev&&!e.legacy&&arcSelfDone(raw.description))return 'c';
  return '';
}
var ARC_KN={a:'已覆核提醒',b:'已送出請假',c:'自建完成',d:'傳接球舊棒',e:'已結「開：」'}, ARC_UZ_KEY='tools-schedule-arcuz-v1';
function arcUzSet(ok,why){ try{ localStorage.setItem(ARC_UZ_KEY,JSON.stringify({day:SM.nowTaipei().slice(0,10),ok:ok===true,why:why||'',at:Date.now()})); }catch(_){} } /* v3.05 M15：每次規劃送出時重記（本次），不沿用當天稍早的成功；why＝沒寫的原因 */
function arcUzWhy(){ try{ var o=JSON.parse(localStorage.getItem(ARC_UZ_KEY)||'null'); return o&&o.why==='same'?'週用量和上一筆相同、這次沒有另記':'本次規劃的週用量沒有寫入'; }catch(_){ return '本次規劃的週用量沒有寫入'; } } /* v2.62 規格 v2.92：記下今天整日規劃的週用量行寫入成功與否 */
function arcUzOk(today){ try{ var o=JSON.parse(localStorage.getItem(ARC_UZ_KEY)||'null'); return !!o&&o.day===today&&o.ok===true; }catch(_){ return false; } }
function arcCollect(from,to,evsByCal){ var today=SM.nowTaipei().slice(0,10), sk=arcSkipGet(), out=[], skipped=0; arcCals().forEach(function(c){ (evsByCal[c.role]||[]).forEach(function(raw){ var ld=arcLastDay(raw); if(!ld||ld<from||ld>to)return; var k=arcKind(raw,c,today); if(!k)return; if(sk[raw.id]){ skipped++; return; } out.push({raw:raw,cal:c,kind:k,last:ld}); }); }); out.sort(function(x,y){ return x.last<y.last?-1:x.last>y.last?1:0; }); return {list:out,skipped:skipped}; }
function arcSame(src,cp,line){ var n=function(s){ return arcPlain(s).replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n+$/,'').trim(); };
  if((cp.summary||'')!==(src.summary||''))return '標題不一致';
  var ss=src.start||{}, cs=cp.start||{}, se=src.end||{}, ce=cp.end||{};
  if(ss.date){ if(String(cs.date||'').slice(0,10)!==String(ss.date).slice(0,10)||String(ce.date||'').slice(0,10)!==String(se.date||'').slice(0,10))return '日期不一致'; }
  else if(Date.parse(cs.dateTime)!==Date.parse(ss.dateTime)||Date.parse(ce.dateTime)!==Date.parse(se.dateTime))return '時間不一致';
  var cd=n(cp.description), sd=n(src.description), tail=n(line); if(cd.slice(-tail.length)!==tail)return '歸檔行不一致'; var cdb=cd.slice(0,cd.length-tail.length).replace(/[ \t]+\n/g,'\n').replace(/\n+$/,'').trim(); if(cdb!==sd)return '說明不一致'; /* v2.63：cd 已轉過純文字，不再套一次 arcPlain（原本把 &lt;…&gt; 還原後又當成標籤刪掉，說明含 &lt;&gt; 的事件一律判不一致） */
  return ''; }
async function arcOne(it){ /* 逐筆：重讀 → 建複本 → 讀回比對 → 刪原事件 */
  var c=it.cal, id=it.raw.id, title=(it.raw.summary||'').slice(0,40), g;
  try{ g=await api.get(c.id,id); }catch(x){ logErr('歸檔','歸檔失敗：'+title+'｜重讀失敗：'+errText(x)); return {st:'fail',why:'重讀失敗：'+errText(x)}; } /* v3.05 L12：重讀失敗記最近錯誤，不記 30 天跳過，下次照試 */
  if(!g||g.status==='cancelled')return {st:'gone',why:'已刪除'};
  var today=SM.nowTaipei().slice(0,10); if(!arcKind(g,c,today))return {st:'stay',why:'重讀後已不符歸檔條件'}; /* v3.05 交M3：重讀後已不符不算歸檔、不從畫面拿掉 */
  var day=SM.nowTaipei().slice(0,10), line='歸檔｜原日曆：'+c.name+'｜原 id：'+id+'｜'+day, d0=g.description||'', sep=/<br\s*\/?>|<\/p>|<\/div>/i.test(d0)?'<br>':'\n', inp={calendarId:ARC_CAL,summary:g.summary||'',description:(d0?d0+sep:'')+line,useDefaultReminders:false,notificationLevel:'NONE'};
  if(g.location)inp.location=g.location; if(g.transparency==='transparent')inp.availability='AVAILABILITY_FREE'; if(g.colorId)inp.colorId=g.colorId;
  if(g.start&&g.start.date){ inp.allDay=true; inp.startTime=String(g.start.date).slice(0,10)+'T00:00:00Z'; inp.endTime=String((g.end&&g.end.date)||SM.addDays(String(g.start.date).slice(0,10),1)).slice(0,10)+'T00:00:00Z'; }
  else { inp.startTime=g.start.dateTime; inp.endTime=g.end.dateTime; inp.timeZone=g.start.timeZone||'Asia/Taipei'; }
  var cp; try{ cp=await api.create(inp); }catch(x){ if(!(x&&x.retryable)&&!isRate(x))arcSkipAdd(id); logErr('歸檔','歸檔失敗：'+title+'｜建複本失敗：'+errText(x)); return {st:'fail',why:'建複本失敗'}; } /* v3.05 L12：一時失敗（可重試、頻率限制）不記 30 天跳過 */
  var nid=cp&&(cp.id||(cp.event&&cp.event.id)); if(!nid){ arcSkipAdd(id); logErr('歸檔','歸檔失敗：'+title+'｜建複本沒有回傳 id，原事件未刪'); return {st:'fail',why:'建複本沒有回傳 id'}; }
  var back; try{ back=await api.get(ARC_CAL,nid); }catch(x){ var dz=await arcDropCopy(nid); logErr('歸檔','歸檔失敗：'+title+'｜讀回複本失敗，原事件未刪'+dz); return {st:'fail',why:'讀回複本失敗'+dz}; } /* v3.05 交M2：讀回失敗先刪複本，下次再試 */
  var bad=arcSame(g,back||{},line); if(bad){ var dz2=await arcDropCopy(nid); if(!dz2)arcSkipAdd(id); logErr('歸檔','歸檔失敗：'+title+'｜'+bad+'，原事件未刪'+dz2); return {st:'fail',why:bad+'，原事件未刪'+dz2}; } /* v3.05 交M2：比對不一致時刪掉剛建的複本；複本刪不掉才記 30 天跳過，避免同一個原 id 有兩筆複本 */
  try{ await api.del({calendarId:c.id,eventId:id,notificationLevel:'NONE'}); }catch(x){ arcSkipAdd(id); logErr('歸檔','歸檔失敗：'+title+'｜刪原事件失敗，兩筆都留'); return {st:'fail',why:'刪原事件失敗，兩筆都留'}; }
  try{ wroteMark([{calId:c.id,id:id,removed:true}]); }catch(_){}
  return {st:'ok'}; }
async function arcDropCopy(nid){ try{ await api.del({calendarId:ARC_CAL,eventId:nid,notificationLevel:'NONE'}); return '，複本已刪'; }catch(x){ return '，複本刪除失敗（已結案日曆以原 id 搜得到，請手動刪）'; } } /* v3.05 交M2 */
function arcDrop(ids){ if(!state||!state.events)return; Object.keys(state.events).forEach(function(k){ state.events[k]=(state.events[k]||[]).filter(function(ev){ return ids.indexOf(ev.id)<0; }); }); try{ save(); }catch(_){} }
async function arcRunList(list){ var ok=[], fail=[], gone=[], stay=[]; arcBusy=true; writing=true; lock(true);
  try{ for(var i=0;i<list.length;i++){ var r=await arcOne(list[i]); if(r.st==='ok')ok.push(list[i].raw.id); else if(r.st==='fail')fail.push({id:list[i].raw.id,why:r.why}); else if(r.st==='gone')gone.push(list[i].raw.id); else stay.push(list[i].raw.id); } } /* v3.05 交M3：已刪除的只從畫面拿掉、不算歸檔；不符條件的留著 */
  finally{ arcBusy=false; writing=false; lock(false); }
  arcDrop(ok.concat(gone)); return {ok:ok,fail:fail,gone:gone,stay:stay}; }
/* 整日規劃全部寫入成功後呼叫；失敗不擋規劃排程，不列入復原上一步 */
async function arcAuto(skipN){ try{ var sk=skipN?'；排法有 '+skipN+' 件沒寫成，見寫入步驟':''; /* v2.87 */ if(arcBusy||!state||!state.events)return; var today=SM.nowTaipei().slice(0,10); if(state.today!==today)return; var C=arcCollect(SM.addDays(today,-7),SM.addDays(today,-1),state.events), held=0, heldWhy=arcUzWhy();
    if(!arcUzOk(today)){ var L=C.list.filter(function(x){ return x.kind!=='d'&&x.kind!=='e'; }); held=C.list.length-L.length; C.list=L; if(held)logErr('歸檔',heldWhy+'，傳接球舊棒與已結「開：」'+held+' 件留到下次'); } /* v2.62 規格 v2.92：避免搬走開始行讓下一筆紀錄少算棒數 */
    if(!C.list.length){ if(held)setTimeout(function(){ hint(heldWhy+'，'+held+' 件舊棒與「開：」留到下次歸檔'); },4200); return; }
    var r=await arcRunList(C.list), n=r.ok.length, ex=(r.gone.length||r.stay.length)?'；另 '+(r.gone.length+r.stay.length)+' 件重讀後已刪除或不符條件，沒有搬':''; render(); if(n>0||r.fail.length||held||ex)setTimeout(function(){ hint('已歸檔 '+n+' 件到「已結案」'+(r.fail.length?'，失敗 '+r.fail.length+' 件，見最近錯誤':'')+ex+(held?'；'+heldWhy+'，'+held+' 件舊棒與「開：」留到下次':'')+sk); },4200); } /* v3.05 交M3：件數只算真的搬走的 */
  catch(x){ logErr('歸檔','歸檔中斷：'+errText(x)); } }
