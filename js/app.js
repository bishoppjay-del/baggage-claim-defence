/* Baggage Claim Defence - page logic. Everything stays in the browser (localStorage on this device only). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "bcd_v1";
  var state = { form: { problem: "delayed", regime: "intl", replyDays: "14", att: {}, lines: [{}, {}, {}] }, pir: {} };
  try { var s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.form) state = s; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function today() { var n = new Date(); return n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0"); }

  var PIR = [
    ["bag", "Go to your airline's baggage desk in the arrivals area (the airline, not the airport, handles baggage). Do this before you leave the baggage hall."],
    ["report", "Complete the airline's report (a Property Irregularity Report, PIR). Ask for a copy or a reference number in writing."],
    ["details", "Give the booking reference, flight numbers, baggage tag number, a description of the bag, and where it should be delivered. Provide an email and phone you will answer."],
    ["photos", "For damage: photograph the bag and the damage, with the baggage tag in a photo, before you leave. Ask the airline to note the damage on the report."],
    ["claimform", "Ask for the airline's claim form and its written time limits for claims. Write the limits down."],
    ["keep", "Keep your boarding pass, baggage tag stub and ticket or booking confirmation."],
    ["receipts", "Keep every receipt for essentials you buy while the bag is missing. Ask what the airline will reimburse, and get that in writing."],
    ["notes", "Write down the date, time and name of whoever you spoke to."]
  ];
  var HINT = {
    delayed: "Delayed: file the PIR now, keep receipts for essentials, and make your written complaint within the window for your path (see the clock).",
    damaged: "Damaged: report before leaving the airport if you can. Under Montreal the written complaint window for damage is short (7 days from receipt).",
    lost: "Lost: you need a PIR on file and a written claim. Airlines decide when a bag counts as lost, so ask what their timeline is.",
    unsure: "Not sure: treat it as delayed and file the PIR now. You can change the choice later."
  };
  var RHINT = {
    intl: "International path: Montreal Convention windows and the 1,519 SDR limit are shown below.",
    us: "US domestic path: the Montreal windows and the SDR limit are hidden. The US$4,700 domestic floor (14 CFR 254.4) is shown instead.",
    other: "Other domestic path: no deadline or limit is calculated. Check your airline's conditions of carriage and national law."
  };

  var F = ["name","contact","airline","booking","flights","flightDate","tag","pir","reportDate","replyDays","desc","receivedDate","expectedDate","currency","sdrRate","sdrRateDate"];
  var AT = ["att_pir","att_tag","att_boarding","att_photos","att_receipts"];

  function radio(name, val) { var r = document.getElementsByName(name); for (var i = 0; i < r.length; i++) r[i].checked = r[i].value === val; }
  function radioVal(name) { var r = document.getElementsByName(name); for (var i = 0; i < r.length; i++) if (r[i].checked) return r[i].value; return ""; }

  /* PIR checklist */
  var ul = $("pirList");
  PIR.forEach(function (p) {
    var li = document.createElement("li"); li.className = "chk";
    var cb = document.createElement("input"); cb.type = "checkbox"; cb.id = "pir_" + p[0]; cb.checked = !!state.pir[p[0]];
    cb.addEventListener("change", function () { state.pir[p[0]] = cb.checked; save(); });
    var sp = document.createElement("span"); sp.textContent = p[1];
    li.appendChild(cb); li.appendChild(sp); ul.appendChild(li);
  });

  /* line items */
  function renderLines() {
    var box = $("lines"); box.innerHTML = "";
    state.form.lines.forEach(function (l, i) {
      var row = document.createElement("div"); row.className = "card"; row.style.marginTop = "8px";
      row.innerHTML = '<div class="row"><div><label>Item or cost</label><input type="text" data-i="' + i + '" data-k="desc"></div><div><label>Amount</label><input type="number" min="0" step="0.01" data-i="' + i + '" data-k="amount"></div><div><label>Date bought (optional)</label><input type="date" data-i="' + i + '" data-k="date"></div><div><label class="chk" style="margin-top:34px"><input type="checkbox" data-i="' + i + '" data-k="receipt"> <span>I hold a receipt or proof</span></label></div></div><button type="button" class="sec" data-del="' + i + '">Remove</button>';
      box.appendChild(row);
      Array.prototype.forEach.call(row.querySelectorAll("[data-k]"), function (el) {
        var k = el.getAttribute("data-k");
        if (el.type === "checkbox") el.checked = !!l[k]; else el.value = l[k] || "";
        var h = function () { state.form.lines[i][k] = el.type === "checkbox" ? el.checked : el.value; update(); };
        el.addEventListener("input", h); el.addEventListener("change", h);
      });
      row.querySelector("[data-del]").addEventListener("click", function () { state.form.lines.splice(i, 1); renderLines(); update(); });
    });
  }
  $("addLine").addEventListener("click", function () { state.form.lines.push({}); renderLines(); save(); });

  F.forEach(function (f) { var el = $("f_" + f); if (state.form[f] != null) el.value = state.form[f]; el.addEventListener("input", onForm); el.addEventListener("change", onForm); });
  AT.forEach(function (f) { var el = $("a_" + f); el.checked = !!(state.form.att && state.form.att[f]); el.addEventListener("change", onForm); });
  radio("problem", state.form.problem); radio("regime", state.form.regime);
  Array.prototype.forEach.call(document.querySelectorAll('input[name="problem"],input[name="regime"]'), function (r) { r.addEventListener("change", onForm); });

  function read() {
    var d = { att: {}, lines: state.form.lines };
    F.forEach(function (f) { d[f] = $("f_" + f).value; });
    AT.forEach(function (f) { d.att[f] = $("a_" + f).checked; });
    d.problem = radioVal("problem"); d.regime = radioVal("regime");
    return d;
  }
  function onForm() { state.form = read(); update(); }

  function update() {
    var d = state.form = read(); save();
    $("probHint").textContent = HINT[d.problem] || ""; $("regimeHint").textContent = RHINT[d.regime] || "";
    $("descWrap").style.display = d.problem === "damaged" ? "" : "none";
    $("expWrap").style.display = d.problem === "lost" ? "" : "none";
    $("lbl_received").textContent = d.problem === "damaged" ? "Date you received the damaged bag" : "Date the bag was delivered or made available to you (leave blank if not yet)";
    var intl = d.regime === "intl";
    $("lbl_sdr").style.display = intl ? "" : "none"; $("f_sdrRate").parentNode.parentNode.style.display = intl ? "" : "none";
    var t = today(), dl = BCD.deadline(d, t), cl = $("clock");
    cl.textContent = dl.text; cl.className = "notice" + (dl.kind === "date" && dl.left !== null && dl.left < 0 ? " warn" : "");
    var cap = BCD.capInfo(d), cb = $("capBox");
    if (d.regime === "intl") cb.innerHTML = '<div class="notice"><strong>International (Montreal Convention): 1,519 SDR per passenger</strong> for destruction, loss, damage or delay of baggage, effective 28 December 2024 (Art. 22(2) as revised; ICAO, Canadian Transportation Agency). In general this is the most the airline can be liable for (Art. 22(5) lists narrow exceptions). It is a ceiling on <em>proven</em> loss. It is <strong>not</strong> an amount you are paid. You must show what you lost, and airlines may deduct for age and wear.</div>';
    else if (d.regime === "us") cb.innerHTML = '<div class="notice"><strong>US domestic: US$4,700 per passenger</strong> (14 CFR 254.4). A US airline may not limit its liability for provable damages from lost, damaged or delayed baggage to less than that on covered flights. It is a limit on <em>proven</em> loss, not a payout, and airlines may pay more. This is a different rule from the Montreal limit: do not use the SDR figure for a US domestic trip, and do not use US$4,700 for an international trip.</div>';
    else cb.innerHTML = '<div class="notice"><strong>No figure calculated for other domestic trips.</strong> Limits depend on national law and your airline\'s conditions of carriage (for Australia, the Civil Aviation (Carriers\' Liability) Act 1959 and your airline\'s conditions; for Canada, see the Canadian Transportation Agency link below). Do not apply the Montreal or US figures here.</div>';
    var own = $("capOwn");
    own.textContent = (cap.own !== null) ? "Using the rate you entered" + (d.sdrRateDate ? " (" + d.sdrRateDate + ")" : "") + ", 1,519 SDR is about " + (d.currency ? d.currency + " " : "") + cap.own.toFixed(2) + ". Indicative only. It moves with the exchange rate." : "";
    var st = BCD.lineStats(d);
    $("totals").textContent = st.lines.length ? "Total: " + (d.currency ? d.currency + " " : "") + st.total.toFixed(2) + " · with receipt or proof: " + st.withReceipt.toFixed(2) + " · without: " + st.noReceipt.toFixed(2) : "No lines yet.";
    var ck = $("checks"); ck.innerHTML = "";
    BCD.checks(d, t).forEach(function (m) { var li = document.createElement("li"); li.className = "warn"; li.textContent = m; ck.appendChild(li); });
    $("letter").value = BCD.buildLetter(d, t);
  }

  $("copyLetter").addEventListener("click", function () {
    var t = $("letter"); t.select();
    var done = function () { $("copyMsg").textContent = "Copied. Paste it into your email."; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, function () { document.execCommand("copy"); done(); });
    else { document.execCommand("copy"); done(); }
  });
  $("dlLetter").addEventListener("click", function () {
    var blob = new Blob([$("letter").value], { type: "text/plain" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "baggage-claim-letter.txt"; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  });
  $("printLetter").addEventListener("click", function () { $("printCopy").textContent = $("letter").value; document.body.classList.add("print-letter"); window.print(); document.body.classList.remove("print-letter"); });
  $("resetAll").addEventListener("click", function () { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); });

  renderLines(); update();
})();
