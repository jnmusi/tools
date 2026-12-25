/* 按鈕、選單、拖拉的總接線 */
'use strict';
/* ---- 事件繫結 ---- */
document.addEventListener('click',function(ev){ var t=ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.dataset.c2&&t.dataset.arm&&Date.now()-(+t.dataset.armAt||0)<500)return; /* v3.47 規格【三】第 4 條 (b)：第二下距第一下不到 0.5 秒不算，快點兩下不會直接寫入 */
  if(t.dataset.c2&&!t.dataset.arm){ t.dataset.arm='1'; t.dataset.armAt=String(Date.now()); var c2o=t.innerHTML, c2n=document.createElement('span'); t.innerHTML='再按一次確認'; t.classList.add('armed'); c2n.className='c2n'; c2n.textContent='→ '+t.dataset.c2; t.insertAdjacentElement('afterend',c2n); setTimeout(function(){ if(c2n.parentNode)c2n.parentNode.removeChild(c2n); if(t.isConnected&&t.dataset.arm){ delete t.dataset.arm; t.innerHTML=c2o; t.classList.remove('armed'); } },4000); return; } /* 按鈕字縮短、結果放在按鈕後面，第二下不會因按鈕變寬換行而按空 */ /* v2.71 輕量確認：4 秒內再按一次才寫 */
  if(t.dataset.lvopen)return cpOpenLv('new');
  if(t.dataset.fullfill)return cpOpenLv('fillall');
  if(t.dataset.lvdel){ var xe=EVX[t.dataset.lvdel]; if(!xe||!xe.canDelete)return; preKeep(); var kp={}; nuForks(xe.date).forEach(function(f){ if(!nuForkHit(f,xe))kp[f.id]=1; }); CP={kind:'lvx',date:xe.date,id:xe.id,keep:kp}; return cpShow(); } /* v3.05 H6：只預設勾時段對得上的那張，其他不勾 */
  if(t.dataset.loopen){ var lom=+(($('lo-m')||{}).value||0); CP={kind:'lo',date:view.day.date,n:lom}; return cpShow(); }
  if(t.dataset.otsw){ CP={kind:'ots',date:view.day.date,nu:t.dataset.otsw==='nu'}; return cpShow(); } /* v3.27 午休加班切換路線 */
  if(t.dataset.eoopen){ var eom=+(($('eo-m')||{}).value||0); CP={kind:'eo',date:view.day.date,n:eom}; return cpShow(); } /* v3.27 晚上加班 */
  if(t.dataset.otb){ OTB=(OTB&&OTB.date===t.dataset.otb)?null:{date:t.dataset.otb,k:''}; return render(); } /* v3.27 補記：選日子，再按一次收起 */
  if(t.dataset.otk){ if(OTB)OTB.k=t.dataset.otk; return render(); }
  if(t.dataset.obopen){ if(!OTB||!OTB.k)return; var obm=+(($('ob-m')||{}).value||0); CP={kind:OTB.k,date:OTB.date,n:obm}; return cpShow(); }
  if(t.dataset.eaopen){ var eam=+(($('ea-m')||{}).value||0); CP={kind:'ea',date:view.day.date,n:eam}; return cpShow(); }
  if(t.dataset.cpgo)return cpGo();
  if(t.dataset.cpx){ CP=null; return render(); }
  if(t.dataset.psok){ var ps=PSEL; PSEL=null; if(!ps)return render(); if(ps.k==='ws')return wsSet(ps.date,ps.v); if(ps.k==='sleep')return setSleep(ps.date,ps.v); return setWake(ps.date,ps.v); }
  if(t.dataset.psx){ PSEL=null; return render(); }
  if(t.dataset.same){ var sp=t.dataset.same.split('|'), fe=EVX[sp[0]]||FX[sp[0]], pe=EVX[sp[1]]||FX[sp[1]]; if(!fe||!pe||!sameCands(fe).some(function(x){return x.id===pe.id})){ hint('這兩筆已無法標成同一件；請按「重新讀取」'); return; } return commit([{type:'samemark',calId:FAM_ID,id:fe.id,ev:fe,peer:pe.id,peerTitle:pe.title}],'視為同一件：'+fe.title+'＋'+pe.title+' '+md(fe.date)); } /* v3.09 */
  if(t.dataset.sameoff){ var fo=EVX[t.dataset.sameoff]||FX[t.dataset.sameoff]; if(!fo||!fo.sameId){ hint('這筆已沒有同一件標記；請按「重新讀取」'); return; } return commit([{type:'sameunmark',calId:FAM_ID,id:fo.id,ev:fo}],'取消同一件：'+fo.title+' '+md(fo.date)); }
  if(t.dataset.lv){ var le0=EVX[t.dataset.lv]||FX[t.dataset.lv]; if(le0&&canLv(le0)){ LVP={kind:'mark',e:le0,why:''}; lvShow(); } return; }
  if(t.dataset.lvrec){ LVP={kind:'rec',rec:t.dataset.lvrec,date:view.day.date,why:''}; lvShow(); return; }
  if(t.dataset.lvgo)return lvGo();
  if(t.dataset.lvcancel){ LVP=null; return render(); }
  if(t.dataset.lvx)return lvCancel(t.dataset.lvx);
  if(t.dataset.xp){ var id=t.dataset.xp, art=t.closest('.card'); xp[id]=!xp[id]; if(art&&EVX[id]){ art.outerHTML=card(EVX[id],art.dataset.col,view.day); lock(busy||writing); var nb=document.querySelector('.card[data-id="'+id+'"] [data-xp]'); if(nb)nb.focus(); } syncXpAll(); return; }
  if(t.dataset.sf){ sf=t.dataset.sf; return render(); }
  if(t.dataset.sc){ sc=t.dataset.sc; return render(); }
  if(t.dataset.stmore){ stripAll[view.day.date]=true; return render(); } /* v2.50：待安排「再顯示 N 件」 */
  if(t.id==='stamp'){ stOpen=!stOpen; stQuiet(); return; }
  if(t.id==='btn-rescan')return scan(); if(t.id==='undo')return doUndo(); if(t.id==='tundo'){ var tt=$('toast'); if(tt)tt.hidden=true; return doUndo(); } if(t.id==='btn-ask'){ if(pre||plan)return planFold(); if(PREK&&PREK.today===model.today){ /* v3.33：有收起的題目頁就一律還原，不看這台存著的排法 */ pre=PREK.pre; sel=PREK.sel; PREK=null; render(); window.scrollTo(0,0); return; } PREK=null; var ap=askClaude(false); if(ap&&ap.catch)ap.catch(askFail); return; }
  if(t.dataset.day!=null){ sel=+t.dataset.day; sf='all'; sc='all'; return render(); } /* 換天、重讀日曆都回到「全部」，不記住篩選 */
  if(t.dataset.mv)return moveWithin(t.dataset.id,+t.dataset.mv);
  if(t.dataset.to){ TO_LBL=t.dataset.ppl||''; return moveTo(t.dataset.id,t.dataset.to); } /* v3.78：按的是「拿掉時間」時，訊息照按鈕字寫 */
  if(t.dataset.del)return delMark(t.dataset.del);
  if(t.dataset.endp){ var pe=EVX[t.dataset.endp]; if(!pe)return; return commit([{type:'endpatch',calId:pe.calId,id:pe.id,ev:pe}],'結束：'+pe.title); } /* v2.23；v3.89 改名「結束」 */
  if(t.dataset.hold1){ if(!t.dataset.arm){ t.dataset.arm='1'; var ho=t.textContent; t.textContent='再按一次確認'; setTimeout(function(){ if(t.isConnected){ delete t.dataset.arm; t.textContent=ho; } },4000); return; } var he=EVX[t.dataset.hold1]; if(!he||!holdCan(he))return; HOLDF={id:he.id,who:'',why:'',ch:SM.addDays(model.today,3)}; render(); var hi=document.querySelector('input[data-holdf="who"]'); if(hi)try{ hi.focus({preventScroll:true}); }catch(_){} return; } /* v3.85 規格【十八】第 12 條：標為等候，4 秒內按兩次才展開三格 */
  if(t.dataset.holdx){ HOLDF=null; return render(); }
  if(t.dataset.holdgo){ var hg=EVX[t.dataset.holdgo], hf=HOLDF; if(!hg||!hf||hf.id!==hg.id)return render(); var hw=String(hf.who||'').trim(); if(!hw){ hint('先寫等誰（對象必填）'); var hw0=document.querySelector('input[data-holdf="who"]'); if(hw0)try{ hw0.focus(); }catch(_){} return; } var hc=/^\d{4}-\d{2}-\d{2}$/.test(hf.ch||'')?SM.md(hf.ch):''; return commit([{type:'holdset',calId:hg.calId,id:hg.id,ev:hg,who:hw,why:String(hf.why||'').trim(),chMd:hc}],'標為等候：'+hg.title).then(function(r){ if(r&&!r.err){ holdAtSet(hg.id,model.today); if(HOLDF&&HOLDF.id===hg.id)HOLDF=null; render(); } }); }
  if(t.dataset.holdok){ var hk=EVX[t.dataset.holdok]; if(!hk||!hk.hold)return; var hto=hk.movable?model.today:null; return commit([{type:'holddone',calId:hk.calId,id:hk.id,ev:hk,to:hto}],'等到了：'+hk.title+(hto?'（改到今天的待安排，不算延期）':'（這件不能改期，只拿掉等候行）')); } /* v3.85：同一批刪等候行、改到今天、寫調整行；可復原 */
  if(t.dataset.holdch){ var hq=EVX[t.dataset.holdch]; if(!hq)return; HOLDC={id:hq.id,v:SM.addDays(model.today,3)}; return render(); }
  if(t.dataset.holdcx){ HOLDC=null; return render(); }
  if(t.dataset.holdcgo){ var hz=EVX[t.dataset.holdcgo], hcv=(HOLDC&&HOLDC.id===t.dataset.holdcgo)?HOLDC.v:null; if(!hz||!hz.hold||hcv==null)return render(); var hcm=/^\d{4}-\d{2}-\d{2}$/.test(hcv)?SM.md(hcv):''; if(hcm===(hz.hold.chMd||'')){ HOLDC=null; hint('追蹤日沒有改動'); return render(); } return commit([{type:'holdchase',calId:hz.calId,id:hz.id,ev:hz,chMd:hcm}],(hcm?'改追蹤日到 '+hcm+'：':'取消追蹤日：')+hz.title).then(function(r){ if(r&&!r.err){ HOLDC=null; render(); } }); } /* v3.85：只改「追 MM/DD」，不寫調整行、不算延期 */
  if(t.dataset.fixd1){ if(!t.dataset.arm){ t.dataset.arm='1'; var o=t.textContent; t.textContent='再按一次確認固定'; setTimeout(function(){ if(t.isConnected){ delete t.dataset.arm; t.textContent=o; } },4000); return; } var fe1=EVX[t.dataset.fixd1]; if(!fe1)return; return commit([{type:'fixdate',calId:fe1.calId,id:fe1.id,ev:fe1}],'固定日期：'+fe1.summary); } /* v2.68 */
  if(t.dataset.fixd||t.dataset.unfixd){ var fe=EVX[t.dataset.fixd||t.dataset.unfixd]; if(!fe)return; return commit([{type:t.dataset.fixd?'fixdate':'unfixdate',calId:fe.calId,id:fe.id,ev:fe}],(t.dataset.fixd?'固定日期：':'取消固定：')+fe.summary); }
  if(t.dataset.apply)return applyPlan();
  if(t.dataset.tdapply)return applyToday();
  if(t.dataset.rest&&plan){ plan.restOpen=true; return render(); }
  if(t.dataset.restx&&plan){ plan.restOpen=false; if(plan.todayDone){ plan.restDone=true; plan.finished=true; } pcSave(plan); return render(); }
  if(t.dataset.addmore!=null&&plan){ addMore[t.dataset.addmore]=1; return render(); }
  if(t.dataset.rpick&&plan){ plan.rsel=plan.rsel||{}; plan.rsel[t.dataset.rpick]=t.dataset.v; pcSave(plan); var rid=t.dataset.rpick; render(); [].forEach.call(document.querySelectorAll('.rmx-r[data-rid]'),function(x){ if(x.dataset.rid===rid){ x.classList.add('flash'); setTimeout(function(){x.classList.remove('flash')},1100); } }); return; } /* v2.10 第 9 條 (8)：留在原位閃一下 */
  if(t.dataset.leave&&plan){ var lv=plan.leave; plan.leave=null; if(t.dataset.leave==='re'){ try{ sendR2(null); }catch(x){ askFail(x); } return; } if(t.dataset.leave==='drop'&&lv){ (plan.tday||[]).forEach(function(x){delete x.req}); plan.adds={}; plan.noteEd={}; plan.tnote=plan.tnoteSent||''; return goStep(lv); } pcSave(plan); return render(); }
  if(t.dataset.step&&plan&&plan.tday)return goStep(+t.dataset.step);
  if(t.dataset.resume){ var rs=askClaude(false); if(rs&&rs.catch)rs.catch(askFail); return; }
  if(t.dataset.restgo)return applyRest();
  if(t.dataset.restback){ var rb=restBack(); if(rb&&rb.catch)rb.catch(askFail); return; }
  if(t.dataset.tdclr&&plan){ (plan.tday||[]).forEach(function(x){delete x.req}); plan.adds={}; plan.noteEd={}; plan.tnote=plan.tnoteSent||''; pcSave(plan); return render(); }

  if(t.dataset.tdre&&plan){ try{ sendR2(null); }catch(x){ askFail(x); } return; }
  if(t.dataset.stog){ if(view&&view.day&&view.day.date!==model.today){ stripOther=!stripOther; return render(); } setStrip(!stripOpen); return render(); }
  if(t.dataset.replan){ if(asking){ var ar=askClaude(true); return; } plan=null; var rp=askClaude(true); if(rp&&rp.catch)rp.catch(askFail); return; }
  if(t.dataset.dgo)return preGo(t.dataset.dgo==='skip');
  if(t.dataset.dpick&&pre){ if(t.dataset.dpick==='tmr'){ var t1=tmrDay(); if(!t1)return; pre.tmr=pre.date; pre.date=t1.date; pre.mode='full'; pre.a=dirLoad(t1.date); parApply(pre.a); /* v3.05 M14：規劃明天也沿用上一次的允許並行 */ pre.prev=null; pre.step='q'; sel=1; sf='all'; sc='all'; return render(); } /* v2.58 規劃明天：切到明天的頁籤、用規劃今天的題目（明天已排好的不重排） */ pre.step='q'; return render(); }
  if(t.dataset.rv&&pre){ pre.step='rv'; return render(); }
  if(t.dataset.dback&&pre){ var nb=$('dq-note'); if(nb)pre.a.note=nb.value; pre.step='pick'; if(pre.tmr){ pre.date=pre.tmr; delete pre.tmr; sel=0; if(model.days[0])preDay(model.days[0]); } return render(); }
  if(t.dataset.dclr){ return preClear(); } /* v3.32：題目頁「清空資料」 */
  if(t.dataset.pall!=null){ if(plan)plan.items.forEach(function(p,i){ var ki=p.opts.map(function(o){return o.act}).lastIndexOf('keep'); if(t.dataset.pall==='1'){ if((p.opts[p.def]||{}).act!=='keep'&&!p.on)p.pick=p.def; } else p.pick=ki; p.on=(p.opts[p.pick]||{}).act!=='keep'; syncPi(i); }); return; } /* v1.35：全部採用建議＝沒選的改選建議；全不選＝回到先不動 */
  if(t.dataset.lvq)return lvClick(t);
  if(t.dataset.nufill){ var nm2=String(t.dataset.nufill||'').split('-'); return cpOpenLv('fill',+nm2[0],+nm2[1]); } /* v2.71 補建先跳面板 */
  if(t.dataset.lunchot)return addLunchOT();
  /* v2.71：當天設定的提前下班改用 data-eaopen，卡片「提前到今天（待安排）」的 data-early 交給下方處理（原本在這裡被當成提前下班） */
  if(t.dataset.fullleave)return addFullLeave();
  if(t.dataset.makeup){ var mkd=view.day; if(!mkd)return; preKeep(); CP={kind:'mk',date:mkd.date}; return cpShow(); } /* v3.47 規格【三】第 4 條 (a)：補班改確認面板 */
  if(t.dataset.nochurch)return addNoChurch();
  if(t.dataset.noop)return addNoOp();
  if(t.dataset.tgo)return setTime(t.dataset.tgo);
  if(t.dataset.remfill){ var dy=model.days[sel], nl=noRem(dy); if(nl.length)commit(nl.map(function(e){return {type:'rem',calId:e.calId,id:e.id,ev:e,rem:SM.REM_DEFAULT}}),'補上提醒 '+nl.length+' 件（開始前 5 分）'); return; }
  if(t.dataset.early){ var ee=EVX[t.dataset.early], dd=model.days[sel]; if(ee)commit([{type:'time',calId:ee.calId,id:ee.id,ev:ee,to:{allday:true,date:dd.date}}],'提前到 '+md(dd.date)+'（待安排）'); return; }
  if(t.dataset.ppall)return applyPp();
  if(t.dataset.pp)return applyPp(t.dataset.pp,t.dataset.ppl);
  if(t.dataset.go){ var inp=$('d-'+t.dataset.go); if(inp&&inp.value)moveDate(t.dataset.go,inp.value); else hint('先按「選日期…」選一天'); }
});
document.addEventListener('change',function(ev){ var t=ev.target; if(t.dataset&&t.dataset.add!=null&&plan){ plan.adds=plan.adds||{}; if(t.checked)plan.adds[t.dataset.add]=1; else delete plan.adds[t.dataset.add]; if(plan.addOpen==null)plan.addOpen=true; pcSave(plan); render(); return; } if(t.dataset&&t.dataset.dreq&&pre){ pre.req[t.dataset.dreq]=t.value; return; } if(t.dataset&&t.dataset.dmode&&pre){ pre.mode=t.dataset.dmode; render(); return; } if(t.dataset&&t.dataset.rsel!=null&&plan){ plan.rsel=plan.rsel||{}; plan.rsel[t.dataset.rsel]=t.value; pcSave(plan); render(); return; } if(t.dataset&&t.dataset.tdq!=null&&plan&&plan.tday){ var tq=plan.tday[+t.dataset.tdq], v=t.value; if(tq&&v){ if(v==='clear')delete tq.req; else if(v.indexOf('slot:')===0)tq.req={kind:'slot',slot:v.slice(5)}; else if(v.indexOf('move:')===0)tq.req={kind:'move',date:v.slice(5)}; else tq.req={kind:v}; var nt2=$('td-note'); if(nt2)plan.tnote=nt2.value; pcSave(plan); render(); } return; }
  if(t.dataset.lvs){ var fe2=EVX[t.dataset.lvs]; if(!fe2){ render(); return; } return commit([{type:t.checked?'lvsent':'lvunsent',calId:fe2.calId,id:fe2.id,ev:fe2}],t.checked?'請假訊息已送出：'+fe2.title:'取消已送出：'+fe2.title); } /* v1.97 */
  if(t.dataset.stk){ var se=EVX[t.dataset.stk]; if(!se){ render(); return; } return commit([{type:t.checked?'selftick':'selfuntick',calId:se.calId,id:se.id,ev:se}],t.checked?'標記完成（寫回日曆）':'取消完成標記'); }
  if(t.dataset.ign){ var gid=t.dataset.ign, ge=EVX[gid]; if(t.checked)ign[gid]={d:ge?ge.date:SM.nowTaipei().slice(0,10),c:0}; else delete ign[gid]; saveIgn(); render(); note('<span class="ok">'+(t.checked?'已忽略':'已取消忽略')+'</span><span>'+esc(ge?ge.summary:'')+'｜只記在這台裝置，日曆未更動'+(t.checked&&ge&&!ge.allday?'；預設不計時間，要計入請在卡片上修改':'')+'</span>'); return; }   if(t.dataset.igc){ var cid=t.dataset.igc, ce=EVX[cid]; if(ign[cid]){ ign[cid].c=t.value==='1'?1:0; saveIgn(); } render(); note('<span class="ok">'+(t.value==='1'?'這段時間計入':'這段時間不計')+'</span><span>'+esc(ce?ce.summary:'')+'</span>'); return; }   if(t.dataset.ld){ var lid=t.dataset.ld, le=EVX[lid]; if(t.checked)ldone[lid]=le?le.date:SM.nowTaipei().slice(0,10); else delete ldone[lid]; saveLd(); render(); note('<span class="ok">'+(t.checked?'已在本機標記完成':'已取消本機標記')+'</span><span>'+esc(le?le.summary:'')+'｜只記在這台裝置，日曆未更動</span>'); return; }
  if(t.classList.contains('tk'))return tick(t.dataset.tick,t.checked);
  if(t.dataset.mvall!=null){ var mvv=t.value, mvk={p:'place',s:'stack',d:'move'}[mvv.charAt(0)], mvc=t.closest('.card'), mvs=null; t.value=''; if(!mvk||mvv.charAt(1)!==':'||!mvc)return; [].some.call(mvc.querySelectorAll('.mvh select'),function(x){ if(x.dataset[mvk]===t.dataset.mvall){ mvs=x; return true; } return false; }); if(!mvs){ render(); return; } mvs.value=mvv.slice(2); mvs.dispatchEvent(new Event('change',{bubbles:true})); return; } /* v3.76：「移到…」轉給藏著的原選單，走原本的處理 */
  if(t.dataset.impset){ var ie=EVX[t.dataset.impset]; if(!ie)return; return commit([{type:'imp',calId:ie.calId,id:ie.id,ev:ie,imp:t.value}],'重要度：'+(t.value||'照規則')); }
  if(t.dataset.est)return setEstimate(t.dataset.est,t.value);
  if(t.dataset.tdur){ var tde=EVX[t.dataset.tdur], tdh=parseInt(t.value,10)/60; if(tde&&tde.allday&&!tde.holiday&&(tde.span||1)===1&&!tde.isLeave&&tde.movable&&!tde.finished&&SM.EST_OPTS.indexOf(tdh)>=0&&tde.est!==tdh)return setEstimate(t.dataset.tdur,String(tdh)); return; } /* v3.78：全天事件改「長度」＝改預計工時，當場寫入（同原本的預計選單）；定時事件照舊等按「改時間」 */
  if(t.dataset.stack){ var sv=t.value; t.value=''; if(sv)stackOn(t.dataset.stack,sv); return; } /* v2.23 */
  if(t.dataset.place){ if(t.value)moveTo(t.dataset.place,t.value); return; }
  if(t.dataset.pk!=null){ planPick(+t.dataset.pk,+t.value); return; }
  if(t.dataset.pon!=null){ planOn(+t.dataset.pon,t.checked); return; }
  if(t.dataset.dq){ if(!pre)return; var q=t.dataset.dq; if(q.indexOf('s_')===0)pre.a.slot[q.slice(2)]=t.value; else pre.a[q]=t.value; return; }
  if(t.id==='dq-note'){ if(pre)pre.a.note=t.value.trim(); return; }
  if(t.dataset.dparg){ if(!pre)return; var pgv=Math.max(1,Math.min(3,parseInt(t.value,10)||1)); if(pre.a.parW==null||pre.a.parO==null)parApply(pre.a); pre.a[t.dataset.dparg]=pgv; pre.a.par=pre.a.parW>1||pre.a.parO>1; parKeep2(pre.a.parW,pre.a.parO); return; } /* v2.23｜v3.34：「接下來」版本也寫 pre.a（題目頁與送出只讀 pre.a） */
  if(t.dataset.dfo!=null){ if(!pre)return; pre.a.fonly=t.checked; return; } /* v3.86 規格 v4.28【十三】第 3 條 (3)：只排這些專案 */
  if(t.dataset.df!=null){ if(!pre)return; var f=pre.a.focus, k2=t.dataset.df, ix=f.indexOf(k2); if(t.checked&&ix<0)f.push(k2); if(!t.checked&&ix>=0)f.splice(ix,1); return; }
  if(t.dataset.dskip!=null){ if(!pre)return; var skO=pre.a.skip; if(t.checked)skO[t.dataset.dskip]=1; else delete skO[t.dataset.dskip]; var li=t.closest('li'); if(li)li.classList.toggle('sk',t.checked); return; }
  if(t.id==='bufsel'){ bufSet(view.day.date,+t.value); return render(); } /* v2.58 */
  if(t.id==='nwcap'){ nwSet(view.day.date,+t.value); return render(); } /* v2.07 */
  if(t.dataset&&t.dataset.cproute){ if(CP){ CP.route=t.dataset.cproute; render(); } return; } /* v3.27 午休加班路線二選一 */
  if(t.id==='slpsel'){ var sd=view.day.date, sv2=+t.value; if(sv2===view.day.opt.sleep){ PSEL=null; return render(); } if(!alarmFor(SM.addDays(sd,1)).length){ PSEL=null; setSleep(sd,sv2); return; } PSEL={k:'sleep',date:sd,v:sv2}; return render(); } /* v3.27：前一晚有設鬧鐘提醒要動時才照 (c) 選後確定 */
  if(t.id==='wake'){ var wd=view.day.date, wv2=+t.value; if(wv2===view.day.opt.wake){ PSEL=null; return render(); } if(!wakeOps(wd,wv2).length){ PSEL=null; setWake(wd,wv2); return; } PSEL={k:'wake',date:wd,v:wv2}; dtOpen=true; return render(); } /* v2.71：會寫日曆時先確認 */
  if(t.dataset&&t.dataset.wssel){ var sd=t.dataset.wssel, sv2=+t.value; PSEL=(sv2===SM.wsOf(sd))?null:{k:'ws',date:sd,v:sv2}; if(PSEL)dtOpen=true; return render(); } /* v2.71：選後按確定才寫 */
  if(t.dataset&&t.dataset.cppre&&CP){ CP.pre=t.dataset.cppre; var dy2=cpDay(); if(dy2&&CP.pre!=='cu'&&CP.pre!=='all'){ var pr2=lvPreset(dy2,CP.pre); CP.s=pr2[0]; CP.e=pr2[1]; } var w2=$('cp-why'); if(w2)CP.why=w2.value; return render(); }
  if(t.dataset&&(t.dataset.cps||t.dataset.cpe)&&CP){ if(t.dataset.cps)CP.s=+t.value; else CP.e=+t.value; var dy3=cpDay(); if(dy3){ var am=lvPreset(dy3,'am'), pm=lvPreset(dy3,'pm'); CP.pre=(CP.s===am[0]&&CP.e===am[1])?'am':(CP.s===pm[0]&&CP.e===pm[1])?'pm':'cu'; } var w3=$('cp-why'); if(w3)CP.why=w3.value; return render(); }
  if(t.dataset&&t.dataset.cplvr&&CP){ CP.rec=t.dataset.cplvr==='pre'; var w5=$('cp-why'); if(w5)CP.why=w5.value; return render(); } /* v3.46 請假：要申請或已申請 */
  if(t.dataset&&t.dataset.cptype&&CP){ CP.type=t.value; var w4=$('cp-why'); if(w4)CP.why=w4.value; return render(); }
  if(t.dataset&&t.dataset.cpfk&&CP){ CP.keep=CP.keep||{}; if(t.checked)delete CP.keep[t.dataset.cpfk]; else CP.keep[t.dataset.cpfk]=1; return render(); }
  if(t.dataset.move!=null){ var id=t.dataset.move, v=t.value; if(/^nw:/.test(v)){ t.value=''; moveToDay(id,v.slice(3)); return; } if(v==='custom'){ var c=t.closest('.acts, .cx-g')||t.parentNode; /* v2.68：v2.72 版面後選單在 .cx-g，原本找 .acts 為 null 而中斷 */ if(!c.querySelector('.cust')){ c.insertAdjacentHTML('beforeend','<span class="cust"><input type="hidden" id="d-'+esc(id)+'"><button type="button" class="mini dp-btn" data-w data-dp="d-'+esc(id)+'" aria-label="自訂日期">選日期…</button><button type="button" class="mini" data-w data-go="'+esc(id)+'">移過去</button></span>'); } t.value=''; var db=c.querySelector('.cust [data-dp]'); if(db)setTimeout(function(){ db.click(); },0); /* v3.15：日期框改頁內小月曆（規格【三】第 17 條），選了「自訂日期…」直接打開 */ return; } if(v)moveDate(id,v); }
});
/* v1.27：點建議卡片空白處＝切換採用（框、選項、連結照常） */
document.addEventListener('click',function(ev){ var pi=ev.target.closest&&ev.target.closest('.pi[data-pi]'); if(!pi||!plan)return; if(ev.target.closest('label,input,button,a,select,textarea'))return; var i=+pi.dataset.pi, p=plan.items[i]; if(!p)return; var ki=p.opts.map(function(o){return o.act}).lastIndexOf('keep'); if(p.on){ planPick(i,ki); return; } if((p.opts[p.def]||{}).act==='keep'){ hint('這件沒有 Claude 建議，點選項即採用'); return; } planPick(i,p.def); });
/* 桌面拖曳；手機用「排到…」與上移下移。全天未排是上方橫列，往下拖到時段欄就排上時間 */
document.addEventListener('dragstart',function(ev){ var c=ev.target.closest&&ev.target.closest('.card[draggable],.gb.sb[draggable],.sl-row[draggable]'); if(!c||busy||writing)return; drag=c.dataset.id; c.classList.add('dragging'); var inPanel=!!c.closest('.spanel'); setTimeout(function(){ if(drag){ document.body.classList.add('is-drag'); markDrops(drag); if(SSEL){ SSEL=null; sPend=true; if(!inPanel){ document.querySelectorAll('.spanel').forEach(function(x){x.hidden=true}); var w=document.querySelector('.gwrap.slotw'); if(w)w.classList.remove('has-side'); } } } },0); /* v2.27 規格【十五】第 5 條：開始拖曳時關閉詳細面板（從面板內拖的，放下後才重畫） */ /* v1.39：延後切版面，避免 Chrome 在 dragstart 改版面時直接取消拖曳 */ try{ev.dataTransfer.setData('text/plain',drag);ev.dataTransfer.effectAllowed='move'}catch(x){} });
document.addEventListener('dragend',function(){ drag=null; document.body.classList.remove('is-drag'); document.querySelectorAll('.dragging,.over-drop,.fit,.nofit,.ins').forEach(function(x){x.classList.remove('dragging','over-drop','fit','nofit','ins')}); if(sPend){ sPend=false; if(!writing&&!busy)render(); } });
/* v1.40：拖曳時把可以放的地方亮起來（虛線＋底色），時段排不下的標紅；上方日期頁籤＝改到那天的待安排 */
function needMin(e){ return Math.round(e.allday||e.overdue||e.stale?(e.est!=null?e.est:SM.EST_GUESS)*60:e.dur); }
function markDrops(id){ var e=EVX[id], day=model.days[sel]; if(!e||!day)return; var cur=(e.allday||e.overdue||e.stale)?'all':SM.column(e,day.work,day.church);
  document.querySelectorAll('[data-drop]').forEach(function(z){ var k=z.dataset.drop, ok;
    if(k==='all')ok=!(e.allday&&!e.overdue);
    else if(k===cur)ok=true;
    else { var sl=SM.slotOf(k,day.work,day.opt); ok=!!sl&&SM.slotCap(day.events,sl,day.date,model.today,nowMin()).left>=needMin(e); }
    z.classList.add(ok?'fit':'nofit'); });
  document.querySelectorAll('.day[data-day]').forEach(function(b){ var d=model.days[+b.dataset.day]; b.classList.add(d&&!(d.date===e.date&&e.allday&&!e.overdue)?'fit':'nofit'); }); }
function moveToDay(id,date){ var e=EVX[id]; if(!e||!e.movable||e.finished)return; if(e.allday&&!e.overdue&&e.date===date){ hint('這件已經在 '+md(date)+' 的待安排'); return; }
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:date}}],'改到 '+md(date)+' 週'+SM.wdName(date)+' 的待安排'); }
document.addEventListener('dragover',function(ev){ var z=ev.target.closest&&(ev.target.closest('[data-drop]')||ev.target.closest('.day[data-day]')); if(!z||!drag)return; ev.preventDefault(); var ic=ev.target.closest('.col .card,.col .gb.sb,.col .sl-row'); document.querySelectorAll('.card.ins,.gb.sb.ins,.sl-row.ins').forEach(function(x){ if(x!==ic)x.classList.remove('ins'); }); if(ic&&ic.dataset.id!==drag)ic.classList.add('ins'); /* v1.58：插入位置的縫 */ document.querySelectorAll('.over-drop').forEach(function(x){if(x!==z)x.classList.remove('over-drop')}); z.classList.add('over-drop'); });
document.addEventListener('drop',function(ev){ var dt=ev.target.closest&&ev.target.closest('.day[data-day]'); if(dt&&drag){ ev.preventDefault(); var did=drag, dd=model.days[+dt.dataset.day]; drag=null; document.body.classList.remove('is-drag'); document.querySelectorAll('.over-drop,.fit,.nofit').forEach(function(x){x.classList.remove('over-drop','fit','nofit')}); if(dd)moveToDay(did,dd.date); return; }
  var z=ev.target.closest&&ev.target.closest('[data-drop]'); if(!z||!drag)return; ev.preventDefault(); var id=drag, to=z.dataset.drop, e=EVX[id], day=model.days[sel]; drag=null; z.classList.remove('over-drop'); document.body.classList.remove('is-drag');
  var before=ev.target.closest('.card,.gb.sb,.sl-row'); var bid=before&&before.dataset.id!==id?before.dataset.id:null;
  if(to==='all'){ if(!e.allday||e.overdue)moveTo(id,'all'); return; }
  var k=(e.allday||e.overdue||e.stale)?'all':SM.column(e,day.work,day.church);
  if(k===to){ var ids=colOcc(day,to).slice().sort(function(a,b){return a.s-b.s||a.e-b.e}).map(function(x){return x.id}).filter(function(x){return x!==id}); var at=bid?ids.indexOf(bid):-1; if(at<0)at=ids.length; ids.splice(at,0,id); var r=placeOps(day,to,ids,null,false,true); /* v1.58：照放下的位置排，固定行程之後的就排在它之後 */ var sw=SM.slotOf(to,day.work,day.opt).w, newOver=r.ops.some(function(o){ return o.to.e>sw[1]&&!(EVX[o.id].e>sw[1]); }); if(newOver){ fullNote(day,to,e); return; } /* v1.38：重排後有原本沒超出的事被擠出時段結尾，就不寫 */ commit(r.ops,'重排'+slotName(to,day.work),r.over); }
  else moveTo(id,to,bid);
});
