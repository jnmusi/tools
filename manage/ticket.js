/* 星星管理室（新管理端）回報問題：寫一張工單（照「成品工單 規格」第二、三、四節）。
   工單表：meta ticket_sheet_id（分頁「工單」，照第一列表頭名稱讀寫、只附加列）；編號＝meta ticket_code＋「-」＋三位流水號（流水號＝列號減一，寫入後依回傳列號補填）。
   存取權：drive.file（工單表要先用選檔授權給這個網站）。環節選單：texts ticket_parts（「環節名→條號」，用「|」或換行分隔；畫面只顯示環節名）。
   勾「現在就要修」：狀態記「已收」，接著複製維修對話的開場白（第四節第 1 條＋現行回報的頁面、規格、當下行）；寫入失敗時表單留在這台、開場白改帶表單全文。 */
(function(){
'use strict';
var ST=window.STAR, ENV=window.MANAGE_ENV||{}, META=ST.meta||{};
var SHEETS='https://sheets.googleapis.com/v4/spreadsheets', TAB='工單', PEND_KEY='mg-ticket-pending';
var DEF_PARTS=['計時與完成','暫停與換步驟','平板沒跟上','收尾送出','紀錄與補登','本週與結算','兌換庫','提示音與語音','其他'];
function product(){ return String(META.ticket_product||'').trim()||'星星管理室'; }
function sheetId(){ return String(ENV.ticketId||META.ticket_sheet_id||'').trim(); }
function code(){ return String(META.ticket_code||'').trim(); }
/** 環節選單：[{name, refs}] */
function parts(){ var t=String((ST.texts||{}).ticket_parts||'').trim(); if(!t)return DEF_PARTS.map(function(n){ return {name:n,refs:''}; });
  return t.split(/[|｜\n]/).map(function(x){ x=x.trim(); if(!x)return null; var m=x.split(/\s*(?:→|->|＞|>)\s*/); return {name:m[0].trim(),refs:(m[1]||'').trim()}; }).filter(function(o){ return o&&o.name; }); }
function pad3(n){ return String(n).padStart(3,'0'); }
function tpNow(){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value}); return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute; }
function colName(i){ var s=''; i++; while(i>0){ var m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26); } return s; }
function gf(url,init){ return ENV.googleFetch(url,[ENV.DRIVE_FILE_SCOPE],init); }
function pendGet(){ try{ return JSON.parse(localStorage.getItem(PEND_KEY)||'null'); }catch(e){ return null; } }
function pendSet(v){ try{ if(v)localStorage.setItem(PEND_KEY,JSON.stringify(v)); else localStorage.removeItem(PEND_KEY); }catch(e){} }
function q(a1){ return encodeURIComponent("'"+TAB+"'!"+a1); }
/** 寫一列：回 {row, id}；失敗丟出 */
async function writeRow(f){ var id=sheetId(); if(!id)throw new Error('設定試算表 meta 沒有 ticket_sheet_id（工單表）');
  var head=await gf(SHEETS+'/'+encodeURIComponent(id)+'/values/'+q('1:1')+'?majorDimension=ROWS'), H=((head.values||[])[0]||[]).map(function(h){ return String(h||'').trim(); });
  if(!H.length)throw new Error('工單表「'+TAB+'」分頁第一列沒有表頭');
  var val={'編號':'','送出時間':f.at,'頁面版本':f.ver,'螢幕寬度':String(f.width),'環節':f.part,'問題':f.text,'現在就要修':f.fix?'是':'','現場':f.scene.join('\n'),'狀態':f.fix?'已收':'新','處理紀錄':''};
  var row=H.map(function(h){ return val[h]!=null?val[h]:''; });
  var r=await gf(SHEETS+'/'+encodeURIComponent(id)+'/values/'+q('A1')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})});
  var rng=String((r.updates&&r.updates.updatedRange)||''), m=rng.match(/![A-Z]+(\d+)/), n=m?+m[1]:0;
  var out={row:n,id:'',numErr:''}; if(!n)return out;
  var c=code(); out.id=(c||'?')+'-'+pad3(n-1);
  var ci=H.indexOf('編號');
  if(ci>=0){ try{ var a1=colName(ci)+n; await gf(SHEETS+'/'+encodeURIComponent(id)+'/values/'+q(a1)+'?valueInputOption=RAW',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({range:"'"+TAB+"'!"+a1,majorDimension:'ROWS',values:[[out.id]]})}); }catch(e){ out.numErr=String(e&&e.message||e); } }
  return out; }
/** 維修對話開場白（規格第四節第 1 條＋現行回報的格式）；ok＝寫入成功的 {row,id}，沒有就帶表單全文 */
function opening(f,ok){ var P=product(), refs=f.refs||'（環節沒有綁條號）', pageUrl=String(META.url_manage||'').trim()||(location.origin+location.pathname), specUrl='https://docs.google.com/document/d/'+encodeURIComponent(ST.specDocId)+'/edit';
  var a=[];
  if(ok&&ok.id){ a.push('指定對話名稱：'+P+'｜工單 '+ok.id); a.push('上游：'+P+'｜回報到：工單 '+ok.id); }
  a.push(P+'要修');
  a.push('頁面：'+pageUrl+'（新管理端 v'+f.ver+'）');
  a.push('規格：'+P+' 規格 v'+(ENV.specVersion||'')+' '+specUrl);
  a.push('當下：'+f.at+'，'+(f.scene.filter(function(s){ return /^格：/.test(s); })[0]||'格：沒開').replace(/^格：/,'開著 '));
  if(ok&&ok.id){ a.push('要做的一件事：修工單 '+ok.id+'。');
    a.push('開頭只讀：工單表（ID '+sheetId()+'）第 '+ok.row+' 列；'+P+' 規格（ID '+ST.specDocId+'）的 '+refs+'，先存檔再擷取。其他條文與頁面原始碼要讀之前先說為什麼。');
    a.push('只做這件事；目標或標準不清楚先問；做完照成品工單規格第四節第 3 條回寫工單，然後結案。');
    a.push('問題：'+f.text); }
  else { a.push('工單沒有寫成（'+(f.err||'寫入失敗')+'），以下是表單全文：');
    a.push('環節：'+f.part+'（'+refs+'）'); a.push('問題：'+f.text); a.push('現在就要修：是'); a.push('現場：'); f.scene.forEach(function(s){ a.push('  '+s); });
    a.push('先讀規格與頁面現行版；改頁面前先用白話說明要改什麼，我確認後再發布。'); }
  return a.join('\n'); }
async function copyText(t){ try{ await navigator.clipboard.writeText(t); return true; }catch(e){ return false; } }
/** 送出：f＝{part, text, fix, scene[]}；回 {ok, id, row, err, opening, copied} */
async function submit(f){ var full=Object.assign({at:tpNow(),ver:ENV.version||'',width:Math.round(window.innerWidth||0)},f);
  var pr=parts().filter(function(p){ return p.name===f.part; })[0]; full.refs=pr?pr.refs:'';
  full.scene=(full.scene||[]).slice(0,8);
  var res={ok:false};
  try{ var w=await writeRow(full); res={ok:true,id:w.id,row:w.row,numErr:w.numErr}; pendSet(null); }
  catch(e){ var ng=e&&(e.status===403||e.status===404); full.err=ng?'工單表還沒授權給這個網站（要先選檔）':String(e&&e.message||e); res={ok:false,err:full.err,notGranted:!!ng}; pendSet({part:f.part,text:f.text,fix:!!f.fix,at:full.at}); }
  if(f.fix){ res.opening=opening(full,res.ok?res:null); res.copied=await copyText(res.opening); var u=String(META.report_url||'').trim(); if(u&&/^https:\/\//.test(u)){ try{ window.open(u,'_blank','noopener'); }catch(e){} } }
  return res; }
window.MG_TICKET={ sheetId:sheetId, grant:function(){ return ENV.pick?ENV.pick([sheetId()],'選取工單表'):Promise.resolve(null); }, parts:parts, submit:submit, pending:pendGet, clearPending:function(){ pendSet(null); }, product:product, reportProject:function(){ return ST.reportProject||''; } };
})();
