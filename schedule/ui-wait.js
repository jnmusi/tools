/* 等待與會議依賴 */
'use strict';
/* v2.60 規格【三】第 3 條 (9)：依賴標註「（等：X）」——顯示去掉標註、所屬列下列依賴與狀態（只提示，不改日曆） */
/* v3.06 規格【二】第 3 條、原則第七節 (3)：依賴標註取標題最後一個「（等：」到結尾，結尾須為「）」，中間可含全形括號，不以「、」拆開（L1）；解析前先去掉已停用的凍結標註，接在前或後都一樣 */
var FRZ_G=/（凍：\d{1,2}\/\d{1,2}(?:\s+\d{1,2}:\d{2})?）/g;
function frzStrip(t){ return String(t||'').replace(FRZ_G,'').replace(/\s+$/,''); }
function depSplit(t){ t=frzStrip(t); var i=t.lastIndexOf('（等：'); if(i<0||!/）\s*$/.test(t))return {base:t.trim(),dep:''}; var d=t.slice(i+3).replace(/\s+$/,''); return {base:t.slice(0,i).replace(/\s+$/,'').trim(),dep:d.slice(0,-1).trim()}; }
function depsOf(e){ var d=depSplit(e&&(e.title||e.summary)).dep; return d?[d]:[]; }
function frzOf(e){ return null; } /* v3.06：凍結已停用，停用程式刪除（規格 v3.38） */
function noEarly(e){ var w=e&&wtOf(e); return !!(w&&w.k!=='open'); } /* 等待中的不列入可提前與延伸清單（判為可開的照一般規則，【十三】第 5 條） */
function frzLine(e){ return ''; }
function dn(e){ return depSplit(e&&e.title).base; }
function dsum(e){ return depSplit(e&&e.summary).base; }
/* ---- v3.06 規格【十八】等待與會議結論：本頁只讀、只推定、只顯示；解除定義只照原則第七節「依賴與解除」 ---- */
var TOPIC_RE=/^議題\s+([^｜\s]+)\s*｜\s*登記\s+([^｜\s]+)\s*｜\s*([\s\S]*)$/;
function topicOf(dep){ var m=String(dep||'').match(TOPIC_RE); return m?{tid:m[1],reg:m[2],name:m[3].trim()}:null; }
var WCL=[], WAITL=[], NFX={}, nfxBusy=false;
function wkPlain(e){ return String((e&&e.raw&&e.raw.description)||(e&&e.dsc)||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'); }
var WK_END_RE=/(?:^|\n)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+結案｜定案報告[：:]/, WK_MERGE_RE=/(?:^|\n)[ \t]*整併｜原日曆/, WK_OPEN_RE=/(?:^|\n)[ \t]*(?:\d{4}-\d{2}-\d{2}[ \t]+(?:\d{1,2}:\d{2}[ \t]+)?)?轉開案[：:][ \t]*([^\n｜]*)/, WK_JOIN_RE=/(?:^|\n)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+併入[ \t]+([^\n]+)/, WK_INTO_RE=/(?:^|\n)[ \t]*(?:\d{4}-\d{2}-\d{2}[ \t]+)?併入[：:][ \t]*([^\n]+)/; /* v3.07：整併 Skill 第四節第 2 步 (1) 寫「YYYY-MM-DD 併入：<存續方名稱>（第 N 步）」 */
var WSTEP_RE=/^(.+?)｜(\d+(?:-\d+)*)\s*(執行|審查)｜/;
function stepKey(n){ var m=String(n||'').match(WSTEP_RE); return m?{sh:m[1].trim(),n:m[2],w:m[3]}:null; }
function stepCmp(a,b){ var x=a.split('-').map(Number), y=b.split('-').map(Number); for(var i=0;i<Math.max(x.length,y.length);i++){ if(x[i]==null)return -1; if(y[i]==null)return 1; if(x[i]!==y[i])return x[i]-y[i]; } return 0; } /* 依數字逐層比，母步驟排在子步驟之前 */
/* 【十八】第 4 條候選的標題：去掉開頭「✓ 」「開：」「進行中：」「YYYY/MM/DD - 」（2-10 回報 (a)），已結案複本再去開頭「<專案>｜」（2-9 回報 (d)），與結尾依賴、凍結標註 */
function wkNorm(t,closed){ var x=String(t||'').replace(/^\s*✓\s*/,''); for(var k=0;k<2;k++){ x=x.replace(/^\s*(?:開[：:]|進行中[：:])\s*/,'').replace(/^\d{4}\/\d{2}\/\d{2}\s*-\s*/,''); if(closed&&k===0){ var m=x.match(/^([^｜]+)｜([\s\S]+)$/); if(m&&SM.projOK&&SM.projOK(m[1].trim()))x=m[2]; } } return depSplit(x).base.trim(); }
function wkPool(){ var out=[], seen={}; function add(e,closed){ if(!e||seen[e.id])return; if(!(e.kind==='claude'&&e.v2))return; if(!closed&&e.ro)return; if(/^\s*結案\s*-/.test(e.summary||''))return; seen[e.id]=1; out.push({e:e,closed:!!closed,n:wkNorm(e.summary,closed)}); }
  depPool().forEach(function(e){ add(e,false); }); (WCL||[]).forEach(function(e){ add(e,true); }); Object.keys(NFX).forEach(function(k){ (NFX[k].list||[]).forEach(function(e){ add(e,true); }); }); return out; }
function wkRunning(c){ return !c.e.check&&!c.closed&&!WK_MERGE_RE.test(wkPlain(c.e)); } /* 「未打勾」不含整併複本（v3.43）；已結案日曆上的事件一律不算還在跑（2026-11-28 第 1 輪 6A） */
function wkNear(list){ var td=(model&&model.today)||SM.nowTaipei().slice(0,10); return list.slice().sort(function(a,b){ return Math.abs(Date.parse(a.e.date)-Date.parse(td))-Math.abs(Date.parse(b.e.date)-Date.parse(td)); })[0]; }
function wkMerged(c){ var p=wkPlain(c.e); if(WK_MERGE_RE.test(p)||(c.e.check&&WK_OPEN_RE.test(p))){ var m=WK_MERGE_RE.test(p)?p.match(WK_INTO_RE):p.match(WK_OPEN_RE), who=m?String(m[1]||'').replace(/\s*（第\s*[\d-]+\s*步）\s*$/,'').trim():''; /* v3.07【十八】第 4 條 (1)(c)：整併取「YYYY-MM-DD 併入：」行、轉開案取「轉開案：」行，名稱去掉結尾「（第 N 步）」 */ return {k:'merged',e:c.e,txt:'已併入〈'+(who||'存續方未記')+'〉，請確認要改等什麼'}; } if(c.e.check&&WK_JOIN_RE.test(p))return {k:'joined',e:c.e,txt:'有併入紀錄（可能是並行匯合或被併走），開對話時確認'}; return null; }
function wkOne(c){ var e=c.e, p=wkPlain(e);
  if(WK_END_RE.test(p))return {k:'open',e:e,why:'被等的事已結案'};
  if(e.v2rem&&!e.fork&&!e.liveEv){ if(e.check&&(e.reviewed||/儀表板標記完成/.test(p)))return {k:'open',e:e,why:'提醒已完成'}; if(wkRunning(c))return {k:'wait',e:e,txt:'提醒還沒打勾（'+md(e.date)+'）'}; }
  if(wkRunning(c)){ var lm=e.liveMark; return {k:'wait',e:e,txt:(lm&&lm.kind==='end'&&/^收工/.test(lm.why||''))?'只收工，要那條對話打「結案」':'未完成（'+md(e.date)+'）'}; }
  return wkMerged(c); }
function wkJudge(dep,self){ var pool=wkPool().filter(function(c){ return !self||c.e.id!==self.id; }), sk=stepKey(dep), mn=sk?sk.n.split('-')[0]:'', key=sk?sk.sh+'｜'+mn+' ':dep, nf={k:'nf',txt:'找不到，開對話時確認',key:key,searched:!!NFX[key]};
  if(sk){ /* v3.20 規格【十八】第 4 條 (1)（v3.59）：被等的是子棒時改照主序號 mn 判；候選＝同短名、步驟號為 mn 或 mn-…，不分執行、審查與重做序號；子棒自己的結案行不算解除 */
    var same=pool.filter(function(c){ var k=stepKey(c.n); return k&&k.sh===sk.sh&&(k.n===mn||k.n.indexOf(mn+'-')===0); });
    var run=same.filter(wkRunning); if(run.length){ var x=wkNear(run), xk=stepKey(x.n); return {k:'wait',e:x.e,txt:'第 '+mn+' 步還在跑（'+(xk.n===mn?xk.w:'子棒 '+xk.n)+'，'+md(x.e.date)+'）'}; }
    var done=same.filter(function(c){ var k=stepKey(c.n); return k.n===mn&&(c.e.check||c.closed)&&WK_END_RE.test(wkPlain(c.e)); }); /* (b) 只看第 mn 步本身，不含子棒 */
    var later=pool.filter(function(c){ var k=stepKey(c.n); return k&&k.sh===sk.sh&&(+k.n.split('-')[0])>(+mn)&&!depsOf(c.e).length&&wkRunning(c); }); /* (b) 只比主序號，mn 的子棒不算 */
    if(done.length)return {k:'open',e:done[0].e,why:'推定第 '+mn+' 步已通過，開對話時確認'}; /* (b) ① */
    var early=pool.filter(function(c){ var k=stepKey(c.n); return k&&k.sh===sk.sh&&(+k.n.split('-')[0])<(+mn)&&wkRunning(c); }); /* v3.82 規格 v4.24【十八】第 4 條 (1)(b) ②：同短名有主序號小於 mn、未打勾的（含帶依賴標註的；子棒照主序號）→ 未解除；被併走、轉開案的已打勾或是整併複本，wkRunning 不算，落到 (e) */
    if(early.length){ var em=Math.max.apply(null,early.map(function(c){ return +stepKey(c.n).n.split('-')[0]; })), ex=wkNear(early.filter(function(c){ return +stepKey(c.n).n.split('-')[0]===em; })); return {k:'wait',e:ex.e,txt:'還沒輪到第 '+mn+' 步（目前第 '+em+' 步，'+md(ex.e.date)+'）'}; }
    if(later.length)return {k:'open',e:later[0].e,why:'推定第 '+mn+' 步已通過，開對話時確認'}; /* (b) ③ */
    for(var i=0;i<same.length;i++){ var mg=wkMerged(same[i]); if(mg&&mg.k==='merged')return mg; }
    for(var j=0;j<same.length;j++){ var jn=wkMerged(same[j]); if(jn)return jn; }
    return nf; }
  var st=pool.filter(function(c){ return c.n===dep; }).map(wkOne).filter(Boolean);
  var w=st.filter(function(r){return r.k==='wait'}); if(w.length){ var td=(model&&model.today)||SM.nowTaipei().slice(0,10); w.sort(function(a,b){ return Math.abs(Date.parse(a.e.date)-Date.parse(td))-Math.abs(Date.parse(b.e.date)-Date.parse(td)); }); return w[0]; } /* (4) 同名多筆：任一筆未解除就算未解除，顯示日期離今天最近的一筆 */
  var o=st.filter(function(r){return r.k==='open'})[0]; if(o)return o;
  var m=st.filter(function(r){return r.k==='merged'})[0]||st.filter(function(r){return r.k==='joined'})[0]; if(m)return m;
  return nf; }
/* 試算表「會議筆記｜資料」：完整掃描時讀五頁，切回分頁距上次 5 分鐘以上才重讀；存這台裝置 7 天；本頁不寫（【十八】第 2、8 條） */
var SH_ID=S.urls.meetingSheet, SH_TABS=['設定','會議','議題','議程與決策','登記'], SH_KEY='tools-schedule-sheet-v1', SH=null, SH_FAIL=null, MEET_URL=S.urls.meeting;
function shLoad(){ try{ var o=JSON.parse(localStorage.getItem(SH_KEY)||'null'); if(o&&o.at&&Date.now()-o.at<7*864e5&&o.d)return o; }catch(_){} return null; }
function shRows(p){ var vs=(p&&(p.values||(p.valueRange&&p.valueRange.values)))||[], h=(vs[0]||[]).map(function(x){return String(x==null?'':x).trim()}); return vs.slice(1).map(function(r,i){ var o={_i:i}; h.forEach(function(k,j){ if(k)o[k]=r[j]==null?'':String(r[j]); }); return o; }); }
async function shRead(){ var m=await getMcp(), out={}; for(var i=0;i<SH_TABS.length;i++){ var tb=SH_TABS[i]; await rqGet(); try{ var p; try{ p=(await m.callTool('Google Sheets','get_values',{spreadsheetId:SH_ID,range:"'"+tb+"'!A1:Z"},{cache:false})).payload; }catch(e){ if(isRate(e)||(e&&e.retryable)){ await sleep(4000+Math.random()*2000); p=(await m.callTool('Google Sheets','get_values',{spreadsheetId:SH_ID,range:"'"+tb+"'!A1:Z"},{cache:false})).payload; } else throw e; } out[tb]=shRows(p); } finally{ rqPut(); } }
  SH={at:Date.now(),d:out}; SH_FAIL=null; try{ localStorage.setItem(SH_KEY,JSON.stringify(SH)); }catch(_){} }
async function shTry(force){ if(!SH)SH=shLoad(); if(!force&&SH&&!SH_FAIL&&Date.now()-SH.at<300000)return; if(!force&&SH_FAIL&&SH_FAIL.at&&Date.now()-SH_FAIL.at<300000)return; try{ await shRead(); }catch(e){ SH_FAIL={e:e,at:Date.now()}; if(!SH)SH=shLoad(); logErr('會議資料','試算表讀不到：'+errText(e)); } }
function shD(t){ var a=(SH&&SH.d&&SH.d[t])||[]; return (t==='會議'||t==='議程與決策')?shSelfOff(t,a):a; }
/* v3.38 規格【十八】第 2 條；v3.70 改（規格 v4.14）：設定頁模式「自己寫」的對象，它的會議列與議程列只在開會類提醒（議程沒標完、收尾還沒完、該排會了、下次約定）經 shD 略過；議題 id 以 w 開頭的個人記事題目另由 wState 讀自己寫場次判（會議筆記規格第二節（一）、第三節第 16 條、第四節第 19 條） */
var SHX={d:null,M:[],A:[]};
function shSelfOff(t,a){ var d=SH&&SH.d; if(!d)return a; if(SHX.d!==d){ var self={}, mids={}; (d['設定']||[]).forEach(function(s){ if(String(s['模式']||'').replace(/^'/,'').trim()==='自己寫')self[s['對象代號']]=1; }); var M=(d['會議']||[]).filter(function(m){ if(self[m['對象代號']]){ mids[m['會議 id']]=1; return false; } return true; }); var A=(d['議程與決策']||[]).filter(function(r){ return !mids[r['會議 id']]; }); var SM_=(d['會議']||[]).filter(function(m){ return !!mids[m['會議 id']]; }), SA=(d['議程與決策']||[]).filter(function(r){ return !!mids[r['會議 id']]&&String(r['議題 id']||'').trim(); }); SHX={d:d,M:M,A:A,SM:SM_,SA:SA,W:{}}; } return t==='會議'?SHX.M:SHX.A; }
/* v3.70 規格 v4.14【十八】第 2、5 條：自己寫場次只給個人記事題目（議題 id 以 w 開頭）用——議題依賴、結論未讀回與還沒回寫件數；開會類提醒仍走 shD（照樣略過）。判法照會議筆記規格第三節第 16 條 */
var W_RES={'談完了':'完成','有談到・沒結論':'完成・沒記結論','沒談完':'待續','這次沒談到':'延後','這件不談了':'撤掉'};
var W_OK={'完成':1,'交給任務':1,'撤掉':1,'待續':1,'延後':1,'完成・沒記結論':1}; /* v3.72：離開結果只認這六個（完全相等），其他當認不得、併入待確認 */
function wIs(tid){ return /^w\d/.test(String(tid||'')); }
function wLines(m){ return String((m&&m['會議紀錄'])||'').split(/\r?\n/); }
function wLeave(m,tid,title){ var res=null; wLines(m).forEach(function(ln){ var x=ln.match(/離開「([^」]*)」(?:〔([^〕]*)〕)?：\s*(.+?)\s*$/); if(!x)return; if(x[2]?x[2].trim()!==tid:(!title||x[1]!==title))return; var r=x[3].trim(); res=W_RES[r]||r; }); return res; }
function wState(tid){ shSelfOff('會議',[]); if(!SH||!SH.d||SHX.d!==SH.d)return null; if(SHX.W[tid])return SHX.W[tid]; var iss=shIssue(tid), title=(iss&&iss['標題'])||'', ms={}; SHX.SM.forEach(function(m){ ms[m['會議 id']]=m; });
  var rows=SHX.SA.filter(function(r){ return r['議題 id']===tid&&ms[r['會議 id']]; }).map(function(r){ return {r:r,m:ms[r['會議 id']]}; }), last=null; rows.forEach(function(x){ if(!last||mtOrd(x.m,last.m)>0)last=x; });
  var res=last?wLeave(last.m,tid,title):null, wrote=rows.some(function(x){ return hasConc(x.r); }), del=null, re=new RegExp('刪掉「[^」]*」〔'+tid.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'〕');
  if(String((iss&&iss['狀態'])||'').replace(/^'/,'').trim()==='已結')SHX.SM.forEach(function(m){ if(wLines(m).some(function(ln){ return re.test(ln); })&&(!del||mtOrd(m,del)>0))del=m; });
  var o={last:last,res:res,wrote:wrote,done:(res==='完成'||res==='交給任務')&&wrote,iss:iss,title:title}; o.chk=del?{k:'刪掉',m:del}:(res==='撤掉'?{k:'撤掉',m:last.m}:((res==='完成・沒記結論'||(res==='交給任務'&&!wrote))?{k:'沒寫字就結束',m:last.m}:((res==='完成'&&!wrote)?{k:'按了完成但沒寫字',m:last.m}:((res&&!W_OK[res])?{k:'離開結果認不得（'+res+'）',m:last.m}:null)))); if(o.chk)o.done=false; return (SHX.W[tid]=o); }
function wUnwritten(){ if(!SH||!SH.d)return 0; var regs=shD('登記'); return shD('議題').filter(function(i){ var tid=String(i['議題 id']||'').trim(); if(!wIs(tid)||String(i['已回寫']||'').replace(/^'/,'').trim()||String(i['狀態']||'').replace(/^'/,'').trim()==='已結')return false; var w=wState(tid); if(!w||!w.done||w.res!=='完成')return false; if(!String(i['來源']||'').trim())return true; return !regs.some(function(g){ return g['議題 id']===tid&&!String(g['已讀回']||'').trim(); }); }).length; } /* 【十八】第 7 條 (4)：算法同會議頁（會議筆記規格第四節第 19 條 (1)、第 25 條 (9)） */
function shMeet(id){ return shD('會議').filter(function(r){ return r['會議 id']===id; })[0]||null; }
function shName(code){ var r=shD('設定').filter(function(x){ return x['對象代號']===code; })[0]; return (r&&r['名稱'])||code||''; }
function shIssue(tid){ return shD('議題').filter(function(r){ return r['議題 id']===tid; })[0]||null; }
function mtOrd(a,b){ var d=String(a['日期']||'').localeCompare(String(b['日期']||'')); if(d)return d; var ea=String(a['結束時刻']||''), eb=String(b['結束時刻']||''); if(ea&&eb&&ea!==eb)return ea<eb?-1:1; return a._i-b._i; } /* 會議筆記規格第三節第 6 條：同日取結束時刻較晚，空白或相同取排在後面 */
function hasConc(r){ return !!(String(r['原話與結論']||'').trim()||String(r['選擇結果']||'').trim()); }
function curRow(tid){ var best=null; shD('議程與決策').forEach(function(r){ if(r['議題 id']!==tid||r['談到與否']!=='有')return; var m=shMeet(r['會議 id']); if(!m||!/^(已結束|已送出)$/.test(m['狀態']||''))return; if(!best||mtOrd(m,best.m)>0)best={r:r,m:m}; }); return best; } /* 現行結論列，取法照會議筆記規格第三節第 6 條 */
function concOk(cr){ return !!(cr&&hasConc(cr.r)&&cr.r['結論狀態']!=='還要再談'); }
function dayDiff(a,b){ return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5); }
var RB_DROP_RE=/^\s*\d{4}-\d{2}-\d{2}\s*｜\s*撤回(?:\s*｜\s*([^\n]*))?/;
function topicJudge(t){ var td=(model&&model.today)||SM.nowTaipei().slice(0,10);
  if(!SH)return {k:'wait',txt:'會議資料讀不到',name:t.name};
  var rg=shD('登記').filter(function(r){ return r['登記編號']===t.reg; })[0];
  if(!rg||rg['議題 id']!==t.tid)return {k:'nf',txt:'登記 '+t.reg+' 對不到，開對話時確認',name:t.name};
  var iss=shIssue(t.tid), name=(iss&&iss['標題'])||t.name, rb=String(rg['已讀回']||'').trim(), dm=rb.match(RB_DROP_RE);
  if(dm)return {k:'merged',txt:'登記 '+t.reg+' 已撤回（'+((dm[1]||'').trim()||'原因未記')+'），標註該拿掉，開對話時確認',name:name,drop:true}; /* 第 2 步複審退回 (8) P7：撤回的登記不再等，標題標註還在時列進等待區提醒拿掉 */
  if(wIs(t.tid)){ var ws=wState(t.tid); if(!ws)return {k:'wait',txt:'會議資料讀不到',name:name}; /* v3.70 規格【十八】第 5 條：個人記事題目照會議筆記規格第三節第 16 條判 */
    if(ws.chk)return {k:'merged',txt:md(ws.chk.m['日期'])+' '+ws.chk.k+((ws.chk.k==='刪掉'||ws.chk.k==='撤掉')?'了':'')+'，請確認要改等什麼',name:name,meet:ws.chk.m};
    if(ws.done)return {k:'open',why:md(ws.last.m['日期'])+' 個人記事寫完',name:name,meet:ws.last.m,readline:'會議結論待讀：議題 '+t.tid+'｜登記 '+t.reg};
    var wd=ws.last?md(ws.last.m['日期']):''; return {k:'wait',txt:!ws.last?'個人記事還沒開始寫':(ws.res==='待續'?'個人記事 '+wd+' 寫到一半（待續）':(ws.res==='延後'?'個人記事 '+wd+' 延後':'個人記事 '+wd+' 還沒寫完')),name:name,meet:ws.last?ws.last.m:null,cont:!!(ws.last&&ws.res==='待續'&&ws.wrote),contD:wd}; }
  var cr=curRow(t.tid);
  if(concOk(cr))return {k:'open',why:cr.m['會議 id']+' '+md(cr.m['日期'])+' 已有結論',name:name,meet:cr.m,readline:'會議結論待讀：議題 '+t.tid+'｜登記 '+t.reg};
  var rows=shD('議程與決策').filter(function(r){ return r['議題 id']===t.tid; }).map(function(r){ return {r:r,m:shMeet(r['會議 id'])}; }).filter(function(x){ return x.m; }), lt=null;
  rows.forEach(function(x){ if(!lt||mtOrd(x.m,lt.m)>0)lt=x; });
  var st; if(!lt)st='這件還沒上過任何會'; else { var m=lt.m, s=m['狀態']||'', dd=md(m['日期']);
    if(s==='準備中')st=dd+' 與 '+shName(m['對象代號'])+' 的會還沒開'; else if(s==='進行中')st=dd+' 的會還沒按結束'; else if(s==='取消')st=dd+' 的會取消，帶到下一場';
    else if(lt.r['談到與否']==='有'&&!hasConc(lt.r))st=dd+' 談到但沒記結論，帶到下一場'; else st=dd+' 沒談完，帶到下一場'; }
  var nx=null; shD('議程與決策').forEach(function(r){ if(r['議題 id']!==t.tid)return; var m=shMeet(r['會議 id']); if(!m||m['狀態']!=='準備中'||!(String(m['日期']||'')>=td))return; if(!nx||String(m['日期'])<String(nx['日期']))nx=m; });
  var nc=ndCalc(rows); /* v3.11 規格【十八】第 10 條：下次討論日期 */
  return {k:'wait',txt:st+'；'+(nx?'下一場 '+md(nx['日期'])+'（'+shName(nx['對象代號'])+'）':'下一場還沒排'),name:name,meet:nx||(lt&&lt.m)||null,nd:nc.nd,ndMeet:nc.ndMeet,sched:nc.sched}; }
/* v3.11 規格【十八】第 10 條：下次討論日期——取最近一場已結束（含已送出）有這件的議程列，不論談到與否；空白不顯示、不往前找；準備中或進行中的會有這件＝已排進下一場會（不論日期） */
function ndDate(v){ var m=String(v||'').trim().replace(/^'/,'').match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/); return m?m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2):''; }
function ndCalc(rows){ var ed=null; rows.forEach(function(x){ if(!/^(已結束|已送出)$/.test(x.m['狀態']||''))return; if(!ed||mtOrd(x.m,ed.m)>0)ed=x; }); return {nd:ed?ndDate(ed.r['下次討論日期']):'', ndMeet:ed?ed.m:null, sched:rows.some(function(x){ return /^(準備中|進行中)$/.test(x.m['狀態']||''); })}; }
function ndInfo(w){ if(!w||!w.topic||w.k!=='wait'||!w.nd||!model)return null; var n=dayDiff(w.nd,model.today); return {n:n,late:n>0&&!w.sched}; }
function ndSpan(w){ var x=ndInfo(w); if(!x)return ''; return x.late?'<span class="hot">｜預計 '+md(w.nd)+' 再談，已過 '+x.n+' 天，還沒排會</span>':'<span class="na">｜預計 '+md(w.nd)+' 再談</span>'; }
var NDNO_KEY='tools-schedule-nd-no-v1'; function ndNo(){ try{ return JSON.parse(localStorage.getItem(NDNO_KEY)||'{}')||{}; }catch(_){ return {}; } }
function ndNoSet(k){ try{ var o=ndNo(), keep={}, lim=SM.addDays(model.today,-7); Object.keys(o).forEach(function(x){ if(x.slice(-10)>=lim)keep[x]=1; }); keep[k]=1; localStorage.setItem(NDNO_KEY,JSON.stringify(keep)); }catch(_){} }
function ndRowsHtml(){ if(!model)return []; var td=model.today, no=ndNo(), out=[]; WAITL.forEach(function(e){ var w=e.wt; if(!w||e.finished)return; var x=ndInfo(w); if(!x||x.n<0||w.sched)return; var key=((w.topic&&w.topic.tid)||'')+'|'+e.id+'|'+td; if(no[key])return; var who=esc(dsum(e)), nm=esc(w.name||(w.topic&&w.topic.name)||''), u=w.ndMeet&&w.ndMeet['會議 id']?MEET_URL+'#'+encodeURIComponent(w.ndMeet['會議 id']):'', t=x.n===0?'預計今天再談：議題 '+nm+'（'+who+'），還沒排進會':'預計 '+md(w.nd)+' 再談，已過 '+x.n+' 天，還沒排會：議題 '+nm+'（'+who+'）'; out.push('<p class="mt-r'+(x.n>0?' hot':'')+'"><small class="mt-k">該排會了</small>'+(u?'<a target="_blank" rel="noopener" href="'+esc(u)+'">'+t+'</a>':t)+' <button type="button" class="mini" data-ndno="'+esc(key)+'">今天不提醒</button></p>'); }); return out; }
document.addEventListener('click',function(ev){ var b=ev.target&&ev.target.closest&&ev.target.closest('[data-ndno]'); if(!b)return; ev.preventDefault(); ev.stopPropagation(); ndNoSet(b.dataset.ndno); try{ render(); }catch(_){} },true);
function waitOf(e){ if(!e||!e.v2||e.kind!=='claude'||(e.v2rem&&!e.fork)||e.liveEv||e.check||e.done)return holdWait(e); var d=depsOf(e)[0]; if(!d)return holdWait(e); /* v3.85：有依賴標註照依賴判，否則看等候行 */ var t=topicOf(d), r=t?topicJudge(t):wkJudge(d,e); r.dep=d; r.topic=t; return r; }
function wtOf(e){ if(!e)return null; if(e.wt===undefined)e.wt=waitOf(e); return e.wt; }
/* v3.85 規格【十八】第 12 條：說明「等候：」行＝不經會議的等待——還沒完成的收進等待區（同依賴標註的等待：不判逾期逾時、不標重要度、不順延、不交規劃排程、不計件數容量、不寫調整行），等待中分頁另起「等候」一組 */
var HOLDF=null, HOLDC=null, HOLD_AT_KEY='tools-schedule-hold-at-v1';
function holdWait(e){ if(!e||!e.hold||e.finished||e.check||e.done||e.liveEv||e.ro||e.holiday||e.calId===ARC_CAL)return null; return {k:'hold',hold:e.hold,txt:'等候 '+(e.hold.who||'')}; }
function holdAtAll(){ try{ return JSON.parse(localStorage.getItem(HOLD_AT_KEY)||'{}')||{}; }catch(_){ return {}; } }
function holdAtSet(id,d){ try{ var o=holdAtAll(), keep={}, lim=SM.addDays(d,-180); Object.keys(o).forEach(function(k){ if(o[k]>=lim)keep[k]=o[k]; }); keep[id]=d; localStorage.setItem(HOLD_AT_KEY,JSON.stringify(keep)); }catch(_){} } /* 等候行寫入日：只有本頁在這台裝置寫的才記得到 */
function holdToday(){ return (model&&model.today)||SM.nowTaipei().slice(0,10); }
function holdDays(e){ var td=holdToday(), s=e.date||td, at=holdAtAll()[e.id]; if(at&&at<s)s=at; return Math.max(0,dayDiff(s,td)); } /* 已等天數：事件日期與寫入日取較早者 */
function holdDue(e){ var h=e&&e.hold; return !!(h&&h.chase&&h.chase<=holdToday()); }
function holdTxt(h){ return '等候：'+esc(h.who||'（未寫對象）')+(h.why?'｜'+esc(h.why):''); }
function holdConv(e){ if(!e||!e.hold||e.finished||e.ro)return ''; var h=e.hold; return '<div class="conv hold">'+holdTxt(h)+(h.chase?'<small class="'+(holdDue(e)?'hot':'na')+'">｜追 '+md(h.chase)+'</small>':'')+'</div>'; }
function holdCan(e){ return !!(e&&!e.finished&&!e.check&&!e.done&&e.movable&&!e.waiting&&!e.hold&&!e.liveEv&&!e.fmtBad&&!e.ro&&!e.holiday&&e.kind==='claude'&&(e.isRev||e.fork||e.v2rem)); } /* 回訪、「開：」與行動提醒 */
function holdForm(e){ var f=HOLDF||{}, id=esc(e.id); return '<span class="notew hold-f"><span class="note-f"><input type="text" maxlength="40" data-holdf="who" data-hid="'+id+'" value="'+esc(f.who||'')+'" placeholder="等誰（必填）" aria-label="等候對象"><input type="text" maxlength="80" data-holdf="why" data-hid="'+id+'" value="'+esc(f.why||'')+'" placeholder="事由（可空）" aria-label="等候事由"><input type="date" data-holdf="ch" data-hid="'+id+'" value="'+esc(f.ch||'')+'" aria-label="追蹤日（清空＝不追）" title="追蹤日；清空＝不追"><button type="button" class="mini primary" data-w data-holdgo="'+id+'">送出</button><button type="button" class="mini" data-holdx="1">取消</button></span></span>'; }
function holdRows(H){ if(!H.length)return ''; H.sort(function(a,b){ return (holdDue(b)?1:0)-(holdDue(a)?1:0)||holdDays(b)-holdDays(a); }); /* 追蹤日已到的在前，其次已等天數多到少 */
  return '<p class="wt-g">等候 '+H.length+'</p>'+H.map(function(e){ var h=e.hold, n=holdDays(e), due=holdDue(e), id=esc(e.id), lv=e.live&&!e.intr, cf=(HOLDC&&HOLDC.id===e.id)?'<span class="notew"><span class="note-f"><input type="date" data-holdci="'+id+'" value="'+esc(HOLDC.v||'')+'" aria-label="追蹤日：'+esc(dsum(e))+'" title="清空＝不追"><button type="button" class="mini primary" data-w data-holdcgo="'+id+'">確定</button><button type="button" class="mini" data-holdcx="1">取消</button></span></span>':'';
    return '<div class="wt-r'+(WTHL===e.id?' hl':'')+'"><div class="wt-1"><b>'+esc(dsum(e))+'</b><span class="cal">'+esc(e.cal)+'</span><span class="wt-d">'+md(e.date)+'</span>'+(lv?'<span class="wt-lv">對話進行中</span>':'')+'</div><div class="wt-2">'+holdTxt(h)+'<span class="na">｜已等 '+n+' 天</span>'+(h.chase?'<span class="'+(due?'hot':'na')+'">｜追蹤 '+md(h.chase)+(due?'，該追了':'')+'</span>':'')+'</div><div class="wt-3"><button type="button" class="mini" data-w data-holdok="'+id+'" title="拿掉等候行，改到今天的待安排；寫一行調整行，不算延期；可復原">等到了</button><button type="button" class="mini" data-w data-holdch="'+id+'" title="只改等候行的「追 MM/DD」，不算延期">改追蹤日</button>'+evLinks(e).join('')+'</div>'+cf+'</div>'; }).join(''); }
function wtName(w){ return w.topic?'議題 '+(w.name||w.topic.name):w.dep; }
function wtLink(w){ if(w.topic){ return w.meet&&w.meet['會議 id']?MEET_URL+'#'+encodeURIComponent(w.meet['會議 id']):''; } return w.e&&w.e.url?w.e.url:''; }
function wtOpener(e){ var w=wtOf(e), o=e.opener||''; return (o&&w&&w.k==='open'&&w.readline)?o+'\n'+w.readline:o; } /* 【十八】第 5 條：議題依賴可開時，預填開場白尾端附讀回行 */
/* 已結案日曆搜尋：(1)–(3) 判為找不到的，以被等名稱到已結案搜一次，範圍今天前後 90 天；同一次完整掃描每個名稱只搜一次（【十八】第 4 條 (5)） */
async function nfxKick(){ if(nfxBusy||!model)return; var keys=[]; WAITL.forEach(function(e){ var w=e.wt; if(w&&w.k==='nf'&&w.key&&!NFX[w.key]&&keys.indexOf(w.key)<0)keys.push(w.key); }); if(!keys.length)return; nfxBusy=true;
  try{ var td=SM.nowTaipei().slice(0,10); for(var i=0;i<keys.length;i++){ var k=keys[i]; NFX[k]={list:[]}; try{ var p=await read('list_events',{calendarId:ARC_CAL,startTime:SM.addDays(td,-90)+'T00:00:00+08:00',endTime:SM.addDays(td,91)+'T00:00:00+08:00',fullText:k.trim(),pageSize:250,timeZone:'Asia/Taipei'}); NFX[k].list=((p&&p.events)||[]).map(slim).map(function(ev){ try{ return SM.parseEvent(ev,{id:ARC_CAL,name:LBL.archive,role:'archive',g:'gh'},false); }catch(_){ return null; } }).filter(Boolean); }catch(x){ NFX[k].fail=true; logErr('等待','已結案搜尋失敗（'+k.trim()+'）：'+errText(x)); } } }
  finally{ nfxBusy=false; } try{ if(!busy&&!writing&&!smLock)render(); }catch(_){} }
