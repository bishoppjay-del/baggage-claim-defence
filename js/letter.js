/* Baggage Claim Defence - letter + deadline logic. Pure functions. Runs in the browser and in node (for QA). Nothing is uploaded. */
(function (root) {
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var DAY = 86400000;
  function parse(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
  function fmtDate(iso) { var t = parse(iso); if (t === null) return iso || ""; var d = new Date(t); return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
  function addDays(iso, n) { var t = parse(iso); if (t === null) return ""; var d = new Date(t + n * DAY); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); }
  function daysBetween(a, b) { var x = parse(a), y = parse(b); return (x === null || y === null) ? null : Math.round((y - x) / DAY); }
  function ph(v, label) { v = (v || "").toString().trim(); return v ? v : "[" + label + "]"; }
  function num(v) { var n = parseFloat((v || "").toString().replace(/,/g, "")); return isFinite(n) ? n : 0; }
  function money(cur, n) { return (cur ? cur + " " : "") + n.toFixed(2); }

  /* Official figures. Sources are listed on the page and in the kit guide. */
  var FIG = { SDR_CAP: 1519, SDR_FROM: "28 December 2024", US_DOMESTIC_FLOOR: 4700, DAMAGE_DAYS: 7, DELAY_DAYS: 21, LOST_DAYS: 21, ACTION_YEARS: 2 };

  /* Deadline clock. Only the Montreal Convention windows are computed; other regimes get no invented number. */
  function deadline(d, today) {
    var out = { kind: "none", text: "", date: "", left: null };
    if (d.regime !== "intl") {
      out.kind = "contract";
      out.text = d.regime === "us"
        ? "US domestic: the Montreal windows do not apply. Your airline's contract of carriage sets its own claim deadline. Find it in the airline's conditions or on its baggage claim page and write it down. Do not wait."
        : "Domestic outside the US: no deadline is calculated here. Check your airline's conditions of carriage and the national law that applies (for Australia, the Civil Aviation (Carriers' Liability) Act 1959 and the official Section 6 guide). Official guidance says strict time limits often apply.";
      return out;
    }
    if (d.problem === "damaged") {
      if (!parse(d.receivedDate)) { out.kind = "need"; out.text = "Enter the date you received the bag. Montreal Convention Art. 31(2): complain in writing forthwith after discovering damage, and at the latest within 7 days of receipt."; return out; }
      out.kind = "date"; out.date = addDays(d.receivedDate, FIG.DAMAGE_DAYS); out.label = "Damage: written complaint no later than";
    } else if (d.problem === "delayed" || d.problem === "unsure") {
      if (!parse(d.receivedDate)) { out.kind = "need"; out.text = "Enter the date the bag was delivered or made available to you. Montreal Convention Art. 31(2): for delay, the written complaint must be made within 21 days of that date. If the bag has not arrived yet, send your written claim now anyway."; return out; }
      out.kind = "date"; out.date = addDays(d.receivedDate, FIG.DELAY_DAYS); out.label = "Delay: written complaint no later than";
    } else if (d.problem === "lost") {
      var due = parse(d.expectedDate) ? addDays(d.expectedDate, FIG.LOST_DAYS) : "";
      out.kind = "lost";
      out.text = "Lost: under Art. 17(3), if the airline admits the loss, or the bag has not arrived 21 days after it ought to have arrived, you can enforce your rights under the contract of carriage." + (due ? " For your dates that is " + fmtDate(due) + ". " : " Enter the date the bag should have arrived to see it. ") + "There is no single Art. 31 date for a bag that never arrives, so send your written claim as early as you can and keep your PIR.";
      out.date = due; if (due && today) out.left = daysBetween(today, due);
      return out;
    }
    if (today) out.left = daysBetween(today, out.date);
    out.text = out.label + " " + fmtDate(out.date) + (out.left === null ? "" : out.left >= 0 ? " (" + out.left + " day" + (out.left === 1 ? "" : "s") + " left)" : " (" + (-out.left) + " day" + (out.left === -1 ? "" : "s") + " ago, already passed)") + ". Calculated from the date you entered. Complain as early as you can.";
    return out;
  }

  function lineStats(d) {
    var lines = (d.lines || []).filter(function (l) { return (l.desc || "").trim() || num(l.amount); });
    var total = 0, withR = 0;
    lines.forEach(function (l) { var a = num(l.amount); total += a; if (l.receipt) withR += a; });
    return { lines: lines, total: total, withReceipt: withR, noReceipt: total - withR, noReceiptCount: lines.filter(function (l) { return !l.receipt; }).length };
  }

  function capInfo(d) {
    var rate = num(d.sdrRate);
    if (d.regime === "intl") return { label: "Montreal Convention limit: " + FIG.SDR_CAP + " SDR per passenger (from " + FIG.SDR_FROM + ")", own: rate > 0 ? FIG.SDR_CAP * rate : null, ownLabel: "1,519 SDR x your rate" };
    if (d.regime === "us") return { label: "US domestic: an airline may not limit its liability below US$" + FIG.US_DOMESTIC_FLOOR.toLocaleString("en-US") + " per passenger (14 CFR 254.4)", own: null };
    return { label: "No figure calculated for this path", own: null };
  }

  function checks(d, today) {
    var c = [], st = lineStats(d);
    if (!(d.pir || "").trim()) c.push("No PIR / airline report reference entered, so the letter does not mention one. If you did not file one, tell the airline in writing when and how you first reported the problem. Do not invent a reference.");
    var dl = deadline(d, today);
    if (dl.kind === "date" && dl.left !== null && dl.left < 0) c.push("The Montreal Art. 31 window calculated from your date has passed. Art. 31(4) says no action lies against the carrier if no complaint is made in time (except for fraud). If you already complained in writing earlier, say when and attach proof.");
    else if (dl.kind === "date" && dl.left !== null && dl.left <= 2) c.push("Very little time left on the Montreal window. Send the written complaint today.");
    if (!st.lines.length) c.push("No costs or items entered. The letter will say you will send an itemised list. Add lines so the airline can assess the claim.");
    if (st.noReceiptCount) c.push(st.noReceiptCount + " line" + (st.noReceiptCount === 1 ? " has" : "s have") + " no receipt ticked. The letter says so plainly. Only claim what you actually bought or owned.");
    var cap = capInfo(d);
    if (cap.own !== null && st.total > cap.own) c.push("Your total (" + money(d.currency, st.total) + ") is above the limit in your own conversion (" + cap.own.toFixed(2) + "). The limit is the most the airline can be liable for. It is not what you are owed.");
    if (d.regime === "us" && num(d.sdrRate) > 0) c.push("You entered an SDR rate but picked US domestic. The SDR figure applies to Montreal Convention travel only. Do not mix the two.");
    return c;
  }

  var HAPPENED = {
    delayed: function (d) { var r = d.receivedDate ? "It was delivered or made available to me on " + fmtDate(d.receivedDate) + "." : "As at the date of this letter it has not been delivered to me."; return "My checked bag did not arrive with me on the flight above. " + r; },
    unsure: function (d) { return HAPPENED.delayed(d); },
    damaged: function (d) { var s = "My checked bag was damaged in carriage. I received it on " + ph(d.receivedDate ? fmtDate(d.receivedDate) : "", "date received") + "."; if ((d.desc || "").trim()) s += " The damage is: " + d.desc.trim() + "."; return s; },
    lost: function (d) { return "My checked bag did not arrive and, as at the date of this letter, has not been found or delivered to me."; }
  };
  var REGIME = {
    intl: "This is my written complaint and claim. I am making it in writing for the purposes of Article 31 of the Montreal Convention, to the extent that Convention applies to my journey, and under your conditions of carriage.",
    us: "This is my written complaint and claim under your conditions of carriage for domestic travel and the US Department of Transportation rules that apply to domestic baggage liability (14 CFR Part 254), to the extent they apply.",
    other: "This is my written complaint and claim under your conditions of carriage and the law that applies to my journey."
  };
  var ATTACH = { att_pir: "copy of the airline's baggage report (PIR)", att_tag: "photo or copy of the baggage tag", att_boarding: "boarding pass and booking confirmation", att_photos: "photos of the bag and any damage", att_receipts: "receipts for the amounts claimed" };

  function buildLetter(d, today) {
    var L = [], st = lineStats(d), prob = d.problem || "delayed", reg = d.regime || "intl";
    var airline = ph(d.airline, "airline name");
    L.push("Subject: Written baggage complaint and claim - " + airline + " - booking " + ph(d.booking, "booking reference") + " - " + ({ delayed: "delayed", unsure: "delayed", damaged: "damaged", lost: "lost" }[prob]) + " checked bag");
    L.push(""); L.push("To: " + airline + " - Baggage Claims / Customer Relations"); L.push("Date: " + (today ? fmtDate(today) : "[date]")); L.push("");
    var ref = "Re: Booking " + ph(d.booking, "booking reference") + "; flight(s) " + ph(d.flights, "flight numbers") + " on " + ph(d.flightDate ? fmtDate(d.flightDate) : "", "flight date");
    if ((d.tag || "").trim()) ref += "; bag tag " + d.tag.trim();
    if ((d.pir || "").trim()) ref += "; baggage report (PIR) reference " + d.pir.trim();
    L.push(ref + "."); L.push("");
    L.push("Dear " + airline + ","); L.push("");
    L.push(HAPPENED[prob](d)); L.push("");
    if ((d.pir || "").trim()) { L.push("I reported this to your airline" + (d.reportDate ? " on " + fmtDate(d.reportDate) : "") + ". The report reference is " + d.pir.trim() + "."); L.push(""); }
    else if (d.reportDate) { L.push("I reported this to your airline on " + fmtDate(d.reportDate) + "."); L.push(""); }
    L.push(REGIME[reg]); L.push("");
    if (st.lines.length) {
      L.push("I claim the following. I am claiming only for things I actually bought or owned:");
      st.lines.forEach(function (l, i) {
        var a = num(l.amount);
        L.push((i + 1) + ". " + (l.desc || "").trim() + (l.date ? " (" + fmtDate(l.date) + ")" : "") + " - " + money(d.currency, a) + " - " + (l.receipt ? "receipt held" : "no receipt held"));
      });
      L.push("Total claimed: " + money(d.currency, st.total) + " (receipts held for " + money(d.currency, st.withReceipt) + "; no receipt for " + money(d.currency, st.noReceipt) + ").");
      L.push("I understand the amount is subject to proof of loss and to any limit of liability that applies.");
    } else {
      L.push("I have not yet itemised my costs. I will send an itemised list with receipts where I hold them. Please confirm how and by when you need them.");
    }
    L.push(""); L.push("Please:");
    var n = 1;
    L.push(n++ + ". confirm in writing that you have received this complaint and claim;");
    L.push(n++ + ". send me your written decision, and if you decline or reduce any part, the reason and the clause of your conditions or the law you rely on;");
    L.push(n++ + ". show me how any amount offered is calculated, including any deduction for age or wear;");
    if (reg === "us" && (prob === "lost" || prob === "delayed" || prob === "unsure")) L.push(n++ + ". if I paid a fee to check this bag, confirm in writing whether it will be refunded;");
    L.push(n++ + ". tell me what else you need from me.");
    L.push("");
    var rd = parseInt(d.replyDays, 10);
    L.push("I would appreciate a written reply within " + (rd > 0 ? rd : 14) + " days of the date of this letter. That is my request, not a legal deadline. If my bag is found or delivered I will tell you straight away. I reserve my rights.");
    var att = Object.keys(ATTACH).filter(function (k) { return d.att && d.att[k]; }).map(function (k) { return ATTACH[k]; });
    L.push("");
    if (att.length) { L.push("Enclosed: " + att.join("; ") + "."); L.push(""); }
    L.push("Yours faithfully,"); L.push(""); L.push(ph(d.name, "your full name")); L.push(ph(d.contact, "your email, phone and postal address"));
    return L.join("\n");
  }

  var api = { FIG: FIG, parse: parse, fmtDate: fmtDate, addDays: addDays, daysBetween: daysBetween, deadline: deadline, lineStats: lineStats, capInfo: capInfo, checks: checks, buildLetter: buildLetter, ATTACH: ATTACH };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.BCD = api;
})(typeof window !== "undefined" ? window : this);
