// 會議筆記 GitHub 版頁面程式：由 Claude 版 v2.81 轉換產生，請勿手改；修錯改 Claude 版再轉換。
// 平台讀寫經 boot.js 的轉接層；試算表寫入只經 write.js 的 sheetWrite。
{
  let applyPending2 = function() {
    REG = {};
    REGx = false;
    for (const a of P.adds) {
      if (!D[a.t].rows.find((o) => keyOf(a.t, o) === a.key)) {
        const o = Object.assign({}, a.v, { _new: true, _base: {} });
        D[a.t].rows.push(o);
      }
    }
    for (const c of Object.values(P.cells)) {
      const o = find(c.t, c.key);
      if (o) o[c.field] = c.val;
    }
    for (const [k, g] of Object.entries(P.logs)) {
      const o = find("M", k);
      if (o) o["會議紀錄"] = (o["會議紀錄"] ? o["會議紀錄"] + "\n" : "") + g.lines.join("\n");
    }
  }, bkDay2 = function(m, x) {
    if (!x || !x[1]) return m["日期"] || "";
    const t0 = today(), y = +t0.slice(0, 4), d = y + "-" + x[1].replace("/", "-");
    return d > t0 ? y - 1 + "-" + x[1].replace("/", "-") : d;
  }, autoCancel2 = function() {
    const t0 = today();
    D.M.rows.forEach((m) => {
      if (!m["會議 id"] || (m["日期"] || "") >= t0 || isSelfM(m)) return;
      if (D.A.rows.some((a) => a["會議 id"] === m["會議 id"])) return;
      const st = m["狀態"] || "", L = lines(m["會議紀錄"]).filter((l) => {
        const y = l.match(LRE);
        return !TALKRE.test(y ? y[3] : l);
      }), x = L.length === 1 ? L[0].match(LRE) : null, bk = st === "已結束" && L.length === 1 && (x ? x[3] : L[0]) === "補開這場" && bkDay2(m, x) < t0;
      if (st === "準備中" || st === "" || bk) {
        setCell2("M", m, "狀態", "取消");
        logTo2(m, "自動取消（沒有議題）");
      }
    });
  }, hereOf2 = function(a, m) {
    let s = lines(m["參與人"]);
    lines(a[PR]).forEach((x) => {
      const n = prName(x);
      if (!n) return;
      if (/^[+＋]/.test(x)) {
        if (!s.includes(n)) s.push(n);
      } else if (/^[-－]/.test(x)) s = s.filter((y) => y !== n);
    });
    return s;
  }, hereDelta2 = function(m, set) {
    const base = lines(m["參與人"]);
    return set.filter((x) => !base.includes(x)).map((x) => "+" + x).concat(base.filter((x) => !set.includes(x)).map((x) => "-" + x)).join("\n");
  }, herePool2 = function(a, m) {
    const w = person(m["對象代號"]), pool = [];
    [...lines(m["參與人"]), ...lines(w["預設參與人"]), ...lines(w["可選參與人"]), ...lines(a[PR]).filter((x) => /^[+＋]/.test(x)).map(prName)].forEach((x) => {
      if (x && !pool.includes(x)) pool.push(x);
    });
    return pool;
  }, hereSet2 = function(a, set) {
    const m = mtg();
    if (!hasA(PR) || ro() || locked(a)) return;
    setCell2("A", a, PR, hereDelta2(m, set));
  }, carriedTo2 = function(a, m) {
    if (!a || !m || !(["已結束", "已送出"].includes(m["狀態"] || "") || pastPrep(m))) return null;
    const d = m["日期"] || "";
    let b = null;
    D.A.rows.forEach((x) => {
      if (x["議題 id"] !== a["議題 id"] || x["會議 id"] === m["會議 id"]) return;
      const y = D.M.rows.find((z) => z["會議 id"] === x["會議 id"]);
      if (y && y["狀態"] !== "取消" && (y["日期"] || "") > d && (!b || y["日期"] > b["日期"])) b = y;
    });
    return b;
  }, cvInfo2 = function(m) {
    const r = [];
    agM(m).forEach((a) => {
      const y = carriedTo2(a, m);
      if (y) r.push({ a, y });
    });
    const ds = [...new Set(r.map((x) => x.y["日期"]))];
    return { r, one: ds.length === 1 ? ds[0] : "", last: r.reduce((b, x) => !b || (x.y["日期"] || "") > (b["日期"] || "") ? x.y : b, null) };
  }, cvHtml2 = function(m) {
    const c = cvInfo2(m);
    if (!c.r.length) return "";
    const keep = agM(m).some((a) => !carriedTo2(a, m));
    return `<details class="slim cvb"${cvOpen ? " open" : ""}><summary>${keep ? "另 " : ""}${c.r.length} 件${esc(cvLab(c))}</summary><ul class="rsl cvl">${c.r.map(({ a, y }) => `<li><button type="button" data-cvgo="${esc(y["會議 id"] + "|" + a["議題 id"])}"><span class="t">${esc(titleOf(a))}</span><span class="tag no">→ ${esc(md(y["日期"]))}</span></button></li>`).join("")}</ul></details>`;
  }, pastSub2 = function(m) {
    const all = agM(m), c = cvInfo2(m), ks = all.filter((a) => !carriedTo2(a, m)).map(titleOf);
    if (!all.length) return "還沒有議題";
    if (!ks.length) return "議題都" + cvLab(c);
    return ks.slice(0, 3).join("、") + (ks.length > 3 ? ` 等 ${ks.length} 件` : ` ${ks.length} 件`) + (c.r.length ? `，另 ${c.r.length} 件${cvLab(c)}` : "");
  }, cvGo2 = function(v) {
    const i = v.indexOf("|"), mi = v.slice(0, i), ti = v.slice(i + 1);
    openMtg2(mi);
    if (agOf(ti)) openTopic2(ti);
    else {
      render2();
      window.scrollTo(0, 0);
    }
  }, leaveOf2 = function(a, m) {
    const ti = titleOf(a), id = a["議題 id"], p = "離開「" + ti + "」：", b = "拿回「" + ti + "」", ri = new RegExp("^離開「.*」〔" + reEsc(id) + "〕：(.*)$"), rb = new RegExp("^拿回「.*」〔" + reEsc(id) + "〕$");
    let s;
    lines(m["會議紀錄"]).forEach((l) => {
      const x = l.match(LRE);
      if (!x) return;
      const y = x[3].match(ri);
      if (y) s = y[1];
      else if (rb.test(x[3])) s = null;
      else if (!/〔[^〕]*〕/.test(x[3])) {
        if (x[3].startsWith(p)) s = x[3].slice(p.length);
        else if (x[3] === b) s = null;
      }
    });
    return s;
  }, processed2 = function(a, m) {
    const s = leaveOf2(a, m);
    if (s !== void 0) return s !== null;
    return isDone(a) && !["準備中", "進行中", ""].includes(m["狀態"] || "");
  }, groups2 = function(a) {
    return lines(a["選項組"]).filter((l) => !/^問：/.test(l)).map((l) => {
      const i = l.indexOf("：");
      return i < 0 ? { label: "選擇", opts: l.split("／") } : { label: l.slice(0, i), opts: l.slice(i + 1).split("／").map((x) => x.trim()).filter(Boolean) };
    });
  }, qaItems2 = function(a) {
    return lines(a["選項組"]).filter((l) => /^問：/.test(l)).map((l) => {
      const t = l.slice(2).trim(), i = t.indexOf("｜");
      return i < 0 ? { q: t, h: "" } : { q: t.slice(0, i).trim(), h: t.slice(i + 1).trim() };
    });
  }, qaList2 = function(a) {
    return qaItems2(a).map((x) => x.q);
  }, qaParse2 = function(a, v) {
    const qs = qaList2(a);
    if (!qs.length) return null;
    v = String(v == null ? a["原話與結論"] || "" : v);
    const pre = [], buf = qs.map(() => []), seen = /* @__PURE__ */ new Set();
    let c = -1;
    for (const l of v.split("\n")) {
      const mm = l.match(/^【問 (\d+)】(.*)$/);
      if (mm) {
        const n = +mm[1] - 1;
        if (n < 0 || n >= qs.length || seen.has(n) || n < c || mm[2].trim() !== qs[n]) return { ok: false, qs };
        seen.add(n);
        c = n;
        continue;
      }
      (c < 0 ? pre : buf[c]).push(l);
    }
    const tr = (x) => x.join("\n").replace(/^\n+/, "").replace(/\s+$/, "");
    return { ok: true, qs, hs: qaItems2(a).map((x) => x.h), pre: tr(pre), ans: buf.map(tr) };
  }, qaJoin2 = function(qs, pre, ans) {
    const out = [];
    if (String(pre || "").trim()) out.push(String(pre).replace(/\s+$/, ""));
    qs.forEach((q2, i) => {
      const t = String(ans[i] || "").replace(/\s+$/, "");
      if (t.trim()) out.push("【問 " + (i + 1) + "】" + q2 + "\n" + t);
    });
    return out.join("\n\n");
  }, qaCompose2 = function() {
    const d = $("det"), a = agOf(cur);
    if (!d || !a) return null;
    const p = qaParse2(a);
    if (!p || !p.ok) return null;
    const g = (k, dv) => {
      const t = d.querySelector('.memo textarea[data-qa="' + k + '"]');
      return t ? t.value : dv;
    };
    return qaJoin2(p.qs, g("pre", p.pre), p.qs.map((_, i) => g(i, p.ans[i])));
  }, srcOf2 = function(t) {
    const p = String((t || {})["來源"] || "").split("｜").map((x) => x.trim());
    let cal = "", ev = "";
    if (p.length > 1 && /@/.test(p[p.length - 1])) cal = p.pop();
    if (p.length > 1 && /^[A-Za-z0-9_]{10,}$/.test(p[p.length - 1])) ev = p.pop();
    const name = p.join("｜");
    return name ? { name, ev, cal } : null;
  }, srcLabel2 = function(t) {
    const s = srcOf2(t);
    return s ? s.name : !pend((t || {})["任務名稱"]) ? t["任務名稱"] + (t["步驟"] ? " " + t["步驟"] : "") : "";
  }, picks2 = function(a) {
    const o = {};
    lines(a["選擇結果"]).forEach((l) => {
      const i = l.indexOf("：");
      if (i > 0) o[l.slice(0, i)] = l.slice(i + 1);
    });
    return o;
  }, links2 = function(a) {
    return lines(a["連結"]).filter((l) => !/任務文件/.test(l.split("｜")[0])).map((l) => {
      const p = l.split("｜");
      const k = p.findIndex((x) => /^https?:\/\//.test(x.trim()));
      if (k < 0) return null;
      return { label: p.slice(0, k).join("｜") || p[k], url: p[k].trim(), share: (p[k + 1] || "").trim() === "可傳", hint: p.slice(k + 2).join("｜").trim() };
    }).filter((l) => l && /^https:\/\//.test(l.url));
  }, sayHtml2 = function(s) {
    return String(s || "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((b) => {
      const L = b.split("\n").map((x) => x.trim()).filter(Boolean);
      if (L.every((x) => /^\d+[.．]\s*/.test(x))) return `<ol>${L.map((x) => `<li>${esc(x.replace(/^\d+[.．]\s*/, ""))}</li>`).join("")}</ol>`;
      return `<p>${L.map(esc).join("<br>")}</p>`;
    }).join("");
  }, shortRes2 = function(a) {
    const p = Object.values(picks2(a));
    const n = String(a["原話與結論"] || "").trim();
    if (n) {
      const q2 = qaParse2(a);
      if (q2 && q2.ok) {
        const k = q2.ans.filter(Boolean).length;
        p.push(`已答 ${k}／${q2.qs.length} 題`);
      } else p.push(n.split("\n")[0].slice(0, 40));
    }
    return p.join("；");
  }, reportTo2 = function(t) {
    const parts = [];
    if (t["任務名稱"]) parts.push(t["任務名稱"] + (t["步驟"] ? " " + t["步驟"] : ""));
    lines(t["其他回報處"]).forEach((l) => parts.push(l.split("｜")[0]));
    return parts.join("；") || "待補";
  }, subText2 = function() {
    const m = mtg();
    return m["會議 id"] ? `與 ${person(m["對象代號"])["名稱"]}・${md(m["日期"])}${wdOf(m["日期"])}` : "還沒選會議";
  }, talkDay2 = function(m, title, id) {
    if (backOpen(m)) return md(m["日期"]);
    let d = "";
    lines(m["會議紀錄"]).forEach((l) => {
      const x = l.match(LRE);
      if (!x || NOTALK.test(x[3]) || TALKRE.test(x[3])) return;
      const hit = id && x[3].includes("〔" + id + "〕") ? true : !/〔[^〕]*〕/.test(x[3]) && x[3].includes("「" + title + "」");
      if (hit) d = x[1] || md(m["日期"]);
    });
    return d || md(m["日期"]);
  }, histOf2 = function(id) {
    return histRows2(id).map((x) => x.s);
  }, histRows2 = function(id) {
    const title = topic(id)["標題"] || id;
    return D.A.rows.filter((a) => a["議題 id"] === id && a["會議 id"] !== mid && a["談到與否"] === "有").map((a) => ({ a, m: D.M.rows.find((m) => m["會議 id"] === a["會議 id"]) })).filter((x) => x.m).sort((x, y) => x.m["日期"] < y.m["日期"] ? -1 : x.m["日期"] > y.m["日期"] ? 1 : 0).map(({ a, m }) => {
      const hs = hasA(PR) ? hereOf2(a, m) : [], pk = Object.values(picks2(a)).join("；"), c = String(a["原話與結論"] || "").split("\n").map((x) => x.trim()).filter(Boolean)[0] || "", lv = leaveOf2(a, m), r = lv != null ? leaveLabel2(lv, a) : a["結論狀態"] === "還要再談" ? "待續" : "";
      return { s: [talkDay2(m, title, id) + " 與 " + person(m["對象代號"])["名稱"], hs.length ? "在場 " + hs.join("、") : "", pk, c.length > 40 ? c.slice(0, 40) + "…" : c, r].filter(Boolean).join("・"), a, m };
    });
  }, fullNote2 = function(a) {
    const pk = lines(a["選擇結果"]), c = String(a["原話與結論"] || "").trim();
    return `<div class="hfull">${pk.length ? `<p class="hpk">${pk.map(esc).join("<br>")}</p>` : ""}${c ? `<div class="say">${sayHtml2(c)}</div>` : ""}</div>`;
  }, lastRowOf2 = function(id) {
    const r = histRows2(id).filter((x) => hasConc(x.a));
    return r[r.length - 1] || null;
  }, selfHist2 = function(id) {
    return D.A.rows.filter((a) => a["議題 id"] === id && a["會議 id"] !== mid && String(a["原話與結論"] || "").trim()).map((a) => ({ a, m: D.M.rows.find((m) => m["會議 id"] === a["會議 id"]) })).filter((x) => x.m).sort((x, y) => x.m["日期"] < y.m["日期"] ? -1 : x.m["日期"] > y.m["日期"] ? 1 : 0).map(({ a, m }) => ({ d: md(m["日期"]) + wdOf(m["日期"]), t: a["原話與結論"], r: a }));
  }, regNeed2 = function(ids) {
    const need = ids.filter((id) => !(id in REG));
    if (!need.length || REGq || REGx || !mcp) return;
    REGq = mcp.callTool(SRV, "get_values", { spreadsheetId: SID, range: "'登記'" }, { cache: false }).then((r) => {
      const v = vals(r), h = (v[0] || []).map(String), ii = h.indexOf("議題 id"), ir = h.indexOf("已讀回");
      if (ii < 0 || ir < 0) throw { code: "登記頁表頭對不上" };
      need.forEach((id) => {
        REG[id] = false;
      });
      v.slice(1).forEach((a) => {
        const id = String(a[ii] == null ? "" : a[ii]);
        if (need.includes(id) && !String(a[ir] == null ? "" : a[ir]).trim()) REG[id] = true;
      });
    }).catch(() => {
      REGx = true;
    }).finally(() => {
      REGq = null;
      if (D && (view === "home" || view === "topic")) render2();
    });
  }, selfPend2 = function() {
    const c = D.T.rows.filter((t) => isSelfT(t["議題 id"]) && !wrote(t) && t["狀態"] !== "已結" && selfWrote(t["議題 id"])).filter((t) => {
      const lr = lastRow2(t["議題 id"]);
      return !!lr && leaveOf2(lr.a, lr.m) === "完成";
    });
    regNeed2(c.filter((t) => String(t["來源"] || "").trim()).map((t) => t["議題 id"]));
    return c.filter((t) => !String(t["來源"] || "").trim() || REG[t["議題 id"]] === false);
  }, selfOpen2 = function(w) {
    const code = w["對象代號"], s = new Set(nmCarry2(code));
    D.M.rows.filter((m) => m["對象代號"] === code && ["準備中", "進行中", ""].includes(m["狀態"] || "")).sort((x, y) => x["日期"] < y["日期"] ? -1 : 1).forEach((td) => D.A.rows.filter((a) => a["會議 id"] === td["會議 id"]).forEach((a) => {
      const k = KL[leaveOf2(a, td)];
      if (processed2(a, td) && (k === "完成" || k === "撤掉")) s.delete(a["議題 id"]);
      else s.add(a["議題 id"]);
    }));
    return s.size;
  }, paused2 = function(m) {
    if (!m || (m["狀態"] || "") !== "進行中") return false;
    let p = false;
    lines(m["會議紀錄"]).forEach((l) => {
      const x = l.match(LRE), s = x ? x[3] : l;
      if (s === "暫停") p = true;
      else if (s === "繼續開會") p = false;
    });
    return p;
  }, setCell2 = function(t, o, f, val) {
    val = val == null ? "" : String(val);
    if ((o[f] || "") === val) return;
    o[f] = val;
    if (o._new) {
      const a = P.adds.find((x) => x.t === t && x.key === keyOf(t, o));
      if (a) a.v[f] = val;
      save();
      schedule2();
      return;
    }
    const ck = t + "|" + keyOf(t, o) + "|" + f;
    if (!P.cells[ck]) P.cells[ck] = { t, key: keyOf(t, o), field: f, old: o._base && o._base[f] || "" };
    P.cells[ck].val = val;
    P.cells[ck].ts = Date.now();
    if (P.cells[ck].val === P.cells[ck].old) delete P.cells[ck];
    save();
    schedule2();
  }, addRow2 = function(t, o) {
    o._new = true;
    o._base = {};
    D[t].rows.push(o);
    P.adds.push({ t, key: keyOf(t, o), v: Object.fromEntries(D[t].head.map((h) => [h, o[h] || ""])) });
    save();
    schedule2();
  }, stamp2 = function() {
    const m = mtg(), d = today();
    return (m["日期"] && d !== m["日期"] ? md(d) + " " : "") + hm();
  }, logLine2 = function(text) {
    logTo2(mtg(), text);
  }, logTo2 = function(m, text) {
    if (!m || !m["會議 id"]) return;
    const d = today(), line = (m["日期"] && d !== m["日期"] ? md(d) + " " : "") + hm() + " " + text;
    if (m._new) {
      setCell2("M", m, "會議紀錄", (m["會議紀錄"] ? m["會議紀錄"] + "\n" : "") + line);
      return;
    }
    m["會議紀錄"] = (m["會議紀錄"] ? m["會議紀錄"] + "\n" : "") + line;
    const k = m["會議 id"];
    (P.logs[k] = P.logs[k] || { lines: [] }).lines.push(line);
    save();
    schedule2();
  }, startIfNeeded2 = function(t) {
    const m = mtg();
    if (paused2(m)) {
      logLine2("繼續開會");
      return;
    }
    if (m["狀態"] === "準備中" || !m["狀態"]) {
      setCell2("M", m, "狀態", "進行中");
      const now = hm();
      if (t && t !== now && !String(m["開始時刻"] || "").trim()) {
        setCell2("M", m, "開始時刻", t);
        logLine2("會議開始（開始時刻記 " + t + "）");
      } else {
        if (!m["開始時刻"]) setCell2("M", m, "開始時刻", now);
        logLine2("會議開始");
      }
    }
  }, lateStart2 = function(m) {
    const pt = ptOf(m);
    return !!pt && !String(m["開始時刻"] || "").trim() && (m["日期"] || "") === today() && minOf(hm()) - minOf(pt) >= 15;
  }, tmPick2 = function(k, v, on) {
    return IS_PHONE ? `<span class="nxo"><button type="button" class="chip" data-tmo="${k}" aria-pressed="${on}">${esc(on && v ? "自己填 " + v : "自己填…")}</button><input type="time" data-tm="${k}" value="${esc(v)}" tabindex="-1" aria-hidden="true"></span>` : `<label class="chip tmc" aria-pressed="${on}">自己填 <input type="time" data-tm="${k}" value="${esc(v)}"></label>`;
  }, lsHtml2 = function(m) {
    lsT.on = lateStart2(m);
    if (!lsT.on) return "";
    const pt = ptOf(m), c = lsT.c;
    return `<div class="nxt lst"><span class="l">開始時刻記</span><button type="button" class="chip" data-lsc="pt" aria-pressed="${c === "pt"}">預定 ${esc(pt)}</button><button type="button" class="chip" data-lsc="now" aria-pressed="${c === "now"}">現在 ${esc(hm())}</button>${tmPick2("ls", lsT.v, c === "own")}</div>${lsT.err ? `<p class="lsn">${esc(lsT.err)}</p>` : ""}`;
  }, lsPick2 = function(m) {
    if (paused2(m) || !lsT.on) return null;
    if (lsT.c === "pt") return ptOf(m) || null;
    if (lsT.c === "now") return null;
    const i = $("drw").querySelector('[data-tm="ls"]'), v = i && i.value || lsT.v;
    if (!/^\d\d:\d\d$/.test(v)) {
      lsT.err = "先填開始時刻";
      renderDrawer2();
      return void 0;
    }
    if (minOf(v) > minOf(hm())) {
      lsT.err = "開始時刻不能晚於現在";
      renderDrawer2();
      return void 0;
    }
    return v;
  }, lateEnd2 = function(m) {
    const st = String(m["開始時刻"] || "").trim();
    if (!/^\d\d:\d\d$/.test(st) || String(m["結束時刻"] || "").trim()) return false;
    return today() !== (m["日期"] || "") || minOf(hm()) - minOf(st) > 180;
  }, etHtml2 = function(m) {
    if (!etA || etA.mid !== mid) return "";
    const c = etA.c;
    return `<div class="nxt etb"><span class="l">結束時刻記</span><button type="button" class="chip" data-etc="now" aria-pressed="${c === "now"}">現在 ${esc(hm())}</button>${tmPick2("et", etA.v, c === "own")}</div>${etA.err ? `<p class="note bad etn">${esc(etA.err)}</p>` : ""}<p class="nmh etm">選好再按一次下面的鈕。</p>`;
  }, endGate2 = function() {
    const m = mtg();
    if (!lateEnd2(m)) return { ok: true, t: null };
    if (!etA || etA.mid !== mid) {
      etA = { mid, c: "now", v: "", err: "" };
      render2();
      return { ok: false };
    }
    if (etA.c !== "own") return { ok: true, t: null };
    const i = $("det").querySelector('[data-tm="et"]'), v = i && i.value || etA.v, st = String(m["開始時刻"] || "").trim();
    if (!/^\d\d:\d\d$/.test(v)) {
      etA.err = "先填結束時刻";
      render2();
      return { ok: false };
    }
    if (minOf(v) <= minOf(st)) {
      etA.err = "結束時刻要晚於開始時刻 " + st;
      render2();
      return { ok: false };
    }
    return { ok: true, t: v };
  }, tmIn2 = function(el, done) {
    const k = el.dataset.tm, v = el.value || "", box = el.closest(".nxt");
    if (k === "ls") {
      lsT.v = v;
      lsT.c = "own";
      lsT.err = "";
    } else if (k === "et" && etA) {
      etA.v = v;
      etA.c = "own";
      etA.err = "";
    } else return;
    if (done && IS_PHONE) {
      if (k === "ls") renderDrawer2();
      else render2();
      return;
    }
    if (box) {
      box.querySelectorAll("[data-lsc],[data-etc]").forEach((b) => b.setAttribute("aria-pressed", "false"));
      const lb = el.closest(".tmc");
      if (lb) lb.setAttribute("aria-pressed", "true");
    }
  }, needAsk2 = function(fn, a) {
    const m = mtg();
    if (defNeed(a, m)) {
      if (!startAsk || drawer !== "start") {
        startAsk = fn;
        defA = a;
        drawer = "start";
        renderDrawer2();
      }
      return true;
    }
    if (!m["會議 id"] || ro() || isSelfM(m) || !(m["狀態"] === "準備中" || !m["狀態"] || paused2(m))) return false;
    if (!startAsk || drawer !== "start") {
      startAsk = fn;
      bfT = { st: "", et: "" };
      lsT = { c: "pt", v: "", err: "", on: false };
      drawer = "start";
      renderDrawer2();
    }
    return true;
  }, bfTime2 = function(k, lab) {
    const v = bfT[k];
    return IS_PHONE ? `<span class="nxo"><button type="button" class="chip" data-bfo="${k}" aria-pressed="${!!v}">${esc(v ? lab + " " + v : lab + "…")}</button><input type="time" data-bf="${k}" value="${esc(v)}" tabindex="-1" aria-hidden="true"></span>` : `<label class="nmtl">${esc(lab)}<input type="time" data-bf="${k}" value="${esc(v)}"></label>`;
  }, startHtml2 = function() {
    const pm = mtg();
    if (defA) {
      const r = baseRes(defA, pm);
      return `<div class="dh"><b>這件已定案</b></div><div class="dbody"><p>這件 ${esc(md(pm["日期"]))} 已${esc(r)}，結論可能已經帶回任務或被讀走了；這裡改了，那邊不會知道。</p><p class="nmh">要讓那邊知道，改完開「補會議紀錄」對話。</p><div class="lvb2 two"><button class="lb done" type="button" data-dfgo>還是要改</button><button class="lb" type="button" data-stno>先不要</button></div></div>`;
    }
    if (pastPrep(pm)) return `<div class="dh"><b>補記這場</b></div><div class="dbody"><p>這場 ${esc(md(pm["日期"]))} 沒按開始，現在補記？</p><div class="nxt"><span class="l">當時幾點到幾點（可不填）</span>${bfTime2("st", "開始")}${bfTime2("et", "結束")}<button type="button" class="mini${bfT.st || bfT.et ? "" : " hidden"}" data-bfclr>清除</button></div><div class="lvb2 two"><button class="lb done" type="button" data-bfgo>補記</button><button class="lb" type="button" data-stno>先不要</button></div></div>`;
    if (paused2(mtg())) return `<div class="dh"><b>這場暫停中</b></div><div class="dbody"><p>要繼續開會嗎？</p><div class="lvb2 two"><button class="lb done" type="button" data-stgo>繼續開會</button><button class="lb" type="button" data-stno>先不要</button></div></div>`;
    return `<div class="dh"><b>這場還沒開始</b></div><div class="dbody"><p>要現在開始嗎？${String(mtg()["開始時刻"] || "").trim() ? "開始後狀態改成「進行中」，開始時刻照填的 " + esc(mtg()["開始時刻"]) + "。" : "開始後會記下開始時刻，狀態改成「進行中」。"}</p>${!String(mtg()["地點"] || "").trim() && hasM("地點") ? '<p class="locn">這場還沒記地點。<button class="mini" type="button" data-stset>先去填</button></p>' : ""}${lsHtml2(mtg())}<div class="lvb2 two"><button class="lb done" type="button" data-stgo>開始</button><button class="lb" type="button" data-stno>先不要</button></div></div>`;
  }, bfGo2 = function() {
    const m = mtg();
    $("drw").querySelectorAll("[data-bf]").forEach((i) => {
      bfT[i.dataset.bf] = i.value || "";
    });
    if (/^\d\d:\d\d$/.test(bfT.st)) setCell2("M", m, "開始時刻", bfT.st);
    if (/^\d\d:\d\d$/.test(bfT.et)) setCell2("M", m, "結束時刻", bfT.et);
    setCell2("M", m, "狀態", "已結束");
    logLine2("補記這場");
    const f = startAsk;
    startAsk = null;
    drawer = null;
    renderDrawer2();
    if (f) f();
    else render2();
  }, startNo2 = function() {
    startAsk = null;
    defA = null;
    drawer = null;
    renderDrawer2();
    render2();
  }, schedule2 = function(ms) {
    clearTimeout(timer);
    showSync2();
    timer = setTimeout(flush, ms != null ? ms : lastMs > 2e3 ? 4e3 : 600);
  }, why2 = function(e) {
    const c = e && e.code || "unknown";
    if (c === "gh_auth") return "Google 登入過期或沒有完成，按「⋯」裡的「重新登入」";
    if (c === "gh_network") return "網路斷了，恢復後會自動補寫";
    if (c === "http_403") return "沒有權限寫入會議試算表（Google 回 403），按「⋯」裡的「重新登入」";
    if (c === "gh_blocked") return "寫入被擋下（對象不是會議試算表）";
    if (/^http_5/.test(c)) return "Google 暫時沒回應（" + c.slice(5) + "）";
    if (c === "http_429") return "Google 暫時忙不過來（429）";
    if (/^http_/.test(c)) return "寫入失敗（Google 回 " + c.slice(5) + (e.message ? "：" + e.message : "") + "）";
    if (c === "approval_required" || c === "not_in_manifest" || c === "consent_required") return "沒有取得 Google Sheets 授權，按「重試」後選允許";
    if (c === "server_not_connected") return "這個帳號沒有連上 Google Sheets 連接器";
    if (c === "needs_reauth") return "Google Sheets 連線過期，請到 claude.ai 設定重新連線";
    if (c === "server_unavailable") return "連接器暫時沒回應";
    return "寫入失敗（" + c + "）";
  }, setStat2 = function(t, bad) {
    $("status").textContent = t;
    $("status").className = "stat" + (bad ? " bad" : "");
  }, showSync2 = function() {
    const n = pendingCount(), b = $("sync");
    queueMicrotask(() => {
      const s2 = $("sync2");
      if (s2) {
        s2.textContent = b.textContent;
        s2.title = b.textContent;
        s2.classList.toggle("bad", !!lastErr);
        s2.classList.toggle("busy", b.textContent === "寫入中");
      }
      relAt2();
    });
    b.classList.toggle("bad", !!lastErr);
    if (!mcp) {
      b.textContent = "無法寫入";
      return;
    }
    if (NOWRITE) {
      b.textContent = "不寫入";
      setStat2("預覽版：讀正式試算表，所有變更都不寫入");
      return;
    }
    if (lastErr) {
      b.textContent = "重試";
      setStat2(`${lastErr}；${n} 筆先暫存在這台裝置`, true);
      return;
    }
    if (busy || n) {
      b.textContent = "寫入中";
      setStat2(`寫入中，還有 ${n} 筆${lastMs > 2e3 ? "（連線較慢，改成每 4 秒一批）" : ""}`);
      return;
    }
    b.textContent = "已存";
    const t = lastOk ? new Date(lastOk + 8 * 36e5).toISOString().slice(11, 16) : "";
    setStat2(lastOk ? `最後寫入試算表 ${t}（上一筆 ${(lastMs / 1e3).toFixed(1)} 秒）` : "已就緒，點選後會自動寫入試算表");
  }, renderNotes2 = function() {
    renderCal2();
    $("notice").innerHTML = (relNote ? `<div class="note">${esc(relNote)}<div class="row"><button class="mini" type="button" id="relX">知道了</button></div></div>` : "") + (TEST ? `<p class="tbar">測試版・讀寫測試副本，不是正式試算表</p>` : "") + (NOWRITE ? `<p class="tbar">預覽版・讀正式試算表，所有變更都不寫入</p>` : "") + (miss.length ? `<div class="note bad">有 ${miss.length} 筆沒寫進去：<ul>${miss.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><div class="row"><button class="mini" type="button" id="missX">知道了</button></div></div>` : "");
    const mx = $("missX");
    if (mx) mx.onclick = () => {
      miss = [];
      renderNotes2();
    };
    const rx = $("relX");
    if (rx) rx.onclick = () => {
      relNote = "";
      renderNotes2();
    };
    $("conf").innerHTML = P.conf.length ? `<div class="note"><b>試算表沒被動到。</b>下面${P.conf.length > 1 ? "這幾格" : "這一格"}在別處改過，這台的修改先停著，每格選一個：<ul>${P.conf.map((c, i) => `<li>${esc(confWhere2(c))}的「${esc(confField(c.field))}」：試算表現在是「${esc(confVal(c.cur))}」，這台要寫「${esc(confVal(c.val))}」<div class="row"><button class="mini" type="button" data-cf="${i}" data-k="sheet">用試算表的（不改）</button><button class="mini" type="button" data-cf="${i}" data-k="mine">用這台的（寫進去）</button></div></li>`).join("")}</ul></div>` : "";
  }, confMtg2 = function(id) {
    const m = D && D.M.rows.find((x) => x["會議 id"] === id);
    if (!m) return "某一場會";
    return `${md(m["日期"])} 與 ${person(m["對象代號"])["名稱"]} 那場`;
  }, confWhere2 = function(c) {
    const k = String(c.key || "").split("|");
    if (c.t === "A") return `${confMtg2(k[0])}・${D ? topic(k[1])["標題"] || "某一件議題" : "某一件議題"}`;
    if (c.t === "M") return confMtg2(k[0]);
    if (c.t === "T") return `議題「${D ? topic(k[0])["標題"] || "某一件" : "某一件"}」`;
    if (c.t === "S") return `設定頁・${D ? person(k[0])["名稱"] : "某位對象"}`;
    return TABS[c.t] || "試算表";
  }, pickDefault2 = function() {
    const ms = D.M.rows, h = location.hash.slice(1);
    if (h === "self-pend") {
      swMore.rw = true;
      openHome2();
      return;
    }
    const m = ms.find((x) => x["會議 id"] === h) || ms.filter((x) => x["狀態"] === "進行中" && !paused2(x) && !isSelfM(x)).sort(byDate)[0];
    if (m) openMtg2(m["會議 id"]);
    else openHome2();
  }, openHome2 = function() {
    if (calN && mid) calN = null;
    mid = null;
    try {
      history.replaceState(null, "", location.href.split("#")[0]);
    } catch (_) {
    }
    confirmAct = "";
    pendLeave = null;
    view = "home";
    cur = null;
    drawer = null;
    unlk = {};
    logAll = false;
    calM = "";
    newM = nmBlank();
  }, goHome2 = function() {
    if (!D) return;
    openHome2();
    render2();
    window.scrollTo(0, 0);
  }, openMtg2 = function(id) {
    talkCp = { i: -1, ok: false };
    if (calN && id !== mid) calN = null;
    if (id !== mid) cvOpen = false;
    mid = id;
    if (mid) {
      try {
        history.replaceState(null, "", "#" + mid.replace(/[^A-Za-z0-9-]/g, ""));
      } catch (_) {
      }
    }
    confirmAct = "";
    pendLeave = null;
    view = "list";
    cur = null;
    drawer = null;
    unlk = {};
    logAll = false;
  }, leaveLabel2 = function(lv, a) {
    if (lv === "交給任務") return "交給任務";
    const nd = a[ND] || "", d = nd ? "・" + md(nd) : "", k = KL[lv] || "完成";
    if (k === "完成" && !hasConc(a) && !skipped(a) && !(isSelfT(a["議題 id"]) && selfWrote(a["議題 id"]))) return "完成・沒記結論";
    return k === "待續" || k === "延後" ? k + d : k;
  }, calHtml2 = function(cur2, min, dis, max) {
    const base = (calM || cur2 || min).slice(0, 7), y = +base.slice(0, 4), mo = +base.slice(5, 7), sd = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(), dn = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    calM = base;
    let c = "";
    for (let i = 0; i < sd; i++) c += "<span></span>";
    for (let d = 1; d <= dn; d++) {
      const v = base + "-" + String(d).padStart(2, "0");
      c += `<button type="button" class="cd${v === cur2 ? " on" : ""}" data-ndd="${v}"${v < min || max && v > max || dis ? " disabled" : ""}>${d}</button>`;
    }
    return `<div class="cal"><div class="cah"><button type="button" class="mini" data-ndm="-1" aria-label="上個月"${dis}>‹</button><b>${y} 年 ${mo} 月</b><button type="button" class="mini" data-ndm="1" aria-label="下個月"${dis}>›</button></div><div class="cag">${"日一二三四五六".split("").map((w) => `<i>${w}</i>`).join("")}${c}</div></div>`;
  }, ndPick2 = function(cur2, pick, dis) {
    if (!hasND()) return "";
    const b = mtg()["日期"] || today(), d7 = addDays(b, 7), d14 = addDays(b, 14), isP = pick || cur2 && cur2 !== d7 && cur2 !== d14;
    return `<div class="ndq"><span class="ndt">下次哪天接著談？（可不填）</span><div class="chips"><button type="button" class="chip" data-ndq="${d7}" aria-pressed="${cur2 === d7}"${dis}>下週同一天 ${esc(md(d7))}</button><button type="button" class="chip" data-ndq="${d14}" aria-pressed="${cur2 === d14}"${dis}>兩週後 ${esc(md(d14))}</button><button type="button" class="chip" data-ndq="pick" aria-pressed="${!!isP}"${dis}>自己挑</button></div>${isP ? calHtml2(cur2 || "", b, dis) : ""}</div>`;
  }, leaveHtml2 = function(a, k, pd, lv, dis, lk) {
    if (pendLeave && pendLeave.k === k && pendLeave.kind === "noconc") return `<div class="lvp"><b>${isSelfT(a["議題 id"]) ? "這題還沒寫任何字，明天會再帶出來" : "這件沒記結論，下一場會再帶出來"}</b><div class="row" style="margin-top:0"><button class="btn add" type="button" data-ncfill>補一句</button><button class="mini" type="button" data-ncgo>照樣離開</button></div></div>`;
    if (pendLeave && pendLeave.k === k && pendLeave.kind === "待續") return `<div class="lvp"><b>待續：下次接著談</b>${ndPick2(pendLeave.nd || "", pendLeave.pick, "") || "<small>按下面的鈕記下，離開這題</small>"}<div class="row" style="margin-top:0"><button class="btn add" type="button" data-lvgo="待續">記下，離開這題</button><button class="mini" type="button" data-lvx>返回</button></div></div>`;
    if (pendLeave && pendLeave.k === k) return `<div class="lvp"><b>延後：改到哪、為什麼？（可不填）</b><input type="text" data-lvnote value="${esc(pendLeave.note || "")}" placeholder="例：改到 12/5 跟同事一起談" autocomplete="off">${ndPick2(pendLeave.nd || "", pendLeave.pick, "")}<div class="row" style="margin-top:0"><button class="btn add" type="button" data-lvgo="延後">記下，離開這題</button><button class="mini" type="button" data-lvx>返回</button></div></div>`;
    const kk = KL[lv], pr = (x) => pd && kk === x ? ' aria-pressed="true"' : "";
    return `<div class="lvb"><button type="button" class="lb done" data-lv="完成"${pr("完成")}${dis}>完成</button><button type="button" class="lb" data-lv="待續"${pr("待續")}${dis}>待續</button><button type="button" class="lb" data-lv="延後"${pr("延後")}${dis}>延後</button><button type="button" class="lb" data-lv="撤掉"${pr("撤掉")}${dis}>撤掉</button><button type="button" class="lb cl agb" data-drawer="agenda" title="看這場所有議題，點了直接跳過去">議程 ☰</button></div>${pd ? `<div class="lvm"><span>已處理：${esc(leaveLabel2(lv, a))}。${lk ? "" : "要改就重按上面的鈕。"}</span>${rwOk(a, lv) ? `<button type="button" class="mini go" data-rw="${esc(a["議題 id"])}">回寫 ↗</button>` : lv === "完成" && selfWrote(a["議題 id"]) && !wrote(topic(a["議題 id"])) && selfWait2(a["議題 id"]) ? `<span class="selfn">等 ${esc(selfWait2(a["議題 id"]))} 讀回</span>` : ""}</div>${rwOk(a, lv) ? prepNoteHtml2(a["議題 id"]) : ""}` : ""}`;
  }, selfWait2 = function(id) {
    const t = topic(id), src = String(t["來源"] || "").trim();
    if (!isSelfT(id) || !src) return "";
    if (!(id in REG)) {
      regNeed2([id]);
      return "";
    }
    return REG[id] === true ? pend(t["任務名稱"]) ? (srcOf2(t) || {}).name || src : String(t["任務名稱"]).trim() : "";
  }, tagOf2 = function(a, m) {
    const ti = titleOf(a), lv = leaveOf2(a, m), pd = processed2(a, m), sk = skipped(a), again = a["結論狀態"] === "還要再談";
    if (pd && finM(m)) {
      const L = leaveLabel2(lv == null && sk ? "決定不談" : lv, a);
      if (L === "完成" || L === "撤掉") return `<span class="tag no">${esc(L)}</span>`;
      const c = L === "完成・沒記結論" ? "沒記結論・下次再談" : L.includes("・") ? L + " 再談" : L + "・下次再談";
      return `<span class="tag nx">${esc(c)}</span>`;
    }
    return pd ? `<span class="tag ${leaveLabel2(lv == null && sk ? "決定不談" : lv, a) === "完成" ? "talked" : "no"}">${esc(leaveLabel2(lv == null && sk ? "決定不談" : lv, a))}</span>` : sk ? `<span class="tag no">撤掉</span>` : again ? `<span class="tag no">待續</span>` : a["談到與否"] === "有" ? isSelfM(m) ? "" : `<span class="tag talked">${esc(talkDay2(m, ti, a["議題 id"]))} 有記錄</span>` : a["談到與否"] === "沒" ? `<span class="tag no">延後</span>` : TAGS.includes(a["標籤"]) ? `<span class="tag">${esc(a["標籤"])}</span>` : "";
  }, row2 = function(a, m, n) {
    const pd = processed2(a, m), id = a["議題 id"];
    return `<div class="item rw${pd ? " done" : ""}${settled(a, m) ? " settled" : ""}" data-id="${esc(id)}" role="button" tabindex="0">${pd ? "" : '<span class="grip" aria-label="按住半秒再拖曳排序" title="按住半秒再拖曳排序">⋮⋮</span>'}<div class="st"><h3>${n ? `<span class="num">${n}.</span>` : ""}${settled(a, m) ? '<span class="ok" aria-label="談完">✓</span>' : ""}${esc(titleOf(a))}</h3><p class="one">${esc(a["一句話提問"] || (isSelfM(m) && srcLabel2(topic(id)) ? "來源：" + srcLabel2(topic(id)) : ""))}</p><p class="res">${esc(shortRes2(a))}</p></div>${tagOf2(a, m)}<span class="chev" aria-hidden="true">›</span></div>`;
  }, detail2 = function(a, m, w, n) {
    const t = topic(a["議題 id"]), id = a["議題 id"], ti = titleOf(a), pk = picks2(a), sf = isSelfM(m), h = sf ? selfHist2(id) : histOf2(id), lk = links2(a), nt = lines(a["注意事項"]), cv = carriedTo2(a, m), lkd = locked(a), dis = ro() || lkd ? " disabled" : "", k = mid + "|" + id;
    const lv = leaveOf2(a, m), pd = processed2(a, m), sk = skipped(a), nd = a[ND] || "", again = a["結論狀態"] === "還要再談", canEd = !dis;
    const preParts = [a["講稿"] ? "講稿" : "", nt.length ? `注意事項 ${nt.length} 點` : "", h.length ? sf ? "之前寫過" : "之前談過" : ""].filter(Boolean);
    const pOk = prepOn2(m), pon = !!preCl[k], canPre = true, pzc = canPre ? `<svg class="pzc" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>` : "";
    const pre = pon ? `<div class="prez"><div class="pzf"><span class="pst">${esc(pOk ? prepStat2(id) : sf ? "說明" : "講稿")}</span><span class="pzb">${canEd ? `<button type="button" class="edb" data-edit="say">${sf ? "改說明" : "修改講稿"}</button>` : ""}${canEd ? " " : ""}<button type="button" class="mini" data-prep="${esc(id)}">開對話 ↗</button></span></div>${prepNoteHtml2(id)}${preParts.length ? `<div class="pzi"><div class="pzs">${h.length ? sf ? `<div class="hist"><span class="l">之前寫過</span>${h.map((x, j) => `<div class="hblk"><div class="hd">${esc(x.d)}</div><div class="say">${sayHtml2(x.t)}</div></div>`).join("")}</div>` : `<div class="hist"><span class="l">之前談過</span>${histRows2(id).map((x) => {
      const hk = "h|" + x.a["會議 id"] + "|" + id, full = hasConc(x.a);
      return `<button type="button" class="hrow hrowb"${full ? ` data-hx="${esc(hk)}" aria-expanded="${!!histOpen[hk]}"` : ""}>${esc(x.s)}${full ? histOpen[hk] ? " ⌃" : " ›" : ""}</button>${full && histOpen[hk] ? fullNote2(x.a) : ""}`;
    }).join("")}</div>` : ""}${a["講稿"] ? `<div class="say">${sayHtml2(a["講稿"])}</div>` : ""}${nt.length ? `<span class="l">注意事項</span><ul class="ntl">${nt.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div></div>` : ""}</div>` : "";
    const cvd = cv ? esc(md(cv["日期"])) + " 那場" : "";
    const rbk = rbOf(t), lockN = selfDone(a) ? rbk ? `<div class="note lockn"><b>這件已由 ${esc(rbk)} 讀回</b><p>${esc(String(t["已回寫"]))}；這裡只能看。</p></div>` : `<div class="note lockn"><b>這件已回寫</b><p>${esc(String(t["已回寫"]))}；這裡只能看，要改到那份文件改。</p></div>` : cv ? `<div class="note lockn"><b>這件已帶到 ${cvd}</b><p>這裡是 ${esc(md(m["日期"]))} 的紀錄，只能看；要記新的到那一場記。要改這一場的紀錄，開「補會議紀錄｜${esc(mid)}」對話。</p><div class="row"><button class="mini go" type="button" data-gomtg="${esc(cv["會議 id"])}">去 ${esc(md(cv["日期"]))} 那場</button></div></div>` : "";
    const gs = groups2(a);
    const talk = lk.length || gs.length || canEd && !sf ? `<div class="zone talkz"><div class="zhd"><span class="zl">談的時候</span>${canEd && !sf ? `<button type="button" class="edb" data-edit="opts">${gs.length || qaList2(a).length ? "修改題目" : "＋ 加題目"}</button>` : ""}</div>
  ${gs.map((g) => `<div class="sec"><span class="l">${esc(g.label)}</span><div class="choices">${g.opts.map((o) => `<button type="button" data-g="${esc(g.label)}" data-o="${esc(o)}" aria-pressed="${pk[g.label] === o}"${dis}>${esc(o)}</button>`).join("")}</div></div>`).join("")}
  ${lk.length ? `<div class="sec"><span class="l">連結</span><div class="lks">${lk.map((l) => `<span class="lkc"><a href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.hint || "")}">${esc(l.label)}</a><small>${l.share ? "可傳給 " + esc(w["名稱"] || "對方") : "內部"}</small><button class="mini" type="button" data-copy="${esc(l.url)}">複製</button></span>`).join("")}</div></div>` : ""}</div>` : "";
    const hz = hasA(PR) && !sf ? (() => {
      const hs = hereOf2(a, m), pool = herePool2(a, m);
      return `<div class="zone here"><span class="zl">這件在場</span><div class="chips">${pool.map((x) => `<button type="button" class="chip" data-here="${esc(x)}" aria-pressed="${hs.includes(x)}"${dis}>${esc(x)}</button>`).join("")}</div>${hs.length ? "" : '<p class="hnone">這件只有你在，不會進任何人的摘要</p>'}<div class="addr"><input type="text" data-hin placeholder="其他人，只算這件" autocomplete="off"${dis}><button type="button" class="mini" data-hgo${dis}>加入</button></div></div>`;
    })() : "";
    const fparts = [gs.length ? `選項 ${gs.length} 組・已選 ${gs.filter((g) => pk[g.label]).length}` : "", lk.length ? `連結 ${lk.length}` : "", hz ? "這件在場" : ""].filter(Boolean).join("・"), fold = (talk || hz) && fparts ? `<button type="button" class="prel tfold" data-tfold><span class="zl">${esc(fparts)} ›</span></button>` : "";
    const ln = sf ? null : lastRowOf2(id), lnK = "last|" + k, lastH = ln ? `<div class="zone lastz"><button type="button" class="prel" data-hx="${esc(lnK)}" aria-expanded="${!!histOpen[lnK]}"><span class="zl">上次 ${esc(talkDay2(ln.m, ti, id))} 與 ${esc(person(ln.m["對象代號"])["名稱"] || "")} 記的 ${histOpen[lnK] ? "⌃" : "›"}</span></button>${histOpen[lnK] ? fullNote2(ln.a) : ""}</div>` : "";
    const qa = qaParse2(a), qok = qa && qa.ok, qo = qaOpenK[k], qdone = qok ? qa.ans.filter((x) => String(x).trim()).length : 0;
    const sl = srcLabel2(t), srcH = sl || sf ? `<div class="zone srcz"><p class="src"><span class="zl">來源</span><span class="sv">${sl ? esc(sl) : "沒記（自己記的）"}</span></p></div>` : "";
    const qrow = (key, label, hint, val, ph) => {
      const op = qo === key, v = String(val || "").trim(), num = typeof key === "number";
      const pv = !op && v ? `<span class="qpv">${esc((v.split("\n").find((x) => x.trim()) || "").slice(0, 40))}</span>` : "";
      return `<div class="qai${op ? " op" : ""}"><div class="qhr"><button type="button" class="qah" data-qopen="${key}" aria-expanded="${op}"><span class="qtx"><span class="ql">${label}</span>${pv}</span><span class="qst${v ? " ok" : ""}">${v ? num ? "已答" : "有寫" : num ? "未答" : ""}</span></button></div>${op ? `${hint || num && canEd ? `<div class="qhw">${hint ? `<span class="qh">${esc(hint)}</span>` : '<span class="qh"></span>'}${num && canEd ? `<button type="button" class="edb qe" data-qedit="${key}">改題目</button>` : ""}</div>` : ""}<textarea data-qa="${key}" rows="3" placeholder="${esc(ph)}"${dis}>${esc(val)}</textarea>` : ""}</div>`;
    };
    const qaBox = qok ? `${qa.qs.map((q2, i) => qrow(i, `${i + 1}. ${esc(q2)}`, qa.hs[i], qa.ans[i], "回答…")).join("")}${qrow("pre", sf ? "其他" : "其他筆記", "", qa.pre, sf ? "題目以外想到的…" : "題目以外的原話、結論…")}${canEd ? '<div class="row qadd"><button type="button" class="mini" data-qadd>＋ 加一題</button></div>' : ""}` : "";
    const qaWarn = qa && !qok ? `<div class="note qaw"><b>分段對不上，先用整格模式</b><p>這件的回答標記和題目對不上（可能有人在試算表改過），下面整格顯示，不會自動修、也不會蓋掉。要恢復分題，開對話請 Claude 照規格第四節第 24 條整理。</p><ol class="qal">${qa.qs.map((q2) => `<li>${esc(q2)}</li>`).join("")}</ol></div>` : "";
    const memo = `<div class="zone memo${qok ? " qa" : ""}"><div class="mhd"><span class="zl">${sf ? "這次寫的" : "筆記"}</span><span class="qi">${sf && h.length && selfMvOk2(a, m) ? `<button type="button" class="mini" data-selfmv="${esc(id)}">搬到今天（${esc(String(h[h.length - 1].d).replace(/（.*$/, ""))} 寫的）</button>` : ""}${(sf || qok ? [] : [...qiNames2(a, m, w), "我說：", "待辦："]).map((s) => `<button type="button" class="mini" data-qi="${esc(s)}"${dis}>${esc(s)}</button>`).join("")}${canEd && !sf ? '<button type="button" class="mini" data-tqo>＋ 臨時問</button>' : ""}${canEd && !qok ? '<button type="button" class="mini" data-mv title="先選一段字，再按這裡搬到別的議題">搬到…</button>' : ""}</span></div>
  ${qaWarn}${qok ? qaBox : `<textarea placeholder="${sf ? "這次想到的、寫下的…" : "對方的原話或結論、日期、金額…"}"${dis}>${esc(a["原話與結論"])}</textarea>${sf && canEd && !qa ? '<div class="row qadd"><button type="button" class="mini" data-qadd>＋ 加一題</button></div>' : ""}`}${mvMsg && mvMsg.id === id ? `<p class="mvn">${esc(mvMsg.t)}</p>` : ""}
</div>`;
    return `<div class="dhd"><div class="st${canPre ? " pzh" : ""}"${canPre ? ` data-pzt role="button" tabindex="0" aria-expanded="${pon}" title="點這裡${pon ? "收起" : "展開"}講稿"` : ""}><h2>${n ? `<span class="num">${n}.</span>` : ""}${esc(ti)}${pzc}</h2><p class="one">${esc(a["一句話提問"])}</p></div><div class="dhr">${canEd && !sf ? '<button type="button" class="edb" data-edit="ti" title="修改標題、提問、講稿、題目">修改</button>' : ""}${sf && qok ? `<span class="tag">已答 ${qdone}／${qa.qs.length}</span>` : ""}${tagOf2(a, m)}</div></div>
 <div class="dsc${talkFold[k] && (talk || hz) ? " tf" : ""}">${lockN}${srcH}${pre}${fold}${talk}${hz}${lastH}${canEd && !sf ? tqHtml2(a, m, w) : ""}${memo}<p class="to">${sf ? "回到：" + esc(selfWait2(id) ? selfWait2(id) + "（任務讀回）" : (docOf(t) || {}).name || "還沒選文件") : "回報到：" + esc(reportTo2(t))}</p></div>
 <div class="leave">${leaveHtml2(a, k, pd, lv, dis, lkd)}</div>`;
  }, render2 = function() {
    if (!D) return;
    renderNotes2();
    const m = mtg(), w = person(m["對象代號"]);
    {
      const s = $("sub");
      setLeft2();
      document.body.classList.toggle("hm", view === "home");
      $("hlb").innerHTML = view === "home" && newM ? homeHdr2() : "";
      if (view === "home") {
        s.innerHTML = "";
      } else if (m["會議 id"]) s.innerHTML = `<span class="sn">${isSelfM(m) ? "個人記事" : "與 " + esc(person(m["對象代號"])["名稱"])}</span><span class="sd">${esc(md(m["日期"]) + wdOf(m["日期"]) + (ptOf(m) ? " " + ptOf(m) : ""))}</span>`;
      else s.textContent = subText2();
    }
    const pz = paused2(m), sf = isSelfM(m);
    $("stg").textContent = m["會議 id"] && !sf ? pz ? "暫停" : pastPrep(m) ? "逾期" : stLabel(m["狀態"]) : "";
    $("stg").classList.toggle("live", m["狀態"] === "進行中" && !pz);
    if (view === "edit" && (!ed || !agOf(ed.id))) {
      view = "list";
      ed = null;
    }
    if (view === "tx" && (!txS || txS.mid !== mid)) {
      view = "list";
      txS = null;
    }
    const items = agv(), act = items.filter((a2) => !processed2(a2, m)), done = items.filter((a2) => processed2(a2, m)), cvI = m["會議 id"] ? cvInfo2(m) : { r: [] };
    $("meta").textContent = sf ? `個人記事・題目 ${items.length} 件，已處理 ${done.length}` : m["會議 id"] ? (ro() ? "已取消，只能看" : m["開始時刻"] ? m["開始時刻"] + "–" + (m["結束時刻"] || "") : ptOf(m) ? "預定 " + ptOf(m) : "還沒開始") + `・議題 ${items.length} 件，已處理 ${done.length}` : "選一場會議";
    const fin = ["已結束", "已送出"].includes(m["狀態"] || ""), shown = fin ? items : act, dl = fin ? [] : done;
    $("cvBox").innerHTML = m["會議 id"] ? cvHtml2(m) : "";
    $("list").innerHTML = shown.map((a2, i) => row2(a2, m, i + 1)).join("") || (!items.length && cvI.r.length ? `<div class="emb"><p class="empty">這場的議題都${cvI.one ? "已帶到 " + esc(md(cvI.one)) + " 那場" : "已帶到較晚場次"}。</p><div class="row"><button class="mini go" type="button" data-gomtg="${esc(cvI.last["會議 id"])}">去 ${esc(md(cvI.last["日期"]))} 那場</button></div></div>` : items.length ? '<p class="empty">這場的議題都處理過了，收在最底下。</p>' : sf ? '<div class="emb"><p class="empty">今天還沒有題目。</p><div class="row"><button class="mini go" type="button" data-mtadd>＋ 記一筆</button></div></div>' : ro() ? '<p class="empty">這場會議還沒有議題。</p>' : '<div class="emb"><p class="empty">這場會議還沒有議題。</p><div class="row"><button class="mini go" type="button" data-mtadd>＋ 新增議題</button><button class="mini" type="button" data-mtpick>從原本的議題挑</button></div></div>');
    $("doneList").innerHTML = dl.map((a2) => row2(a2, m)).join("");
    $("doneHd").textContent = `這場已處理 ${dl.length} 件`;
    $("doneBox").classList.toggle("hidden", !dl.length);
    const y = items.filter((a2) => a2["談到與否"] === "有").length, n = items.filter((a2) => a2["談到與否"] === "沒").length;
    $("fill").style.width = (items.length ? done.length / items.length * 100 : 0) + "%";
    {
      const c = {};
      done.forEach((x) => {
        const r = baseRes(x, m).split("・")[0];
        c[r] = (c[r] || 0) + 1;
      });
      $("count").textContent = `已處理 ${done.length}／${items.length}・完成 ${c["完成"] || 0}・待續 ${c["待續"] || 0}・延後 ${c["延後"] || 0}`;
    }
    $("addOpen").disabled = !mid || ro();
    $("pickOpen").disabled = !mid || ro();
    $("pickOpen").classList.toggle("hidden", sf);
    $("logBox").style.display = sf ? "none" : "";
    $("talkBox").style.display = sf ? "none" : "";
    {
      const mt = document.querySelector("#lv .meter");
      if (sf) {
        let qn = 0, qd = 0;
        items.forEach((x) => {
          const p = qaParse2(x);
          if (p && p.ok) {
            qn += p.qs.length;
            qd += p.ans.filter((z) => String(z).trim()).length;
          }
        });
        mt.style.display = qn ? "" : "none";
        if (qn) {
          $("fill").style.width = qd / qn * 100 + "%";
          $("count").textContent = "已答 " + qd + "／" + qn + " 題";
        }
      } else mt.style.display = "";
    }
    $("addOpen").innerHTML = sf ? "＋ 記一筆" : '<span class="lg">＋ 新增議題</span><span class="sm">＋ 議題</span>';
    renderLog2();
    const a = view === "topic" && cur && agOf(cur);
    if (view === "topic" && !a) {
      view = "list";
      cur = null;
    }
    if (view === "qa") {
      const qa0 = qaV && agOf(qaV.id), qp0 = qa0 && qaParse2(qa0);
      if (!qa0) {
        view = "list";
        qaV = null;
        cur = null;
      } else if (!qp0 || !qp0.ok) {
        view = "topic";
        cur = qaV.id;
        qaV = null;
      }
    }
    const on = view !== "list", live = m["狀態"] === "進行中" && !sf;
    document.body.classList.toggle("dm", on);
    document.body.classList.toggle("tv", view === "topic");
    document.body.classList.toggle("inm", view !== "home" && !!mid);
    $("lv").classList.toggle("hidden", on);
    $("det").classList.toggle("hidden", !on);
    $("backBtn").classList.toggle("hidden", !(view === "topic" && live));
    const allDone = items.every((x) => processed2(x, m)), endBtn = view === "topic" && live;
    $("backBtn").textContent = pz ? "繼續開會" : allDone ? "結束會議" : "先停一下";
    $("backBtn").setAttribute("aria-label", $("backBtn").textContent);
    $("backBtn").classList.remove("ico");
    $("backBtn").classList.toggle("endb", endBtn);
    {
      const pl = $("prepLink"), show = view === "list" && !!m["會議 id"] && (!sf || hasM(SF.them));
      pl.classList.toggle("hidden", !show);
      if (show && sf) {
        const v = moodList(m[SF.them]).join("、");
        pl.innerHTML = '<span class="zl">我今天的狀況 ›</span>' + (v ? "<small>" + esc(v) + "</small>" : "");
      } else if (show) {
        const ps = lines(m["參與人"]).length, sm = [m["地點"] || "", ps ? `全程 ${ps}` : ""].filter(Boolean).join("・");
        pl.innerHTML = `<span class="zl">本場設定 ›</span>${sm ? `<small>${esc(sm)}</small>` : ""}`;
      }
    }
    {
      const tl = $("txLink"), n2 = TXN && m["會議 id"] ? TXN[m["會議 id"]] || 0 : 0, show = view === "list" && !!m["會議 id"] && !sf && (TXF || !!TXN && (!ro() || n2 > 0));
      tl.classList.toggle("hidden", !show);
      if (show) tl.innerHTML = `<span class="zl">語音轉文字 ›</span><small>${TXF ? "讀不到，按重新讀取" : n2 ? "已存 " + n2 + " 段" : "還沒貼"}</small>`;
    }
    {
      const ml = $("mtgLink"), show = view === "list" && !!m["會議 id"] && !sf;
      ml.classList.toggle("hidden", !show);
      if (show) ml.textContent = "這場開對話 ↗";
      $("mtgNote").innerHTML = show ? prepNoteHtml2("__mtg") : "";
    }
    {
      const nl = $("nxLink"), st = m["狀態"] || "", show = view === "list" && !!m["會議 id"] && !sf && hasM(NX) && (st === "已結束" || st === "已送出");
      nl.classList.toggle("hidden", !show);
      if (show) {
        const v = String(m[NX] || "").trim();
        nl.innerHTML = `<span class="zl">下次與 ${esc(person(m["對象代號"])["名稱"] || "對方")}：${esc(v ? nxFmt(v) : "還沒約")} ›</span>`;
      }
    }
    $("agHandle").classList.toggle("hidden", view !== "topic");
    if (view === "topic") {
      const i = act.indexOf(a), dt = $("det"), same = dt.dataset.id === cur, ods = same && dt.querySelector(".dsc"), ota = same && dt.querySelector(".memo textarea"), ops = same && dt.querySelector(".pzs");
      const keep = same ? { y: ods ? ods.scrollTop : 0, py: ops ? ops.scrollTop : 0, ta: ota ? { s: ota.selectionStart, e: ota.selectionEnd, y: ota.scrollTop, f: document.activeElement === ota } : null } : null;
      dt.dataset.id = cur;
      dt.dataset.v = "topic";
      dt.innerHTML = detail2(a, m, w, i >= 0 ? i + 1 : 0);
      sizeDet2();
      growMemo2();
      if (keep) {
        const nds = dt.querySelector(".dsc"), nps = dt.querySelector(".pzs"), nta = dt.querySelector(".memo textarea");
        if (nps) nps.scrollTop = keep.py;
        if (nta && keep.ta) {
          try {
            if (keep.ta.f) nta.focus({ preventScroll: true });
            nta.setSelectionRange(keep.ta.s, keep.ta.e);
          } catch (_) {
          }
          nta.scrollTop = keep.ta.y;
        }
        if (nds) nds.scrollTop = keep.y;
      }
      preFade2();
    } else if (view === "tx" && txS) {
      const dt = $("det"), same = dt.dataset.v === "tx", tk = [txS.loading, txS.fail, txS.saving, txS.err, ro()].join("|");
      if (same && dt.dataset.txk === tk && dt.querySelector("[data-tx]")) sizeDet2();
      else {
        const ota = same && dt.querySelector("[data-tx]"), ods = same && dt.querySelector(".dsc"), kp = ota ? { s: ota.selectionStart, e: ota.selectionEnd, f: document.activeElement === ota, y: ods ? ods.scrollTop : 0, ty: ota.scrollTop } : null;
        dt.dataset.v = "tx";
        dt.dataset.id = "";
        dt.dataset.txk = tk;
        dt.innerHTML = txHtml2();
        sizeDet2();
        if (kp) {
          const nt = dt.querySelector("[data-tx]"), nd = dt.querySelector(".dsc");
          if (nt) {
            try {
              if (kp.f) nt.focus({ preventScroll: true });
              nt.setSelectionRange(kp.s, kp.e);
            } catch (_) {
            }
            nt.scrollTop = kp.ty;
          }
          if (nd) nd.scrollTop = kp.y;
        }
      }
    } else if (view === "qa" && qaV) {
      const dt = $("det");
      dt.dataset.id = qaV.id;
      dt.dataset.v = "qa";
      dt.innerHTML = qaHtml2(agOf(qaV.id), m, w);
      sizeDet2();
      qaSize2();
    } else if (view === "edit" && ed) {
      $("det").dataset.v = "edit";
      $("det").dataset.id = "";
      $("det").innerHTML = editHtml2();
      sizeDet2();
      edGrow2();
    } else if (view === "stop" || view === "done" || view === "sum" || view === "add" || view === "home" || view === "pick") {
      const od = $("det").querySelector(".dsc"), oy = od && $("det").dataset.v === view ? od.scrollTop : 0;
      $("det").dataset.v = view;
      $("det").dataset.id = "";
      $("det").innerHTML = view === "stop" ? stopHtml(m) : view === "done" ? doneHtml(m) : view === "sum" ? sumHtml(m) : view === "home" ? homeHtml2() : view === "pick" ? pickHtml2() : addHtml2(w);
      sizeDet2();
      if (view === "add") growT2();
      {
        const nd = $("det").querySelector(".dsc");
        if (nd && oy) nd.scrollTop = oy;
      }
    } else {
      $("det").innerHTML = "";
      $("det").dataset.v = "";
    }
    renderDrawer2();
    showSync2();
  }, sizeDet2 = function() {
    const d = $("det");
    if (d.classList.contains("hidden")) return;
    const top = d.getBoundingClientRect().top + window.scrollY;
    d.style.height = Math.max(window.innerHeight - top - 10, 420) + "px";
  }, keepMemo2 = function() {
    if (view !== "topic" && view !== "qa") return;
    const ta = document.activeElement;
    if (!ta || !ta.matches || !ta.matches("#det .memo textarea")) return;
    const ds = $("det").querySelector(".dsc");
    if (!ds) return;
    requestAnimationFrame(() => {
      const d = ds.getBoundingClientRect(), t = ta.getBoundingClientRect(), end = ta.selectionEnd >= ta.value.length;
      if (end) {
        const tb = t.top + Math.min(t.height, +ta.dataset.ch || t.height);
        if (tb > d.bottom - 8) ds.scrollTop += tb - d.bottom + 8;
      } else if (t.bottom < d.top + 40 || t.top > d.top + Math.max(40, d.height - 120)) ds.scrollTop += t.top - d.top - 8;
    });
  }, growMemo2 = function() {
    if (view === "qa") {
      qaSize2();
      return;
    }
    const dt = $("det"), ta = dt && dt.querySelector(".memo textarea");
    if (!ta) return;
    if (ta.dataset.qa != null) {
      const ds2 = dt.querySelector(".dsc"), y2 = ds2 ? ds2.scrollTop : 0;
      dt.querySelectorAll(".memo textarea[data-qa]").forEach((x) => {
        x.style.height = "auto";
        const ch2 = x.scrollHeight + 2;
        x.dataset.ch = ch2;
        x.style.height = ch2 + "px";
      });
      if (ds2) ds2.scrollTop = y2;
      return;
    }
    const ds = dt.querySelector(".dsc"), y = ds ? ds.scrollTop : 0;
    ta.style.height = "auto";
    const ch = ta.scrollHeight + 2;
    let h = ch;
    ta.dataset.ch = ch;
    const a = agOf(cur);
    if (ds && a && memoTall[mid + "|" + a["議題 id"]]) {
      const z = ta.closest(".memo"), above = z ? ta.getBoundingClientRect().top - z.getBoundingClientRect().top : 0;
      h = Math.max(ch, Math.round(ds.clientHeight - above - 12));
    }
    ta.style.height = h + "px";
    if (ds) ds.scrollTop = y;
  }, openTopic2 = function(id) {
    view = "topic";
    cur = id;
    tq = null;
    pendLeave = null;
    drawer = null;
    mvMsg = null;
    mv = null;
    preCl = {};
    talkFold = {};
    histOpen = {};
    memoTall = {};
    qaOpenK = {};
    prepPick = null;
    prepNote = null;
    render2();
    window.scrollTo(0, 0);
  }, preFade2 = function() {
    const s = $("det").querySelector(".pzs");
    if (!s) return;
    const f = () => s.parentNode.classList.toggle("more", s.scrollHeight - s.scrollTop - s.clientHeight > 2);
    f();
    s.addEventListener("scroll", f, { passive: true });
  }, backList2 = function() {
    const id = cur;
    view = "list";
    cur = null;
    pendLeave = null;
    drawer = null;
    render2();
    if (id) requestAnimationFrame(() => {
      const el = [...document.querySelectorAll("#lv .item")].find((d) => d.dataset.id === id);
      if (el) el.scrollIntoView({ block: "center" });
    });
  }, openClose2 = function() {
    const m = mtg();
    etA = null;
    resumeFrom = { view, cur };
    view = m["狀態"] !== "進行中" ? "sum" : ag().every((a) => processed2(a, m)) ? "done" : "stop";
    pendLeave = null;
    drawer = null;
    if (pendingCount()) schedule2(0);
    render2();
    window.scrollTo(0, 0);
  }, resume2 = function() {
    const p = resumeFrom || {};
    resumeFrom = null;
    if (p.view === "topic" && p.cur && agOf(p.cur)) openTopic2(p.cur);
    else {
      const m = mtg(), nx = ag().find((a) => !processed2(a, m));
      if (nx) openTopic2(nx["議題 id"]);
      else backList2();
    }
  }, setLeft2 = function() {
    const b = $("homeBtn"), v = !D || view === "home" || view === "add" || view === "edit" || view === "tx" ? null : view === "list" ? "首頁" : view === "qa" ? "題目清單" : view === "pick" ? "取消" : view === "stop" ? "回到議題" : view === "done" ? "回去改" : "總覽";
    b.classList.toggle("hidden", !v);
    if (!v) return;
    b.classList.toggle("pk", view === "pick");
    b.innerHTML = view === "pick" ? '<span class="lx" aria-hidden="true">✕</span><span class="lt">取消</span>' : '‹<span class="lt"> ' + v + "</span>";
    const t = view === "list" ? "回首頁" : view === "qa" ? "回題目清單" : view === "pick" ? "取消" : v === "總覽" ? "回總覽" : v;
    b.title = t;
    b.setAttribute("aria-label", t);
  }, leftBtn2 = function() {
    if (!D || view === "home") return;
    if (view === "list") goHome2();
    else if (view === "qa") qaBack2();
    else if (view === "pick") pickBack2();
    else if (view === "stop" || view === "done") resume2();
    else backList2();
  }, topBtn2 = function() {
    if (view === "edit") {
      edBack2();
      return;
    }
    if (view === "pick") pickBack2();
    else if (view === "add") addBack2();
    else if (view === "stop" || view === "done") resume2();
    else if (view === "topic" && mtg()["狀態"] === "進行中" && !SM()) {
      if (paused2(mtg())) resumeMtg2();
      else openClose2();
    } else backList2();
  }, pauseMtg2 = function() {
    const m = mtg();
    if (m["狀態"] !== "進行中" || paused2(m)) return;
    logLine2("暫停");
    view = "list";
    cur = null;
    resumeFrom = null;
    drawer = null;
    if (pendingCount()) schedule2(0);
    render2();
    window.scrollTo(0, 0);
  }, resumeMtg2 = function() {
    const m = mtg();
    if (!paused2(m)) return;
    logLine2("繼續開會");
    if (view === "topic" && cur) {
      render2();
      return;
    }
    const nx = ag().find((a) => !processed2(a, m));
    if (nx) openTopic2(nx["議題 id"]);
    else render2();
  }, endMeeting2 = function(t) {
    const m = mtg();
    if (m["狀態"] !== "進行中") return;
    const own = t && t !== hm() && !String(m["結束時刻"] || "").trim();
    if (!String(m["結束時刻"] || "").trim()) setCell2("M", m, "結束時刻", t || hm());
    setCell2("M", m, "狀態", "已結束");
    logLine2(own ? "會議結束（結束時刻記 " + t + "）" : "會議結束");
    etA = null;
    confirmAct = "";
    view = "sum";
    cur = null;
    drawer = null;
    if (pendingCount()) schedule2(0);
    render2();
    window.scrollTo(0, 0);
  }, countLine2 = function(m) {
    const c = {};
    agv().forEach((a) => {
      const k = baseRes(a, m);
      c[k] = (c[k] || 0) + 1;
    });
    return ["完成", "完成・沒記結論", "待續", "延後", "撤掉", "未處理"].filter((k) => c[k]).map((k) => k + " " + c[k]).join("、");
  }, pendNote2 = function() {
    const n0 = pendingCount(), k = P.conf.length;
    return n0 || k ? `<div class="note"><ul>${n0 ? `<li>這台裝置還有 ${n0} 筆正在寫進試算表，請稍等</li>` : ""}${k ? `<li>有 ${k} 格還沒選要用哪一個，先在上方選好</li>` : ""}</ul></div>` : "";
  }, chkHtml2 = function(m, kind) {
    const items = agv(), noc = items.filter((a) => (kind !== "stop" || processed2(a, m)) && a["談到與否"] === "有" && !hasConc(a) && !skipped(a)), bad = [], mine = [];
    items.forEach((a) => lines(a["原話與結論"]).forEach((l) => {
      const s = l.trim();
      if (!s.startsWith("待辦：")) return;
      const p = s.slice(3).split("｜").map((x) => x.trim());
      if (p.length < 3 || !p[0] || !p[1] || !p[2]) bad.push({ a, s });
      if (p[0] === "我" || OWNER && p[0] === OWNER) mine.push({ a, s });
    }));
    const li = (a, t) => `<li><button type="button" data-jump="${esc(a["議題 id"])}"><span class="t">${esc(t)}</span></button></li>`;
    return `<div class="chk"><p class="gh">散會前確認</p>${!noc.length && !bad.length && !mine.length ? '<p class="chkn">沒有缺的</p>' : ""}${noc.length ? `<p class="chkh">有談到但沒記結論：在等它的任務不會解除，下一場會再帶出來</p><ul class="rsl">${noc.map((a) => li(a, titleOf(a))).join("")}</ul>` : ""}${bad.length ? `<p class="chkh">待辦沒寫誰或期限（寫法：待辦：誰｜做什麼｜期限）</p><ul class="rsl">${bad.map((x) => li(x.a, titleOf(x.a) + "：" + x.s)).join("")}</ul>` : ""}${mine.length ? `<p class="chkh">你要做的</p><ul class="rsl">${mine.map((x) => li(x.a, titleOf(x.a) + "：" + x.s)).join("")}</ul><p class="chkn">會後收尾會處理</p>` : ""}</div>`;
  }, closeHtml2 = function(m, kind) {
    const items = agv(), un = items.filter((a) => !processed2(a, m)), pd = items.filter((a) => processed2(a, m)), block = pendingCount() || P.conf.length, noc = items.filter((a) => a["談到與否"] === "有" && !hasConc(a) && !skipped(a));
    const h2 = kind === "stop" ? "要怎麼停？" : kind === "done" ? "全部處理完" : "這場已結束";
    const sub = kind === "sum" ? `${m["開始時刻"] || ""}–${m["結束時刻"] || ""}・${countLine2(m)}` : `已處理 ${pd.length}／${items.length}` + (un.length ? `・還沒處理 ${un.length}` : `・${countLine2(m)}`);
    const groups3 = (un.length && kind !== "sum" ? `<p class="gh">還沒處理，下次再帶</p>${rowsOf(m, un, true)}` : "") + (pd.length || kind === "sum" ? `<p class="gh">${kind === "sum" ? "這場結果" : "已處理"}</p>${rowsOf(m, kind === "sum" ? items : pd, false)}` : "") + (kind === "sum" ? cvHtml2(m) : "");
    const foot = kind === "stop" ? `${etHtml2(m)}<div class="lvb2 one stopb"><button class="lb done" type="button" data-la="stopYes"${block ? " disabled" : ""}>${block ? "等寫入完成…" : "收掉：剩下的排到下一場或另開一場<small>這場結束，沒談完的照延後或待續帶走</small>"}</button>${paused2(m) ? "" : '<button class="lb" type="button" data-la="pause">暫停：同一批人等一下接著談<small>這場留著，回來按繼續開會</small></button>'}</div>` : kind === "done" ? `${etHtml2(m)}<div class="lvb2 two"><button class="lb done" type="button" data-la="doneYes"${block ? " disabled" : ""}>${block ? "等寫入完成…" : "結束會議"}</button><button class="lb" type="button" data-resume>回去改</button></div>` : "";
    return `<div class="dhd"><div class="st"><h2>${h2}</h2><p class="one">${esc(sub)}</p></div></div>
 <div class="dsc cls">${pendNote2()}${nxHtml2(m)}${groups3}${kind === "sum" ? `${noc.length ? `<p class="note">有談到但沒記結論的，在等它的任務不會解除，下一場會再帶出來：${esc(noc.map(titleOf).join("、"))}</p>` : ""}${isSelfM(m) ? "" : `<div class="endz"><button type="button" class="mini go" data-endgo>會後收尾 ↗</button><small>讀轉文字稿、查證、分流、擬摘要與附檔，開一條對話做完</small>${prepNoteHtml2("__end")}</div>`}<p class="hint">點上面任一件可以補記。</p>` : chkHtml2(m, kind)}</div>
 ${foot ? `<div class="leave">${foot}</div>` : ""}`;
  }, nxSeed2 = function(m) {
    let d = "";
    ag().forEach((a) => {
      const k = KL[leaveOf2(a, m)];
      if ((k === "待續" || k === "延後") && a[ND] && (!d || a[ND] < d)) d = a[ND];
    });
    return d;
  }, nxHtml2 = function(m) {
    if (!hasM(NX) || !m["會議 id"] || !["進行中", "已結束", "已送出"].includes(m["狀態"] || "")) return "";
    const who = esc(person(m["對象代號"])["名稱"] || "對方"), v = String(m[NX] || "").trim();
    if (!nxE || nxE.mid !== mid) {
      nxE = { mid, open: !v, d: v ? v.slice(0, 10) : nxSeed2(m), t: v.slice(11, 16), cal: false };
      calM = "";
    }
    if (nxE.open && !v && !nxE.dset) nxE.d = nxSeed2(m);
    if (!nxE.open) return `<div class="nxb"><span class="ndt">下次與 ${who}</span><div class="nxr"><b>${esc(nxFmt(v))}</b><button type="button" class="mini" data-nxe>更改日期</button><button type="button" class="mini" data-nxc>清除</button></div></div>`;
    const e = nxE, min = m["日期"] || today(), st = String(m["開始時刻"] || "").trim(), qs = [];
    if (/^\d\d:\d\d$/.test(st)) qs.push(["照這場 " + st, st]);
    const lt = nxLast2(m);
    if (lt && lt !== st) qs.push(["上次約的 " + lt, lt]);
    return `<div class="nxb"><span class="ndt">下次與 ${who} 什麼時候接著開？（可不填）</span><div class="nxr"><b class="${e.d ? "" : "no"}">${e.d ? esc(md(e.d) + wdOf(e.d)) : "還沒選日期"}</b>${e.d ? `<button type="button" class="mini" data-nxcal>${e.cal ? "收起月曆" : "改日期"}</button>` : ""}</div>${e.cal || !e.d ? calHtml2(e.d, min, "") : ""}<div class="nxt"><span class="l">幾點（可不選）</span>${qs.map(([l, x]) => `<button type="button" class="chip" data-nxq="${x}" aria-pressed="${e.t === x}">${esc(l)}</button>`).join("")}${IS_PHONE ? `<span class="nxo"><button type="button" class="chip" data-nxo aria-pressed="${!!e.t && !qs.some((q2) => q2[1] === e.t)}">${e.t && !qs.some((q2) => q2[1] === e.t) ? esc(e.t) : "其他時間…"}</button><input type="time" data-nxt value="${esc(e.t)}" tabindex="-1" aria-hidden="true"></span>` : `<input type="time" data-nxt value="${esc(e.t)}" aria-label="其他時間">`}</div><div class="row"><button class="btn add" type="button" data-nxs${e.d ? "" : " disabled"}>記下</button>${v ? '<button class="mini" type="button" data-nxx>取消</button>' : ""}</div></div>`;
  }, nxLast2 = function(m) {
    let b = null;
    D.M.rows.forEach((x) => {
      if (x["會議 id"] === mid || x["對象代號"] !== m["對象代號"]) return;
      const t = String(x[NX] || "").slice(11, 16);
      if (/^\d\d:\d\d$/.test(t) && (!b || (x["日期"] || "") > b.d)) b = { d: x["日期"] || "", t };
    });
    return b ? b.t : "";
  }, nxT2 = function(v) {
    if (!nxE) return;
    nxE.t = v || "";
    document.querySelectorAll("#det [data-nxq]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.nxq === nxE.t)));
  }, nxClick2 = function(t) {
    const m = mtg();
    if (!nxE || ro()) return false;
    if (t.closest("[data-nxe]")) {
      const v = String(m[NX] || "").trim();
      nxE = { mid, open: true, d: v.slice(0, 10) || nxSeed2(m), t: v.slice(11, 16), cal: false };
      calM = "";
      render2();
      return true;
    }
    if (t.closest("[data-nxcal]")) {
      nxE.cal = !nxE.cal;
      calM = "";
      render2();
      return true;
    }
    const ob = t.closest("[data-nxo]");
    if (ob) {
      const i = ob.parentNode.querySelector("[data-nxt]");
      try {
        i.showPicker();
      } catch (_) {
        try {
          i.focus();
          i.click();
        } catch (__) {
        }
      }
      return true;
    }
    if (t.closest("[data-nxc]")) {
      setCell2("M", m, NX, "");
      nxE = null;
      render2();
      return true;
    }
    if (t.closest("[data-nxx]")) {
      nxE.open = false;
      render2();
      return true;
    }
    const qb = t.closest("[data-nxq]");
    if (qb) {
      nxE.t = nxE.t === qb.dataset.nxq ? "" : qb.dataset.nxq;
      render2();
      return true;
    }
    if (t.closest("[data-nxs]")) {
      const bx = t.closest(".nxb"), ti = bx && bx.querySelector("[data-nxt]");
      if (ti) nxE.t = ti.value || "";
      if (!nxE.d) return true;
      setCell2("M", m, NX, nxE.d + (/^\d\d:\d\d$/.test(nxE.t) ? " " + nxE.t : ""));
      nxE = { mid, open: false };
      render2();
      return true;
    }
    return false;
  }, addPool2 = function() {
    const m = mtg(), w = person(m["對象代號"]), pl = lines(m["參與人"]), pool = [];
    [...lines(w["預設參與人"]), ...lines(w["可選參與人"])].forEach((x) => {
      if (x && !pl.includes(x) && !pool.includes(x)) pool.push(x);
    });
    return pool;
  }, selfAddHtml2 = function(w) {
    const d = addD, ds = docsOf(w);
    return `<div class="dhd"><div class="st"><h2>記一筆</h2></div></div>
 <div class="dsc addf"><div class="zone qr qf"><span class="zl">標題<span class="lg">（必填）</span></span><textarea id="addTitle" rows="1" data-af="title" placeholder="必填，幾個字就好" autocomplete="off" enterkeyhint="done">${esc(d.title)}</textarea></div>
 <div class="zone qr qf"><span class="zl">說明</span><textarea data-af="say" placeholder="要寫什麼、想問自己什麼；會放在「講稿」裡">${esc(d.say)}</textarea></div>
 <p class="addsep">以下可以先空著</p>
 <div class="zone qr"><span class="zl">回到</span><div class="chips">${ds.map((x) => `<button type="button" class="chip" data-adoc="${esc(x.line)}" aria-pressed="${d.doc === x.line}">${esc(x.name)}</button>`).join("") || '<span class="nmh">設定頁「常用文件」還沒有文件，先空著，回寫時再定</span>'}</div></div>
 </div>
 <div class="leave addlv"><div class="lvb2 two"><button class="lb done" type="button" data-addgo="now">開始寫</button><button class="lb" type="button" data-addx>取消</button></div></div>`;
  }, addHtml2 = function(w) {
    if (SM()) return selfAddHtml2(w);
    const d = addD, all = Object.keys(PROJ_ID), sc = addScope2(w), rest = all.filter((k) => !sc.includes(k)), ps = sc.length ? sc.concat(d.more ? rest : d.pj && rest.includes(d.pj) ? [d.pj] : []) : all;
    return `<div class="dhd"><div class="st"><h2>新增議題</h2></div></div>
 <div class="dsc addf"><div class="zone qr qf"><span class="zl">標題<span class="lg">（必填）</span></span><textarea id="addTitle" rows="1" data-af="title" placeholder="必填，幾個字就好" autocomplete="off" enterkeyhint="done">${esc(d.title)}</textarea></div>
 <div class="zone qr qf"><span class="zl">說明</span><textarea data-af="say" placeholder="背景、要問什麼、要講的話；會放在「講稿」裡">${esc(d.say)}</textarea></div>
 <p class="addsep">以下可以先空著</p>
 <div class="zone qr"><span class="zl">專案</span><div class="chips">${ps.map((c) => `<button type="button" class="chip" data-apj="${esc(c)}" aria-pressed="${c === d.pj}">${esc(c)}</button>`).join("")}${sc.length && rest.length ? `<button type="button" class="chip" data-apjm aria-expanded="${!!d.more}">${d.more ? "收起" : "其他…"}</button>` : ""}</div></div>
 <div class="zone qr"><span class="zl">這件要我</span><div class="chips">${TAGS.map((t) => `<button type="button" class="chip" data-atag="${esc(t)}" aria-pressed="${d.tag === t}">${esc(t)}</button>`).join("")}</div></div>
${addPool2().length ? `<div class="zone qk qr"><span class="zl">要誰在場</span><div class="chips">${addPool2().map((t) => `<button type="button" class="chip" data-awho="${esc(t)}" aria-pressed="${d.who.includes(t)}">${esc(t)}</button>`).join("")}</div></div>` : ""}
 <div class="zone qk qr"><span class="zl">急不急</span><div class="chips">${["今天要定", "這週內", "不急"].map((t) => `<button type="button" class="chip" data-aurg="${t}" aria-pressed="${d.urg === t}">${t}</button>`).join("")}</div></div>
 </div>
 <div class="leave addlv">${newPick || prepNote && prepNote.id === "__new" || calWait() ? `<div class="addpop">${calWait() ? `<div class="pqx">記入「${esc(calN.cal)}」日曆中…</div>` : prepNoteHtml2("__new")}<button type="button" class="addpx" data-apx aria-label="關閉" title="關閉">×</button></div>` : ""}<div class="lvb2 three"><button class="lb done" type="button" data-addgo="later" title="放進這場議程"${calWait() ? " disabled" : ""}>加入</button><button class="lb" type="button" data-addgo="talk" title="不加進議程，先開一條議題討論對話"${calWait() ? " disabled" : ""}>開對話討論</button><button class="lb" type="button" data-addx>取消</button></div></div>`;
  }, addScope2 = function(w) {
    return lines((w || {})["議題範圍"]).filter((k) => PROJ_ID[k]);
  }, growT2 = function() {
    const t = $("addTitle");
    if (!t) return;
    t.style.height = "auto";
    t.style.height = t.scrollHeight + "px";
  }, openAdd2 = function() {
    if (!D || !mid || ro()) return;
    addPrev = { view, cur };
    view = "add";
    addD = { title: "", say: "", tag: "", who: [], urg: "", pj: SM() ? "" : addScope2(person(mtg()["對象代號"]))[0] || "", more: false, doc: "" };
    newPick = false;
    prepNote = null;
    drawer = null;
    render2();
    window.scrollTo(0, 0);
    const t = $("addTitle");
    if (t && !IS_PHONE) t.focus();
  }, addBack2 = function() {
    const p = addPrev || { view: "list" };
    addPrev = null;
    if (p.view === "topic" && p.cur && agOf(p.cur)) openTopic2(p.cur);
    else if (p.view === "stop" || p.view === "done") openClose2();
    else backList2();
  }, addGo2 = function(now) {
    const ti = addD.title.trim();
    if (!ti) {
      const t = $("addTitle");
      if (t) t.focus();
      return;
    }
    const id = addTopicWith2(ti, { say: addD.say.trim(), tag: addD.tag, note: addD.urg || "", here: addD.who.map((x) => "+" + x).join("\n"), pj: addD.pj || "", doc: addD.doc || "" });
    addD = { title: "", say: "", tag: "", who: [], urg: "", pj: "", more: false };
    if (!id) return;
    if (now) {
      addPrev = null;
      openTopic2(id);
    } else addBack2();
  }, agendaHtml2 = function(m) {
    const items = agv(), act = items.filter((a) => !processed2(a, m));
    return `<div class="dh"><b>本次議程</b></div><div class="dbody">
 <button class="dov" type="button" data-jump="__list">‹ 總覽</button>
 <ol class="agl">${items.map((a) => {
      const pd = processed2(a, m), i = act.indexOf(a), id = a["議題 id"];
      return `<li><button type="button" data-jump="${esc(id)}" class="${view === "topic" && id === cur ? "on" : ""}${pd && (!finM(m) || settled(a, m)) ? " pd" : ""}"><span class="n">${i >= 0 ? i + 1 + "." : "✓"}</span><span class="t">${esc(titleOf(a))}</span>${tagOf2(a, m)}</button></li>`;
    }).join("")}</ol>${cvHtml2(m)}
 ${ro() ? "" : isSelfM(m) ? `<button class="dov" type="button" data-daddopen>＋ 記一筆</button>` : `<button class="dov" type="button" data-daddopen>＋ 新增議題</button><button class="dov" type="button" data-dpick>從原本的議題挑</button>`}
 ${m["狀態"] === "進行中" && !isSelfM(m) && view !== "stop" && view !== "done" ? `<button class="dov endv" type="button" data-endv>${items.every((a) => processed2(a, m)) ? "結束會議…" : "先停一下…"}</button>` : ""}</div>`;
  }, renderDrawer2 = function() {
    const d = $("drw");
    const inner = drawer ? drawer === "set" ? setHtml2(mtg()) : drawer === "start" ? startHtml2() : drawer === "move" ? mvHtml2() : agendaHtml2(mtg()) : "", sh = d.querySelector(".sh");
    if (drawer && drawer === drwShown && sh) {
      const y = (sh.querySelector(".dbody") || {}).scrollTop || 0;
      sh.innerHTML = inner;
      const nb = sh.querySelector(".dbody");
      if (nb) nb.scrollTop = y;
    } else {
      d.className = "drw" + (drawer ? " on " + (drawer === "set" ? "pre" : drawer === "move" ? "agenda" : drawer) : "");
      d.innerHTML = drawer ? `<div class="bk" data-dclose></div><div class="sh">${inner}</div>` : "";
    }
    drwShown = drawer;
  }, openDrawer2 = function(x) {
    if (x === "set") rnSt = { on: false, who: "" };
    drawer = x;
    renderDrawer2();
  }, renderTalks2 = function(m) {
    const box = $("talkBox");
    if (!box) return;
    const md0 = md(m["日期"]);
    const T0 = lines(m["會議紀錄"]).map((l) => l.match(LRE)).filter((x) => x && TALKRE.test(x[3]));
    const dk = (x) => {
      const a = x[3].match(TALK_ANY);
      return a ? (x[1] || "") + "|" + a[1] : null;
    }, keep = {};
    T0.forEach((x, i) => {
      const k = dk(x);
      if (k == null) return;
      const c = keep[k];
      if (c == null || TALK_CAL.test(x[3]) || !TALK_CAL.test(T0[c][3])) keep[k] = i;
    });
    const T = T0.filter((x, i) => {
      const k = dk(x);
      return k == null || keep[k] === i;
    });
    if (!T.length || isSelfM(m)) {
      box.classList.add("hidden");
      $("talks").innerHTML = "";
      return;
    }
    box.classList.remove("hidden");
    $("talkHd").textContent = `這場開過的討論 ${T.length} 件`;
    $("talks").classList.toggle("days", T.some((x) => x[1]));
    $("talks").innerHTML = T.map((x, i) => {
      const t = x[3];
      let a;
      const tm = `<time>${esc((x[1] ? x[1] + " " : "") + x[2])}</time>`, cpb = (k, ok, miss2) => ok ? talkCp.i === i ? `<em>${talkCp.ok ? "已複製" : "沒能複製，" + miss2}</em>` : `<button type="button" class="mini" data-tcp="${i}|${esc(k)}">再複製開場白</button>` : "";
      if (a = t.match(TALK_ONE)) {
        const ag0 = a[2] && agOf(a[2]) || ag().find((r) => titleOf(r) === a[1]), ok = ag0 && PROJ_ID[a[3]];
        return `<li>${tm}<span>${t.startsWith("會前") ? "會前討論" : "跟 Claude 討論"}「${esc(a[1])}」${cpb(ok ? ag0["議題 id"] + "|" + a[3] : "", ok, "改按這件講稿上方的「跟 Claude 討論 ↗」")}</span></li>`;
      }
      if (a = t.match(TALK_MTG)) return `<li>${tm}<span>跟 Claude 討論這場${cpb("__mtg|" + a[1], !!PROJ_ID[a[1]], "改按總覽的「這場開對話 ↗」")}</span></li>`;
      if (a = t.match(TALK_END)) return `<li>${tm}<span>會後收尾${cpb("__end|" + a[1], !!PROJ_ID[a[1]], "改按「這場已結束」的「會後收尾 ↗」")}</span></li>`;
      if (a = t.match(TALK_CAL)) {
        const cid = CAL_ID[a[2]], e = cid ? eidOf(a[3], cid) : "";
        return `<li><time>${esc((x[1] ? x[1] + " " : "") + x[2])}</time><span>議題討論「${esc(a[1])}」${e ? `<a href="https://www.google.com/calendar/event?eid=${esc(e)}" target="_blank" rel="noopener" title="開場白在這筆事件的說明裡">打開日曆那筆 ↗</a>` : ""}</span></li>`;
      }
      a = t.match(TALK_ANY);
      return `<li><time>${esc((x[1] ? x[1] + " " : "") + x[2])}</time><span>議題討論「${esc(a ? a[1] : t)}」${a ? `<em>${esc(a[2])}</em>` : ""}</span></li>`;
    }).join("");
  }, renderLog2 = function() {
    const m = mtg(), L = lines(m["會議紀錄"]), s = m["狀態"] || "";
    $("logHd").textContent = `會議紀錄 ${L.length} 筆`;
    renderTalks2(m);
    const md0 = md(m["日期"]), srt = L.map((l, i) => {
      const x = l.match(LRE);
      return { l, x, i, k: x ? (x[1] || md0) + " " + x[2] : "~" };
    }).sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : a.i - b.i);
    $("log").classList.toggle("days", srt.some((o) => o.x && o.x[1]));
    const LN = 10, hid = logAll ? 0 : Math.max(0, srt.length - LN), shown = srt.slice(hid);
    $("log").innerHTML = (hid ? `<li class="lm"><button type="button" class="logm" data-logall>更早 ${hid} 筆 ›</button></li>` : "") + (L.length ? shown.map(({ l, x }) => x ? `<li><time>${esc((x[1] ? x[1] + " " : "") + x[2])}</time><span>${esc(noId(x[3]))}</span></li>` : `<li><time></time><span>${esc(noId(l))}</span></li>`).join("") : `<li><time></time><span class="empty">標記議題、點選決定或寫原話時，會自動記下時間。</span></li>`);
    let h = "";
    const ag_ = ag();
    if (isSelfM(m)) {
    } else if (s === "準備中" || !s && m["會議 id"]) h = confirmAct === "cancel" ? `<div class="note">確定取消這場會？議程照原樣保留，議題會帶到下一場。<div class="row"><button class="mini go" type="button" data-la="cancelYes">確定取消</button><button class="mini" type="button" data-la="no">不取消</button></div></div>` : `<div class="row">${pastPrep(m) ? '<button class="mini go" type="button" data-la="resched">改期</button><button class="mini" type="button" data-la="bfNow">補記</button>' : '<button class="mini go" type="button" data-la="startMtg">開始會議</button>'}<button class="mini" type="button" data-la="cancel">取消這場會</button></div>`;
    else if (s === "進行中") h = paused2(m) ? `<div class="row"><button class="mini go" type="button" data-la="resumeMtg">繼續開會</button><button class="mini" type="button" data-la="end">結束會議</button></div>` : `<div class="row"><button class="mini go" type="button" data-la="end">${ag_.every((a) => processed2(a, m)) ? "結束會議" : "先停一下"}</button></div>`;
    const box = document.createElement("div");
    box.innerHTML = h;
    const note = box.querySelector(".note");
    $("stateNote").innerHTML = note ? note.outerHTML : "";
    if (note) note.remove();
    $("logAct").innerHTML = [...box.querySelectorAll("button")].map((b) => b.outerHTML).join("");
  }, onLa2 = function(e) {
    if (!D) return;
    const mk = e.target.closest("[data-mark]");
    if (mk) {
      const [id, kind] = mk.dataset.mark.split("|"), a = agOf(id);
      if (a) doLeave2(a, kind, { nav: false });
      return;
    }
    const b = e.target.closest("[data-la]");
    if (!b) return;
    const m = mtg(), k = b.dataset.la;
    if (k === "end") {
      openClose2();
      return;
    }
    if (k === "pause") {
      pauseMtg2();
      return;
    }
    if (k === "resumeMtg") {
      resumeMtg2();
      return;
    }
    if (k === "resched") {
      if (pastPrep(m) && !ro()) openDrawer2("set");
      return;
    }
    if (k === "bfNow") {
      if (!pastPrep(m) || ro()) return;
      startAsk = null;
      bfT = { st: "", et: "" };
      drawer = "start";
      renderDrawer2();
      return;
    }
    if (k === "startMtg") {
      if (!(m["狀態"] === "準備中" || !m["狀態"]) || pastPrep(m) || ro() || isSelfM(m)) return;
      startIfNeeded2();
      if (pendingCount()) schedule2(0);
      render2();
      return;
    }
    if (k === "stopYes") {
      if (m["狀態"] !== "進行中") return;
      const g = endGate2();
      if (!g.ok) return;
      ag().filter((a) => !processed2(a, m)).forEach((a) => {
        if (a["結論狀態"] === "還要再談") doLeave2(a, "待續", { nd: a[ND] || "", nav: false, close: true });
        else if (a["談到與否"] === "有") doLeave2(a, "完成", { force: true, nav: false, close: true });
        else doLeave2(a, "延後", { note: "會議中斷", nav: false, close: true });
      });
      endMeeting2(g.t);
      return;
    }
    if (k === "doneYes") {
      const g = endGate2();
      if (!g.ok) return;
      endMeeting2(g.t);
      return;
    }
    if (k === "cancel") {
      confirmAct = k;
    } else if (k === "no") {
      confirmAct = "";
    } else if (k === "cancelYes") {
      setCell2("M", m, "狀態", "取消");
      logLine2("取消這場會");
      confirmAct = "";
    }
    render2();
  }, headOf2 = function(el) {
    const d = el.closest(".item"), a = aOf(el);
    if (!d || !a) return;
    d.querySelector(".res").textContent = shortRes2(a);
  }, unskip2 = function(a) {
    setCell2("A", a, "原話與結論", String(a["原話與結論"] || "").replace(/^決定不談[：:]?/, ""));
    setCell2("A", a, "結論狀態", "");
  }, scrollToCard2 = function(id, block) {
    requestAnimationFrame(() => {
      const el = [...document.querySelectorAll(".item")].find((d) => d.dataset.id === id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: block || "start" });
    });
  }, doLeave2 = function(a, kind, o) {
    if (locked(a)) return;
    o = o || {};
    const ti = titleOf(a), m = mtg(), id = a["議題 id"];
    if (kind === "完成" && !o.force && !hasConc(a) && !skipped(a) && !(isSelfT(id) && selfWrote(id))) {
      pendLeave = { k: mid + "|" + id, kind: "noconc" };
      render2();
      return;
    }
    if (!o.close) {
      if (needAsk2(() => doLeave2(a, kind, o), a)) return;
      startIfNeeded2();
    }
    let lab = kind;
    if (kind === "完成") {
      if (skipped(a)) unskip2(a);
      if (a["談到與否"] !== "有") setCell2("A", a, "談到與否", "有");
      if (a["結論狀態"] === "還要再談") setCell2("A", a, "結論狀態", "");
      lab = hasConc(a) || isSelfT(id) && selfWrote(id) ? "完成" : "完成・沒記結論";
      if (lab === "完成" && hasND() && a[ND]) setCell2("A", a, ND, "");
    } else if (kind === "待續") {
      if (skipped(a)) unskip2(a);
      if (a["談到與否"] !== "有") setCell2("A", a, "談到與否", "有");
      setCell2("A", a, "結論狀態", "還要再談");
      if (hasND() && o.nd != null) setCell2("A", a, ND, o.nd);
    } else if (kind === "延後") {
      if (skipped(a)) unskip2(a);
      setCell2("A", a, "談到與否", "沒");
      if (a["結論狀態"]) setCell2("A", a, "結論狀態", "");
      logLine2(`沒談到${TT(ti, id)}` + (o.note ? "：" + o.note : ""));
      if (hasND() && o.nd != null) setCell2("A", a, ND, o.nd);
    } else if (kind === "撤掉") {
      if (!skipped(a)) {
        const txt = String(a["原話與結論"] || "");
        setCell2("A", a, "談到與否", "有");
        setCell2("A", a, "原話與結論", txt.trim() ? "決定不談：" + txt : "決定不談");
        setCell2("A", a, "結論狀態", "定案");
        logLine2(`決定不談${TT(ti, id)}`);
      }
      if (hasND() && a[ND]) setCell2("A", a, ND, "");
    }
    logLine2(`離開${TT(ti, id)}：${lab}`);
    pendLeave = null;
    const all = agv(), i = all.findIndex((x) => x["議題 id"] === id), rest = all.slice(i + 1).concat(all.slice(0, i)).filter((x) => !processed2(x, m));
    if (o.nav === false) {
      render2();
      return;
    }
    if (finM(m)) {
      backList2();
      return;
    }
    const nx = rest[0];
    if (nx) openTopic2(nx["議題 id"]);
    else if (isSelfM(m)) backList2();
    else openClose2();
  }, insertQuick2 = function(btn, s) {
    const z = btn.closest(".zone"), ta = lastMemoTa && z.contains(lastMemoTa) ? lastMemoTa : z.querySelector("textarea");
    if (!ta || ta.disabled) return;
    const v = ta.value, p = document.activeElement === ta ? ta.selectionStart : v.length;
    const pre = p > 0 && v[p - 1] !== "\n" ? "\n" : "";
    ta.value = v.slice(0, p) + pre + s + v.slice(p);
    const c = p + pre.length + s.length;
    ta.focus();
    try {
      ta.setSelectionRange(c, c);
    } catch (_) {
    }
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }, qiNames2 = function(a, m, w) {
    const hs = hasA(PR) ? hereOf2(a, m) : [];
    return (hs.length ? hs : [w["名稱"] || "對方"]).map((n) => sp(n) + "說：");
  }, tqHtml2 = function(a, m, w) {
    if (!tq || tq.k !== mid + "|" + a["議題 id"]) return "";
    const hs = hasA(PR) ? hereOf2(a, m) : [], who = (hs.length ? hs : [w && w["名稱"] || "對方"]).filter((x) => x !== "我").concat("我");
    return `<div class="tqz"><div class="zone"><span class="zl">問題</span><input type="text" data-tq="q" value="${esc(tq.q)}" placeholder="問了什麼（可不填）" autocomplete="off"></div><div class="zone"><span class="zl">誰答</span><div class="chips">${who.map((x) => `<button type="button" class="chip" data-tqw="${esc(x)}" aria-pressed="${tq.who === x}">${esc(x)}</button>`).join("")}</div></div><div class="zone"><span class="zl">答案</span><textarea data-tq="ans" rows="2" placeholder="回答的內容">${esc(tq.ans)}</textarea></div>${tq.err ? `<p class="tqe">${esc(tq.err)}</p>` : ""}<div class="row"><button type="button" class="mini go" data-tqgo>記下</button><button type="button" class="mini" data-tqx>問完了</button></div></div>`;
  }, tqGrow2 = function() {
    const t = $("det").querySelector(".tqz textarea");
    if (t) {
      t.style.height = "auto";
      t.style.height = t.scrollHeight + 2 + "px";
    }
  }, tqGo2 = function(a) {
    if (!tq || !a) return;
    if (!tq.who) {
      tq.err = "先點誰答";
      render2();
      return;
    }
    if (!tq.ans.trim()) {
      tq.err = "先寫答案";
      render2();
      return;
    }
    if (needAsk2(() => tqWrite2(a), a)) return;
    tqWrite2(a);
  }, tqWrite2 = function(a) {
    if (!tq || !a || ro() || locked(a)) return;
    startIfNeeded2();
    const q0 = tq.q.replace(/\s*\n\s*/g, " ").trim(), L = [];
    if (q0 && q0 !== tq.lastQ) L.push("問：" + q0);
    L.push((tq.who === "我" ? "我" : sp(tq.who)) + "答：" + tq.ans.replace(/^\s+|\s+$/g, ""));
    const v = String(a["原話與結論"] || ""), qp = qaParse2(a), nv = qp && qp.ok ? qaJoin2(qp.qs, (qp.pre ? qp.pre + "\n" : "") + L.join("\n"), qp.ans) : (v && !/\n$/.test(v) ? v + "\n" : v) + L.join("\n");
    setCell2("A", a, "原話與結論", nv);
    if (a["談到與否"] !== "有" && a["談到與否"] !== "沒") setCell2("A", a, "談到與否", "有");
    if (q0) tq.lastQ = q0;
    tq.who = "";
    tq.ans = "";
    tq.err = "";
    schedule2(0);
    render2();
    tqGrow2();
  }, onCardClick2 = function(e) {
    if (!D) return;
    if (edClick2(e)) return;
    if (view === "tx") {
      const cpb = e.target.closest("[data-txcp]");
      if (cpb) {
        txCopy2(cpb);
        return;
      }
      if (e.target.closest("[data-txgo]")) {
        txSave();
        return;
      }
      if (e.target.closest("[data-txx]")) {
        txBack2();
        return;
      }
      if (e.target.closest("[data-txre]")) {
        openTx();
        return;
      }
      return;
    }
    const etc = e.target.closest("[data-etc]");
    if (etc) {
      if (etA) {
        etA.c = etc.dataset.etc;
        etA.err = "";
      }
      render2();
      return;
    }
    if (e.target.closest("[data-mv]")) {
      mvOpen2();
      return;
    }
    const smv = e.target.closest("[data-selfmv]");
    if (smv) {
      selfMove2(smv.dataset.selfmv);
      return;
    }
    const cvb = e.target.closest("[data-cvgo]");
    if (cvb) {
      cvGo2(cvb.dataset.cvgo);
      return;
    }
    if (e.target.closest("[data-mtadd]")) {
      openAdd2();
      return;
    }
    if (e.target.closest("[data-mtpick]")) {
      openPick2();
      return;
    }
    if (view === "home" && e.target.closest("[data-self]")) {
      selfGo2();
      return;
    }
    if (view === "home" && e.target.closest("[data-selfrw]")) {
      swMore.rw = !swMore.rw;
      render2();
      return;
    }
    if ((view === "home" || view === "pick") && nmClick2(e.target)) return;
    const rwb = e.target.closest("[data-rw]");
    if (rwb) {
      rwGo2(rwb.dataset.rw);
      return;
    }
    const pb = e.target.closest("[data-prep]");
    if (pb) {
      prepGo2(pb.dataset.prep);
      return;
    }
    if (e.target.closest("[data-endgo]")) {
      endGo();
      return;
    }
    const pj = e.target.closest("[data-pjp]");
    if (pj) {
      const i = pj.dataset.pjp.lastIndexOf("|"), id = pj.dataset.pjp.slice(0, i), p = pj.dataset.pjp.slice(i + 1);
      if (id === "__new") newOpen2(p);
      else if (id === "__mtg" || id === "__end") wideOpen2(id, p);
      else if (isSelfT(id)) rwOpen2(id, p);
      else prepOpen2(id, p);
      return;
    }
    if (e.target.closest("[data-pjx]")) {
      prepPick = null;
      newPick = false;
      render2();
      return;
    }
    if (e.target.closest("[data-apx]")) {
      newPick = false;
      prepNote = null;
      render2();
      return;
    }
    if (e.target.closest("[data-pgo]")) {
      setTimeout(() => {
        prepNote = null;
        render2();
      }, 0);
      return;
    }
    if (e.target.closest(".pqx")) return;
    {
      const sb = e.target.closest && e.target.closest(".pzs");
      if (sb && e.target === sb && e.offsetX >= sb.clientWidth) return;
    }
    const pz = e.target.closest(".prez");
    if (pz && !e.target.closest("button,a,textarea,input,.pqx,.hfull")) {
      let sel = "";
      try {
        sel = String(window.getSelection() || "");
      } catch (_) {
      }
      if (sel.trim()) return;
      const a2 = agOf(cur);
      if (a2) {
        preCl[mid + "|" + a2["議題 id"]] = false;
        prepPick = null;
        prepNote = null;
        render2();
      }
      return;
    }
    {
      const hx = e.target.closest("[data-hx]");
      if (hx) {
        const v = hx.dataset.hx;
        histOpen[v] = !histOpen[v];
        render2();
        return;
      }
    }
    if (e.target.closest("[data-tfold]")) {
      const a2 = agOf(cur);
      if (a2) {
        talkFold[mid + "|" + a2["議題 id"]] = false;
        render2();
      }
      return;
    }
    if (e.target.closest("[data-pzt]")) {
      const a2 = agOf(cur);
      if (a2) {
        const k = mid + "|" + a2["議題 id"];
        preCl[k] = !preCl[k];
        if (!preCl[k]) {
          prepPick = null;
          prepNote = null;
        }
        render2();
      }
      return;
    }
    const rw = e.target.closest(".rw");
    if (rw) {
      if (!e.target.closest(".grip")) openTopic2(rw.dataset.id);
      return;
    }
    const nf = e.target.closest("[data-ncfill]");
    if (nf) {
      pendLeave = null;
      render2();
      const ta = $("det").querySelector("textarea");
      if (ta) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
      return;
    }
    const ng = e.target.closest("[data-ncgo]");
    if (ng) {
      doLeave2(aOf(ng), "完成", { force: true });
      return;
    }
    const adc = e.target.closest("[data-adoc]");
    if (adc) {
      const v = adc.dataset.adoc;
      addD.doc = addD.doc === v ? "" : v;
      render2();
      return;
    }
    if (e.target.closest("[data-apjm]")) {
      addD.more = !addD.more;
      render2();
      return;
    }
    const ct = e.target.closest("[data-apj]");
    if (ct) {
      const v = ct.dataset.apj;
      addD.pj = addD.pj === v ? "" : v;
      render2();
      const t = $("addTitle");
      if (t && !IS_PHONE) t.focus();
      return;
    }
    const aw = e.target.closest("[data-awho]");
    if (aw) {
      const x = aw.dataset.awho;
      addD.who = addD.who.includes(x) ? addD.who.filter((y) => y !== x) : addD.who.concat(x);
      render2();
      return;
    }
    const au = e.target.closest("[data-aurg]");
    if (au) {
      addD.urg = addD.urg === au.dataset.aurg ? "" : au.dataset.aurg;
      render2();
      return;
    }
    const at = e.target.closest("[data-atag]");
    if (at) {
      addD.tag = addD.tag === at.dataset.atag ? "" : at.dataset.atag;
      render2();
      return;
    }
    if (e.target.closest("[data-addx]")) {
      addBack2();
      return;
    }
    const ag2 = e.target.closest("[data-addgo]");
    if (ag2) {
      if (calWait()) return;
      if (ag2.dataset.addgo === "talk") {
        newGo2();
        return;
      }
      addGo2(ag2.dataset.addgo === "now");
      return;
    }
    if ((view === "stop" || view === "done" || view === "sum") && nxClick2(e.target)) return;
    if (e.target.closest("[data-resume]")) {
      resume2();
      return;
    }
    const dw = e.target.closest("[data-drawer]");
    if (dw) {
      openDrawer2(dw.dataset.drawer);
      return;
    }
    const jp = e.target.closest("[data-jump]");
    if (jp) {
      if (jp.dataset.jump === "__list") backList2();
      else openTopic2(jp.dataset.jump);
      return;
    }
    if (e.target.closest("[data-la],[data-mark]")) {
      onLa2(e);
      return;
    }
    const gm = e.target.closest("[data-gomtg]");
    if (gm) {
      const id = cur;
      openMtg2(gm.dataset.gomtg);
      if (id && agOf(id)) openTopic2(id);
      else {
        render2();
        window.scrollTo(0, 0);
      }
      return;
    }
    if (ro()) return;
    const cp = e.target.closest("[data-copy]");
    if (cp) {
      navigator.clipboard.writeText(cp.dataset.copy).then(() => {
        cp.textContent = "已複製";
        setTimeout(() => cp.textContent = "複製", 1500);
      }).catch(() => {
        cp.textContent = "請長按連結複製";
      });
      return;
    }
    if (view === "topic" && locked(agOf(cur))) return;
    const hb = e.target.closest("[data-here]");
    if (hb) {
      const a2 = aOf(hb), x = hb.dataset.here, hs = hereOf2(a2, mtg());
      hereSet2(a2, hs.includes(x) ? hs.filter((y) => y !== x) : hs.concat(x));
      render2();
      return;
    }
    const hg = e.target.closest("[data-hgo]");
    if (hg) {
      const a2 = aOf(hg), inp = hg.parentNode.querySelector("[data-hin]"), x = (inp && inp.value || "").trim();
      if (!x) {
        if (inp) inp.focus();
        return;
      }
      if (inp) inp.value = "";
      const hs = hereOf2(a2, mtg());
      if (!hs.includes(x)) hereSet2(a2, hs.concat(x));
      render2();
      return;
    }
    const qi = e.target.closest("[data-qi]");
    if (qi) {
      insertQuick2(qi, qi.dataset.qi);
      return;
    }
    if (e.target.closest("[data-tqo]")) {
      const a2 = agOf(cur);
      if (!a2 || SM()) return;
      const k = mid + "|" + a2["議題 id"];
      if (!tq || tq.k !== k) tq = { k, q: "", who: "", ans: "", lastQ: null, err: "" };
      render2();
      tqGrow2();
      const qi2 = $("det").querySelector('[data-tq="q"]');
      if (qi2 && !IS_PHONE) try {
        qi2.focus({ preventScroll: true });
      } catch (_) {
      }
      if (qi2) qi2.scrollIntoView({ block: "nearest" });
      return;
    }
    const tw = e.target.closest("[data-tqw]");
    if (tw) {
      if (tq) {
        tq.who = tq.who === tw.dataset.tqw ? "" : tw.dataset.tqw;
        tq.err = "";
      }
      render2();
      tqGrow2();
      return;
    }
    if (e.target.closest("[data-tqgo]")) {
      tqGo2(agOf(cur));
      return;
    }
    if (e.target.closest("[data-tqx]")) {
      tq = null;
      render2();
      return;
    }
    const cm = e.target.closest("[data-ndm]");
    if (cm) {
      let y = +calM.slice(0, 4), mo = +calM.slice(5, 7) + +cm.dataset.ndm;
      if (mo < 1) {
        mo = 12;
        y--;
      }
      if (mo > 12) {
        mo = 1;
        y++;
      }
      calM = y + "-" + String(mo).padStart(2, "0");
      render2();
      return;
    }
    const cd = e.target.closest("[data-ndd]");
    if (cd) {
      const v = cd.dataset.ndd;
      if (view !== "topic" && nxE && nxE.open) {
        nxE.d = v;
        nxE.dset = true;
        nxE.cal = false;
      } else if (pendLeave) pendLeave.nd = v;
      render2();
      return;
    }
    const nq = e.target.closest("[data-ndq]");
    if (nq) {
      const v = nq.dataset.ndq;
      if (v === "pick") calM = "";
      if (pendLeave) {
        if (v === "pick") pendLeave.pick = !pendLeave.pick;
        else {
          pendLeave.nd = pendLeave.nd === v ? "" : v;
          pendLeave.pick = false;
        }
      }
      render2();
      return;
    }
    const lvb = e.target.closest("[data-lv]");
    if (lvb) {
      const a2 = aOf(lvb), kind = lvb.dataset.lv;
      if ((kind === "延後" || kind === "待續") && !SM()) {
        pendLeave = { k: mid + "|" + a2["議題 id"], kind, nd: a2[ND] || "", note: "", pick: false };
        render2();
        return;
      }
      doLeave2(a2, kind);
      return;
    }
    const go = e.target.closest("[data-lvgo]");
    if (go) {
      const a2 = aOf(go);
      doLeave2(a2, go.dataset.lvgo, { nd: pendLeave ? pendLeave.nd || "" : "", note: pendLeave ? (pendLeave.note || "").trim() : "" });
      return;
    }
    if (e.target.closest("[data-lvx]")) {
      pendLeave = null;
      render2();
      return;
    }
    const cb = e.target.closest(".choices button");
    if (!cb) return;
    const a = aOf(cb), g = cb.dataset.g, val = cb.dataset.o;
    if (needAsk2(() => cardAct2(a, g, val), a)) return;
    cardAct2(a, g, val);
  }, cardAct2 = function(a, g, val) {
    const ti = titleOf(a);
    startIfNeeded2();
    if (g) {
      const o = picks2(a), was = o[g];
      o[g] = was === val ? void 0 : val;
      setCell2("A", a, "選擇結果", groups2(a).filter((x) => o[x.label]).map((x) => x.label + "：" + o[x.label]).join("\n"));
      if (o[g]) {
        logLine2(`${TTa(a)}${g}：${o[g]}`);
        if (a["談到與否"] !== "有" && a["談到與否"] !== "沒") setCell2("A", a, "談到與否", "有");
      } else logLine2(`${TTa(a)}${g}：取消「${was}」`);
    }
    render2();
  }, onInput2 = function(e) {
    if (!D) return;
    const dsx = e.target.dataset || {};
    if (dsx.tm) return;
    if (dsx.tq) {
      if (tq) {
        tq[dsx.tq] = e.target.value;
        tq.err = "";
      }
      if (e.target.tagName === "TEXTAREA") tqGrow2();
      return;
    }
    if (dsx.tx != null) {
      txIn2(e.target);
      return;
    }
    if (edInput2(e)) return;
    if (view === "home" && newM && e.target.dataset && e.target.dataset.nf != null) {
      nmInput2(e.target);
      return;
    }
    if (e.target.matches && e.target.matches("[data-nxt]")) {
      nxT2(e.target.value);
      return;
    }
    const af = e.target.dataset && e.target.dataset.af;
    if (af) {
      if (af === "title" && /\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\n+/g, " ");
      addD[af] = e.target.value;
      if (af === "title") growT2();
      return;
    }
    if (e.target.matches && e.target.matches("[data-lvnote]")) {
      if (pendLeave) pendLeave.note = e.target.value;
      return;
    }
    if (e.target.tagName !== "TEXTAREA" || ro()) return;
    const a = aOf(e.target);
    if (locked(a)) return;
    const qk = e.target.dataset.qa;
    if (needAsk2(() => {
      const ta = $("det").querySelector(qk != null ? '.memo textarea[data-qa="' + qk + '"]' : ".memo textarea");
      if (ta && cur === a["議題 id"]) ta.dispatchEvent(new Event("input", { bubbles: true }));
    }, a)) return;
    const nv = qk != null ? qaCompose2() : e.target.value;
    if (nv == null) return;
    startIfNeeded2();
    setCell2("A", a, "原話與結論", nv);
    growMemo2();
    keepMemo2();
    if (nv.trim() && a["談到與否"] !== "有" && a["談到與否"] !== "沒") setCell2("A", a, "談到與否", "有");
    clearTimeout(typeT[a["議題 id"]]);
    typeT[a["議題 id"]] = setTimeout(() => schedule2(0), 2e3);
    clearTimeout(timer);
    showSync2();
    headOf2(e.target);
  }, onOut2 = function(e) {
    if (e.target.tagName === "TEXTAREA" && D) {
      headOf2(e.target);
      schedule2(0);
    }
  }, onChange2 = function(e) {
    const t = e.target;
    if (D && view === "home" && newM && t.dataset && t.dataset.nf != null) {
      if (t.dataset.nf === "st" || t.dataset.nf === "et" || t.dataset.nf === "tm") {
        newM[t.dataset.nf] = t.value;
        if (IS_PHONE) render2();
        else nmClr2();
      }
      return;
    }
    if (D && t.matches && t.matches("[data-nxt]")) {
      nxT2(t.value);
      if (IS_PHONE) render2();
      return;
    }
    if (!D || ro() || !t.matches || !t.matches("[data-nd]")) return;
    if (t.closest(".lvp")) {
      if (pendLeave) pendLeave.nd = t.value;
      return;
    }
    const a = aOf(t);
    if (locked(a)) return;
    setCell2("A", a, ND, t.value);
    render2();
  }, sptGo2 = function(t) {
    const m = mtg(), v = t.value || "";
    if (prepM(m) && hasM(PT) && /^\d\d:\d\d$/.test(v) && v !== (m[PT] || "") && !ro()) {
      setCell2("M", m, PT, v);
      renderDrawer2();
      render2();
    }
  }, openEdit2 = function(id, f) {
    const a = agOf(id), m = mtg();
    if (!edOk(a, m)) return;
    const t = topic(id), sf = isSelfM(m), L = lines(a["選項組"]);
    const G = groups2(a), gs = [];
    let gi = 0, qi = 0;
    L.forEach((l) => {
      if (/^問：/.test(l)) {
        gs.push({ qa: qi++, o: null, ol: "", label: l.slice(2).trim(), opts: "", oo: [] });
        return;
      }
      const g = G[gi];
      if (!g) return;
      gs.push({ o: gi, ol: g.label, label: l.includes("：") ? g.label : "", opts: g.opts.join("／"), oo: g.opts.slice() });
      gi++;
    });
    ed = { id, f, ti: t["標題"] || "", q: a["一句話提問"] || "", say: a["講稿"] || "", gs, ask: null, rm: false, err: "" };
    if (f === "opts" && !ed.gs.length || f === "addq") ed.gs.push({ o: null, qa: null, ol: "", label: "", opts: "", oo: [] });
    edPrev = { view, cur };
    view = "edit";
    drawer = null;
    render2();
    window.scrollTo(0, 0);
    edFocus2(f);
  }, edFocus2 = function(f) {
    requestAnimationFrame(() => {
      const d = $("det");
      let el = f === "opts" || f === "addq" ? Array.from(d.querySelectorAll('.eg [data-eg$="|label"]')).pop() : /^qa\d+$/.test(f || "") ? d.querySelector('.eg [data-eg="' + (ed ? ed.gs.findIndex((g) => g.qa === +f.slice(2)) : -1) + '|label"]') : d.querySelector('[data-ef="' + (f || "ti") + '"]');
      if (!el) return;
      try {
        el.focus({ preventScroll: true });
        const n = el.value.length;
        el.setSelectionRange(n, n);
      } catch (_) {
      }
      el.scrollIntoView({ block: "center" });
    });
  }, edGrow2 = function() {
    const d = $("det");
    if (!d) return;
    d.querySelectorAll(".edf textarea").forEach((x) => {
      x.style.height = "auto";
      x.style.height = x.scrollHeight + 2 + "px";
    });
  }, edBack2 = function() {
    const id = ed && ed.id;
    ed = null;
    const p = edPrev || {};
    edPrev = null;
    if (id && agOf(id)) openTopic2(id);
    else backList2();
  }, editHtml2 = function() {
    const a = agOf(ed.id), m = mtg(), sf = isSelfM(m);
    if (!a) return "";
    const rmOk = canRemove(a, m), pm = prepM(m) && !sf;
    return `<div class="dhd"><div class="st"><h2>修改這件</h2><p class="one">${esc(md(m["日期"]) + wdOf(m["日期"]))}　${sf ? "個人記事" : "與 " + esc(person(m["對象代號"])["名稱"])}</p></div></div>
 <div class="dsc addf edf">
 <div class="zone"><span class="zl">標題</span><textarea id="edTitle" rows="1" data-ef="ti" autocomplete="off" enterkeyhint="done">${esc(ed.ti)}</textarea>${sf ? "" : '<p class="egh">標題每一場共用，改了以前的場次也顯示新標題</p>'}</div>
 ${sf ? "" : `<div class="zone"><span class="zl">提問</span><textarea rows="1" data-ef="q" placeholder="標題下面那一句，可空著">${esc(ed.q)}</textarea></div>`}
 <div class="zone"><span class="zl">${sf ? "說明" : "講稿"}</span><textarea data-ef="say" placeholder="段落之間空一行；1. 或 - 開頭，按 Enter 會自動接下一條">${esc(ed.say)}</textarea></div>
 ${`<div class="zone"><span class="zl">題目</span>${ed.gs.map((g, i) => `<div class="eg"><input type="text" data-eg="${i}|label" value="${esc(g.label)}" placeholder="題目，例：老闆決定" autocomplete="off"><input type="text" data-eg="${i}|opts" value="${esc(g.opts)}" placeholder="選項用「／」分開；空著＝問答題" autocomplete="off"><button type="button" class="mini egx" data-egx="${i}">刪</button></div>`).join("") || '<p class="egh">這件還沒有題目</p>'}<div class="row"><button type="button" class="mini" data-egadd>＋ 加一題</button></div><p class="egh">題目只改這一場；改了題目或選項，已經選的跟著改。選項空著的是問答題，每題一個回答框</p></div>`}
 ${ed.ask ? `<div class="note">${ed.ask.mq && ed.ask.mq.length ? `這幾題已經寫了回答，存了會把回答移到「其他」：${esc(ed.ask.mq.join("、"))}。` : ""}${ed.ask.drop.length ? `這幾個已經選過，存了會連選擇一起拿掉：${esc(ed.ask.drop.join("、"))}。` : ""}${ed.ask.def ? "這件已定案，結論可能已被讀走；這裡改了那邊不會知道，改完開「補會議紀錄」對話。" : ""}<div class="row"><button type="button" class="mini go" data-egok>照樣存</button><button type="button" class="mini" data-egno>回去改</button></div></div>` : ""}
 ${ed.err ? `<div class="note bad">${esc(ed.err)}</div>` : ""}
 ${rmOk || sf && m["日期"] === today() ? `<div class="rmz">${ed.rm ? `<div class="note">${sf ? `確定刪掉「${esc(titleOf(a))}」？以後不再帶出來，今天這一列清空，以前寫過的留在試算表。` : `確定從這場拿掉「${esc(titleOf(a))}」？議程這一列清空，議題還在，之後開會還挑得到。`}<div class="row"><button type="button" class="mini go" data-ermy>${sf ? "確定刪掉" : "確定拿掉"}</button><button type="button" class="mini" data-ermn>不要</button></div></div>` : `<p>${sf ? "這題不寫了，或已經有任務接手：" : "排錯了、這場不談這件："}</p><button type="button" class="mini" data-erm>${sf ? "刪掉這題" : "從這場拿掉"}</button>${sf ? '<button type="button" class="mini" data-ehand>交給任務</button>' : ""}`}${sf && ed.hand && !ed.rm ? `<div class="note hndz">交給任務：這題標成已結、記下交給哪個任務，之後不再帶到隔天；今天寫的字照留。<div class="addr"><input type="text" data-ehtask value="${esc(ed.task || "")}" placeholder="接手的任務名稱（可不填）" autocomplete="off"><button type="button" class="mini go" data-ehy>確定交出</button><button type="button" class="mini" data-ehn>不要</button></div></div>` : ""}</div>` : pm ? '<div class="rmz"><p>這件談過、寫過字或選過，不能從這場拿掉。</p></div>' : ""}
 </div>
 <div class="leave addlv"><div class="lvb2 two"><button class="lb done" type="button" data-ego>存檔</button><button class="lb" type="button" data-egx0>取消</button></div></div>`;
  }, edGo2 = function(force) {
    const a = agOf(ed.id), m = mtg();
    if (!edOk(a, m)) {
      edBack2();
      return;
    }
    const id = ed.id, t = D.T.rows.find((x) => x["議題 id"] === id), sf = isSelfM(m), ti = ed.ti.replace(/\s*\n\s*/g, " ").trim();
    if (!ti) {
      ed.err = "標題不能空白";
      render2();
      edFocus2("ti");
      return;
    }
    ed.err = "";
    let gl = null, np = null, qaNew = null;
    const drop = [], mq = [];
    {
      const pk = picks2(a), out = [], nv = {}, qn = [], q0 = qaParse2(a);
      ed.gs.forEach((g) => {
        const op = optSplit(g.opts), lb = g.label.replace(/[：:\n]/g, " ").trim();
        if (!op.length) {
          const lq = g.label.replace(/\s*\n\s*/g, " ").trim();
          if (lq) {
            out.push("問：" + lq);
            qn.push({ q: lq.split("｜")[0].trim(), old: g.qa });
          }
          return;
        }
        out.push(lb ? lb + "：" + op.join("／") : op.join("／"));
        if (g.o == null) return;
        const v = pk[g.ol];
        if (!v) return;
        const k = g.oo.indexOf(v), x = op.includes(v) ? v : k >= 0 && op.length === g.oo.length ? op[k] : "";
        if (x) nv[lb || "選擇"] = x;
        else drop.push(g.ol + "：" + v);
      });
      groups2(a).forEach((g, i) => {
        if (!pk[g.label]) return;
        const k = ed.gs.find((x) => x.o === i && optSplit(x.opts).length);
        if (!k) drop.push(g.label + "：" + pk[g.label]);
      });
      if (q0 && q0.ok) {
        const keep = new Set(qn.map((x) => x.old).filter((x) => x != null)), pre = [q0.pre];
        q0.qs.forEach((q2, j) => {
          if (!keep.has(j) && q0.ans[j]) {
            mq.push(q2);
            pre.push("（原題：" + q2 + "）\n" + q0.ans[j]);
          }
        });
        qaNew = qaJoin2(qn.map((x) => x.q), pre.filter((z) => String(z || "").trim()).join("\n\n"), qn.map((x) => x.old != null ? q0.ans[x.old] : ""));
      } else if (!q0 && qn.length) qaNew = null;
      gl = out.join("\n");
      np = out.filter((l) => !/^問：/.test(l)).map((l) => {
        const i = l.indexOf("：");
        return i < 0 ? "選擇" : l.slice(0, i);
      }).filter((l, i, s) => nv[l] && s.indexOf(l) === i).map((l) => l + "：" + nv[l]).join("\n");
    }
    const pkCh = np != null && np !== lines(a["選擇結果"]).join("\n"), def = pkCh && finM(m) && ["完成", "撤掉"].includes(baseRes(a, m));
    if (!force && (drop.length || def || mq.length)) {
      ed.ask = { drop: [...new Set(drop)], def, mq };
      render2();
      return;
    }
    const ch = [];
    if (t && ti !== (t["標題"] || "")) {
      logLine2(`改標題〔${id}〕：「${t["標題"] || ""}」→「${ti}」`);
      setCell2("T", t, "標題", ti);
    }
    if (!sf && ed.q.trim() !== (a["一句話提問"] || "").trim()) {
      setCell2("A", a, "一句話提問", ed.q.trim());
      ch.push("提問");
    }
    if (ed.say.replace(/\s+$/, "") !== String(a["講稿"] || "").replace(/\s+$/, "")) {
      setCell2("A", a, "講稿", ed.say.replace(/\s+$/, ""));
      ch.push(sf ? "說明" : "講稿");
    }
    if (gl != null && gl !== lines(a["選項組"]).join("\n")) {
      setCell2("A", a, "選項組", gl);
      ch.push("題目");
      if (qaNew != null && qaNew !== String(a["原話與結論"] || "").replace(/\s+$/, "")) setCell2("A", a, "原話與結論", qaNew);
    }
    if (pkCh) setCell2("A", a, "選擇結果", np);
    if (ch.length) logLine2(`改內容${TT(ti, id)}：${ch.join("、")}`);
    const f = ed.f;
    ed = null;
    edPrev = null;
    schedule2(0);
    openTopic2(id);
    if (f === "say") {
      preCl[mid + "|" + id] = true;
      render2();
    }
  }, clearRow2 = function(tb, o) {
    const key = keyOf(tb, o);
    if (o._new) P.adds = P.adds.filter((x) => !(x.t === tb && x.key === key));
    else D[tb].head.forEach((f) => {
      const ck = tb + "|" + key + "|" + f, old = o._base && o._base[f] || "";
      if (!P.cells[ck]) P.cells[ck] = { t: tb, key, field: f, old };
      P.cells[ck].val = "";
      P.cells[ck].ts = Date.now();
      if (P.cells[ck].old === "") delete P.cells[ck];
    });
    D[tb].rows = D[tb].rows.filter((x) => x !== o);
    save();
    schedule2();
  }, edRemove2 = function() {
    const a = agOf(ed.id), m = mtg();
    if (!edOk(a, m)) return;
    const id = ed.id, ti = titleOf(a), sf = isSelfM(m);
    if (sf) {
      if (m["日期"] !== today()) return;
      const t = D.T.rows.find((x) => x["議題 id"] === id);
      logLine2(`刪掉${TT(ti, id)}`);
      if (t) setCell2("T", t, "狀態", "已結");
      clearRow2("A", a);
    } else {
      if (!canRemove(a, m)) return;
      logLine2(`拿掉${TT(ti, id)}`);
      clearRow2("A", a);
    }
    ed = null;
    edPrev = null;
    relNote = (sf ? "已刪掉：" : "已從這場拿掉：") + ti;
    view = "list";
    cur = null;
    schedule2(0);
    render2();
    window.scrollTo(0, 0);
  }, edHand2 = function() {
    const a = agOf(ed.id), m = mtg();
    if (!edOk(a, m) || !isSelfM(m) || m["日期"] !== today()) return;
    const id = ed.id, ti = titleOf(a), t = D.T.rows.find((x) => x["議題 id"] === id), tk = String(ed.task || "").replace(/\s+/g, " ").trim();
    startIfNeeded2();
    if (t) {
      if (tk) setCell2("T", t, "任務名稱", tk);
      setCell2("T", t, "狀態", "已結");
    }
    logLine2("交給任務" + TT(ti, id) + "：" + (tk || "沒寫任務名稱"));
    logLine2("離開" + TT(ti, id) + "：交給任務");
    ed = null;
    edPrev = null;
    relNote = "已交給任務：" + ti + (tk ? "（" + tk + "）" : "");
    view = "list";
    cur = null;
    schedule2(0);
    render2();
    window.scrollTo(0, 0);
  }, openQa2 = function(id, key) {
    qaV = { id, key };
    qaHint = false;
    qaPrev = false;
    view = "qa";
    cur = id;
    drawer = null;
    pendLeave = null;
    render2();
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      const ta = $("det").querySelector(".memo textarea[data-qa]");
      if (ta && !IS_PHONE && !ta.disabled) try {
        ta.focus({ preventScroll: true });
        const n = ta.value.length;
        ta.setSelectionRange(n, n);
      } catch (_) {
      }
    });
  }, qaBack2 = function() {
    const id = qaV && qaV.id;
    qaV = null;
    if (id && agOf(id)) openTopic2(id);
    else backList2();
  }, qaSize2 = function() {
    const dt = $("det"), ta = dt && dt.querySelector(".memo textarea[data-qa]"), ds = dt && dt.querySelector(".dsc");
    if (!ta || !ds) return;
    const y = ds.scrollTop;
    ta.style.height = "auto";
    const ch = ta.scrollHeight + 2;
    ta.dataset.ch = ch;
    const above = ta.getBoundingClientRect().top - ds.getBoundingClientRect().top + ds.scrollTop;
    ta.style.height = Math.max(ch, Math.round(ds.clientHeight - above - 12), 160) + "px";
    ds.scrollTop = y;
  }, qaHtml2 = function(a, m, w) {
    const p = a && qaParse2(a);
    if (!p || !p.ok) return "";
    const id = a["議題 id"], k = qaV.key, num = typeof k === "number", sf = isSelfM(m), dis = ro() || locked(a) ? " disabled" : "", canEd = !dis, n = p.qs.length;
    const q2 = num ? p.qs[k] : sf ? "其他" : "其他筆記", hint = num ? p.hs[k] : "", val = num ? p.ans[k] : p.pre;
    let prevH = "";
    if (sf) {
      const h = selfHist2(id), x = h[h.length - 1];
      if (x) {
        const po = qaParse2(x.r, x.t);
        let pt = "";
        if (po && po.ok) {
          if (num) {
            const j = po.qs.indexOf(q2);
            pt = j >= 0 ? po.ans[j] : "";
          } else pt = po.pre;
        } else if (!num) pt = x.t;
        const dd = String(x.d).replace(/（.*$/, "");
        if (String(pt || "").trim() || selfMvOk2(a, m)) prevH = '<div class="zone lastz">' + (String(pt || "").trim() ? '<button type="button" class="prel" data-qprev aria-expanded="' + qaPrev + '"><span class="zl">之前寫過 ' + esc(dd) + " " + (qaPrev ? "⌃" : "›") + "</span></button>" + (qaPrev ? '<div class="hfull"><div class="say">' + sayHtml2(pt) + "</div></div>" : "") : "") + (selfMvOk2(a, m) ? '<div class="row"><button type="button" class="mini" data-selfmv="' + esc(id) + '">搬到今天（整件 ' + esc(dd) + " 寫的）</button></div>" : "") + "</div>";
      }
    }
    const qi = sf ? "" : '<span class="qi">' + [...qiNames2(a, m, w), "我說：", "待辦："].map((s) => '<button type="button" class="mini" data-qi="' + esc(s) + '"' + dis + ">" + esc(s) + "</button>").join("") + "</span>";
    const arw = hint ? '<svg class="pzc" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : "";
    const prv = num ? k > 0 ? String(k - 1) : "" : n ? String(n - 1) : "", nxt = num && k < n - 1 ? String(k + 1) : "";
    return '<div class="dhd"><div class="st' + (hint ? " pzh" : "") + '"' + (hint ? ' data-qht role="button" tabindex="0" aria-expanded="' + qaHint + '" title="點這裡' + (qaHint ? "收起" : "展開") + '提示"' : "") + '><p class="qan">' + (num ? "第 " + (k + 1) + " 題／共 " + n + " 題・" : "") + esc(titleOf(a)) + "</p><h2>" + esc(q2) + arw + '</h2></div><div class="dhr">' + (num && canEd ? '<button type="button" class="edb" data-qedit="' + k + '">改題目</button>' : "") + '</div></div><div class="dsc qaf">' + (selfDone(a) ? '<div class="note lockn"><b>' + (rbOf(topic(id)) ? "這件已由 " + esc(rbOf(topic(id))) + " 讀回" : "這件已回寫") + "</b><p>這裡只能看。</p></div>" : "") + (hint && qaHint ? '<div class="qhz"><div class="say">' + sayHtml2(hint) + "</div></div>" : "") + prevH + '<div class="zone memo"><div class="mhd"><span class="zl">' + (num ? "回答" : "題目以外") + "</span>" + qi + '</div><textarea data-qa="' + k + '" placeholder="' + (num ? "回答…" : sf ? "題目以外想到的…" : "題目以外的原話、結論…") + '"' + dis + ">" + esc(val) + '</textarea></div></div><div class="leave"><div class="lvb2 two"><button class="lb" type="button" data-qgo="' + prv + '"' + (prv === "" ? " disabled" : "") + ">上一題</button>" + (nxt !== "" ? '<button class="lb done" type="button" data-qgo="' + nxt + '">下一題</button>' : '<button class="lb done" type="button" data-qback>回清單</button>') + "</div></div>";
  }, edClick2 = function(e) {
    const t = e.target;
    const eb = t.closest("[data-edit]");
    if (eb) {
      if (view === "topic" && cur) openEdit2(cur, eb.dataset.edit);
      return true;
    }
    const qob = t.closest("[data-qopen]");
    if (qob && view === "topic" && cur) {
      const v = qob.dataset.qopen;
      openQa2(cur, v === "pre" ? "pre" : +v);
      return true;
    }
    if (view === "qa" && qaV) {
      const qg = t.closest("[data-qgo]");
      if (qg) {
        const v = qg.dataset.qgo;
        if (v !== "") openQa2(qaV.id, v === "pre" ? "pre" : +v);
        return true;
      }
      if (t.closest("[data-qback]")) {
        qaBack2();
        return true;
      }
      if (t.closest("[data-qht]")) {
        qaHint = !qaHint;
        render2();
        return true;
      }
      if (t.closest("[data-qprev]")) {
        qaPrev = !qaPrev;
        render2();
        return true;
      }
    }
    const qeb = t.closest("[data-qedit]");
    if (qeb && (view === "topic" || view === "qa") && cur) {
      openEdit2(cur, "qa" + qeb.dataset.qedit);
      return true;
    }
    const qab = t.closest("[data-qadd]");
    if (qab && view === "topic" && cur) {
      openEdit2(cur, "addq");
      return true;
    }
    if (view !== "edit" || !ed) return false;
    if (t.closest("[data-egadd]")) {
      ed.gs.push({ o: null, ol: "", label: "", opts: "", oo: [] });
      ed.ask = null;
      render2();
      edFocus2("opts");
      return true;
    }
    const gx = t.closest("[data-egx]");
    if (gx) {
      ed.gs.splice(+gx.dataset.egx, 1);
      ed.ask = null;
      render2();
      return true;
    }
    if (t.closest("[data-ego]")) {
      edGo2(false);
      return true;
    }
    if (t.closest("[data-egok]")) {
      edGo2(true);
      return true;
    }
    if (t.closest("[data-egno]")) {
      ed.ask = null;
      render2();
      return true;
    }
    if (t.closest("[data-egx0]")) {
      edBack2();
      return true;
    }
    if (t.closest("[data-ehand]")) {
      ed.hand = !ed.hand;
      ed.rm = false;
      render2();
      if (ed.hand) requestAnimationFrame(() => {
        const i = $("det").querySelector("[data-ehtask]");
        if (i) try {
          i.focus({ preventScroll: true });
          i.scrollIntoView({ block: "center" });
        } catch (_) {
        }
      });
      return true;
    }
    if (t.closest("[data-ehn]")) {
      ed.hand = false;
      render2();
      return true;
    }
    if (t.closest("[data-ehy]")) {
      edHand2();
      return true;
    }
    if (t.closest("[data-erm]")) {
      ed.rm = true;
      ed.hand = false;
      render2();
      return true;
    }
    if (t.closest("[data-ermn]")) {
      ed.rm = false;
      render2();
      return true;
    }
    if (t.closest("[data-ermy]")) {
      edRemove2();
      return true;
    }
    return false;
  }, edInput2 = function(e) {
    if (view !== "edit" || !ed || !e.target.dataset) return false;
    const x = e.target, ef = x.dataset.ef, eg = x.dataset.eg;
    if (x.dataset.ehtask != null) {
      ed.task = x.value;
      return true;
    }
    if (ef) {
      if (ef === "ti" && /\n/.test(x.value)) x.value = x.value.replace(/\n+/g, " ");
      ed[ef] = x.value;
      ed.ask = null;
      edGrow2();
      return true;
    }
    if (eg) {
      const [i, k] = eg.split("|");
      if (ed.gs[+i]) ed.gs[+i][k] = x.value;
      ed.ask = null;
      return true;
    }
    return false;
  }, autoList2 = function(e) {
    const ta = e.target;
    if (!ta || ta.tagName !== "TEXTAREA" || e.isComposing || !(e.inputType === "insertLineBreak" || e.inputType === "insertParagraph")) return;
    if (ta.disabled || !ta.matches('#det .memo textarea,#det [data-ef="say"]')) return;
    const v = ta.value, s = ta.selectionStart;
    if (s !== ta.selectionEnd) return;
    const ls2 = v.lastIndexOf("\n", s - 1) + 1, le = v.indexOf("\n", s) < 0 ? v.length : v.indexOf("\n", s), line = v.slice(ls2, s);
    const mn = line.match(/^(\s*)(\d+)([.．])\s+/), mb = line.match(/^(\s*)([-－•・])\s+/), mk = mn || mb;
    if (!mk) return;
    e.preventDefault();
    let nv, c;
    if (!line.slice(mk[0].length).trim() && !v.slice(s, le).trim()) {
      nv = v.slice(0, ls2) + v.slice(s);
      c = ls2;
    } else {
      const ins = "\n" + mk[1] + (mn ? +mn[2] + 1 + mn[3] + " " : mb[2] + " ");
      nv = v.slice(0, s) + ins + v.slice(s);
      c = s + ins.length;
    }
    ta.value = nv;
    try {
      ta.setSelectionRange(c, c);
    } catch (_) {
    }
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }, mvOpen2 = function() {
    const a = agOf(cur);
    if (!a || ro() || locked(a)) return;
    const ta = $("det").querySelector(".memo textarea");
    if (!ta) return;
    const s = ta.selectionStart, en = ta.selectionEnd, txt = ta.value.slice(s, en);
    if (!txt.trim()) {
      mvMsg = { id: cur, t: "先在筆記選一段字，再按「搬到…」" };
      render2();
      return;
    }
    mvMsg = null;
    mv = { id: cur, s, e: en, txt, other: false, open: "" };
    drawer = "move";
    renderDrawer2();
  }, mvTargets2 = function(m) {
    return agM(m).filter((y) => !carriedTo2(y, m) && !selfDone(y));
  }, mvHtml2 = function() {
    if (!mv) return "";
    const m = mtg(), sf = isSelfM(m), here = agv().filter((x) => x["議題 id"] !== mv.id && !locked(x)), t0 = today();
    const up = sf ? [] : D.M.rows.filter((x) => x["會議 id"] && x["會議 id"] !== mid && !isSelfM(x) && (x["狀態"] === "進行中" || prepM(x)) && (x["日期"] || "") >= t0).sort((x, y) => (x["日期"] || "") < (y["日期"] || "") ? -1 : 1);
    const past = sf ? [] : D.M.rows.filter((x) => x["會議 id"] && x["會議 id"] !== mid && !isSelfM(x) && finM(x)).sort((x, y) => (x["日期"] || "") > (y["日期"] || "") ? -1 : 1).slice(0, 5);
    const mb = (x) => {
      const op = mv.open === x["會議 id"], its = mvTargets2(x);
      return `<button type="button" class="dov" data-mvm="${esc(x["會議 id"])}">${esc(md(x["日期"]) + wdOf(x["日期"]))} 與 ${esc(person(x["對象代號"])["名稱"])}・${esc(paused2(x) ? "暫停" : stLabel(x["狀態"]) || "準備中")} ${op ? "⌃" : "›"}</button>${op ? `<ol class="agl">${its.map((y) => `<li><button type="button" data-mvto="${esc(x["會議 id"] + "|" + y["議題 id"])}"><span class="t">${esc(titleOf(y))}</span></button></li>`).join("") || '<li class="dhint">這場沒有能寫的議題</li>'}</ol>` : ""}`;
    };
    return `<div class="dh"><b>搬到哪一件</b><span class="dhx">${esc(mv.txt.trim().length > 18 ? mv.txt.trim().slice(0, 18) + "…" : mv.txt.trim())}</span></div><div class="dbody mvd">${mv.ask ? `<div class="note">「${esc(mv.ask.t)}」${esc(mv.ask.d)} 已${esc(mv.ask.r)}，結論可能已經帶回任務或被讀走了；搬進去，那邊不會知道。<p>要讓那邊知道，搬完開「補會議紀錄」對話。</p><div class="row"><button type="button" class="mini go" data-mvok>還是要改</button><button type="button" class="mini" data-mvno>先不要</button></div></div>` : ""}
 <p class="dhint">這場</p><ol class="agl">${here.map((x) => `<li><button type="button" data-mvto="${esc(mid + "|" + x["議題 id"])}"><span class="t">${esc(titleOf(x))}</span></button></li>`).join("") || '<li class="dhint">這場沒有別的議題</li>'}</ol>
 ${sf ? "" : `<button type="button" class="dov" data-mvoth>${mv.other ? "收起別場" : "別場的會 ›"}</button>${mv.other ? `${up.length ? '<p class="dhint">接下來要開的會</p>' + up.map(mb).join("") : ""}${past.length ? '<p class="dhint">最近開過的會</p>' + past.map(mb).join("") : ""}${!up.length && !past.length ? '<p class="dhint">沒有別場能搬</p>' : ""}` : ""}`}
 <button type="button" class="dov" data-dclose>不搬了</button></div>`;
  }, mvGo2 = function(mi, tid) {
    if (!mv) return;
    const a = agOf(mv.id), m = mtg(), m2 = D.M.rows.find((x2) => x2["會議 id"] === mi), b = D.A.rows.find((x2) => x2["會議 id"] === mi && x2["議題 id"] === tid);
    if (!a || !m2 || !b || locked(a) || carriedTo2(b, m2) || selfDone(b) || m2["狀態"] === "取消") return;
    if (finM(m2) && processed2(b, m2) && ["完成", "撤掉"].includes(baseRes(b, m2)) && mv.ok !== mi + "|" + tid) {
      mv.ask = { mi, tid, d: md(m2["日期"]), r: baseRes(b, m2), t: titleOf(b) };
      renderDrawer2();
      return;
    }
    const v = String(a["原話與結論"] || ""), x = mv;
    if (v.slice(x.s, x.e) !== x.txt) {
      mv = null;
      drawer = null;
      mvMsg = { id: a["議題 id"], t: "筆記的字變了，重新選一次再搬" };
      renderDrawer2();
      render2();
      return;
    }
    const go = () => {
      startIfNeeded2();
      const nv = (v.slice(0, x.s).replace(/[ \t]+$/, "") + v.slice(x.e)).replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "").replace(/\s+$/, ""), tv = String(b["原話與結論"] || ""), tx = x.txt.trim(), nb = tv.trim() ? tv.replace(/\s+$/, "") + "\n" + tx : tx;
      const t1 = titleOf(a), t2 = titleOf(b), same = mi === mid, w1 = md(m["日期"]) + " 與 " + person(m["對象代號"])["名稱"], w2 = md(m2["日期"]) + " 與 " + person(m2["對象代號"])["名稱"];
      setCell2("A", a, "原話與結論", nv);
      setCell2("A", b, "原話與結論", nb);
      if (same && b["談到與否"] !== "有" && b["談到與否"] !== "沒" && (m["狀態"] === "進行中" || finM(m))) setCell2("A", b, "談到與否", "有");
      logLine2(`搬出${TT(t1, a["議題 id"])}→${same ? "" : " " + w2}「${t2}」`);
      logTo2(m2, `搬進${TT(t2, tid)}←${same ? "" : " " + w1}「${t1}」`);
      mv = null;
      drawer = null;
      mvMsg = { id: a["議題 id"], t: "已搬到" + (same ? "" : " " + w2 + " ") + "「" + t2 + "」" };
      schedule2(0);
      renderDrawer2();
      render2();
    };
    if (needAsk2(go, a)) return;
    go();
  }, mvClick2 = function(t) {
    if (drawer !== "move" || !mv) return false;
    if (t.closest("[data-mvok]") && mv.ask) {
      const k = mv.ask;
      mv.ask = null;
      mv.ok = k.mi + "|" + k.tid;
      mvGo2(k.mi, k.tid);
      return true;
    }
    if (t.closest("[data-mvno]")) {
      mv.ask = null;
      renderDrawer2();
      return true;
    }
    if (t.closest("[data-mvoth]")) {
      mv.other = !mv.other;
      renderDrawer2();
      return true;
    }
    const mm = t.closest("[data-mvm]");
    if (mm) {
      mv.open = mv.open === mm.dataset.mvm ? "" : mm.dataset.mvm;
      renderDrawer2();
      return true;
    }
    const to = t.closest("[data-mvto]");
    if (to) {
      const v = to.dataset.mvto, i = v.indexOf("|");
      mvGo2(v.slice(0, i), v.slice(i + 1));
      return true;
    }
    return false;
  }, rnPool2 = function(m) {
    const w = srowOf(m) || {}, o = [];
    [...lines(w["預設參與人"]), ...lines(w["可選參與人"]), ...lines(w["收件人名單"]), ...lines(m["參與人"])].concat(hasA(PR) ? ag().flatMap((a) => lines(a[PR]).map(prName)) : []).forEach((x) => {
      if (x && !o.includes(x)) o.push(x);
    });
    return o;
  }, renamePerson2 = function(o, n) {
    const m = mtg(), w = srowOf(m);
    if (!w || !n || o === n || /\n/.test(n)) return false;
    const rep = (v) => {
      const out = [];
      lines(v).forEach((x) => {
        const y = x === o ? n : x;
        if (!out.includes(y)) out.push(y);
      });
      return out.join("\n");
    };
    ["預設參與人", "可選參與人", "收件人名單"].forEach((f) => {
      if (D.S.head.includes(f) && lines(w[f]).includes(o)) setCell2("S", w, f, rep(w[f]));
    });
    if (hasM(SF.ppl) && lines(m[SF.ppl]).includes(o)) setCell2("M", m, SF.ppl, rep(m[SF.ppl]));
    if (hasA(PR)) ag().forEach((a) => {
      const L = lines(a[PR]);
      if (L.some((x) => prName(x) === o)) setCell2("A", a, PR, L.map((x) => prName(x) === o ? (x.match(/^[+＋\-－]\s*/) || [""])[0] + n : x).join("\n"));
    });
    logLine2(`改名字「${o}」→「${n}」`);
    return true;
  }, rnClick2 = function(t) {
    const m = mtg();
    if (ro() || isSelfM(m)) return false;
    const ng = t.closest("[data-snmgo]");
    if (ng) {
      const w = srowOf(m), inp = $("drw").querySelector("[data-snm]"), v = (inp && inp.value || "").replace(/\s+/g, " ").trim();
      if (!w || !v) {
        if (inp) inp.focus();
        return true;
      }
      if (v !== (w["名稱"] || "")) {
        logLine2(`改對象名字「${w["名稱"] || ""}」→「${v}」`);
        setCell2("S", w, "名稱", v);
        relNote = "已改名字：" + v;
      }
      renderDrawer2();
      render2();
      return true;
    }
    if (t.closest("[data-srn]")) {
      rnSt = { on: !rnSt.on, who: "" };
      renderDrawer2();
      return true;
    }
    const rp = t.closest("[data-srnp]");
    if (rp) {
      rnSt.who = rnSt.who === rp.dataset.srnp ? "" : rp.dataset.srnp;
      renderDrawer2();
      const i = $("drw").querySelector("[data-srnv]");
      if (i) {
        i.focus();
        i.setSelectionRange(i.value.length, i.value.length);
      }
      return true;
    }
    if (t.closest("[data-srngo]")) {
      const i = $("drw").querySelector("[data-srnv]"), v = (i && i.value || "").replace(/\s+/g, " ").trim();
      if (!v || !rnSt.who) {
        if (i) i.focus();
        return true;
      }
      if (renamePerson2(rnSt.who, v)) relNote = `已把「${rnSt.who}」改成「${v}」（這位的名單與這一場）`;
      rnSt = { on: false, who: "" };
      renderDrawer2();
      render2();
      return true;
    }
    return false;
  }, addTopicWith2 = function(ti, x) {
    x = x || {};
    if (!mid || ro()) return null;
    const sf = SM(), dc = sf ? docParse(x.doc) : null, id = (sf ? "w" : "x") + Date.now();
    addRow2("T", Object.assign({ "議題 id": id, "標題": ti, "專案": (dc && PROJ_ID[dc.proj] ? dc.proj : x.pj) || "待補", "任務名稱": "待補", "任務文件連結": "待補", "狀態": "開放", "建立日": today() }, sf ? { "回寫文件": dc ? dc.line : "" } : {}));
    const max = Math.max(0, ...ag().map((a) => +a["順序"] || 0));
    addRow2("A", { "會議 id": mid, "議題 id": id, "順序": String(max + 1), "標籤": x.tag || "", "一句話提問": sf ? "" : "會上新增的議題", "講稿": x.say || "", "注意事項": x.note || "", "談到與否": "未標", [PR]: x.here || "" });
    logLine2(`新增議題${TT(ti, id)}` + (!sf && x.pj ? `（${x.pj}）` : ""));
    return id;
  }, fixOpener2 = function() {
    const t = tpe(), m = D ? mtg() : {}, nm = "維修會議筆記 " + md(t.slice(0, 10)) + "-" + t.slice(11, 13) + t.slice(14, 16);
    return ["指定對話名稱：" + nm, "上游：會議筆記｜回報到：無", "要做的一件事：修會議筆記的這個問題：", "（在這裡補：看到什麼、原本預期什麼；有截圖一併貼上）", "現場（頁面自動帶入）：", "頁面：會議筆記 GitHub 版 " + VER + " " + location.href.split(/[?#]/)[0], "規格：會議筆記 規格（ID " + SPEC_ID + "）", "正在看：" + (m["會議 id"] ? m["會議 id"] + "｜狀態 " + (m["狀態"] || "空白") : "沒有選到會議"), "裝置：" + (IS_PHONE ? "手機" : "電腦") + "，寬 " + Math.round(window.innerWidth || 0) + "px", "最近一筆寫入錯誤：" + (errLog ? errLog.at + " " + errLog.m : "無"), "開頭只讀：會議筆記 規格；其他文件與頁面原始碼要讀之前先說為什麼。", "只做這件事，目標或標準不清楚先問；改頁面與規格依原則第六節，發布前先說明改動等我確認；做完結案。"].join("\n");
  }, fixClose2 = function() {
    clearTimeout(fixT);
    fixT = null;
    const bx = $("fixbox");
    bx.hidden = true;
    bx.innerHTML = "";
    document.querySelectorAll("#fixgo").forEach((x) => x.remove());
    $("btn-fix").hidden = false;
  }, fixGo2 = function() {
    clearTimeout(fixT);
    const text = fixOpener2(), box = $("fixbox"), url = IS_PHONE ? "https://claude.ai/project/" + PROJID : "https://claude.ai/new?project=" + PROJID + "&q=" + encodeURIComponent(text);
    let cp;
    try {
      cp = navigator.clipboard.writeText(text);
    } catch (_) {
      cp = null;
    }
    const show = (ok) => {
      document.querySelectorAll("#fixgo").forEach((x) => x.remove());
      const b = $("btn-fix"), g = document.createElement("a");
      g.id = "fixgo";
      g.target = "_blank";
      g.rel = "noopener";
      g.href = url;
      g.dataset.fixgo = "1";
      g.textContent = "開「" + PROJ + "」↗";
      b.hidden = true;
      b.after(g);
      box.hidden = false;
      box.innerHTML = `<span${ok ? "" : ' class="bad"'}>${ok ? "開場白已複製；按上方按鈕開專案，在輸入框貼上" : "無法自動複製；請長按下方文字全選複製，再按上方按鈕開專案"}</span>${FIXX}${ok ? "" : `<textarea readonly>${esc(text)}</textarea>`}`;
      fixT = setTimeout(fixClose2, 6e4);
    };
    if (IS_PHONE) {
      if (cp) cp.then(() => show(true), () => show(false));
      else show(false);
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    const desk = (ok) => {
      box.hidden = false;
      box.innerHTML = `<a target="_blank" rel="noopener" href="${esc(url)}" data-fixgo="1">開「${esc(PROJ)}」↗</a><span${ok ? "" : ' class="bad"'}>${ok ? "開場白已複製也已預填；新視窗沒有開啟時按這裡" : "開場白已預填，沒有複製到；新視窗沒有開啟時按這裡"}</span>${FIXX}${ok ? "" : `<textarea readonly>${esc(text)}</textarea>`}`;
      fixT = setTimeout(fixClose2, ok ? 15e3 : 6e4);
    };
    if (cp && cp.then) cp.then(() => desk(true), () => desk(false));
    else desk(false);
  }, prepOn2 = function(m) {
    return !!m["會議 id"] && !isSelfM(m) && (PREVIEW || m["狀態"] === "準備中");
  }, prepStat2 = function(id) {
    const t = topic(id), oth = D.A.rows.filter((a) => a["議題 id"] === id && a["會議 id"] !== mid).map((a) => ({ a, m: D.M.rows.find((x) => x["會議 id"] === a["會議 id"]) })).filter((x) => x.m);
    let st = String(t["建立日"] || "").trim();
    if (!st) {
      const ds = D.A.rows.filter((a) => a["議題 id"] === id).map((a) => (D.M.rows.find((x) => x["會議 id"] === a["會議 id"]) || {})["日期"]).filter(Boolean).sort();
      st = ds[0] || "";
    }
    const up = oth.filter((x) => x.a["談到與否"] === "有").length, dl = oth.filter((x) => ["已結束", "已送出", "取消"].includes(x.m["狀態"]) && x.a["談到與否"] !== "有").length;
    return [st ? md(st) + " 開始" : "", up ? `上過 ${up} 次會` : "", dl ? `延 ${dl} 次` : "", !up && !dl ? "第一次上會" : ""].filter(Boolean).join("・");
  }, prepText2 = function(id, proj) {
    const m = mtg(), w = person(m["對象代號"]), t = topic(id), ti = titleOf(agOf(id) || { "議題 id": id }), miss2 = ["專案", "任務名稱", "任務文件連結"].filter((f) => pend(t[f]));
    if (isSelfM(m)) {
      const s = srcOf2(t);
      return [
        "建議模型：Opus/中",
        "指定對話名稱：討論｜" + ti,
        "上游：會議筆記｜個人記事｜回報到：無",
        "要做的一件事：跟 Claude 討論個人記事「" + ti + "」（議題 " + id + "）。" + (s ? "來源：" + s.name + (s.ev ? "（事件 " + s.ev + (s.cal ? "｜日曆 " + s.cal : "") + "）" : "") + "。" : "來源沒記。") + "這裡只談，不改這件的回答；結論要帶回來源任務的，交給來源任務自己讀。",
        SAME,
        "開頭只讀：試算表「會議筆記｜資料」（ID " + SID + "）這件的議題列與各場議程列。做法照「會議筆記 規格」（ID " + SPEC_ID + "）第六節（七）；" + SEE,
        "只做這件事；目標或標準不清楚先問；做完結案。"
      ].join("\n");
    }
    const own = pend(t["任務名稱"]) ? "還沒連到任務" : t["任務名稱"] + (t["步驟"] ? " " + t["步驟"] : "") + "｜任務文件 " + (pend(t["任務文件連結"]) ? "待補" : t["任務文件連結"]);
    return [
      "建議模型：Opus/中",
      "指定對話名稱：討論｜" + ti,
      "上游：會議筆記｜" + mid + "｜回報到：本場議程列（議題 " + id + "）",
      "要做的一件事：跟 Claude 討論議題「" + ti + "」（議題 " + id + "），是 " + md(m["日期"]) + wdOf(m["日期"]) + " 與 " + (w["名稱"] || m["對象代號"]) + " 的會（會議 " + mid + "，現在" + stWord(m) + "）。這裡談的不是會議結論。",
      "所屬：" + own
    ].concat(miss2.length ? ["待補：這件的" + miss2.join("、") + "還沒填" + (pend(t["專案"]) ? "（先開在「" + proj + "」）" : "") + "；討論後先照規格第六節（七）第 3 條把這件連到任務。"] : []).concat([
      "現況：" + prepStat2(id),
      SAME,
      "開頭只讀：試算表「會議筆記｜資料」（ID " + SID + "）這件的議題列、本場與之前各場的議程列" + (pend(t["任務文件連結"]) ? "" : "；任務文件現況段") + "。做法照「會議筆記 規格」（ID " + SPEC_ID + "）第六節（七）；" + SEE,
      "只做這件事；目標或標準不清楚先問；做完結案。"
    ]).join("\n");
  }, mtgText2 = function() {
    const m = mtg(), w = person(m["對象代號"]);
    return [
      "建議模型：Opus/中",
      "指定對話名稱：討論｜" + mid,
      "上游：會議筆記｜" + mid + "｜回報到：無",
      "要做的一件事：跟 Claude 討論 " + md(m["日期"]) + wdOf(m["日期"]) + " 與 " + (w["名稱"] || m["對象代號"]) + " 的會（會議 " + mid + "，現在" + stWord(m) + "，議題 " + agv().length + " 件）。這裡談的不是會議結論。",
      SAME,
      "開頭只讀：試算表「會議筆記｜資料」（ID " + SID + "）這場的會議列、各議程列、對應的議題列與轉文字稿頁這場的列。做法照「會議筆記 規格」（ID " + SPEC_ID + "）第六節（七）；" + SEE,
      "只做這件事；目標或標準不清楚先問；做完結案。"
    ].join("\n");
  }, endText2 = function() {
    const m = mtg(), w = person(m["對象代號"]);
    return [
      "建議模型：Opus/高",
      "指定對話名稱：會後收尾｜" + mid,
      "上游：會議筆記｜" + mid + "｜回報到：無",
      "要做的一件事：照「會議筆記 規格」（ID " + SPEC_ID + "）第六節（五），收尾 " + md(m["日期"]) + wdOf(m["日期"]) + " 與 " + (w["名稱"] || m["對象代號"]) + " 的會（會議 " + mid + "）：讀轉文字稿、查證、分流、擬摘要與附檔。",
      SAME,
      TRACE,
      "開頭只讀：本規格第二、三、六節，與試算表「會議筆記｜資料」（ID " + SID + "）這場會的會議列、議程列、對應的議題列、登記頁、設定頁這位對象、聯絡人頁與轉文字稿頁；其他文件要讀之前先說為什麼。",
      "寫入前先列出等 " + OWNER + " 確認；不代寄；只做這件事；目標或標準不清楚先問；做完結案。"
    ].join("\n");
  }, wideGo2 = function(k) {
    prepNote = null;
    const p = scopeProj();
    if (p) {
      wideOpen2(k, p);
      return;
    }
    prepPick = prepPick === k ? null : k;
    render2();
  }, wideOpen2 = function(k, proj) {
    prepPick = null;
    if (k === "__end") {
      logLine2("開出會後收尾（" + proj + "）");
      chatOpen2(k, endText2(), proj);
    } else {
      logLine2("跟 Claude 討論這場（" + proj + "）");
      chatOpen2(k, mtgText2(), proj);
    }
  }, prepGo2 = function(id) {
    prepNote = null;
    const p = projOf(topic(id));
    if (PROJ_ID[p]) {
      prepOpen2(id, p);
      return;
    }
    prepPick = prepPick === id ? null : id;
    render2();
  }, prepOpen2 = function(id, proj) {
    prepPick = null;
    const tx = prepText2(id, proj);
    logLine2("跟 Claude 討論" + TT(titleOf(agOf(id) || { "議題 id": id }), id) + "（" + proj + "）");
    chatOpen2(id, tx, proj);
  }, chatOpen2 = function(id, text, proj) {
    const pid = PROJ_ID[proj], home = "https://claude.ai/project/" + pid, url = "https://claude.ai/new?project=" + pid + "&q=" + encodeURIComponent(text);
    let cp;
    try {
      cp = navigator.clipboard.writeText(text);
    } catch (_) {
      cp = null;
    }
    const show = (kind, ok) => {
      prepNote = { id, kind, ok, proj, text, url: kind === "desk" ? url : home };
      render2();
    };
    if (IS_PHONE || url.length > PREFILL_MAX) {
      if (cp) cp.then(() => show("copy", true), () => show("copy", false));
      else show("copy", false);
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (cp && cp.then) cp.then(() => show("desk", true), () => show("desk", false));
    else show("desk", false);
  }, prepNoteHtml2 = function(id) {
    const n = prepNote && prepNote.id === id ? prepNote : null, pk = id === "__new" ? newPick : prepPick === id;
    return (pk ? `<div class="pqx">${id === "__new" ? "這件要開在哪個專案？" : id === "__mtg" || id === "__end" ? "設定頁這位的「議題範圍」沒有可開的專案，選一個開：" : "這件還沒定專案，選一個開："}<div class="chips">${Object.keys(PROJ_ID).map((k) => `<button type="button" class="chip" data-pjp="${esc(id + "|" + k)}">${esc(k)}</button>`).join("")}<button type="button" class="chip" data-pjx>取消</button></div></div>` : "") + (n ? n.kind === "desk" ? `<div class="pqx">已在新視窗開「${esc(n.proj)}」並預填開場白${n.ok ? "，也已複製一份" : "（沒能複製）"}。<br><a href="${esc(n.url)}" target="_blank" rel="noopener" data-pgo>沒開成時按這裡 ↗</a></div>` : `<div class="pqx${n.ok ? "" : " bad"}">${n.ok ? "開場白已複製，開專案後在輸入框貼上。" : "無法自動複製，請長按下方文字全選複製，再開專案。"}<br><a href="${esc(n.url)}" target="_blank" rel="noopener" data-pgo>開「${esc(n.proj)}」↗</a>${n.ok ? "" : `<textarea readonly>${esc(n.text)}</textarea>`}</div>` : "");
  }, newGo2 = function() {
    if (ro()) return;
    const ti = addD.title.trim();
    if (!ti) {
      const t = $("addTitle");
      if (t) t.focus();
      return;
    }
    prepNote = null;
    if (addD.pj && PROJ_ID[addD.pj]) {
      newOpen2(addD.pj);
      return;
    }
    newPick = !newPick;
    render2();
  }, newText2 = function(proj) {
    const m = mtg(), w = person(m["對象代號"]), d = addD, ti = d.title.trim(), filled = [d.tag ? "這件要我" + d.tag : "", d.who.length ? "要 " + d.who.join("、") + " 在場" : "", d.urg].filter(Boolean).join("・");
    return [
      "建議模型：Opus/中",
      "指定對話名稱：議題討論｜" + ti,
      "上游：會議筆記｜" + mid + "｜回報到：無",
      "要做的一件事：先跟 Claude 討論「" + ti + "」，判斷要不要排上會；是準備 " + md(m["日期"]) + wdOf(m["日期"]) + " 與 " + (w["名稱"] || m["對象代號"]) + " 的會（會議 " + mid + "）時想到的。這裡談的不是會議結論。"
    ].concat(filled ? ["填過的：" + filled] : []).concat(d.say.trim() ? ["說明：" + d.say.trim().replace(/\n+/g, "／")] : []).concat([
      "第一步：照協尋 Skill，以「" + ti + "」為主題在本專案找相關脈絡，列給我看。",
      "做法照「會議筆記 規格」（ID " + SPEC_ID + "）第六節（八）。其他文件要讀之前先說為什麼。",
      "只做這件事；目標或標準不清楚先問；做完結案。"
    ]).join("\n");
  }, calWhy2 = function(e) {
    const c = e && e.code || "";
    if (c === "gh_auth") return "Google 登入過期，按「⋯」裡的「重新登入」";
    if (c === "gh_network") return "網路斷了，不確定日曆有沒有建成，先到日曆看一下再重開";
    if (/^http_/.test(c)) return "Google 日曆回 " + c.slice(5) + (e.message ? "：" + String(e.message).slice(0, 60) : "");
    return c === "server_not_connected" ? "這個帳號沒有連上 Google 日曆" : c === "needs_reauth" ? "Google 日曆連線失效" : c === "consent_required" || c === "not_in_manifest" ? "沒有允許使用 Google 日曆" : c === "preview_nowrite" ? "預覽版不寫入" : (c || "錯誤") + (e && e.message ? "：" + String(e.message).slice(0, 60) : "");
  }, newOpen2 = function(proj) {
    if (ro()) return;
    newPick = false;
    prepNote = null;
    const ti = addD.title.trim();
    if (!ti) return;
    const cal = calOf(proj), key = today() + "|" + ti, seen = ls.get(LSP + "calmade", {});
    const my = { ti, proj, cal, calId: CAL_ID[cal], text: newText2(proj), state: "wait", id: "", why: "", left: false, note: null, mid, logged: "", copied: false };
    calN = my;
    if (seen[key] && seen[key].id) {
      my.state = "dup";
      my.id = seen[key].id;
      my.calId = seen[key].cal || my.calId;
      my.cal = seen[key].name || cal;
      calDone2(my);
      return;
    }
    render2();
    let fin = false;
    const tm = setTimeout(() => {
      if (!fin) {
        my.state = "slow";
        calDone2(my);
      }
    }, 1e4);
    calMake(my).then(
      (id) => {
        fin = true;
        clearTimeout(tm);
        my.id = id;
        my.state = my.dup ? "dup" : "ok";
        const s2 = ls.get(LSP + "calmade", {});
        Object.keys(s2).forEach((k) => {
          if (!k.startsWith(today() + "|")) delete s2[k];
        });
        s2[key] = { id, cal: my.calId, name: my.cal };
        ls.set(LSP + "calmade", s2);
        calDone2(my);
      },
      (e) => {
        fin = true;
        clearTimeout(tm);
        my.state = "fail";
        my.why = calWhy2(e);
        calDone2(my);
      }
    );
  }, calLog2 = function(my) {
    const st = my.state === "dup" ? "ok" : my.state;
    if (st === "wait" || my.logged === st || my.logged === "ok") return;
    const m = D && D.M.rows.find((x) => x["會議 id"] === my.mid);
    if (!m) return;
    const txt = "開對話討論「" + my.ti + "」（" + (st === "ok" ? my.cal + "日曆・事件 " + my.id : st === "slow" ? "日曆還沒回應" : "沒記進日曆：" + my.why) + "）", dd = md(today());
    if (my.state === "dup" && lines(m["會議紀錄"]).some((l) => {
      const x = l.match(LRE);
      return x && x[3] === txt && (x[1] ? x[1] === dd : m["日期"] === today());
    })) {
      my.logged = st;
      return;
    }
    logTo2(m, txt);
    my.logged = st;
  }, calDone2 = function(my) {
    calLog2(my);
    if (calN !== my) return;
    if (!my.left) {
      my.left = true;
      if (view === "add") {
        addD = { title: "", say: "", tag: "", who: [], urg: "" };
        addBack2();
      } else render2();
    } else renderCal2();
    window.scrollTo(0, 0);
  }, calText2 = function(my) {
    const L = my.text.split("\n");
    if (my.id) {
      const i = L.findIndex((l) => l.startsWith("上游："));
      L.splice(i + 1, 0, "回訪事件：" + my.id + "｜日曆 " + my.calId);
    }
    return L.join("\n");
  }, calGo2 = function() {
    const my = calN;
    if (!my) return;
    const text = calText2(my), pid = PROJ_ID[my.proj], home = "https://claude.ai/project/" + pid, url = "https://claude.ai/new?project=" + pid + "&q=" + encodeURIComponent(text);
    let cp;
    try {
      cp = navigator.clipboard.writeText(text);
    } catch (_) {
      cp = null;
    }
    const show = (kind, ok) => {
      if (calN !== my) return;
      my.note = { kind, ok, url: kind === "desk" ? url : home, text };
      renderCal2();
    };
    if (IS_PHONE || url.length > PREFILL_MAX) {
      if (cp) cp.then(() => show("copy", true), () => show("copy", false));
      else show("copy", false);
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (cp && cp.then) cp.then(() => show("desk", true), () => show("desk", false));
    else show("desk", false);
  }, renderCal2 = function() {
    const bx = $("calbox");
    if (!bx) return;
    const my = calN;
    if (!my || !my.left) {
      bx.hidden = true;
      bx.innerHTML = "";
      return;
    }
    const head = my.state === "ok" ? `<span>已記入${esc(my.cal)}日曆：開：議題討論｜${esc(my.ti)}</span>` : my.state === "dup" ? `<span>今天已記過這件，沿用那筆（${esc(my.cal)}日曆）：開：議題討論｜${esc(my.ti)}</span>` : my.state === "slow" ? `<span>日曆還沒回應；可以先開對話，沒記進的話，開出的對話會自己記時間</span>` : my.state === "fail" ? `<span class="bad">沒記進日曆（${esc(my.why)}），開出的對話會自己記時間</span>` : "";
    const n = my.note, nh = !n ? "" : n.kind === "desk" ? `<span>已在新視窗開「${esc(my.proj)}」並預填開場白${n.ok ? "，也已複製一份" : "（沒能複製）"}。<a href="${esc(n.url)}" target="_blank" rel="noopener">沒開成時按這裡 ↗</a></span>` : `<span${n.ok ? "" : ' class="bad"'}>${n.ok ? "開場白已複製，開專案後在輸入框貼上。" : "無法自動複製，請長按下方文字全選複製，再開專案。"}<a href="${esc(n.url)}" target="_blank" rel="noopener">開「${esc(my.proj)}」↗</a></span>${n.ok ? "" : `<textarea readonly>${esc(n.text)}</textarea>`}`;
    const lock = !my.id && !n && !my.copied && (my.state === "fail" || my.state === "slow");
    bx.hidden = false;
    bx.innerHTML = head + (n ? "" : `<button type="button" class="cgo" data-calgo>開對話</button>`) + (lock ? `<button type="button" class="cgo" data-calcp>複製開場白</button>` : "") + (my.copied && !n && !my.id ? "<span>開場白已複製</span>" : "") + `<button type="button" class="fxx" data-calx aria-label="關閉" title="${lock ? "沒記進日曆，先複製開場白或開對話" : "關閉"}"${lock ? " disabled" : ""}>×</button>` + (nh ? `<div style="flex-basis:100%">${nh}</div>` : "");
  }, relSel2 = function(el) {
    return el.id ? "#" + el.id : el.dataset.af ? `[data-af="${el.dataset.af}"]` : el.dataset.sin != null ? `[data-sin="${el.dataset.sin}"]` : el.dataset.nxt != null ? "[data-nxt]" : el.dataset.hin != null ? "[data-hin]" : el.dataset.lvnote != null ? "[data-lvnote]" : el.dataset.nf != null ? `[data-nf="${el.dataset.nf}"]` : null;
  }, txLine2 = function(t) {
    const n = txCnt(t);
    if (!n) return "共 0 字";
    const L = String(t).split("\n").map((x) => x.trim()).filter(Boolean), l = Array.from(L[L.length - 1] || "");
    return `共 ${n} 字，最後一行：${l.slice(0, 30).join("")}${l.length > 30 ? "…" : ""}`;
  }, txChunks2 = function(t) {
    const out = [];
    let s = t;
    while (s.length) {
      if (s.length <= 4e4) {
        out.push(s);
        break;
      }
      const i = s.lastIndexOf("\n", 39999);
      let cut = i > 0 ? i + 1 : 4e4;
      if (i <= 0) {
        const c = s.charCodeAt(cut - 1);
        if (c >= 55296 && c <= 56319) cut--;
      }
      out.push(s.slice(0, cut));
      s = s.slice(cut);
    }
    return out;
  }, txOk2 = function() {
    if (!TXF) return;
    TXF = false;
    readTxN().then(() => {
      if (view === "list") render2();
    });
  }, txHtml2 = function() {
    const m = mtg(), s = txS || {}, rd = ro(), lock = rd || s.fail || s.saving;
    return `<div class="dhd"><div class="st"><h2>語音轉文字</h2><p class="one">${esc(md(m["日期"]) + wdOf(m["日期"]))}　與 ${esc(person(m["對象代號"])["名稱"])}</p></div></div>
 <div class="dsc txf">${s.err ? `<div class="note bad" style="margin-top:12px">${esc(s.err)}${s.fail ? '<div class="row"><button type="button" class="mini" data-txre>再讀一次</button></div>' : ""}</div>` : ""}${s.loading ? '<p class="empty" style="margin-top:12px">讀取已存的稿…</p>' : `<textarea data-tx placeholder="把這場的語音轉文字整份貼在這裡；可以分幾次貼，接在後面"${lock ? " readonly" : ""}>${esc(s.text)}</textarea><div class="txr"><p class="txc" id="txc">${esc(txLine2(s.text))}</p><button type="button" class="mini txcp" data-txcp${txHead2(s.text) ? "" : " disabled"}>複製前 5 字</button></div>`}${rd ? '<p class="nmh">這場已取消，只能看。</p>' : ""}</div>
 <div class="leave addlv"><div class="lvb2 two"><button class="lb done" type="button" data-txgo${rd || s.loading || s.fail || s.saving ? " disabled" : ""}>${s.saving ? "存入中…" : "存檔"}</button><button class="lb" type="button" data-txx${s.saving ? " disabled" : ""}>取消</button></div></div>`;
  }, txIn2 = function(el) {
    if (!txS || el.readOnly) return;
    txS.text = el.value;
    const c = $("txc");
    if (c) c.textContent = txLine2(el.value);
    const b = $("det").querySelector("[data-txcp]");
    if (b) b.disabled = !txHead2(el.value);
  }, txHead2 = function(t) {
    const L = String(t || "").split("\n").map((x) => x.trim()).filter(Boolean);
    return Array.from(L[L.length - 1] || "").slice(0, 5).join("");
  }, txCopy2 = function(b) {
    const h = txHead2(txS && txS.text);
    if (!h) return;
    const done = (t) => {
      b.textContent = t;
      clearTimeout(b._t);
      b._t = setTimeout(() => {
        b.textContent = "複製前 5 字";
      }, 1500);
    };
    try {
      navigator.clipboard.writeText(h).then(() => done("已複製"), () => done("請長按選字複製"));
    } catch (_) {
      done("請長按選字複製");
    }
  }, txBack2 = function() {
    if (txS && txS.saving) return;
    txS = null;
    view = "list";
    render2();
    window.scrollTo(0, 0);
  }, relSnap2 = function() {
    const ae = document.activeElement, f = [];
    document.querySelectorAll("#det input,#det textarea,#drw input,#drw textarea").forEach((el) => {
      if (el.closest(".memo") || el.readOnly || el.type === "checkbox" || el.type === "radio") return;
      const q2 = relSel2(el);
      if (q2) f.push({ q: q2, root: el.closest("#drw") ? "#drw" : "#det", v: el.value, a: el === ae, s: el.selectionStart, e: el.selectionEnd });
    });
    return { y: window.scrollY, f };
  }, relRestore2 = function(k) {
    for (const x of k.f) {
      const el = document.querySelector(x.root + " " + x.q);
      if (!el) continue;
      if (el.value !== x.v) {
        el.value = x.v;
      }
      if (x.a) {
        try {
          el.focus({ preventScroll: true });
          if (x.s != null) el.setSelectionRange(x.s, x.e);
        } catch (_) {
        }
      }
    }
    if (view === "list") window.scrollTo(0, k.y);
  }, relBtn2 = function(t) {
    const on = t !== "重新讀取", b = $("btn-reload");
    if (b) {
      b.disabled = on;
      b.textContent = t;
    }
    const b2 = $("btn-reload2");
    if (b2) b2.disabled = on;
    relAt2(t);
  }, relAt2 = function(t) {
    t = t || (reloading ? "讀取中…" : "重新讀取");
    const s = lastRead ? new Date(lastRead + 8 * 36e5).toISOString() : "", at = s ? "截至 " + (s.slice(0, 10) === today() ? "" : md(s.slice(0, 10)) + " ") + s.slice(11, 16) : "", el = $("relAt");
    if (el) {
      el.textContent = at;
      el.title = at ? "最後一次讀到試算表的時刻" : "";
    }
    const b2 = $("btn-reload2");
    if (b2) b2.textContent = t !== "重新讀取" ? t : "重新讀取" + (at ? "（" + at + "）" : "");
  }, relTry2 = function() {
    clearTimeout(reT);
    reT = setTimeout(() => {
      if (document.visibilityState !== "hidden" && D && !reloading && Date.now() - lastRead >= 6e4) reload();
    }, 500);
  }, setHtml2 = function(m) {
    if (!m["會議 id"]) return `<div class="dh"><b>本場設定</b></div><div class="dbody"><p class="empty">還沒選會議。</p></div>`;
    if (isSelfM(m)) {
      const dis2 = ro() ? " disabled" : "", f = SF.them, v = moodList(m[f]);
      return `<div class="dh"><b>我今天的狀況</b><span class="dhx">${esc(md(m["日期"]) + wdOf(m["日期"]))}</span></div><div class="dbody sset"><div class="ssec"><span class="slx">寫的時候的狀態，回頭看答案時參考；不算回答</span>${hasM(f) ? "" : `<span class="miss">試算表會議分頁沒有「${esc(f)}」欄，寫不進去</span>`}<div class="chips" style="margin-top:6px">${MOODS.map((x) => `<button type="button" class="chip" data-smood="${esc(f + "|" + x)}" aria-pressed="${v.includes(x)}"${dis2}>${esc(x)}</button>`).join("")}</div><div class="addr"><input type="text" data-sin="${esc(f)}" placeholder="其他，自己打" autocomplete="off"${dis2}><button type="button" class="mini" data-sadd="${esc(f)}"${dis2}>記下</button></div>${v.filter((x) => !MOODS.includes(x)).length ? `<p class="cur">目前：${esc(v.join("、"))}</p>` : ""}</div></div>`;
    }
    const w = person(m["對象代號"]), dis = ro() ? " disabled" : "", who = w["名稱"] || "對方", miss2 = (f) => hasM(f) ? "" : `<span class="miss">試算表會議分頁沒有「${esc(f)}」欄，寫不進去</span>`;
    const cur2 = lines(m["參與人"]), pool = [];
    [...lines(w["預設參與人"]), ...lines(w["可選參與人"]), ...cur2].forEach((x) => {
      if (!pool.includes(x)) pool.push(x);
    });
    const locs = lines(w["常用地點"]), loc = m["地點"] || "", sOk = !!D.S.rows.find((s) => s["對象代號"] === m["對象代號"]) && D.S.head.includes("常用地點");
    const mood = (f, lab) => {
      const v = moodList(m[f]);
      return `<div class="ssec"><span class="l">${esc(lab)}</span>${miss2(f)}<div class="chips">${MOODS.map((x) => `<button type="button" class="chip" data-smood="${esc(f + "|" + x)}" aria-pressed="${v.includes(x)}"${dis}>${esc(x)}</button>`).join("")}</div><div class="addr"><input type="text" data-sin="${esc(f)}" placeholder="其他，自己打" autocomplete="off"${dis}><button type="button" class="mini" data-sadd="${esc(f)}"${dis}>記下</button></div>${v.filter((x) => !MOODS.includes(x)).length ? `<p class="cur">目前：${esc(v.join("、"))}</p>` : ""}</div>`;
    };
    return `<div class="dh"><b>本場設定</b><span class="dhx">${esc(md(m["日期"]) + wdOf(m["日期"]))} 與 ${esc(who)}${ro() ? "・已取消，只能看" : ""}</span></div><div class="dbody sset">
 ${srowOf(m) && !isSelfM(m) ? `<div class="ssec"><span class="l">名字</span><div class="addr"><input type="text" data-snm value="${esc(srowOf(m)["名稱"] || "")}" autocomplete="off" title="頁首與首頁都顯示這個名字，以前的場次也跟著變"${dis}><button type="button" class="mini" data-snmgo${dis}>改名</button></div></div>` : ""}${prepM(m) && !isSelfM(m) && !ro() ? dtSec2(m, w) : ""}<div class="ssec"><div class="slh"><span class="l">全程在場（不含你）</span><span class="slx">只為某幾件進來的，到那件點「這件在場」</span>${srowOf(m) && !ro() ? `<button type="button" class="mini rnb" data-srn>${rnSt.on ? "不改了" : "改名字…"}</button>` : ""}</div>${miss2(SF.ppl)}${rnSt.on ? `<div class="rnz"><p class="cur">點要改的名字；改這位的名單和這一場，以前的場次照舊</p><div class="chips">${rnPool2(m).map((x) => `<button type="button" class="chip" data-srnp="${esc(x)}" aria-pressed="${rnSt.who === x}">${esc(x)}</button>`).join("") || '<span class="cur">沒有名字可改</span>'}</div>${rnSt.who ? `<div class="addr"><input type="text" data-srnv value="${esc(rnSt.who)}" autocomplete="off"><button type="button" class="mini go" data-srngo>改名</button></div>` : ""}</div>` : `<div class="chips">${pool.map((x) => `<button type="button" class="chip" data-sppl="${esc(x)}" aria-pressed="${cur2.includes(x)}"${dis}>${esc(x)}</button>`).join("") || '<span class="cur">設定頁沒有預設參與人與可選參與人</span>'}</div>`}<div class="addr"><input type="text" data-sin="${SF.ppl}" placeholder="新名字" autocomplete="off"${dis}><button type="button" class="mini" data-sadd="${SF.ppl}"${dis}>加入</button></div></div>
 <div class="ssec"><span class="l">地點</span>${miss2(SF.loc)}<div class="chips">${locs.map((x, i) => `<button type="button" class="chip" data-sloc="${esc(x)}" aria-pressed="${loc === x}"${dis}>${esc(x)}${!loc && i === 0 ? "<small>建議</small>" : ""}</button>`).join("")}</div><div class="addr"><input type="text" data-sin="${SF.loc}" placeholder="其他地點${sOk ? "（會加進常用地點）" : ""}" autocomplete="off"${dis}><button type="button" class="mini" data-sadd="${SF.loc}"${dis}>記下</button></div>${loc && !locs.includes(loc) ? `<p class="cur">目前：${esc(loc)}</p>` : ""}</div>
 ${mood(SF.them, who + (/[A-Za-z0-9]$/.test(who) ? " " : "") + "當天狀況")}</div>`;
  }, setM2 = function(f, v) {
    const m = mtg();
    if (!m["會議 id"] || ro() || !hasM(f)) return;
    setCell2("M", m, f, v);
  }, onSet2 = function(t) {
    const m = mtg();
    if (ro()) return false;
    const pp = t.closest("[data-sppl]");
    if (pp) {
      const x = pp.dataset.sppl, c = lines(m["參與人"]);
      setM2(SF.ppl, (c.includes(x) ? c.filter((y) => y !== x) : c.concat(x)).join("\n"));
      renderDrawer2();
      render2();
      return true;
    }
    const sl = t.closest("[data-sloc]");
    if (sl) {
      const x = sl.dataset.sloc;
      setM2(SF.loc, (m["地點"] || "") === x ? "" : x);
      renderDrawer2();
      render2();
      return true;
    }
    const sm = t.closest("[data-smood]");
    if (sm) {
      const s = sm.dataset.smood, i = s.indexOf("|"), f = s.slice(0, i), x = s.slice(i + 1), v = moodList(m[f]);
      setM2(f, (v.includes(x) ? v.filter((y) => y !== x) : v.concat(x)).join("、"));
      renderDrawer2();
      return true;
    }
    const sa = t.closest("[data-sadd]");
    if (sa) {
      const f = sa.dataset.sadd, inp = sa.parentNode.querySelector("[data-sin]"), x = (inp && inp.value || "").trim();
      if (!x) {
        if (inp) inp.focus();
        return true;
      }
      if (f === SF.ppl) {
        const c = lines(m["參與人"]);
        if (!c.includes(x)) setM2(f, c.concat(x).join("\n"));
      } else if (f === SF.loc) {
        setM2(f, x);
        const w = D.S.rows.find((s) => s["對象代號"] === m["對象代號"]);
        if (w && D.S.head.includes("常用地點")) {
          const L = lines(w["常用地點"]);
          if (!L.includes(x)) setCell2("S", w, "常用地點", L.concat(x).join("\n"));
        }
      } else {
        const v = moodList(m[f]);
        if (!v.includes(x)) setM2(f, v.concat(x).join("、"));
      }
      renderDrawer2();
      render2();
      return true;
    }
    return false;
  }, setDT2 = function(m, nd) {
    const od = m["日期"];
    if (!nd || nd === od || nd < today()) return;
    setCell2("M", m, "日期", nd);
    const pv = hasM(NX) ? D.M.rows.find((x) => x["對象代號"] === m["對象代號"] && x["會議 id"] !== m["會議 id"] && ["已結束", "已送出"].includes(x["狀態"] || "") && String(x[NX] || "").slice(0, 10) === od) : null;
    setAsk = pv ? { id: pv["會議 id"], od, nd, pd: pv["日期"] } : null;
  }, ptField2 = function(v) {
    return IS_PHONE ? `<span class="nxo"><button type="button" class="chip" data-sfo aria-pressed="${!!v}">${esc(v ? "幾點 " + v : "幾點…")}</button><input type="time" data-spt value="${esc(v)}" tabindex="-1" aria-hidden="true"></span>` : `<label class="nmtl">幾點<input type="time" data-spt value="${esc(v)}"></label>`;
  }, dtSec2 = function(m, w) {
    const t0 = today(), d = m["日期"] || t0, days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(t0, i)), old = !days.includes(d), dl = (x) => x === t0 ? "今天 " + md(x) : x === days[1] ? "明天 " + md(x) : md(x) + wdOf(x), pt = String(m[PT] || "");
    if (!hasM(PT)) return `<div class="ssec"><span class="l">日期與時刻</span><span class="miss">試算表會議分頁沒有「預定時刻」欄，先不能改</span></div>`;
    const ask = setAsk && setAsk.nd === d ? `<div class="note">${esc(md(setAsk.pd))} 那場約的是 ${esc(md(setAsk.od))}，要一起改成 ${esc(md(setAsk.nd))} 嗎？<div class="row"><button type="button" class="mini go" data-snx="1">一起改</button><button type="button" class="mini" data-snx="0">不改</button></div></div>` : "";
    return `<div class="ssec"><span class="l">日期與時刻</span><div class="chips">${days.map((x) => `<button type="button" class="chip" data-sdd="${x}" aria-pressed="${d === x && !setPick}">${esc(dl(x))}</button>`).join("")}<button type="button" class="chip" data-sdd="pick" aria-pressed="${setPick || old && d > t0}">${old && d > t0 && !setPick ? esc(md(d) + wdOf(d)) : "更晚…"}</button></div>${setPick ? calHtml2(d, t0, "", "") : ""}${ask}
 <div class="nxt">${ptField2(pt)}${pt ? '<button type="button" class="mini" data-sptclr>清除</button>' : ""}<span class="l">可不填</span></div></div>`;
  }, onDT2 = function(t) {
    const m = mtg();
    if (!prepM(m) || !hasM(PT)) return false;
    const dd = t.closest("[data-sdd]");
    if (dd) {
      const v = dd.dataset.sdd;
      if (v === "pick") {
        setPick = !setPick;
        calM = "";
      } else {
        setPick = false;
        setDT2(m, v);
      }
      renderDrawer2();
      render2();
      return true;
    }
    const cd = t.closest("[data-ndd]");
    if (cd) {
      setPick = false;
      setDT2(m, cd.dataset.ndd);
      renderDrawer2();
      render2();
      return true;
    }
    const cm = t.closest("[data-ndm]");
    if (cm) {
      let y = +calM.slice(0, 4), mo = +calM.slice(5, 7) + +cm.dataset.ndm;
      if (mo < 1) {
        mo = 12;
        y--;
      }
      if (mo > 12) {
        mo = 1;
        y++;
      }
      calM = y + "-" + String(mo).padStart(2, "0");
      renderDrawer2();
      return true;
    }
    const so = t.closest("[data-sfo]");
    if (so) {
      const i = so.parentNode.querySelector("[data-spt]");
      try {
        i.showPicker();
      } catch (_) {
        try {
          i.focus();
          i.click();
        } catch (__) {
        }
      }
      return true;
    }
    if (t.closest("[data-sptclr]")) {
      setCell2("M", m, PT, "");
      renderDrawer2();
      render2();
      return true;
    }
    const nx = t.closest("[data-snx]");
    if (nx) {
      const a = setAsk;
      setAsk = null;
      if (a && nx.dataset.snx === "1") {
        const pv = mOf(a.id);
        if (pv && String(pv[NX] || "").slice(0, 10) === a.od) {
          const tm = String(pv[NX]).slice(10);
          setCell2("M", pv, NX, a.nd + tm);
        }
      }
      renderDrawer2();
      return true;
    }
    return false;
  }, nmTabReset2 = function() {
    newM.pe = null;
    newM.tab = "new";
    newM.pd = pdBlank();
    newM.back = false;
    newM.date = today();
    newM.dpick = false;
    newM.tm = "";
    newM.st = "";
    newM.et = "";
    newM.pmore = false;
    newM.pxo = false;
    newM.pk = null;
    newM.pkMsg = "";
    newM.pkBusy = false;
  }, nmActive2 = function(c) {
    const t0 = today();
    return nmCarry2(c).length > 0 || D.M.rows.some((m) => m["對象代號"] === c && (m["狀態"] === "進行中" || (m["狀態"] === "準備中" || !m["狀態"]) && (m["日期"] || "") >= t0 || ovd(m)));
  }, nmObjs2 = function() {
    return D.S.rows.filter((w) => w["對象代號"] && !isSelfP(w) && nmActive2(w["對象代號"])).slice().sort((a, b) => {
      const x = nmLast(a["對象代號"]), y = nmLast(b["對象代號"]);
      return x < y ? 1 : x > y ? -1 : 0;
    });
  }, nmPeople2 = function() {
    const act = new Set(nmObjs2().map((w) => w["名稱"])), s = [], add = (x) => {
      if (x && !act.has(x) && !s.includes(x)) s.push(x);
    };
    D.S.rows.forEach((w) => {
      if (!w["對象代號"] || isSelfP(w)) return;
      if (!nmActive2(w["對象代號"])) add(w["名稱"]);
      [...lines(w["預設參與人"]), ...lines(w["可選參與人"])].forEach(add);
    });
    newM.sel.forEach((x) => {
      if (!act.has(x) && !s.includes(x)) s.push(x);
    });
    return s;
  }, nmMatch2 = function() {
    const s = newM.sel;
    if (!s.length) return null;
    const nm = s.join("、"), k = nmKey(s);
    return D.S.rows.find((w) => w["對象代號"] && !isSelfP(w) && (w["名稱"] === nm || lines(w["預設參與人"]).length > 0 && nmKey(lines(w["預設參與人"])) === k)) || null;
  }, nmMem2 = function(c) {
    const w = D.S.rows.find((x) => x["對象代號"] === c);
    if (!w) return [];
    const p = lines(w["預設參與人"]);
    return p.length ? p : [w["名稱"] || c];
  }, nmWho2 = function() {
    return newM.who ? D.S.rows.find((w) => w["對象代號"] === newM.who) || null : nmMatch2();
  }, nmSug2 = function() {
    const s = newM.sel, cs = nmCodes();
    let b = (s.length > 1 ? s.map((x) => (x.match(/[A-Za-z0-9]/) || [""])[0]).join("") : ((s[0] || "").match(/[A-Za-z0-9]/g) || []).slice(0, 2).join("")).toUpperCase().slice(0, 6) || "P";
    let c = b, n = 2;
    while (cs.has(c)) c = b + n++;
    return c;
  }, nmBaseErr2 = function() {
    const w = nmWho2();
    if (!w && !newM.sel.length) return "先選跟誰";
    if (!w) {
      if (!newM.scope.length) return "先點能談哪些專案";
    }
    return "";
  }, nmCheck2 = function() {
    const e = nmBaseErr2();
    if (e) return e;
    if (newM.tab === "pre") return newM.pd.title.trim() ? "" : "先寫標題";
    if (newM.tab === "past") {
      if (!newM.back) return "點一場進去補記，或補開一場";
      if (!newM.date || newM.date > today()) return "日期不能是以後的日子";
      return "";
    }
    if (newM.date < today()) return "開新會議的日期不能是今天以前";
    return "";
  }, nmOrd2 = function() {
    const w = nmWho2(), code = w ? w["對象代號"] : "", car = code ? nmCarry2(code) : [];
    return car.concat(nmOthers2(code, car));
  }, nmPast2 = function(code) {
    const t0 = today();
    return D.M.rows.filter((m) => m["對象代號"] === code && D.A.rows.some((a) => a["會議 id"] === m["會議 id"]) && (["已結束", "已送出"].includes(m["狀態"] || "") && (m["日期"] || "") <= t0 || (m["狀態"] === "準備中" || !m["狀態"]) && (m["日期"] || "") < t0 && !ovd(m))).sort((a, b) => {
      const x = (a["日期"] || "") + " " + (a["結束時刻"] || ""), y = (b["日期"] || "") + " " + (b["結束時刻"] || "");
      return x < y ? 1 : x > y ? -1 : 0;
    });
  }, nmPastX2 = function(code) {
    const t0 = today();
    return D.M.rows.filter((m) => m["對象代號"] === code && !isSelfM(m) && !(m["狀態"] === "進行中" || (m["日期"] || "") >= t0 && !["已結束", "已送出", "取消"].includes(m["狀態"] || "")) && (m["狀態"] === "取消" || !D.A.rows.some((a) => a["會議 id"] === m["會議 id"]))).sort((a, b) => (a["日期"] || "") < (b["日期"] || "") ? 1 : (a["日期"] || "") > (b["日期"] || "") ? -1 : 0);
  }, mtgSub2 = function(m) {
    const its = D.A.rows.filter((a) => a["會議 id"] === m["會議 id"]).sort((a, b) => (+a["順序"] || 1e6) - (+b["順序"] || 1e6)).map(titleOf);
    return its.length ? its.slice(0, 3).join("、") + (its.length > 3 ? ` 等 ${its.length} 件` : ` ${its.length} 件`) : "還沒有議題";
  }, lastRow2 = function(tid) {
    let b = null;
    D.A.rows.forEach((a) => {
      if (a["議題 id"] !== tid) return;
      const m = mOf(a["會議 id"]);
      if (!m) return;
      const k = (m["日期"] || "") + " " + (m["結束時刻"] || "");
      if (!b || k >= b.k) b = { a, m, k };
    });
    return b;
  }, nmCarry2 = function(code) {
    const c = preDue2(code).concat(nmCarry02(code));
    return c.filter((x) => !nmQueued2(x)).concat(c.filter((x) => nmQueued2(x)));
  }, nmQueued2 = function(id) {
    const t0 = today();
    return D.A.rows.filter((a) => a["議題 id"] === id).map((a) => mOf(a["會議 id"])).filter((m) => m && (m["狀態"] === "準備中" || !m["狀態"]) && (m["日期"] || "") >= t0).sort((x, y) => (x["日期"] || "") < (y["日期"] || "") ? -1 : 1)[0] || null;
  }, preDue2 = function(code) {
    const ms = new Set(D.M.rows.filter((m) => m["對象代號"] === code).map((m) => m["會議 id"]));
    return D.T.rows.filter((t) => t["議題 id"] && String(t["預記給"] || "").trim() === code && t["狀態"] !== "已結" && !lines(t["已結對象"]).includes(code) && !D.A.rows.some((a) => a["議題 id"] === t["議題 id"] && ms.has(a["會議 id"])) && !talkedOut(t["議題 id"])).map((t) => t["議題 id"]);
  }, preOf2 = function(code) {
    return D.T.rows.filter((t) => t["議題 id"] && String(t["預記給"] || "").trim() === code && t["狀態"] !== "已結" && !D.A.rows.some((a) => a["議題 id"] === t["議題 id"])).map((t) => t["議題 id"]);
  }, preSeed2 = function(tid) {
    const t = topic(tid), o = {};
    lines(t["預記其他"]).forEach((l) => {
      const i = l.indexOf("：");
      if (i > 0) o[l.slice(0, i)] = l.slice(i + 1).trim();
    });
    return { "標籤": TAGS.includes(o["這件要我"]) ? o["這件要我"] : "", "一句話提問": "預記的議題", "講稿": t["預記說明"] || "", "注意事項": o["急不急"] || "", [PR]: String(o["要誰在場"] || "").split("、").map((x) => x.trim()).filter(Boolean).map((x) => "+" + x).join("\n") };
  }, pkBtn2 = function(id) {
    return isPre(id) && newM.pk !== id ? `${newM.tab === "pre" && newM.pe !== id ? `<button type="button" class="mini" data-pke="${esc(id)}">修改</button>` : ""}<button type="button" class="mini" data-pkx="${esc(id)}">撤掉</button>` : "";
  }, pkEdit2 = function(id) {
    const tp = topic(id), o = {};
    lines(tp["預記其他"]).forEach((l) => {
      const i = l.indexOf("：");
      if (i > 0) o[l.slice(0, i)] = l.slice(i + 1).trim();
    });
    newM.pe = id;
    newM.pk = null;
    newM.pd = { title: tp["標題"] || "", say: tp["預記說明"] || "", pj: tp["專案"] === "待補" ? "" : tp["專案"] || "", tag: TAGS.includes(o["這件要我"]) ? o["這件要我"] : "", who: String(o["要誰在場"] || "").split("、").map((x) => x.trim()).filter(Boolean), urg: o["急不急"] || "" };
    render2();
    window.scrollTo(0, 0);
  }, pkAsk2 = function(id) {
    if (!isPre(id) || newM.pk !== id) return "";
    const ti = topic(id)["標題"] || id, b = newM.pkBusy;
    return `<div class="note pkn">${newM.pkMsg ? esc(newM.pkMsg) : `確定撤掉「${esc(ti)}」？這件會改成已結，不再帶到任何一場會。`}<div class="row">${newM.pkMsg ? '<button type="button" class="mini" data-pkn>知道了</button>' : `<button type="button" class="mini go" data-pky="${esc(id)}"${b ? " disabled" : ""}>${b ? "查登記頁中…" : "確定撤掉"}</button><button type="button" class="mini" data-pkn${b ? " disabled" : ""}>不撤</button>`}</div></div>`;
  }, nmCarry02 = function(code) {
    const ms = D.M.rows.filter((m) => m["對象代號"] === code), last = {};
    D.A.rows.forEach((a) => {
      const m = ms.find((x) => x["會議 id"] === a["會議 id"]);
      if (!m) return;
      const k = a["議題 id"];
      if (!last[k] || (m["日期"] || "") >= (last[k].m["日期"] || "")) last[k] = { a, m };
    });
    return Object.values(last).filter(({ a }) => {
      const t = D.T.rows.find((x) => x["議題 id"] === a["議題 id"]);
      if (!t || t["狀態"] === "已結" || lines(t["已結對象"]).includes(code)) return false;
      if (isSelfT(a["議題 id"])) {
        const lr = lastRow2(a["議題 id"]);
        if (lr && leaveOf2(lr.a, lr.m) === "完成") return false;
      }
      return a["談到與否"] !== "有" || !hasConc(a) || a["結論狀態"] === "還要再談";
    }).sort((x, y) => x.m["日期"] < y.m["日期"] ? 1 : x.m["日期"] > y.m["日期"] ? -1 : 0).map((x) => x.a["議題 id"]);
  }, nmScope2 = function() {
    const w = nmWho2();
    return w ? lines(w["議題範圍"]) : newM.scope.slice();
  }, nmOthers2 = function(code, skip) {
    const sc = nmScope2();
    if (!nmWho2() && !sc.length) return [];
    return D.T.rows.filter((t) => t["議題 id"] && !isSelfT(t["議題 id"]) && t["狀態"] !== "已結" && !skip.includes(t["議題 id"]) && !(code && lines(t["已結對象"]).includes(code)) && inScope(t, sc) && !talkedOut(t["議題 id"])).map((t) => {
      const lr = lastRow2(t["議題 id"]);
      return { id: t["議題 id"], k: lr ? lr.m["日期"] || "" : t["建立日"] || "" };
    }).sort((a, b) => a.k < b.k ? 1 : a.k > b.k ? -1 : 0).map((x) => x.id);
  }, nmLive2 = function(tid) {
    return D.A.rows.filter((a) => a["議題 id"] === tid).map((a) => mOf(a["會議 id"])).find((m) => m && m["狀態"] === "進行中") || null;
  }, nmTopic2 = function(id, car) {
    const t = topic(id), ti = t["標題"] || id, on = newM.tp.includes(id), pv = newM.pv.includes(id), lr = lastRow2(id), lv = on ? nmLive2(id) : null, cc = view === "pick" ? mtg()["對象代號"] || "" : (nmWho2() || {})["對象代號"] || "", pf = preFor(id), qd = car ? nmQueued2(id) : null, sm = (pf ? pf === cc ? "預記・" : "預記給 " + (person(pf)["名稱"] || pf) + "・" : "") + (qd ? "已排進 " + md(qd["日期"]) + " 與 " + person(qd["對象代號"])["名稱"] + " 那場" : lr ? md(lr.m["日期"]) + " 與 " + person(lr.m["對象代號"])["名稱"] : isPre(id) ? md(t["建立日"] || "") + " 記下" : "還沒上過會");
    return `<div class="nmi"><div class="nmr${on ? " on" : ""}"><button type="button" class="nmk" data-ntp="${esc(id)}" aria-pressed="${on}" aria-label="帶進這場：${esc(ti)}" title="帶進這場"></button><button type="button" class="nmb" data-npv="${esc(id)}" aria-expanded="${pv}" title="${pv ? "收起預覽" : "看內容"}"><span class="t">${esc(ti)}<small>${esc(sm)}</small></span><svg class="pvc" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>${pv ? nmPrev2(id, lr) : ""}${lv ? `<p class="nmw">這件在 ${esc(md(lv["日期"]))} 與 ${esc(person(lv["對象代號"])["名稱"])} 那場還沒結束（${paused2(lv) ? "暫停中" : "進行中"}）<button type="button" class="mini" data-gomtg="${esc(lv["會議 id"])}">去那場收掉</button></p>` : ""}</div>`;
  }, nmPrev2 = function(id, lr) {
    if (!lr && isPre(id)) {
      const t = topic(id), s = lines(t["預記說明"]).slice(0, 3), o = lines(t["預記其他"]);
      return `<div class="nmp">${s.length || o.length ? s.map((x) => `<p>${esc(x)}</p>`).join("") + (o.length ? `<span class="l">預記時點的</span>${o.map((x) => `<p>${esc(x)}</p>`).join("")}` : "") : '<p class="pq">還沒有內容</p>'}${pkBtn2(id) ? `<div class="pkr">${pkBtn2(id)}</div>` : ""}${pkAsk2(id)}</div>`;
    }
    const a = lr ? lr.a : {}, q2 = String(a["一句話提問"] || "").trim(), h = histOf2(id), hs = h.slice(-3), say = lines(a["講稿"]).slice(0, 3);
    const parts = [q2 ? `<p class="pq">${esc(q2)}</p>` : "", h.length ? `<div><span class="l">之前談過</span>${h.length > 3 ? `<div class="hrow">更早 ${h.length - 3} 場</div>` : ""}${hs.map((x) => `<div class="hrow">${esc(x)}</div>`).join("")}</div>` : "", say.length ? `<div><span class="l">講稿（${esc(md(lr.m["日期"]))} 那場）</span>${say.map((x) => `<p>${esc(x)}</p>`).join("")}</div>` : ""].filter(Boolean);
    return `<div class="nmp">${parts.join("") || '<p class="pq">還沒有內容</p>'}</div>`;
  }, nmTime2 = function(k, lab) {
    const v = newM[k];
    return IS_PHONE ? `<span class="nxo"><button type="button" class="chip" data-nfo="${k}" aria-pressed="${!!v}">${esc(v ? lab + " " + v : lab + "…")}</button><input type="time" data-nf="${k}" value="${esc(v)}" tabindex="-1" aria-hidden="true"></span>` : `<label class="nmtl">${esc(lab)}<input type="time" data-nf="${k}" value="${esc(v)}"></label>`;
  }, nmWhen2 = function(w, code, dupBox) {
    const t0 = today(), d = newM.date < t0 ? t0 : newM.date, days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(t0, i)), old = !days.includes(d), dl = (x) => x === t0 ? "今天 " + md(x) : x === days[1] ? "明天 " + md(x) : md(x) + wdOf(x);
    const dup = w ? D.M.rows.find((m) => m["對象代號"] === code && m["日期"] === d && (m["狀態"] === "準備中" || m["狀態"] === "進行中")) : null;
    const cal = hasM(PT) ? `<div class="nxt">${nmTime2("tm", "幾點")}<button type="button" class="mini${newM.tm ? "" : " hidden"}" data-ntmclr>清除</button><span class="l">可不填</span></div>` : "";
    return `<div class="zone"><span class="zl">哪天</span><div class="chips">${days.map((x) => `<button type="button" class="chip" data-nday="${x}" aria-pressed="${d === x && !newM.dpick}">${esc(dl(x))}</button>`).join("")}<button type="button" class="chip" data-nday="pick" aria-pressed="${newM.dpick || old}">${old && !newM.dpick ? esc(md(d) + wdOf(d)) : "更晚…"}</button></div>${newM.dpick ? calHtml2(d, t0, "", "") : ""}${dupBox(dup, md(d) + " ")}${cal}</div>`;
  }, nmForm2 = function() {
    const w = nmWho2(), t0 = today(), d = newM.date, neo = !w && newM.sel.length, code = w ? w["對象代號"] : "";
    const objs = nmObjs2(), base = newM.who ? D.S.rows.find((x) => x["對象代號"] === newM.who) : newM.sel.length ? objs.find((o) => nmMem2(o["對象代號"]).every((x) => newM.sel.includes(x))) : null, pool = `<div class="chips">${nmPeople2().map((x) => `<button type="button" class="chip" data-nppl="${esc(x)}" aria-pressed="${newM.sel.includes(x)}">${esc(x)}</button>`).join("")}</div>
 <div class="nma"><input type="text" data-nf="name" value="${esc(newM.nm)}" placeholder="新名字" autocomplete="off"><button type="button" class="mini" data-nadd>加入</button></div>`;
    const people = !objs.length ? pool : newM.who && !newM.ppl ? `<button type="button" class="logm" data-nppo>再加人一起談 ›</button>` : `<p class="addsep">${base ? `加上誰？會和 ${esc(base["名稱"] || base["對象代號"])} 建成新的組合` : "或挑幾個人，設定頁沒有的組合會建成新對象"}</p>${pool}`;
    const who = `<div class="zone"><span class="zl">跟誰</span>${objs.length ? `<div class="chips">${objs.map((o) => `<button type="button" class="chip" data-nwho="${esc(o["對象代號"])}" aria-pressed="${newM.who === o["對象代號"] || newM.sel.length > 0 && nmMem2(o["對象代號"]).every((x) => newM.sel.includes(x))}">${esc(o["名稱"] || o["對象代號"])}</button>`).join("")}</div>` : ""}
 ${people}
 ${!newM.who && w ? `<p class="nmh">就是設定頁的「${esc(w["名稱"] || code)}」，不另建</p>` : ""}
 ${neo ? `<div class="nmc"><p class="nmh">新對象「${esc(newM.sel.join("、"))}」，${newM.sel.length > 1 ? "這幾位" : "他"}算全程在場</p><div class="nmsc"><span class="nmh">能談哪些專案（點了才列出其他開放中的議題）</span><div class="chips">${Object.keys(PROJ_ID).map((p) => `<button type="button" class="chip" data-nsc="${esc(p)}" aria-pressed="${newM.scope.includes(p)}">${esc(p)}</button>`).join("")}</div></div></div>` : ""}</div>`;
    if (!w && !neo) return who + '<p class="nmh">選了跟誰，才會列出能帶的議題</p>';
    const past = newM.tab === "past", pre = newM.tab === "pre", tab = `<div class="nmtab"><button type="button" class="chip" data-ntab="new" aria-pressed="${!past && !pre}">開新會議</button><button type="button" class="chip" data-ntab="past" aria-pressed="${past}">補寫紀錄</button><button type="button" class="chip" data-ntab="pre" aria-pressed="${pre}">預記議題</button></div>`;
    if (pre) return who + `<div class="zone">${tab}</div>` + preForm2(w, code);
    const car = code ? nmCarry2(code) : [], oth = nmOthers2(code, car), fo = newM.fold != null ? newM.fold : !car.length, none = neo && !newM.scope.length ? "點了上面「能談哪些專案」，才會列出其他開放中的議題" : "";
    const dupBox = (m, lab) => m ? `<div class="note">${esc(lab)}已有一場與 ${esc(w["名稱"] || code)}（${esc(paused2(m) ? "暫停中" : stLabel(m["狀態"]))}），要開那場嗎？<div class="row"><button class="mini go" type="button" data-gomtg="${esc(m["會議 id"])}">開那場</button></div></div>` : "";
    if (!past) {
      return who + `<div class="zone">${tab}</div>${nmWhen2(w, code, dupBox)}<div class="zone"><span class="zl">要帶的議題（開了之後還能再加）</span>${nmLists2(car, oth, fo, none)}</div>`;
    }
    const ms = w ? nmPast2(code) : [], sh = newM.pmore ? ms : ms.slice(0, 5);
    const prow = (m) => {
      const np = m["狀態"] === "準備中" || !m["狀態"];
      return `<li><button type="button" data-mtg="${esc(m["會議 id"])}" class="mr"><span class="tag no">${np ? "沒開始" : "已結束"}</span><span class="t"><span>${esc(md(m["日期"]) + wdOf(m["日期"]))}</span><small>${esc(pastSub2(m))}</small></span></button></li>`;
    };
    const px = w ? nmPastX2(code) : [], pxl = px.length ? `<button type="button" class="logm" data-npx aria-expanded="${newM.pxo}">另有 ${px.length} 場取消或沒有議題的會 ${newM.pxo ? "⌃" : "›"}</button>${newM.pxo ? `<ul class="rsl up nmpl">${px.map((m) => `<li><button type="button" data-mtg="${esc(m["會議 id"])}" class="mr"><span class="tag no">${esc(m["狀態"] === "取消" ? "取消" : "沒議題")}</span><span class="t"><span>${esc(md(m["日期"]) + wdOf(m["日期"]))}</span><small>${esc(mtgSub2(m))}</small></span></button></li>`).join("")}</ul>` : ""}` : "";
    let h = who + `<div class="zone">${tab}${ms.length ? `<ul class="rsl up nmpl">${sh.map(prow).join("")}</ul>${ms.length > 5 ? `<button type="button" class="logm" data-npm>${newM.pmore ? "收起更早的" : `更早 ${ms.length - 5} 場 ›`}</button>` : ""}` : `<p class="nmh">${w ? "這位還沒開過會" : "這組人還沒開過會"}</p>`}${pxl}</div>`;
    h += `<div class="zone nmbk"><button type="button" class="logm" data-nback aria-expanded="${newM.back}">${newM.back ? "收起補開（改回今天、清掉時間）" : "找不到那場？補開一場 ›"}</button>`;
    if (newM.back) {
      const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(t0, -i)), old = !days.includes(d), dup2 = w ? D.M.rows.find((m) => m["對象代號"] === code && m["日期"] === d && m["狀態"] !== "取消") : null;
      const dl = (x) => x === t0 ? "今天 " + md(x) : x === days[1] ? "昨天 " + md(x) : md(x) + wdOf(x);
      h += `<div class="zone"><span class="zl">哪天</span><div class="chips">${days.map((x) => `<button type="button" class="chip" data-nday="${x}" aria-pressed="${d === x && !newM.dpick}">${esc(dl(x))}</button>`).join("")}<button type="button" class="chip" data-nday="pick" aria-pressed="${newM.dpick || old}">${old && !newM.dpick ? esc(md(d) + wdOf(d)) : "更早…"}</button></div>${newM.dpick ? calHtml2(d, "2000-01-01", "", t0) : ""}
 <div class="nxt"><span class="l">當時幾點到幾點（可不填）</span>${nmTime2("st", "開始")}${nmTime2("et", "結束")}<button type="button" class="mini${newM.st || newM.et ? "" : " hidden"}" data-nfclr>清除</button></div>${dupBox(dup2, md(d) + " ")}</div>
 <div class="zone"><span class="zl">要帶的議題（可不勾，進去再加）</span>${nmLists2(car, oth, fo, none)}</div>`;
    }
    return h + "</div>";
  }, preForm2 = function(w, code) {
    const p = newM.pd, sc = nmScope2().filter((k) => PROJ_ID[k]), ps0 = sc.length ? sc : Object.keys(PROJ_ID), ps = p.pj && !ps0.includes(p.pj) ? ps0.concat(p.pj) : ps0, pool0 = w ? lines(w["可選參與人"]).filter((x) => !lines(w["預設參與人"]).includes(x)) : [], pool = pool0.concat(p.who.filter((x) => !pool0.includes(x))), have = code ? preOf2(code) : [], nm = w ? w["名稱"] || code : newM.sel.join("、");
    return `${newM.pe ? `<p class="nmh">正在改預記的「${esc(topic(newM.pe)["標題"] || "")}」，改好按頁首「存下修改」。<button type="button" class="mini" data-pkex>不改了</button></p>` : ""}<div class="zone qr qf"><span class="zl">標題<span class="lg">（必填）</span></span><input type="text" data-nf="ptitle" value="${esc(p.title)}" placeholder="必填，幾個字就好" autocomplete="off"></div>
 <div class="zone qr qf"><span class="zl">說明</span><textarea data-nf="psay" placeholder="背景、要問什麼、要講的話；帶進會議時放在「講稿」裡">${esc(p.say)}</textarea></div>
 <p class="addsep">以下可以先空著</p>
 <div class="zone qr"><span class="zl">專案</span><div class="chips">${ps.map((c) => `<button type="button" class="chip" data-npj="${esc(c)}" aria-pressed="${c === p.pj}">${esc(c)}</button>`).join("")}</div></div>
 <div class="zone qr"><span class="zl">這件要我</span><div class="chips">${TAGS.map((x) => `<button type="button" class="chip" data-ntag="${esc(x)}" aria-pressed="${p.tag === x}">${esc(x)}</button>`).join("")}</div></div>
 ${pool.length ? `<div class="zone qk qr"><span class="zl">要誰在場</span><div class="chips">${pool.map((x) => `<button type="button" class="chip" data-nwh="${esc(x)}" aria-pressed="${p.who.includes(x)}">${esc(x)}</button>`).join("")}</div></div>` : ""}
 <div class="zone qk qr"><span class="zl">急不急</span><div class="chips">${["今天要定", "這週內", "不急"].map((x) => `<button type="button" class="chip" data-nurg="${x}" aria-pressed="${p.urg === x}">${x}</button>`).join("")}</div></div>
 ${have.length ? `<div class="zone"><span class="zl">已預記給 ${esc(nm)} 的 ${have.length} 件</span><ul class="rwl">${have.map((id) => `<li><div class="rwr"><span class="t">${esc(topic(id)["標題"] || id)}</span>${pkBtn2(id)}</div>${pkAsk2(id)}</li>`).join("")}</ul></div>` : ""}`;
  }, prSave2 = function(w, code) {
    const p = newM.pd, ti = p.title.trim();
    if (!ti) return;
    if (!D.T.head.includes("預記給")) {
      relNote = "試算表議題頁沒有「預記給」欄，沒記下";
      renderNotes2();
      return;
    }
    const oth = [p.tag ? "這件要我：" + p.tag : "", p.who.length ? "要誰在場：" + p.who.join("、") : "", p.urg ? "急不急：" + p.urg : ""].filter(Boolean).join("\n");
    if (newM.pe) {
      const tp = D.T.rows.find((x) => x["議題 id"] === newM.pe);
      if (!tp || !isPre(newM.pe) || String(tp["預記給"] || "").trim() !== code) {
        newM.pe = null;
        relNote = "這件已不是預記給這位的議題，沒改";
        render2();
        return;
      }
      const keep = lines(tp["預記其他"]).filter((l) => !/^(這件要我|要誰在場|急不急)：/.test(l));
      setCell2("T", tp, "標題", ti);
      setCell2("T", tp, "專案", p.pj || "待補");
      setCell2("T", tp, "預記說明", p.say.trim());
      setCell2("T", tp, "預記其他", [oth].concat(keep).filter(Boolean).join("\n"));
      newM.pe = null;
      newM.pd = pdBlank();
      newM.pd.pj = lines(w["議題範圍"]).filter((k) => PROJ_ID[k])[0] || "";
      relNote = "已改預記：" + ti;
      render2();
      window.scrollTo(0, 0);
      return;
    }
    addRow2("T", { "議題 id": "x" + Date.now(), "標題": ti, "專案": p.pj || "待補", "任務名稱": "待補", "任務文件連結": "待補", "狀態": "開放", "建立日": today(), "預記給": code, "預記說明": p.say.trim(), "預記其他": oth });
    newM.who = code;
    newM.sel = [];
    newM.ppl = false;
    newM.pd = pdBlank();
    newM.pd.pj = lines(w["議題範圍"]).filter((k) => PROJ_ID[k])[0] || "";
    newM.tab = "pre";
    relNote = "已預記給 " + (w["名稱"] || code) + "：" + ti;
    render2();
    window.scrollTo(0, 0);
  }, nmLists2 = function(car, oth, fo, none) {
    return `${car.length ? `<p class="nmh">之前沒談完、該帶到這場的</p><div class="nml">${car.map((x) => nmTopic2(x, 1)).join("")}</div>` : ""}
 ${oth.length ? `<button type="button" class="logm" data-nfold>${fo ? "收起其他開放中的議題" : `其他開放中的議題 ${oth.length} 件 ›`}</button>${fo ? `${nmScope2().length ? `<p class="nmh">只列能談的專案：${esc(nmScope2().join("、"))}（專案待補的也列）</p>` : ""}<div class="nml">${oth.map((x) => nmTopic2(x, 0)).join("")}</div>` : ""}` : ""}
 ${!car.length && !oth.length ? `<p class="nmh">${esc(none || "沒有開放中的議題")}</p>` : ""}`;
  }, homeHtml2 = function() {
    const t0 = today(), tm = addDays(t0, 1), show = nmErr();
    const upc = (m) => m["狀態"] === "進行中" || m["日期"] >= t0 && !["已結束", "已送出", "取消"].includes(m["狀態"] || "") || ovd(m);
    const sub = (m) => {
      const its = D.A.rows.filter((a) => a["會議 id"] === m["會議 id"] && !carriedTo2(a, m)).sort((a, b) => (+a["順序"] || 1e6) - (+b["順序"] || 1e6)).map(titleOf);
      return its.length ? its.slice(0, 3).join("、") + (its.length > 3 ? ` 等 ${its.length} 件` : ` ${its.length} 件`) : "還沒有議題";
    };
    const dh = (d) => (d === t0 ? "今天・" : d === tm ? "明天・" : "") + md(d) + wdOf(d);
    const row3 = (m) => {
      const od = ovd(m), st = od ? "逾期" : paused2(m) ? "暫停" : stLabel(m["狀態"]), id = m["會議 id"], b = `<button type="button" data-mtg="${esc(id)}" class="mr"><span class="tag ${st === "進行中" ? "talked" : st === "準備中" ? "" : "no"}">${esc(st || "—")}</span><span class="t"><span>${od ? "原定 " + esc(md(m["日期"]) + wdOf(m["日期"])) + " " : ptOf(m) ? esc(ptOf(m)) + " " : ""}與 ${esc(person(m["對象代號"])["名稱"])}</span><small>${esc(sub(m))}</small></span></button>`;
      if (!((m["狀態"] === "準備中" || !m["狀態"]) && !hasAg(m))) return `<li>${b}</li>`;
      return `<li><div class="hcxr">${b}<button type="button" class="hx" data-hcx="${esc(id)}">取消</button></div>${homeCx === id ? `<div class="hcxq">確定取消這場？<div class="row"><button type="button" class="go" data-hcxy="${esc(id)}">確定取消</button><button type="button" data-hcxn>不取消</button></div></div>` : ""}</li>`;
    };
    const grp = (ms, cls, od) => {
      if (od) return ms.length ? `<p class="dgh">逾期</p><ul class="rsl ${cls}">${ms.map(row3).join("")}</ul>` : "";
      const by = [];
      ms.forEach((m) => {
        const g = by.find((x) => x.d === m["日期"]);
        g ? g.ms.push(m) : by.push({ d: m["日期"], ms: [m] });
      });
      return by.map((g) => `<p class="dgh">${esc(dh(g.d))}</p><ul class="rsl ${cls}">${g.ms.map(row3).join("")}</ul>`).join("");
    };
    const MR = D.M.rows.filter((m) => !isSelfM(m)), up = MR.filter(upc).sort((a, b) => -byDate(a, b) || ((ptOf(a) || "99") < (ptOf(b) || "99") ? -1 : (ptOf(a) || "99") > (ptOf(b) || "99") ? 1 : 0)), hasAg = (m) => D.A.rows.some((a) => a["會議 id"] === m["會議 id"]);
    return `<div class="dsc sw home addf nmf nobar">${homeSum2(up)}${selfHome2()}
 ${up.length ? `<p class="swh l1">接下來要開的會</p>${grp(up.filter(ovd), "up", 1)}${grp(up.filter((m) => !ovd(m)), "up")}<div class="hmh"></div>` : ""}${nmForm2()}
 <p class="nmh nmerr hmerr">${esc(show)}</p>
 </div>`;
  }, homeHdr2 = function() {
    const err = nmCheck2(), nb = !(newM.tab === "past" && !newM.back && !nmBaseErr2()), pk = !!(newM.who || newM.sel.length);
    return `${selfW() && !pk ? '<button type="button" class="hb" data-self>個人記事</button>' : ""}${nb ? `<button type="button" class="hb pri" data-ngo${err ? " disabled" : ""}>${newM.tab === "past" ? "開始補記" : newM.tab === "pre" ? newM.pe ? "存下修改" : "記下這件" : "建立會議"}</button>` : ""}`;
  }, homeSum2 = function(up) {
    const ids = new Set(up.map((m) => m["會議 id"])), w = selfW(), s = /* @__PURE__ */ new Set();
    D.S.rows.forEach((r) => {
      const c = r["對象代號"];
      if (!c || r === w) return;
      nmCarry2(c).forEach((id) => {
        if (!D.A.rows.some((a) => a["議題 id"] === id && ids.has(a["會議 id"]))) s.add(id);
      });
    });
    const n = s.size, o = up.filter(ovd).length, t = !up.length && !n ? "沒有要開的會，也沒有該帶的議題" : `${up.length ? `接下來 ${up.length} 場會${o ? `（逾期 ${o}）` : ""}` : "沒有要開的會"}・${n ? `${n} 件議題該帶` : "沒有該帶的議題"}`;
    return `<p class="hsum">${esc(t)}</p>`;
  }, selfHome2 = function() {
    const w = selfW();
    if (!w) return "";
    const pd = selfPend2(), n = selfOpen2(w), on = !!swMore.rw;
    if (!pd.length && !n) return "";
    const lab = "個人記事：" + [n ? `${n} 件沒寫完` : "", pd.length ? `${pd.length} 件還沒回寫` : ""].filter(Boolean).join("・");
    return `<div class="selfw">${!pd.length ? `<p class="selfn">${esc(lab)}</p>` : `<button type="button" class="logm" data-selfrw aria-expanded="${on}">${esc(lab)} ${on ? "⌃" : "›"}</button>${on ? `<ul class="rwl">${pd.map((t) => `<li><div class="rwr"><span class="t">${esc(t["標題"] || t["議題 id"])}<small>${esc((docOf(t) || {}).name ? "回到 " + docOf(t).name : "還沒選文件")}</small></span><button type="button" class="mini go" data-rw="${esc(t["議題 id"])}">回寫 ↗</button></div>${prepNoteHtml2(t["議題 id"])}</li>`).join("")}</ul>` : ""}`}</div>`;
  }, selfClose2 = function(m) {
    const rows = D.A.rows.filter((a) => a["會議 id"] === m["會議 id"]), un = rows.filter((a) => {
      const lv = leaveOf2(a, m);
      return lv === void 0 || lv === null;
    });
    const used = m["狀態"] === "進行中" || rows.some((a) => leaveOf2(a, m) != null) || un.some((a) => hasConc(a) || a["談到與否"] === "有");
    if (!used) {
      setCell2("M", m, "狀態", "取消");
      logTo2(m, "取消這場會");
      return;
    }
    const L = lines(m["會議紀錄"]).map((l) => l.match(LRE)).filter((x) => x && !x[1]), endT = L.length ? L[L.length - 1][2] : "";
    un.forEach((a) => {
      const ti = titleOf(a);
      if (hasConc(a) || a["談到與否"] === "有") {
        if (a["談到與否"] !== "有") setCell2("A", a, "談到與否", "有");
        setCell2("A", a, "結論狀態", "還要再談");
        logTo2(m, `離開${TTa(a)}：待續`);
      } else {
        setCell2("A", a, "談到與否", "沒");
        if (a["結論狀態"]) setCell2("A", a, "結論狀態", "");
        logTo2(m, `離開${TTa(a)}：延後`);
      }
    });
    if (!String(m["結束時刻"] || "").trim() && endT) setCell2("M", m, "結束時刻", endT);
    setCell2("M", m, "狀態", "已結束");
    logTo2(m, "會議結束");
  }, selfMvOk2 = function(a, m) {
    return !!a && !!m && isSelfM(m) && m["日期"] === today() && !ro() && !locked(a) && !wrote(D.T.rows.find((t) => t["議題 id"] === a["議題 id"]) || {});
  }, selfMove2 = function(id) {
    const a = agOf(id), m = mtg();
    if (!selfMvOk2(a, m)) return;
    const h = selfHist2(id), x = h[h.length - 1];
    if (!x) return;
    const old = String(x.r["原話與結論"] || ""), cur2 = String(a["原話與結論"] || "");
    startIfNeeded2();
    const qn = qaParse2(a, cur2), qo = qaParse2(x.r, old);
    let nv = cur2.trim() ? old.replace(/\s+$/, "") + "\n\n" + cur2 : old;
    if (qn && qn.ok && (!qo || qo.ok)) {
      const pre = [qo ? qo.pre : old.trim()], ans = qn.qs.map(() => "");
      if (qo) qo.qs.forEach((q2, j) => {
        const t = qo.ans[j];
        if (!t) return;
        const i = qn.qs.indexOf(q2);
        if (i >= 0) ans[i] = t;
        else pre.push("（原題：" + q2 + "）\n" + t);
      });
      pre.push(qn.pre);
      nv = qaJoin2(qn.qs, pre.filter((z) => String(z || "").trim()).join("\n\n"), ans.map((t, i) => [t, qn.ans[i]].filter((z) => String(z || "").trim()).join("\n\n")));
    }
    setCell2("A", a, "原話與結論", nv);
    if (a["談到與否"] !== "有") setCell2("A", a, "談到與否", "有");
    setCell2("A", x.r, "原話與結論", "");
    logLine2(`搬到今天${TTa(a)}：${x.d} 寫的`);
    schedule2(0);
    render2();
  }, selfGo2 = function() {
    const w = selfW();
    if (!w) return;
    const code = w["對象代號"], t0 = today();
    D.M.rows.filter((m2) => m2["對象代號"] === code && (m2["日期"] || "") < t0 && ["準備中", "進行中", ""].includes(m2["狀態"] || "")).forEach(selfClose2);
    let m = D.M.rows.find((x) => x["對象代號"] === code && x["日期"] === t0 && x["狀態"] !== "取消");
    if (!m) {
      const re = new RegExp("^" + code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "-(\\d{3})$");
      let n = 0;
      D.M.rows.forEach((x) => {
        const y = String(x["會議 id"] || "").match(re);
        if (y) n = Math.max(n, +y[1]);
      });
      const id = code + "-" + String(n + 1).padStart(3, "0");
      addRow2("M", { "會議 id": id, "日期": t0, "對象代號": code, "狀態": "準備中", "會議紀錄": hm() + " 新增這場" });
      m = find("M", id);
    }
    openMtg2(m["會議 id"]);
    const have = ag().map((a) => a["議題 id"]);
    let max = Math.max(0, ...ag().map((a) => +a["順序"] || 0));
    nmCarry2(code).filter((x) => !have.includes(x)).forEach((tid) => {
      const lr = lastRow2(tid), a = lr ? lr.a : {}, t = topic(tid);
      addRow2("A", { "會議 id": mid, "議題 id": tid, "當時步驟": t["步驟"] || "", "順序": String(++max), "一句話提問": a["一句話提問"] || "", "講稿": a["講稿"] || "", "注意事項": a["注意事項"] || "", "連結": a["連結"] || "", "選項組": a["選項組"] || "", "談到與否": "未標" });
      logLine2(`帶進議題${TT(t["標題"] || tid, tid)}`);
    });
    render2();
    window.scrollTo(0, 0);
  }, rwSrc2 = function(s) {
    if (!s) return [];
    if (!s.ev) return ["來源：" + s.name];
    return ["來源：" + s.name + "（事件 " + s.ev + (s.cal ? "｜日曆 " + s.cal : "") + "）。先照第六節（九）第 2 條查來源任務還在不在等；還在等就改補登記，不回寫。"];
  }, rwText2 = function(id) {
    const t = topic(id), d = docOf(t), ti = t["標題"] || id, s = srcOf2(t);
    return [
      "建議模型：Opus/中",
      "指定對話名稱：回寫｜" + ti,
      "上游：會議筆記｜自己寫｜回報到：無",
      "要做的一件事：把自己寫的「" + ti + "」（議題 " + id + "）整理後寫進" + (d ? "「" + d.name + "」" + (d.url ? " " + d.url : "") : " Drive 文件；寫進哪份還沒定，先問我") + "。",
      ...rwSrc2(s),
      SAME,
      "開頭只讀：試算表「會議筆記｜資料」（ID " + SID + "）這件的議題列與各場議程列" + (d ? "；「" + d.name + "」" : "") + "。做法照「會議筆記 規格」（ID " + SPEC_ID + "）第六節（九）。其他文件要讀之前先說為什麼。",
      "寫入前先列出等我確認；只做這件事；目標或標準不清楚先問；做完結案。"
    ].join("\n");
  }, rwGo2 = function(id) {
    prepNote = null;
    const d = docOf(topic(id)), p = d && PROJ_ID[d.proj] ? d.proj : "";
    if (p) {
      rwOpen2(id, p);
      return;
    }
    prepPick = prepPick === id ? null : id;
    render2();
  }, rwOpen2 = function(id, p) {
    prepPick = null;
    chatOpen2(id, rwText2(id), p);
  }, nmFoot2 = function() {
    const e = nmCheck2(), b = document.querySelector("#hlb [data-ngo]"), p = $("det").querySelector(".nmerr");
    if (b) b.disabled = !!e;
    if (p) p.textContent = nmErr();
  }, nmInput2 = function(el) {
    const k = el.dataset.nf;
    if (k === "name") {
      newM.nm = el.value;
      return;
    }
    if (k === "ptitle") {
      newM.pd.title = el.value;
      nmFoot2();
      return;
    }
    if (k === "psay") {
      newM.pd.say = el.value;
      return;
    }
    if (k === "st" || k === "et" || k === "tm") {
      newM[k] = el.value;
      nmClr2();
    }
  }, nmClr2 = function() {
    const d = $("det");
    if (!d || !newM) return;
    const a = d.querySelector("[data-ntmclr]"), b = d.querySelector("[data-nfclr]");
    if (a) a.classList.toggle("hidden", !newM.tm);
    if (b) b.classList.toggle("hidden", !(newM.st || newM.et));
  }, nmClick2 = function(t) {
    if (view !== "home" && view !== "pick" || !newM) return false;
    if (view === "pick" && t.closest("[data-pgo]")) {
      pickGo2();
      return true;
    }
    const mb = t.closest("[data-mtg]");
    if (mb) {
      openMtg2(mb.dataset.mtg);
      render2();
      window.scrollTo(0, 0);
      return true;
    }
    const hx = t.closest("[data-hcx]");
    if (hx) {
      homeCx = homeCx === hx.dataset.hcx ? null : hx.dataset.hcx;
      render2();
      return true;
    }
    if (t.closest("[data-hcxn]")) {
      homeCx = null;
      render2();
      return true;
    }
    const hy = t.closest("[data-hcxy]");
    if (hy) {
      const m = mOf(hy.dataset.hcxy);
      homeCx = null;
      if (m && (m["狀態"] === "準備中" || !m["狀態"]) && !D.A.rows.some((a) => a["會議 id"] === m["會議 id"])) {
        setCell2("M", m, "狀態", "取消");
        logTo2(m, "取消這場會");
      }
      render2();
      return true;
    }
    const pke = t.closest("[data-pke]");
    if (pke) {
      pkEdit2(pke.dataset.pke);
      return true;
    }
    if (t.closest("[data-pkex]")) {
      newM.pe = null;
      newM.pd = pdBlank();
      render2();
      return true;
    }
    const pkx = t.closest("[data-pkx]");
    if (pkx) {
      newM.pk = pkx.dataset.pkx;
      newM.pkMsg = "";
      render2();
      return true;
    }
    const pky = t.closest("[data-pky]");
    if (pky) {
      pkGo(pky.dataset.pky);
      return true;
    }
    if (t.closest("[data-pkn]")) {
      if (!newM.pkBusy) {
        newM.pk = null;
        newM.pkMsg = "";
        render2();
      }
      return true;
    }
    const tb2 = t.closest("[data-ntab]");
    if (tb2) {
      const v = tb2.dataset.ntab;
      if (v !== newM.tab) {
        nmTabReset2();
        newM.tab = v;
        if (v === "pre") newM.pd.pj = nmScope2().filter((k) => PROJ_ID[k])[0] || "";
      }
      render2();
      return true;
    }
    if (t.closest("[data-nppo]")) {
      newM.ppl = true;
      render2();
      return true;
    }
    if (t.closest("[data-npm]")) {
      newM.pmore = !newM.pmore;
      render2();
      return true;
    }
    if (t.closest("[data-npx]")) {
      newM.pxo = !newM.pxo;
      render2();
      return true;
    }
    if (t.closest("[data-nempty]")) {
      nmGo2("empty");
      return true;
    }
    const wb = t.closest("[data-nwho]");
    if (wb) {
      const c = wb.dataset.nwho;
      if (newM.sel.length) {
        const ns = nmMem2(c), on = ns.every((x) => newM.sel.includes(x));
        newM.sel = on ? newM.sel.filter((x) => !ns.includes(x)) : newM.sel.concat(ns.filter((x) => !newM.sel.includes(x)));
        nmTabReset2();
        render2();
        return true;
      }
      newM.who = newM.who === c ? "" : c;
      newM.sel = [];
      newM.ppl = false;
      nmTabReset2();
      render2();
      return true;
    }
    const pb = t.closest("[data-nppl]");
    if (pb) {
      const x = pb.dataset.nppl;
      if (newM.who) {
        newM.sel = nmMem2(newM.who);
      }
      newM.who = "";
      nmTabReset2();
      newM.sel = newM.sel.includes(x) ? newM.sel.filter((y) => y !== x) : newM.sel.concat(x);
      render2();
      return true;
    }
    if (t.closest("[data-nadd]")) {
      const x = String(newM.nm || "").trim().replace(/\s+/g, " ");
      if (!x) {
        const i = $("det").querySelector('[data-nf="name"]');
        if (i) i.focus();
        return true;
      }
      newM.nm = "";
      newM.who = "";
      nmTabReset2();
      if (!newM.sel.includes(x)) newM.sel = newM.sel.concat(x);
      render2();
      return true;
    }
    if (t.closest("[data-nback]")) {
      newM.back = !newM.back;
      if (!newM.back) {
        newM.date = today();
        newM.dpick = false;
        newM.st = "";
        newM.et = "";
      }
      render2();
      return true;
    }
    const db = t.closest("[data-nday]");
    if (db) {
      const v = db.dataset.nday;
      if (v === "pick") {
        newM.dpick = !newM.dpick;
        calM = "";
      } else {
        newM.date = v;
        newM.dpick = false;
      }
      render2();
      return true;
    }
    if (t.closest("[data-ntmclr]")) {
      newM.tm = "";
      render2();
      return true;
    }
    const cd = t.closest("[data-ndd]");
    if (cd) {
      newM.date = cd.dataset.ndd;
      newM.dpick = false;
      render2();
      return true;
    }
    const cm = t.closest("[data-ndm]");
    if (cm) {
      let y = +calM.slice(0, 4), mo = +calM.slice(5, 7) + +cm.dataset.ndm;
      if (mo < 1) {
        mo = 12;
        y--;
      }
      if (mo > 12) {
        mo = 1;
        y++;
      }
      calM = y + "-" + String(mo).padStart(2, "0");
      render2();
      return true;
    }
    const ob = t.closest("[data-nfo]");
    if (ob) {
      const i = ob.parentNode.querySelector("[data-nf]");
      try {
        i.showPicker();
      } catch (_) {
        try {
          i.focus();
          i.click();
        } catch (__) {
        }
      }
      return true;
    }
    if (t.closest("[data-nfclr]")) {
      newM.st = "";
      newM.et = "";
      render2();
      return true;
    }
    const pb2 = t.closest("[data-npv]");
    if (pb2) {
      const id = pb2.dataset.npv;
      newM.pv = newM.pv.includes(id) ? newM.pv.filter((x) => x !== id) : newM.pv.concat(id);
      render2();
      return true;
    }
    const sc = t.closest("[data-nsc]");
    if (sc) {
      const p = sc.dataset.nsc;
      newM.scope = newM.scope.includes(p) ? newM.scope.filter((x) => x !== p) : newM.scope.concat(p);
      render2();
      return true;
    }
    const tb = t.closest("[data-ntp]");
    if (tb) {
      const id = tb.dataset.ntp;
      newM.tp = newM.tp.includes(id) ? newM.tp.filter((x) => x !== id) : newM.tp.concat(id);
      render2();
      return true;
    }
    if (t.closest("[data-nfold]")) {
      const w = nmWho2(), car = w ? nmCarry2(w["對象代號"]) : [];
      newM.fold = !(newM.fold != null ? newM.fold : !car.length);
      render2();
      return true;
    }
    const npj = t.closest("[data-npj]");
    if (npj) {
      const v = npj.dataset.npj;
      newM.pd.pj = newM.pd.pj === v ? "" : v;
      render2();
      return true;
    }
    const ntg = t.closest("[data-ntag]");
    if (ntg) {
      const v = ntg.dataset.ntag;
      newM.pd.tag = newM.pd.tag === v ? "" : v;
      render2();
      return true;
    }
    const nwh = t.closest("[data-nwh]");
    if (nwh) {
      const x = nwh.dataset.nwh, p = newM.pd;
      p.who = p.who.includes(x) ? p.who.filter((y) => y !== x) : p.who.concat(x);
      render2();
      return true;
    }
    const nug = t.closest("[data-nurg]");
    if (nug) {
      const v = nug.dataset.nurg;
      newM.pd.urg = newM.pd.urg === v ? "" : v;
      render2();
      return true;
    }
    if (t.closest("[data-ngo]")) {
      nmGo2(newM.tab === "past" ? "back" : newM.tab === "pre" ? "pre" : "new");
      return true;
    }
    return false;
  }, pickSets2 = function() {
    const m = mtg(), code = m["對象代號"], have = ag().map((a) => a["議題 id"]), car = nmCarry2(code).filter((x) => !have.includes(x)), oth = nmOthers2(code, car.concat(have));
    return { car, oth };
  }, openPick2 = function() {
    if (!D || !mid || ro()) return;
    pickPrev = { view, cur };
    newM = Object.assign(nmBlank(), { who: mtg()["對象代號"] });
    view = "pick";
    drawer = null;
    pendLeave = null;
    render2();
    window.scrollTo(0, 0);
  }, pickBack2 = function() {
    const p = pickPrev || { view: "list" };
    pickPrev = null;
    newM = null;
    if (p.view === "topic" && p.cur && agOf(p.cur)) openTopic2(p.cur);
    else backList2();
  }, pickHtml2 = function() {
    const { car, oth } = pickSets2(), fo = newM.fold != null ? newM.fold : !car.length, n = newM.tp.filter((x) => car.includes(x) || oth.includes(x)).length;
    return `<div class="dhd"><div class="st"><h2>從原本的議題挑</h2></div></div><div class="dsc addf nmf">${nmLists2(car, oth, fo)}</div>
 <div class="leave addlv"><div class="lvb2 one"><button class="lb done" type="button" data-pgo${n ? "" : " disabled"}>${n ? `加進這場（${n} 件）` : "先勾要帶的議題"}</button></div></div>`;
  }, pickGo2 = function() {
    if (!mid || ro()) return;
    const { car, oth } = pickSets2(), ord = car.concat(oth);
    let max = Math.max(0, ...ag().map((a) => +a["順序"] || 0));
    newM.tp.filter((x) => ord.includes(x)).sort((a, b) => ord.indexOf(a) - ord.indexOf(b)).forEach((tid) => {
      const lr = lastRow2(tid), a = lr ? lr.a : {}, t = topic(tid);
      addRow2("A", Object.assign({ "會議 id": mid, "議題 id": tid, "當時步驟": t["步驟"] || "", "順序": String(++max), "標籤": a["標籤"] || "", "一句話提問": a["一句話提問"] || "", "講稿": a["講稿"] || "", "注意事項": a["注意事項"] || "", "連結": a["連結"] || "", "選項組": a["選項組"] || "", "談到與否": "未標", "通知對象": t["預設通知對象"] || "" }, !lr && isPre(tid) ? preSeed2(tid) : {}));
      logLine2(`帶進議題${TT(t["標題"] || tid, tid)}`);
    });
    pickPrev = null;
    newM = null;
    backList2();
  }, nmGo2 = function(kind) {
    kind = kind || "new";
    if (kind === "empty" ? nmBaseErr2() : nmCheck2()) {
      nmFoot2();
      return;
    }
    const back = kind === "back", nw = kind === "new" || kind === "empty", d = back || nw ? newM.date : today();
    let w = nmWho2();
    const pt = nw ? nmPT() : "";
    if (!w) {
      const c = nmCode();
      addRow2("S", { "對象代號": c, "名稱": newM.sel.join("、"), "預設參與人": newM.sel.join("\n"), "議題範圍": newM.scope.join("\n") });
      w = person(c);
    }
    const code = w["對象代號"];
    if (kind === "pre") {
      prSave2(w, code);
      return;
    }
    const re = new RegExp("^" + code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "-(\\d{3})$");
    let n = 0;
    D.M.rows.forEach((m) => {
      const x = String(m["會議 id"] || "").match(re);
      if (x) n = Math.max(n, +x[1]);
    });
    const id = code + "-" + String(n + 1).padStart(3, "0");
    const t0 = today(), log = (d !== t0 ? md(t0) + " " : "") + hm() + " " + (back ? "補開這場" : "新增這場");
    const car = nmCarry2(code), ord = car.concat(nmOthers2(code, car)), tps = kind === "empty" ? [] : newM.tp.filter((x) => ord.includes(x)).sort((a, b) => ord.indexOf(a) - ord.indexOf(b));
    addRow2("M", { "會議 id": id, "日期": d, "對象代號": code, "狀態": back ? "已結束" : "準備中", "開始時刻": back ? newM.st || "" : "", "結束時刻": back ? newM.et || "" : "", "會議紀錄": log, "參與人": lines(w["預設參與人"]).join("\n"), "地點": lines(w["常用地點"])[0] || "", [PT]: pt });
    tps.forEach((tid, i) => {
      const lr = lastRow2(tid), a = lr ? lr.a : {}, t = topic(tid);
      addRow2("A", Object.assign({ "會議 id": id, "議題 id": tid, "當時步驟": t["步驟"] || "", "順序": String(i + 1), "標籤": a["標籤"] || "", "一句話提問": a["一句話提問"] || "", "講稿": a["講稿"] || "", "注意事項": a["注意事項"] || "", "連結": a["連結"] || "", "選項組": a["選項組"] || "", "談到與否": "未標", "通知對象": t["預設通知對象"] || "" }, !lr && isPre(tid) ? preSeed2(tid) : {}));
    });
    newM = null;
    openMtg2(id);
    render2();
    window.scrollTo(0, 0);
    if (!back && !tps.length) openAdd2();
  }, endDrag2 = function() {
    if (!drag) return;
    clearTimeout(drag.timer);
    drag.g.classList.remove("hold");
    const was = drag.on, c = drag.card;
    drag = null;
    document.body.classList.remove("drag");
    c.classList.remove("dragging");
    if (was) {
      const m = mtg(), seen = [...list.querySelectorAll(".item")].map((x) => x.dataset.id), ids = seen.concat(ag().filter((a) => !seen.includes(a["議題 id"])).map((a) => a["議題 id"]));
      ids.forEach((id, i) => {
        const a = agOf(id);
        if (a && a["順序"] !== String(i + 1)) setCell2("A", a, "順序", String(i + 1));
      });
      render2();
    }
  }, fail2 = function(msg) {
    $("notice").innerHTML = `<p class="note bad">${esc(msg)}</p>`;
    setStat2(msg, true);
    $("sync").textContent = "重試";
  };
  var applyPending = applyPending2, bkDay = bkDay2, autoCancel = autoCancel2, hereOf = hereOf2, hereDelta = hereDelta2, herePool = herePool2, hereSet = hereSet2, carriedTo = carriedTo2, cvInfo = cvInfo2, cvHtml = cvHtml2, pastSub = pastSub2, cvGo = cvGo2, leaveOf = leaveOf2, processed = processed2, groups = groups2, qaItems = qaItems2, qaList = qaList2, qaParse = qaParse2, qaJoin = qaJoin2, qaCompose = qaCompose2, srcOf = srcOf2, srcLabel = srcLabel2, picks = picks2, links = links2, sayHtml = sayHtml2, shortRes = shortRes2, reportTo = reportTo2, subText = subText2, talkDay = talkDay2, histOf = histOf2, histRows = histRows2, fullNote = fullNote2, lastRowOf = lastRowOf2, selfHist = selfHist2, regNeed = regNeed2, selfPend = selfPend2, selfOpen = selfOpen2, paused = paused2, setCell = setCell2, addRow = addRow2, stamp = stamp2, logLine = logLine2, logTo = logTo2, startIfNeeded = startIfNeeded2, lateStart = lateStart2, tmPick = tmPick2, lsHtml = lsHtml2, lsPick = lsPick2, lateEnd = lateEnd2, etHtml = etHtml2, endGate = endGate2, tmIn = tmIn2, needAsk = needAsk2, bfTime = bfTime2, startHtml = startHtml2, bfGo = bfGo2, startNo = startNo2, schedule = schedule2, why = why2, setStat = setStat2, showSync = showSync2, renderNotes = renderNotes2, confMtg = confMtg2, confWhere = confWhere2, pickDefault = pickDefault2, openHome = openHome2, goHome = goHome2, openMtg = openMtg2, leaveLabel = leaveLabel2, calHtml = calHtml2, ndPick = ndPick2, leaveHtml = leaveHtml2, selfWait = selfWait2, tagOf = tagOf2, row = row2, detail = detail2, render = render2, sizeDet = sizeDet2, keepMemo = keepMemo2, growMemo = growMemo2, openTopic = openTopic2, preFade = preFade2, backList = backList2, openClose = openClose2, resume = resume2, setLeft = setLeft2, leftBtn = leftBtn2, topBtn = topBtn2, pauseMtg = pauseMtg2, resumeMtg = resumeMtg2, endMeeting = endMeeting2, countLine = countLine2, pendNote = pendNote2, chkHtml = chkHtml2, closeHtml = closeHtml2, nxSeed = nxSeed2, nxHtml = nxHtml2, nxLast = nxLast2, nxT = nxT2, nxClick = nxClick2, addPool = addPool2, selfAddHtml = selfAddHtml2, addHtml = addHtml2, addScope = addScope2, growT = growT2, openAdd = openAdd2, addBack = addBack2, addGo = addGo2, agendaHtml = agendaHtml2, renderDrawer = renderDrawer2, openDrawer = openDrawer2, renderTalks = renderTalks2, renderLog = renderLog2, onLa = onLa2, headOf = headOf2, unskip = unskip2, scrollToCard = scrollToCard2, doLeave = doLeave2, insertQuick = insertQuick2, qiNames = qiNames2, tqHtml = tqHtml2, tqGrow = tqGrow2, tqGo = tqGo2, tqWrite = tqWrite2, onCardClick = onCardClick2, cardAct = cardAct2, onInput = onInput2, onOut = onOut2, onChange = onChange2, sptGo = sptGo2, openEdit = openEdit2, edFocus = edFocus2, edGrow = edGrow2, edBack = edBack2, editHtml = editHtml2, edGo = edGo2, clearRow = clearRow2, edRemove = edRemove2, edHand = edHand2, openQa = openQa2, qaBack = qaBack2, qaSize = qaSize2, qaHtml = qaHtml2, edClick = edClick2, edInput = edInput2, autoList = autoList2, mvOpen = mvOpen2, mvTargets = mvTargets2, mvHtml = mvHtml2, mvGo = mvGo2, mvClick = mvClick2, rnPool = rnPool2, renamePerson = renamePerson2, rnClick = rnClick2, addTopicWith = addTopicWith2, fixOpener = fixOpener2, fixClose = fixClose2, fixGo = fixGo2, prepOn = prepOn2, prepStat = prepStat2, prepText = prepText2, mtgText = mtgText2, endText = endText2, wideGo = wideGo2, wideOpen = wideOpen2, prepGo = prepGo2, prepOpen = prepOpen2, chatOpen = chatOpen2, prepNoteHtml = prepNoteHtml2, newGo = newGo2, newText = newText2, calWhy = calWhy2, newOpen = newOpen2, calLog = calLog2, calDone = calDone2, calText = calText2, calGo = calGo2, renderCal = renderCal2, relSel = relSel2, txLine = txLine2, txChunks = txChunks2, txOk = txOk2, txHtml = txHtml2, txIn = txIn2, txHead = txHead2, txCopy = txCopy2, txBack = txBack2, relSnap = relSnap2, relRestore = relRestore2, relBtn = relBtn2, relAt = relAt2, relTry = relTry2, setHtml = setHtml2, setM = setM2, onSet = onSet2, setDT = setDT2, ptField = ptField2, dtSec = dtSec2, onDT = onDT2, nmTabReset = nmTabReset2, nmActive = nmActive2, nmObjs = nmObjs2, nmPeople = nmPeople2, nmMatch = nmMatch2, nmMem = nmMem2, nmWho = nmWho2, nmSug = nmSug2, nmBaseErr = nmBaseErr2, nmCheck = nmCheck2, nmOrd = nmOrd2, nmPast = nmPast2, nmPastX = nmPastX2, mtgSub = mtgSub2, lastRow = lastRow2, nmCarry = nmCarry2, nmQueued = nmQueued2, preDue = preDue2, preOf = preOf2, preSeed = preSeed2, pkBtn = pkBtn2, pkEdit = pkEdit2, pkAsk = pkAsk2, nmCarry0 = nmCarry02, nmScope = nmScope2, nmOthers = nmOthers2, nmLive = nmLive2, nmTopic = nmTopic2, nmPrev = nmPrev2, nmTime = nmTime2, nmWhen = nmWhen2, nmForm = nmForm2, preForm = preForm2, prSave = prSave2, nmLists = nmLists2, homeHtml = homeHtml2, homeHdr = homeHdr2, homeSum = homeSum2, selfHome = selfHome2, selfClose = selfClose2, selfMvOk = selfMvOk2, selfMove = selfMove2, selfGo = selfGo2, rwSrc = rwSrc2, rwText = rwText2, rwGo = rwGo2, rwOpen = rwOpen2, nmFoot = nmFoot2, nmInput = nmInput2, nmClr = nmClr2, nmClick = nmClick2, pickSets = pickSets2, openPick = openPick2, pickBack = pickBack2, pickHtml = pickHtml2, pickGo = pickGo2, nmGo = nmGo2, endDrag = endDrag2, fail = fail2;
  let SID = "";
  const TEST = false, PREVIEW = false, SRV = "Google Sheets";
  const LSP = TEST ? "tools-meeting-test-" : "tools-meeting-";
  const TABS = { S: "設定", M: "會議", T: "議題", A: "議程與決策", X: "轉文字稿" };
  const KEYF = { S: ["對象代號"], M: ["會議 id"], T: ["議題 id"], A: ["會議 id", "議題 id"] };
  const ND = "下次討論日期", NOWRITE = false;
  const $ = (id) => document.getElementById(id);
  const NX = "下次約定";
  let nxE = null;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const lines = (s) => String(s || "").split("\n").map((x) => x.trim()).filter(Boolean);
  const md = (d) => String(d || "").slice(5).replace("-", "/");
  const tpe = () => new Date(Date.now() + 8 * 36e5).toISOString();
  const hm = () => tpe().slice(11, 16), today = () => tpe().slice(0, 10);
  const col = (n) => {
    let s = "";
    n++;
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  };
  const q = (v) => {
    v = v == null ? "" : String(v);
    return v === "" ? "" : "'" + v;
  };
  const ls = { get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  }, set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {
    }
  } };
  const keyOf = (t, o) => KEYF[t].map((f) => o[f] || "").join("|");
  let mcp = null, D = null, mid = null, view = "list", cur = null, resumeFrom = null, drawer = null, addPrev = null, addD = { title: "", say: "", tag: "", who: [], urg: "" }, confirmAct = "", pendLeave = null, unlk = {}, swMore = {}, logAll = false, drwShown = null, preCl = {}, newPick = false;
  const PKEY = "tools-meeting-pending-v2" + (TEST ? "-test" : "");
  let P = ls.get(PKEY, { cells: {}, logs: {}, adds: [], conf: [] }), timer = null, busy = false, lastMs = 0, lastErr = "", lastOk = 0, retried = false, miss = [];
  const SOFT = /* @__PURE__ */ new Set(["順序"]);
  if (P.conf && P.conf.some((c) => SOFT.has(c.field))) {
    P.conf = P.conf.filter((c) => !SOFT.has(c.field));
    ls.set(PKEY, P);
  }
  const save = () => ls.set(PKEY, P);
  const pendingCount = () => Object.keys(P.cells).length + Object.keys(P.logs).length + P.adds.length;
  async function readTab(t) {
    const r = await mcp.callTool(SRV, "get_values", { spreadsheetId: SID, range: `'${TABS[t]}'` }, { cache: false });
    const p = r.payload || {};
    const v = p.values || p.content && p.content.values || [];
    const head = (v[0] || []).map(String);
    const rows = [];
    v.slice(1).forEach((a, i) => {
      const o = { _r: i + 2 };
      head.forEach((h, j) => o[h] = a[j] == null ? "" : String(a[j]));
      if (head.some((h) => o[h] !== "")) rows.push(o);
    });
    rows.forEach((o) => o._base = Object.fromEntries(head.map((h) => [h, o[h]])));
    return { head, rows };
  }
  async function load() {
    setStat2("讀取中…");
    const txP = readTxN();
    const [S, M, T, A] = await Promise.all(["S", "M", "T", "A"].map(readTab));
    await txP;
    D = { S, M, T, A };
    lastRead = Date.now();
    applyPending2();
    autoCancel2();
    pickDefault2();
    render2();
    showSync2();
    if (pendingCount()) schedule2(300);
  }
  const find = (t, k) => D[t].rows.find((o) => keyOf(t, o) === k);
  const hasND = () => !!(D && D.A.head.includes(ND));
  const mtg = () => D.M.rows.find((m) => m["會議 id"] === mid) || {};
  const person = (code) => D.S.rows.find((s) => s["對象代號"] === code) || { "對象代號": code, "名稱": code, "稱呼": "" };
  const ro = () => mtg()["狀態"] === "取消";
  const stLabel = (s) => s === "已送出" ? "已結束" : s || "";
  const topic = (id) => D.T.rows.find((t) => t["議題 id"] === id) || { "議題 id": id };
  const ag = () => D.A.rows.filter((a) => a["會議 id"] === mid).sort((a, b) => (+a["順序"] || 1e6) - (+b["順序"] || 1e6));
  const agOf = (id) => D.A.rows.find((a) => a["會議 id"] === mid && a["議題 id"] === id);
  const PR = "在場", hasA = (f) => !!(D && D.A.head.includes(f));
  const prName = (x) => String(x).replace(/^[+＋\-－]\s*/, "").trim();
  const hasConc = (a) => !!(String(a["選擇結果"] || "").trim() || String(a["原話與結論"] || "").trim());
  const isDone = (a) => a["談到與否"] === "有" && hasConc(a) && a["結論狀態"] !== "還要再談";
  const skipped = (a) => /^決定不談/.test(String(a["原話與結論"] || ""));
  const locked = (a) => !!a && (selfDone(a) || !!carriedTo2(a, mtg()));
  const agM = (m) => D.A.rows.filter((a) => a["會議 id"] === m["會議 id"]).sort((a, b) => (+a["順序"] || 1e6) - (+b["順序"] || 1e6));
  const agv = () => {
    const m = mtg();
    return ag().filter((a) => !carriedTo2(a, m));
  };
  const cvLab = (c) => c.one ? "已帶到 " + md(c.one) : "已帶到較晚場次";
  let cvOpen = false;
  document.addEventListener("toggle", (e) => {
    const t = e.target;
    if (t && t.classList && t.classList.contains("cvb")) cvOpen = t.open;
  }, true);
  const titleOf = (a) => topic(a["議題 id"])["標題"] || a["議題 id"];
  const TT = (ti, id) => "「" + ti + "」〔" + id + "〕";
  const TTa = (a) => TT(titleOf(a), a["議題 id"]);
  const reEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const noId = (s) => String(s).replace(/〔[^〕\n]*〕/g, "");
  const NOTALK = /^(新增議題|會前討論「|跟 Claude 討論|開出會後收尾（|開對話討論「|改標題|改內容|拿掉「|刪掉「|搬出「|搬進「|改名字|改對象名字)/;
  const started = (a, m) => a["談到與否"] === "有" || a["談到與否"] === "沒" || hasConc(a) || leaveOf2(a, m) !== void 0;
  let SCHED_URL = "";
  let lastMemoTa = null, qaOpenK = {};
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (t && t.matches && t.matches("#det .memo textarea")) lastMemoTa = t;
  });
  const TAGS = ["要拍板", "報告", "討論"];
  const wdOf = (d) => d ? "（" + "日一二三四五六"[(/* @__PURE__ */ new Date(d + "T00:00:00Z")).getUTCDay()] + "）" : "";
  const LRE = /^(?:(\d\d\/\d\d) )?(\d\d:\d\d) (.*)$/;
  const TALKRE = /^(會前討論「|開對話討論「|跟 Claude 討論|開出會後收尾（)/;
  const backOpen = (m) => lines(m["會議紀錄"]).some((l) => {
    const x = l.match(LRE);
    const s = x ? x[3] : l;
    return s === "補開這場" || s === "補記這場";
  });
  const SELF = "自己寫";
  const isSelfP = (w) => !!w && String(w["模式"] || "").trim() === SELF;
  const isSelfM = (m) => !!m && !!D && isSelfP(D.S.rows.find((s) => s["對象代號"] === m["對象代號"]));
  const SM = () => isSelfM(mtg());
  const selfW = () => D.S.rows.find((s) => s["對象代號"] && isSelfP(s)) || null;
  const isSelfT = (id) => /^w\d/.test(String(id || ""));
  const docParse = (l) => {
    const p = String(l || "").split("｜").map((x) => x.trim());
    return p[0] ? { name: p[0], proj: p[1] || "", url: p.slice(2).join("｜"), line: String(l).trim() } : null;
  };
  const docsOf = (w) => lines((w || {})["常用文件"]).map(docParse).filter(Boolean);
  const docOf = (t) => docParse((t || {})["回寫文件"]);
  const wrote = (t) => !!String((t || {})["已回寫"] || "").trim();
  const selfDone = (a) => !!a && isSelfT(a["議題 id"]) && wrote(topic(a["議題 id"]));
  const rbOf = (t) => {
    const l = lines((t || {})["已回寫"]).find((x) => x.includes("讀回："));
    return l ? l.slice(l.indexOf("讀回：") + 3).trim() : "";
  };
  const selfWrote = (id) => D.A.rows.some((a) => a["議題 id"] === id && hasConc(a));
  let REG = {}, REGq = null, REGx = false;
  const minOf = (s) => {
    const x = /^(\d\d):(\d\d)$/.exec(String(s || ""));
    return x ? +x[1] * 60 + +x[2] : null;
  };
  let lsT = { c: "pt", v: "", err: "", on: false }, etA = null;
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t && t.matches && t.matches("[data-tm]")) tmIn2(t, false);
  }, true);
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t && t.matches && t.matches("[data-tm]")) tmIn2(t, true);
  }, true);
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-tmo]");
    if (!b) return;
    const i = b.parentNode.querySelector("[data-tm]");
    if (!i) return;
    try {
      i.showPicker();
    } catch (_) {
      try {
        i.focus();
        i.click();
      } catch (__) {
      }
    }
  }, true);
  let startAsk = null, bfT = { st: "", et: "" };
  const pastPrep = (m) => !!m && (m["狀態"] === "準備中" || !m["狀態"]) && (m["日期"] || "") < today() && !isSelfM(m);
  const ovd = (m) => pastPrep(m) && D.A.rows.some((a) => a["會議 id"] === m["會議 id"] && !carriedTo2(a, m));
  let defA = null;
  const defNeed = (a, m) => !!a && !!m && ["已結束", "已送出"].includes(m["狀態"] || "") && !isSelfM(m) && !ro() && !unlk["df:" + mid + "|" + a["議題 id"]] && ["完成", "撤掉"].includes(baseRes(a, m));
  async function flush() {
    if (NOWRITE) {
      showSync2();
      return;
    }
    if (busy || !mcp || !D) return;
    if (reloading) {
      schedule2(800);
      return;
    }
    if (!pendingCount()) {
      showSync2();
      return;
    }
    busy = true;
    showSync2();
    const t0 = performance.now();
    let soft = false;
    try {
      for (const a of P.adds.slice()) {
        const fresh = await readTab(a.t);
        if (!fresh.rows.find((o) => keyOf(a.t, o) === a.key)) {
          const sent = Object.assign({}, a.v);
          await mcp.callTool(SRV, "append_values", { spreadsheetId: SID, range: `'${TABS[a.t]}'!A1`, values: [fresh.head.map((h) => q(sent[h]))] });
          const o = find(a.t, a.key);
          P.adds = P.adds.filter((x) => x !== a);
          if (o) {
            o._new = false;
            o._base = sent;
            for (const f of Object.keys(sent)) if ((o[f] || "") !== sent[f]) P.cells[a.t + "|" + a.key + "|" + f] = { t: a.t, key: a.key, field: f, old: sent[f], val: o[f] || "", ts: Date.now() };
          }
        } else P.adds = P.adds.filter((x) => x !== a);
        save();
      }
      const tabs = new Set(Object.values(P.cells).map((c) => c.t));
      if (Object.keys(P.logs).length) tabs.add("M");
      for (const t of tabs) {
        const fresh = await readTab(t);
        const jobs = [];
        for (const [ck, c] of Object.entries(P.cells)) {
          if (c.t !== t) continue;
          const row3 = fresh.rows.find((o2) => keyOf(t, o2) === c.key);
          if (!row3) {
            miss.push(`${TABS[t]}「${c.key}」這列已被刪或搬動，「${c.field}」沒寫`);
            delete P.cells[ck];
            continue;
          }
          const j = fresh.head.indexOf(c.field);
          if (j < 0) {
            miss.push(`${TABS[t]}沒有「${c.field}」這欄，沒寫`);
            delete P.cells[ck];
            continue;
          }
          const cur2 = row3[c.field] || "";
          const o = find(t, c.key);
          if (cur2 === c.val) {
            delete P.cells[ck];
            if (o) o._base[c.field] = cur2;
            continue;
          }
          if (cur2 !== c.old && SOFT.has(c.field)) {
            delete P.cells[ck];
            if (o) {
              o[c.field] = cur2;
              o._base[c.field] = cur2;
            }
            soft = true;
            continue;
          }
          if (cur2 !== c.old) {
            P.conf.push(Object.assign({}, c, { cur: cur2 }));
            delete P.cells[ck];
            continue;
          }
          jobs.push({ r: row3._r, j, val: c.val, ck, ts: c.ts, o, f: c.field });
        }
        if (t === "M") for (const [k, g] of Object.entries(P.logs)) {
          const row3 = fresh.rows.find((o2) => o2["會議 id"] === k);
          if (!row3) {
            miss.push(`會議「${k}」這列已被刪或搬動，會議紀錄沒寫`);
            delete P.logs[k];
            continue;
          }
          const cur2 = row3["會議紀錄"] || "";
          const nv = (cur2 ? cur2 + "\n" : "") + g.lines.join("\n");
          const o = find("M", k);
          jobs.push({ r: row3._r, j: fresh.head.indexOf("會議紀錄"), val: nv, logKey: k, n: g.lines.length, o, f: "會議紀錄" });
        }
        const byRow = {};
        jobs.forEach((x) => (byRow[x.r] = byRow[x.r] || []).push(x));
        for (const [r, js] of Object.entries(byRow)) {
          js.sort((a, b) => a.j - b.j);
          let run = [js[0]];
          const send = async (run2) => {
            await mcp.callTool(SRV, "update_values", { spreadsheetId: SID, range: `'${TABS[t]}'!${col(run2[0].j)}${r}:${col(run2[run2.length - 1].j)}${r}`, values: [run2.map((x) => q(x.val))] });
            for (const x of run2) {
              if (x.o && x.o._base) x.o._base[x.f] = x.val;
              if (x.ck && P.cells[x.ck]) {
                if (P.cells[x.ck].ts === x.ts) delete P.cells[x.ck];
                else P.cells[x.ck].old = x.val;
              }
              if (x.logKey) {
                const g = P.logs[x.logKey];
                if (g) {
                  g.lines.splice(0, x.n);
                  if (!g.lines.length) delete P.logs[x.logKey];
                }
                if (x.o) x.o["會議紀錄"] = x.val + (P.logs[x.logKey] ? "\n" + P.logs[x.logKey].lines.join("\n") : "");
              }
            }
            save();
          };
          for (let i = 1; i < js.length; i++) {
            if (js[i].j === run[run.length - 1].j + 1) run.push(js[i]);
            else {
              await send(run);
              run = [js[i]];
            }
          }
          await send(run);
        }
      }
      lastMs = performance.now() - t0;
      lastErr = "";
      lastOk = Date.now();
      retried = false;
    } catch (e) {
      lastErr = why2(e);
      errLog = { at: hm(), m: lastErr };
      ls.set(LSP + "lasterr", { d: today(), at: errLog.at, m: lastErr });
      save();
      busy = false;
      showSync2();
      renderNotes2();
      if (view === "stop" || view === "done" || view === "sum") render2();
      if (e && e.retryable && !retried) {
        retried = true;
        schedule2(5e3);
      }
      return;
    }
    busy = false;
    showSync2();
    renderNotes2();
    if (soft || view === "stop" || view === "done" || view === "sum") render2();
    if (pendingCount()) schedule2();
  }
  $("backBtn").addEventListener("click", topBtn2);
  $("sync2").addEventListener("click", () => $("sync").click());
  $("sync").addEventListener("click", () => {
    lastErr = "";
    retried = false;
    if (D) schedule2(0);
    else boot();
  });
  const CF_NAME = { "原話與結論": "筆記（原話與結論）", "一句話提問": "提問", "選項組": "題目", "選擇結果": "選項", "對方狀況": "當天狀況", "在場": "這件在場", "參與人": "全程在場" };
  const confField = (f) => CF_NAME[f] || f;
  const confVal = (v) => {
    const x = String(v == null ? "" : v);
    return x === "" ? "（空白）" : x.length > 60 ? x.slice(0, 60) + "…" : x;
  };
  $("conf").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cf]");
    if (!b) return;
    const c = P.conf[+b.dataset.cf];
    if (!c) return;
    P.conf.splice(+b.dataset.cf, 1);
    const o = find(c.t, c.key);
    if (b.dataset.k === "mine") {
      P.cells[c.t + "|" + c.key + "|" + c.field] = { t: c.t, key: c.key, field: c.field, old: c.cur, val: c.val, ts: Date.now() };
      schedule2(0);
    } else if (o) {
      o[c.field] = c.cur;
      o._base[c.field] = c.cur;
    }
    save();
    renderNotes2();
    render2();
  });
  const byDate = (a, b) => a["日期"] < b["日期"] ? 1 : a["日期"] > b["日期"] ? -1 : 0;
  const KL = { "交給任務": "撤掉", "完成": "完成", "完成・沒記結論": "完成", "待續": "待續", "延後": "延後", "撤掉": "撤掉", "有談到・沒結論": "完成", "談完了": "完成", "沒談完": "待續", "這次沒談到": "延後", "這件不談了": "撤掉", "還要再談": "待續", "下次再談": "延後", "決定不談": "撤掉" };
  let calM = "";
  const addDays = (d, n) => {
    const t = /* @__PURE__ */ new Date((d || today()) + "T00:00:00Z");
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);
  };
  const rwOk = (a, lv) => isSelfT(a["議題 id"]) && lv === "完成" && selfPend2().some((t) => t["議題 id"] === a["議題 id"]);
  const finM = (m) => !!m && ["已結束", "已送出"].includes(m["狀態"] || "") && !isSelfM(m);
  const settled = (a, m) => finM(m) && processed2(a, m) && ["完成", "撤掉"].includes(baseRes(a, m));
  window.addEventListener("resize", () => {
    sizeDet2();
    growMemo2();
    keepMemo2();
  });
  document.addEventListener("focusin", (e) => {
    const ta = e.target;
    if (view !== "topic" || !ta || !ta.matches || !ta.matches("#det .memo textarea")) return;
    const ds = $("det").querySelector(".dsc");
    if (!ds || ds.classList.contains("tf") || !ds.querySelector(".talkz,.here")) return;
    const a = agOf(cur);
    if (!a) return;
    const fk = mid + "|" + a["議題 id"];
    if (talkFold[fk] === false) return;
    talkFold[fk] = true;
    ds.classList.add("tf");
    keepMemo2();
  });
  if (window.visualViewport) visualViewport.addEventListener("resize", keepMemo2);
  let talkFold = {}, histOpen = {}, memoTall = {};
  document.addEventListener("focusin", (e) => {
    const ta = e.target;
    if (view !== "topic" || !ta || !ta.matches || !ta.matches("#det .memo textarea")) return;
    const a = agOf(cur);
    if (!a) return;
    const k = mid + "|" + a["議題 id"];
    if (memoTall[k]) return;
    memoTall[k] = true;
    growMemo2();
    keepMemo2();
  });
  const baseRes = (a, m) => {
    if (!processed2(a, m)) return "未處理";
    const lv = leaveOf2(a, m), L = leaveLabel2(lv == null && skipped(a) ? "決定不談" : lv, a);
    return L === "完成・沒記結論" ? L : L.split("・")[0];
  };
  const rowsOf = (m, items, un) => `<ul class="rsl">${items.map((a) => `<li><button type="button" data-jump="${esc(a["議題 id"])}"${settled(a, m) ? ' class="settled"' : ""}><span class="t">${settled(a, m) ? "✓ " : ""}${esc(titleOf(a))}</span>${un ? `<span class="tag ${a["談到與否"] === "有" ? "talked" : ""}">${a["談到與否"] === "有" ? "有記錄" : "還沒開始"}</span>` : tagOf2(a, m)}</button></li>`).join("")}</ul>`;
  const nxFmt = (v) => {
    const d = String(v || "").slice(0, 10), t = String(v || "").slice(11, 16);
    return d ? md(d) + wdOf(d) + (t ? " " + t : "，還沒定幾點") : "";
  };
  const stopHtml = (m) => closeHtml2(m, "stop"), doneHtml = (m) => closeHtml2(m, "done"), sumHtml = (m) => closeHtml2(m, "sum");
  $("drw").addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-dclose]") || t.closest("[data-stno]")) {
      if (drawer === "start") {
        startNo2();
        return;
      }
      if (drawer === "move") mv = null;
      if (drawer === "set") rnSt = { on: false, who: "" };
      drawer = null;
      renderDrawer2();
      return;
    }
    if (t.closest("[data-stset]")) {
      startAsk = null;
      drawer = "set";
      render2();
      return;
    }
    const lsc = t.closest("[data-lsc]");
    if (lsc) {
      lsT.c = lsc.dataset.lsc;
      lsT.err = "";
      renderDrawer2();
      return;
    }
    if (t.closest("[data-stgo]")) {
      const st = lsPick2(mtg());
      if (st === void 0) return;
      const f = startAsk;
      startAsk = null;
      drawer = null;
      startIfNeeded2(st);
      renderDrawer2();
      if (f) f();
      else render2();
      return;
    }
    const bo = t.closest("[data-bfo]");
    if (bo) {
      const i = bo.parentNode.querySelector("[data-bf]");
      try {
        i.showPicker();
      } catch (_) {
        try {
          i.focus();
          i.click();
        } catch (__) {
        }
      }
      return;
    }
    if (t.closest("[data-bfgo]")) {
      bfGo2();
      return;
    }
    if (t.closest("[data-bfclr]")) {
      bfT = { st: "", et: "" };
      renderDrawer2();
      return;
    }
    if (t.closest("[data-dfgo]")) {
      const a = defA, f = startAsk;
      if (a) unlk["df:" + mid + "|" + a["議題 id"]] = true;
      startAsk = null;
      defA = null;
      drawer = null;
      renderDrawer2();
      if (f) f();
      else render2();
      return;
    }
    if (mvClick2(t)) return;
    if (drawer === "set" && (rnClick2(t) || onDT2(t) || onSet2(t))) return;
    const cvd = t.closest("[data-cvgo]");
    if (cvd) {
      cvGo2(cvd.dataset.cvgo);
      return;
    }
    const j = t.closest("[data-jump]");
    if (j) {
      if (j.dataset.jump === "__list") backList2();
      else openTopic2(j.dataset.jump);
      return;
    }
    if (t.closest("[data-endv]")) {
      openClose2();
      return;
    }
    const dt = t.closest("[data-drawerto]");
    if (dt) {
      openDrawer2(dt.dataset.drawerto);
      return;
    }
    if (t.closest("[data-daddopen]")) {
      openAdd2();
      return;
    }
    if (t.closest("[data-dpick]")) {
      openPick2();
      return;
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer) {
      if (drawer === "start") {
        startNo2();
        return;
      }
      drawer = null;
      renderDrawer2();
    }
  });
  const TALK_ONE = /^(?:會前討論|跟 Claude 討論)「(.+?)」(?:〔([^〕]*)〕)?（(.+)）$/, TALK_MTG = /^跟 Claude 討論這場（(.+)）$/, TALK_END = /^開出會後收尾（(.+)）$/, TALK_CAL = /^開對話討論「(.+)」（(.+?)日曆・事件 (\S+)）$/, TALK_ANY = /^開對話討論「(.+)」（(.+)）$/;
  let talkCp = { i: -1, ok: false };
  const eidOf = (id, cal) => {
    try {
      return btoa(id + " " + String(cal).replace("@group.calendar.google.com", "@g").replace("@gmail.com", "@m")).replace(/=+$/, "");
    } catch (_) {
      return "";
    }
  };
  $("talks").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tcp]");
    if (!b) return;
    const [i, id, proj] = b.dataset.tcp.split("|");
    const text = id === "__mtg" ? mtgText2() : id === "__end" ? endText2() : prepText2(id, proj);
    let cp;
    try {
      cp = navigator.clipboard.writeText(text);
    } catch (_) {
      cp = null;
    }
    const done = (ok) => {
      talkCp = { i: +i, ok };
      renderLog2();
    };
    if (cp && cp.then) cp.then(() => done(true), () => done(false));
    else done(false);
  });
  $("log").addEventListener("click", (e) => {
    if (e.target.closest("[data-logall]")) {
      logAll = true;
      renderLog2();
    }
  });
  $("logAct").addEventListener("click", onLa2);
  $("stateNote").addEventListener("click", onLa2);
  const aOf = (el) => agOf(el.closest("[data-id]").dataset.id);
  const sp = (n) => n + (/[A-Za-z0-9]$/.test(n) ? " " : "");
  let tq = null;
  const typeT = {};
  for (const el of [$("list"), $("doneList"), $("det")]) {
    el.addEventListener("click", onCardClick2);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing && e.target.matches && e.target.matches("[data-lvnote]")) {
        e.preventDefault();
        const b = e.target.closest(".lvp").querySelector("[data-lvgo]");
        if (b) b.click();
      }
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing && e.target.matches && e.target.matches("[data-hin]")) {
        e.preventDefault();
        const b = e.target.parentNode.querySelector("[data-hgo]");
        if (b) b.click();
      }
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing && e.target.id === "addTitle") {
        e.preventDefault();
        if (!calWait()) addGo2(SM());
      }
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing && (e.target.id === "edTitle" || e.target.matches && e.target.matches('[data-ef="q"],[data-eg]'))) {
        e.preventDefault();
      }
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing && e.target.matches && e.target.matches('[data-nf="name"]')) {
        e.preventDefault();
        const b = e.target.parentNode.querySelector("[data-nadd]");
        if (b) b.click();
      }
    });
    el.addEventListener("input", onInput2);
    el.addEventListener("change", onChange2);
    el.addEventListener("focusout", onOut2);
    el.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-pzt]")) {
        e.preventDefault();
        e.target.click();
        return;
      }
      const rw = e.target.closest && e.target.closest(".rw");
      if (rw && e.key === "Enter" && e.target === rw) openTopic2(rw.dataset.id);
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      save();
      flush();
    }
  });
  window.addEventListener("pagehide", () => {
    save();
    flush();
  });
  $("addOpen").addEventListener("click", openAdd2);
  $("pickOpen").addEventListener("click", openPick2);
  $("cvBox").addEventListener("click", onCardClick2);
  $("hlb").addEventListener("click", onCardClick2);
  $("prepLink").addEventListener("click", () => {
    if (D && mid) openDrawer2("set");
  });
  $("txLink").addEventListener("click", () => {
    if (D && mid) openTx();
  });
  $("mtgLink").addEventListener("click", () => {
    if (D && mid) mtgGo();
  });
  $("mtgNote").addEventListener("click", (e) => {
    const pj = e.target.closest("[data-pjp]");
    if (pj) {
      const i = pj.dataset.pjp.lastIndexOf("|");
      wideOpen2(pj.dataset.pjp.slice(0, i), pj.dataset.pjp.slice(i + 1));
      return;
    }
    if (e.target.closest("[data-pjx]")) {
      prepPick = null;
      render2();
    }
  });
  $("nxLink").addEventListener("click", () => {
    if (D && mid) openClose2();
  });
  $("drw").addEventListener("focusout", (e) => {
    const t = e.target;
    if (!IS_PHONE && t.matches && t.matches("[data-spt]")) sptGo2(t);
  });
  $("drw").addEventListener("keydown", (e) => {
    const t = e.target;
    if (e.key === "Enter" && !IS_PHONE && t.matches && t.matches("[data-spt]")) {
      e.preventDefault();
      t.blur();
    }
  });
  $("drw").addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches && t.matches("[data-spt]")) {
      if (IS_PHONE) sptGo2(t);
      return;
    }
    if (t.matches && t.matches("[data-bf]")) {
      bfT[t.dataset.bf] = t.value || "";
      if (IS_PHONE) renderDrawer2();
      else {
        const c = $("drw").querySelector("[data-bfclr]");
        if (c) c.classList.toggle("hidden", !(bfT.st || bfT.et));
      }
    }
  });
  $("drw").addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches && t.matches("[data-bf]")) {
      bfT[t.dataset.bf] = t.value || "";
      const c = $("drw").querySelector("[data-bfclr]");
      if (c) c.classList.toggle("hidden", !(bfT.st || bfT.et));
    }
  });
  $("drw").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing && e.target.matches && e.target.matches("[data-sin]")) {
      e.preventDefault();
      const b = e.target.parentNode.querySelector("[data-sadd]");
      if (b) b.click();
    }
    if (e.key === "Enter" && !e.isComposing && e.target.matches && e.target.matches("[data-snm],[data-srnv]")) {
      e.preventDefault();
      const b = e.target.parentNode.querySelector("[data-snmgo],[data-srngo]");
      if (b) b.click();
    }
  });
  $("agHandle").addEventListener("click", () => openDrawer2("agenda"));
  $("homeBtn").addEventListener("click", leftBtn2);
  let ed = null, edPrev = null, mv = null, mvMsg = null;
  const edOk = (a, m) => !!a && !!m && !ro() && !locked(a);
  const canRemove = (a, m) => !!a && prepM(m) && !isSelfM(m) && !started(a, m) && !String(a["原話與結論"] || "").trim() && !lines(a["選擇結果"]).length;
  const optSplit = (s) => String(s || "").split(/[／\/]/).map((x) => x.trim()).filter(Boolean);
  let qaV = null, qaHint = false, qaPrev = false;
  document.addEventListener("beforeinput", autoList2, true);
  document.addEventListener("mousedown", (e) => {
    if (e.target.closest && e.target.closest("[data-mv]")) e.preventDefault();
  }, true);
  let rnSt = { on: false, who: "" };
  const srowOf = (m) => D.S.rows.find((s) => s["對象代號"] === m["對象代號"]);
  const VER = "v2.81";
  let PROJ = "", PROJID = "", OWNER = "";
  let errLog = (() => {
    const o = ls.get(LSP + "lasterr", null);
    return o && o.m ? { at: (o.d && o.d !== today() ? md(o.d) + " " : "") + o.at, m: o.m } : null;
  })();
  const IS_PHONE = (() => {
    try {
      return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.matchMedia && matchMedia("(pointer:coarse)").matches && !matchMedia("(any-pointer:fine)").matches;
    } catch (_) {
      return false;
    }
  })();
  let fixT = null;
  const FIXX = '<button type="button" class="fxx" data-fixx="1" aria-label="關閉" title="關閉">×</button>';
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest("[data-fixgo]")) {
      setTimeout(fixClose2, 0);
    }
    if (t.closest("[data-fixx]")) {
      fixClose2();
      return;
    }
    if (t.closest("#btn-fix")) {
      fixGo2();
    }
    if (t.closest("#btn-reload") || t.closest("#btn-reload2")) {
      reload();
    }
    const mo = $("more");
    if (mo.open) {
      if (!t.closest("#more")) mo.open = false;
      else if (t.closest(".more-m a") || t.closest("#btn-reload2") || t.closest("#btn-fix") && !IS_PHONE) setTimeout(() => {
        mo.open = false;
      }, 0);
    }
  });
  let PROJ_ID = {};
  let SPEC_ID = "";
  const PREFILL_MAX = 16e3;
  let prepPick = null, prepNote = null;
  const projOf = (t) => String(t["專案"] || "").replace(/\s+/g, " ").trim();
  const pend = (v) => {
    v = String(v || "").trim();
    return !v || v === "待補";
  };
  const stWord = (m) => paused2(m) ? "暫停中" : stLabel(m["狀態"]) || "準備中";
  const SAME = "先查同名：動手前先照協尋 Skill，以本對話名稱找同名的定案報告，和個人、CTX、NDESS 三個日曆（含已打勾的）與已結案日曆裡的同名事件，找到先列給我再動手。", TRACE = "先看留痕：這場會議列的「會後摘要」與會議紀錄有沒有「會後收尾完成」；有的話先列給我，問要補哪段，不從頭重做。";
  const SEE = "要回查脈絡時，照協尋 Skill 找任務與定案報告，並搜尋過往對話。其他文件要讀之前先說為什麼。";
  const scopeProj = () => {
    const p = lines(person(mtg()["對象代號"])["議題範圍"])[0] || "";
    return PROJ_ID[p] ? p : "";
  };
  const mtgGo = () => wideGo2("__mtg"), endGo = () => wideGo2("__end");
  const CALSRV = "Google Calendar";
  let CAL_ID = {};
  const calOf = (p) => /^CTX /.test(p) ? "CTX" : /^NDESS /.test(p) ? "NDESS" : "個人";
  let calN = null;
  const calWait = () => !!(calN && calN.state === "wait" && !calN.left);
  async function calFind(my, d) {
    const want = "開：議題討論｜" + my.ti;
    const go = mcp.callTool(CALSRV, "list_events", { calendarId: my.calId, startTime: d + "T00:00:00", endTime: addDays(d, 1) + "T00:00:00", fullText: "議題討論", pageSize: 50 }, { cache: false }).then((r) => {
      const p = r && r.payload || {}, ev = p.events || p.items || p.content && p.content.events || [];
      const e = ev.find((x) => x && x.summary === want && x.start && x.start.date === d && x.status !== "cancelled");
      return e && e.id || "";
    }, () => "");
    return Promise.race([go, new Promise((ok) => setTimeout(() => ok(""), 5e3))]);
  }
  async function calMake(my) {
    if (!mcp) throw { code: "no_mcp", message: "沒有連接器" };
    const d = today(), head = "① " + my.proj + "｜無\n② 開場白：\n";
    let desc = head + my.text;
    const old = await calFind(my, d);
    if (old) {
      my.dup = true;
      return old;
    }
    if (desc.length > 7500) desc = head + my.text.split("\n").filter((l) => !l.startsWith("說明：")).join("\n");
    const r = await mcp.callTool(CALSRV, "create_event", { calendarId: my.calId, summary: "開：議題討論｜" + my.ti, description: desc, allDay: true, startTime: d + "T00:00:00Z", endTime: addDays(d, 1) + "T00:00:00Z", useDefaultReminders: false, notificationLevel: "NONE" }, { cache: false });
    const p = r && r.payload || {};
    if (!p.id) throw { code: "no_id", message: "日曆沒有回事件 id" };
    return p.id;
  }
  $("calbox").addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-calgo]")) {
      calGo2();
      return;
    }
    if (t.closest("[data-calcp]")) {
      const my = calN;
      if (!my) return;
      const text = calText2(my);
      let cp;
      try {
        cp = navigator.clipboard.writeText(text);
      } catch (_) {
        cp = null;
      }
      const bad = () => {
        if (calN !== my) return;
        my.note = { kind: "copy", ok: false, url: "https://claude.ai/project/" + PROJ_ID[my.proj], text };
        renderCal2();
      };
      if (cp && cp.then) cp.then(() => {
        if (calN !== my) return;
        my.copied = true;
        renderCal2();
      }, bad);
      else bad();
      return;
    }
    if (t.closest("[data-calx]") && t.closest("[data-calx]").disabled) return;
    if (t.closest("[data-calx]")) {
      calN = null;
      renderCal2();
    }
  });
  let lastRead = 0, reloading = false, reT = null, relNote = "";
  const hmOf = (ms) => new Date(ms + 8 * 36e5).toISOString().slice(11, 16);
  let TXN = null, TXF = false, txS = null;
  const vals = (r) => {
    const p = r && r.payload || {};
    return p.values || p.content && p.content.values || [];
  };
  async function readTxN() {
    try {
      const v = vals(await mcp.callTool(SRV, "get_values", { spreadsheetId: SID, range: `'${TABS.X}'!A:B` }, { cache: false })), h = (v[0] || []).map(String), im = h.indexOf("會議 id"), is = h.indexOf("段");
      if (im < 0 || is < 0) {
        TXN = null;
        TXF = false;
        return;
      }
      const n = {};
      v.slice(1).forEach((a) => {
        const id = String(a[im] == null ? "" : a[im]), s = String(a[is] == null ? "" : a[is]);
        if (id && s) n[id] = (n[id] || 0) + 1;
      });
      TXN = n;
      TXF = false;
    } catch (e) {
      TXN = null;
      let em = "";
      try {
        em = [e && e.message, e && e.code, String(e), JSON.stringify(e)].join(" ");
      } catch (_) {
        em = String(e);
      }
      TXF = !/Unable to parse range/i.test(em);
    }
  }
  async function txRows(id) {
    const v = vals(await mcp.callTool(SRV, "get_values", { spreadsheetId: SID, range: `'${TABS.X}'` }, { cache: false })), h = (v[0] || []).map(String), im = h.indexOf("會議 id"), is = h.indexOf("段"), ic = h.indexOf("內容");
    if (im < 0 || is < 0 || ic < 0) throw Object.assign(new Error("轉文字稿頁的欄名不對（要有會議 id、段、內容）"), { code: "bad_head" });
    return { h, rows: v.slice(1).map((a, i) => ({ r: i + 2, id: String(a[im] == null ? "" : a[im]), s: +a[is] || 0, c: a[ic] == null ? "" : String(a[ic]) })).filter((x) => x.id === id && x.s > 0).sort((x, y) => x.s - y.s) };
  }
  const txCnt = (t) => Array.from(String(t || "")).length;
  async function openTx() {
    const m = mtg();
    if (!m["會議 id"] || isSelfM(m) || !TXN && !TXF) return;
    const id = mid;
    txS = { mid: id, loading: true, text: "", orig: "", err: "", fail: false, saving: false };
    view = "tx";
    drawer = null;
    render2();
    window.scrollTo(0, 0);
    try {
      const { rows } = await txRows(id);
      if (!txS || txS.mid !== id) return;
      const t = rows.map((x) => x.c).join("");
      txS.text = t;
      txS.orig = t;
      txS.loading = false;
      TXN = TXN || {};
      TXN[id] = rows.length;
      if (!rows.length) delete TXN[id];
      txOk2();
    } catch (e) {
      if (!txS || txS.mid !== id) return;
      txS.loading = false;
      txS.fail = true;
      txS.err = "讀不到已存的稿（" + (e && e.code === "bad_head" ? e.message : why2(e).replace("寫入失敗", "讀取失敗")) + "），先不能存，免得蓋掉。";
    }
    if (view === "tx") {
      render2();
      const ta = $("det").querySelector("[data-tx]");
      if (ta && !IS_PHONE && !ro()) try {
        ta.focus({ preventScroll: true });
        const n = ta.value.length;
        ta.setSelectionRange(n, n);
      } catch (_) {
      }
    }
  }
  async function txSave() {
    const m = mtg(), s = txS;
    if (!s || s.loading || s.fail || s.saving || ro() || !m["會議 id"] || NOWRITE) return;
    const el = $("det").querySelector("[data-tx]");
    if (el) s.text = el.value;
    const t = s.text.replace(/\r\n?/g, "\n");
    if (t === s.orig) {
      txBack2();
      return;
    }
    s.saving = true;
    s.err = "";
    render2();
    try {
      const id = s.mid, { h, rows } = await txRows(id), cur2 = rows.map((x) => x.c).join("");
      let n = rows.length;
      if (cur2 !== t) {
        const ch = txChunks2(t), at = today() + " " + hm();
        for (const x of rows) await mcp.callTool(SRV, "update_values", { spreadsheetId: SID, range: `'${TABS.X}'!A${x.r}:${col(h.length - 1)}${x.r}`, values: [h.map(() => "")] });
        if (ch.length) await mcp.callTool(SRV, "append_values", { spreadsheetId: SID, range: `'${TABS.X}'!A1`, values: ch.map((c, i) => h.map((f) => f === "會議 id" ? q(id) : f === "段" ? q(String(i + 1)) : f === "內容" ? q(c) : f === "存入時間" ? q(at) : "")) });
        n = ch.length;
        logLine2("存語音轉文字（" + txCnt(t) + " 字）");
      }
      TXN = TXN || {};
      if (n) TXN[id] = n;
      else delete TXN[id];
      txOk2();
      txS = null;
      view = "list";
      if (pendingCount()) schedule2(0);
      render2();
      window.scrollTo(0, 0);
    } catch (e) {
      s.saving = false;
      s.err = "沒存進去（" + (e && e.code === "bad_head" ? e.message : why2(e)) + "）。框裡的字還在，可以再按一次「存檔」。";
      render2();
    }
  }
  async function reload() {
    if (!D || !mcp || reloading) return;
    if (busy) {
      setTimeout(reload, 800);
      return;
    }
    reloading = true;
    relBtn2("讀取中…");
    try {
      const txP = readTxN();
      const [S, M, T, A] = await Promise.all(["S", "M", "T", "A"].map(readTab));
      await txP;
      const k = relSnap2();
      D = { S, M, T, A };
      applyPending2();
      autoCancel2();
      lastRead = Date.now();
      relNote = "";
      if (drawer === "start") {
        startAsk = null;
        defA = null;
        drawer = null;
      }
      if (mid && !D.M.rows.find((m) => m["會議 id"] === mid)) {
        const old = mid;
        mid = null;
        pickDefault2();
        relNote = "原本那場（" + old + "）已不在試算表，換到預設場次";
      }
      render2();
      relRestore2(k);
    } catch (e) {
      relNote = "重讀失敗，畫面是 " + hmOf(lastRead) + " 讀到的資料";
      renderNotes2();
    } finally {
      reloading = false;
      relBtn2("重新讀取");
      showSync2();
      if (pendingCount()) schedule2(300);
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") relTry2();
  });
  window.addEventListener("focus", relTry2);
  window.addEventListener("pageshow", relTry2);
  const MOODS = ["趕時間", "累", "狀態好", "心情不好"], SF = { ppl: "參與人", loc: "地點", them: "對方狀況" };
  const hasM = (f) => !!(D && D.M.head.includes(f));
  const moodList = (v) => String(v || "").split("、").map((x) => x.trim()).filter(Boolean);
  const PT = "預定時刻";
  const prepM = (m) => !!m && (m["狀態"] === "準備中" || !m["狀態"]);
  const ptOf = (m) => prepM(m) && /^\d\d:\d\d$/.test(String(m[PT] || "")) ? m[PT] : "";
  let setAsk = null, setPick = false;
  let newM = null, homeCx = null;
  const pdBlank = () => ({ title: "", say: "", pj: "", tag: "", who: [], urg: "" });
  const nmBlank = () => ({ who: "", sel: [], nm: "", code: "", ct: false, date: today(), dpick: false, st: "", et: "", tp: [], fold: null, scope: [], pv: [], back: false, tab: "new", pmore: false, ppl: false, pd: pdBlank(), ev: "", evSt: "", none: false, tm: "", ask: false });
  const nmLast = (c) => D.M.rows.filter((m) => m["對象代號"] === c).reduce((d, m) => (m["日期"] || "") > d ? m["日期"] : d, "");
  const nmKey = (a) => a.slice().sort().join("\n");
  const nmCodes = () => new Set(D.S.rows.map((w) => w["對象代號"]).filter(Boolean));
  const nmCode = () => nmSug2();
  const nmErr = () => {
    const e = nmCheck2();
    return e === "先選跟誰" && selfW() ? "建立會議要先選跟誰" : e;
  };
  const nmTpN = () => {
    const o = nmOrd2();
    return newM.tp.filter((x) => o.includes(x)).length;
  };
  const mOf = (id) => D.M.rows.find((m) => m["會議 id"] === id);
  const isPre = (id) => {
    const t = D.T.rows.find((x) => x["議題 id"] === id);
    return !!t && !!String(t["預記給"] || "").trim() && !D.A.rows.some((a) => a["議題 id"] === id);
  };
  const preFor = (id) => {
    const c = String(topic(id)["預記給"] || "").trim();
    return c && preDue2(c).includes(id) ? c : "";
  };
  async function pkGo(id) {
    const nm = newM;
    if (!nm || nm.pkBusy || !isPre(id)) return;
    nm.pkBusy = true;
    render2();
    let wait;
    try {
      const r = await mcp.callTool(SRV, "get_values", { spreadsheetId: SID, range: "'登記'" }, { cache: false });
      const p = r.payload || {}, v = p.values || p.content && p.content.values || [], h = (v[0] || []).map(String), ii = h.indexOf("議題 id"), ir = h.indexOf("已讀回"), ic = h.indexOf("登記編號"), ie = h.indexOf("等待方");
      if (ii < 0 || ir < 0) throw { code: "登記頁表頭對不上" };
      wait = v.slice(1).filter((a) => String(a[ii] || "") === id && !String(a[ir] || "").trim()).map((a) => [ic >= 0 ? a[ic] : "", ie >= 0 ? a[ie] : ""].filter(Boolean).join(" "));
    } catch (e) {
      nm.pkBusy = false;
      if (newM === nm && nm.pk === id) {
        nm.pkMsg = "讀不到登記頁（" + (e && /^(gh_|http_)/.test(e.code || "") ? why2(e).replace("寫入失敗", "讀取失敗").replace("，恢復後會自動補寫", "") : (e && e.code || "錯誤") + (e && e.message ? "：" + String(e.message).slice(0, 60) : "")) + "），沒撤；等一下再試。";
        render2();
      }
      return;
    }
    nm.pkBusy = false;
    if (newM !== nm || nm.pk !== id) return;
    if (wait.length) {
      nm.pkMsg = "有人在等這件（" + wait.join("、") + "），不能在這裡撤；開對話處理。";
      render2();
      return;
    }
    const t = D.T.rows.find((x) => x["議題 id"] === id);
    if (!t || !isPre(id)) {
      nm.pk = null;
      render2();
      return;
    }
    setCell2("T", t, "狀態", "已結");
    setCell2("T", t, "預記其他", (String(t["預記其他"] || "").trim() ? t["預記其他"] + "\n" : "") + "撤掉：" + today());
    nm.tp = nm.tp.filter((x) => x !== id);
    nm.pv = nm.pv.filter((x) => x !== id);
    nm.pk = null;
    nm.pkMsg = "";
    relNote = "已撤掉預記：" + (t["標題"] || id);
    render2();
  }
  const talkedOut = (id) => {
    const lr = lastRow2(id);
    return !!lr && lr.m["狀態"] !== "取消" && processed2(lr.a, lr.m) && ["完成", "撤掉"].includes(baseRes(lr.a, lr.m));
  };
  const inScope = (t, sc) => !sc.length || pend(t["專案"]) || sc.includes(projOf(t));
  const nmPT = () => /^\d\d:\d\d$/.test(newM.tm || "") ? newM.tm : "";
  let pickPrev = null;
  let drag = null;
  const list = $("list");
  list.addEventListener("click", (e) => {
    if (e.target.closest(".grip")) e.preventDefault();
  }, true);
  list.addEventListener("pointerdown", (e) => {
    const g = e.target.closest(".grip");
    if (!g || ro()) return;
    e.preventDefault();
    const c = g.closest(".item");
    g.classList.add("hold");
    drag = { card: c, g, x: e.clientX, y: e.clientY, timer: setTimeout(() => {
      if (!drag) return;
      drag.on = true;
      c.classList.add("dragging");
      document.body.classList.add("drag");
      try {
        navigator.vibrate && navigator.vibrate(15);
      } catch (_) {
      }
    }, 600) };
    try {
      g.setPointerCapture(e.pointerId);
    } catch (_) {
    }
  });
  list.addEventListener("pointermove", (e) => {
    if (drag && !drag.on) {
      if (Math.abs(e.clientX - drag.x) > 10 || Math.abs(e.clientY - drag.y) > 10) {
        clearTimeout(drag.timer);
        drag.g.classList.remove("hold");
        drag = null;
      }
      return;
    }
    if (!drag) return;
    e.preventDefault();
    const y = e.clientY;
    let before = null;
    for (const c of [...list.querySelectorAll(".item")].filter((c2) => c2 !== drag.card)) {
      const r = c.getBoundingClientRect();
      if (y < r.top + r.height / 2) {
        before = c;
        break;
      }
    }
    if (before) list.insertBefore(drag.card, before);
    else list.appendChild(drag.card);
    list.querySelectorAll(".item .num").forEach((x, i) => x.textContent = i + 1 + ".");
    if (y < 80) window.scrollBy(0, -12);
    else if (y > window.innerHeight - 140) window.scrollBy(0, 12);
  });
  list.addEventListener("pointerup", endDrag2);
  list.addEventListener("pointercancel", endDrag2);
  async function boot() {
    $("notice").innerHTML = "";
    if (!mcp) {
      fail2("這個檢視不能使用 Google Sheets 連接器，所以讀不到會議資料。請在 claude.ai 或 Claude App 裡開這一頁。");
      return;
    }
    try {
      await load();
    } catch (e) {
      fail2(why2(e).replace("寫入失敗", "讀取失敗") + "。按右下角「重試」。" + (pendingCount() ? `這台裝置還有 ${pendingCount()} 筆沒寫進去的變更，讀取成功後會自動補寫。` : ""));
    }
  }
  window.__mtgInit = (cfg, m) => {
    SID = cfg.sid;
    SPEC_ID = cfg.specId;
    SCHED_URL = cfg.schedUrl;
    PROJ = cfg.fixProj;
    PROJID = cfg.fixProjId;
    OWNER = cfg.owner;
    PROJ_ID = cfg.projIds;
    CAL_ID = cfg.calIds;
    mcp = m;
    boot();
  };
  window.__mtgRetry = () => {
    if (!mcp) return;
    if (!D) boot();
    else if (pendingCount()) schedule2(0);
    else showSync2();
  };
  $("notice").innerHTML = '<p class="note">先按「用 Google 登入」，登入後才讀得到會議資料。</p>';
}
