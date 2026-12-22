/* OTA True-Net & Direct-Price Calculator — the browser interface.
   All arithmetic lives in OtaNet (assets/net.js); this file only moves strings between
   the form and the page, and names the rate and base behind every amount it prints.
   No network calls, no storage. */
(function () {
  "use strict";

  var N = window.OtaNet;
  var market = "IN";
  var compared = [];   // comparison rows: this tab's memory only, never stored

  var FIELDS = ["tariff", "roomTaxRate", "commissionRate", "commissionTaxRate",
    "gatewayRate", "gatewayFixed", "withholdingRate", "directGatewayRate", "directGatewayFixed"];
  var SELECTS = ["commissionBase", "withholdingBase", "gatewayBase"];

  function byId(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function setAll(sel, text) {
    var ns = document.querySelectorAll(sel);
    for (var i = 0; i < ns.length; i++) ns[i].textContent = text;
  }
  function money(x) { return N.formatMoney(x, market); }
  function rate(r) { return N.formatRate(r) + "%"; }
  function show(node, on) { if (node) node.hidden = !on; }

  /* ---------- the form ---------- */

  function readForm() {
    var raw = {
      market: market,
      channel: byId("channel").value.trim(),
      taxOnCommission: byId("taxOnCommission").checked,
      directTariff: byId("directTariff").value
    };
    for (var i = 0; i < FIELDS.length; i++) raw[FIELDS[i]] = byId(FIELDS[i]).value;
    for (var j = 0; j < SELECTS.length; j++) raw[SELECTS[j]] = byId(SELECTS[j]).value;
    return raw;
  }

  function applyMarket() {
    var m = N.MARKETS[market];
    setAll(".cursym", m.symbol);
    setAll(".minorunit", m.minor);
    byId("h-roomtax").textContent = m.roomTax + " — check current rules";
    byId("h-commtax").textContent = m.commissionTax + " — count it as a cost";
    byId("h-withholding").textContent = m.withholding;
    var rules = N.RULES[market];
    byId("rule-roomtax").textContent = rules.roomTax;
    byId("rule-commtax").textContent = rules.commissionTax;
    byId("rule-withholding").textContent = rules.withholding;
    byId("roomTaxRate").placeholder = "e.g. " + rules.roomTaxExample;
    byId("withholdingRate").placeholder = "e.g. " + rules.withholdingExample;
    var btns = document.querySelectorAll("[data-market]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-market") === market ? "true" : "false");
    }
  }

  /* ---------- breakdown rows ---------- */

  // One row: label (+ the rule it came from), and the amount. `kind` picks the shared
  // row styling: "total" for a sum, "sub" for a subtotal, "" for a plain line.
  function addRow(tbody, label, ruleText, amount, kind) {
    var tr = el("tr", kind || "");
    var td = el("td", null, label);
    if (ruleText) td.appendChild(el("span", "rule", ruleText));
    tr.appendChild(td);
    var num = el("td", "num", amount === null ? "—" : money(amount));
    // Red is for a total that actually went negative, not for every ordinary deduction.
    if (amount !== null && amount < 0n && (kind === "total" || kind === "sub")) num.classList.add("neg");
    tr.appendChild(num);
    tbody.appendChild(tr);
    return tr;
  }

  function renderChain(r) {
    var c = r.ota, v = r.input, tb = byId("chain");
    tb.textContent = "";

    addRow(tb, "Room tariff", "your rate on this channel", c.tariff, "");
    addRow(tb, "Room tax charged to the guest",
      rate(v.roomTaxRate) + " of the tariff — your own output tax", c.roomTax, "");
    addRow(tb, "Guest pays on the channel", null, c.guest, "total");

    addRow(tb, "− Commission",
      rate(v.commissionRate) + " of " + N.BASE_LABEL[c.commissionBase] + " = " + money(c.commissionBaseAmt),
      -c.commission, "");
    if (c.commissionTax === null) {
      addRow(tb, "− Tax on the commission", "excluded — you claim it back as input credit", null, "");
    } else {
      addRow(tb, "− Tax on the commission",
        rate(v.commissionTaxRate) + " of the commission (" + money(c.commission) + ")",
        -c.commissionTax, "");
    }
    addRow(tb, "− " + N.MARKETS[market].withholding,
      rate(v.withholdingRate) + " of " + N.BASE_LABEL[c.withholdingBase] + " = " + money(c.withholdingBaseAmt),
      -c.withholding, "");
    addRow(tb, "Channel payout to you", "what the channel remits, room tax included", c.payout, "sub");

    addRow(tb, "− Payment fee",
      rate(v.gatewayRate) + " of " + N.BASE_LABEL[c.gatewayBase] + " = " + money(c.gatewayBaseAmt) +
      (v.gatewayFixed > 0n ? ", plus " + money(v.gatewayFixed) : ""),
      -c.gatewayFee, "");
    addRow(tb, "− Room tax you remit", "never your money — it passes through you", -c.roomTax, "");
    addRow(tb, "Cash you keep now", null, c.cash, "sub");
    addRow(tb, "+ Tax held back at source", "credited to your tax account, so it is still yours", c.withholding, "");
    addRow(tb, "True net per booking", null, c.net, "total");

    var notes = byId("rule-notes");
    notes.textContent = "";
    show(notes, r.notes.length > 0);
    for (var i = 0; i < r.notes.length; i++) notes.appendChild(el("p", null, r.notes[i]));

    byId("net-main").textContent = money(c.net);
    byId("net-main").classList.toggle("neg", c.net < 0n);
    byId("net-sub").textContent = c.net < 0n
      ? "This booking costs you " + money(-c.net) + " more than it brings in."
      : "You keep " + N.formatRate(c.netShare) + "% of the " + money(c.guest) + " the guest pays.";
  }

  /* ---------- the band ---------- */

  function renderBand(r) {
    var b = r.band, empty = byId("band-empty"), body = byId("band-body");
    byId("direct-chain").textContent = "";
    byId("band-at").textContent = "";

    if (!b.ok) {
      show(body, false);
      empty.hidden = false;
      empty.textContent = "";
      var msg = el("strong");
      var p = el("p");
      if (b.reason === "missing-direct") {
        msg.textContent = "No band yet. ";
        p.textContent = "Enter " + b.missing.join(" and ").toLowerCase() +
          " to see what a direct booking would have to charge. Cash or bank transfer: enter 0.";
      } else if (b.reason === "direct-costs-more") {
        msg.textContent = "No direct price beats this channel for both of you. ";
        p.textContent = "Even charging the guest exactly what the channel charges, a direct booking " +
          "nets you " + money(b.matchNet) + " against the " + money(b.otaNet) + " this channel pays you. " +
          "Your own payment fee costs you more than this channel's commission does.";
      } else if (b.reason === "no-room") {
        msg.textContent = "The band is empty. ";
        p.textContent = "The only direct price that matches this channel is the channel's own price (" +
          money(N.directChain(r.input, b.floorTariff).guest) + "). There is nothing left over to share " +
          "with the guest.";
      } else {
        msg.textContent = "Could not solve for a break-even direct price. ";
        p.textContent = "With these fee percentages the direct net does not rise with the price, so " +
          "there is no single break-even. Check the payment fee figures — the tool will not guess one.";
      }
      empty.appendChild(msg);
      empty.appendChild(p);
      return;
    }

    empty.hidden = true;
    show(body, true);
    byId("band-floor").textContent = money(b.floorGuest);
    byId("band-floor-tariff").textContent = money(b.floorTariff);
    byId("band-ceil").textContent = money(b.ceilGuest);
    byId("band-ceil-tariff").textContent = money(b.ceilTariff);
    byId("band-width").textContent = "Anywhere between " + money(b.floorGuest) + " and " +
      money(b.ceilGuest) + " all-in, both of you come out ahead: there is " + money(b.guestRoom) +
      " of guest saving and up to " + money(b.ownerRoom) + " of extra net to divide between you. " +
      "Where you sit in that band is your call." +
      // A floor of zero is arithmetic, not a price: say why before anyone reads it as one.
      (b.otaNet < 0n ? " This channel leaves you " + money(-b.otaNet) + " out of pocket on the " +
        "booking, so every direct price beats it and the floor below is simply zero \u2014 it is not " +
        "a price to charge." : "");

    // the midpoint of the band, without the currency symbol: a hint, not a recommendation
    byId("directTariff").placeholder = money((b.floorTariff + b.ceilTariff) / 2n).slice(1);

    var pt = r.point;
    var pills = byId("band-at");
    pills.appendChild(el("span", "pill reg", "Guest pays " + money(pt.direct.guest) + " all-in"));
    pills.appendChild(el("span", "pill", (pt.ownerGain >= 0n ? "You gain " : "You lose ") +
      money(pt.ownerGain < 0n ? -pt.ownerGain : pt.ownerGain) + " per booking"));
    pills.appendChild(el("span", "pill", (pt.guestSaving >= 0n ? "Guest saves " : "Guest pays ") +
      money(pt.guestSaving < 0n ? -pt.guestSaving : pt.guestSaving) +
      (pt.guestSaving < 0n ? " more than on the channel" : "")));
    if (!pt.bothBetter) {
      pills.appendChild(el("span", "pill", "Outside the band — one of you is worse off here"));
    }

    show(byId("direct-note"), !!r.directNote);
    byId("direct-note").textContent = r.directNote;

    var d = pt.direct, tb = byId("direct-chain");
    addRow(tb, "Direct tariff", "your price, before room tax", d.tariff, "");
    addRow(tb, "Room tax charged to the guest", rate(d.roomTaxRate) + " of the tariff", d.roomTax, "");
    addRow(tb, "Guest pays you direct", null, d.guest, "total");
    addRow(tb, "− Your own payment fee",
      rate(r.input.directGatewayRate) + " of the guest total" +
      (r.input.directGatewayFixed > 0n ? ", plus " + money(r.input.directGatewayFixed) : ""),
      -d.gatewayFee, "");
    addRow(tb, "− Room tax you remit", "never your money — it passes through you", -d.roomTax, "");
    addRow(tb, "Your net on a direct booking", "against " + money(b.otaNet) + " on the channel", d.net, "total");
  }

  /* ---------- the comparison ---------- */

  function renderCompare() {
    var tb = byId("compare"), table = byId("compare-table");
    tb.textContent = "";
    show(table, compared.length > 0);
    byId("compare-empty").hidden = compared.length > 0;
    for (var i = 0; i < compared.length; i++) {
      (function (row, idx) {
        var tr = el("tr");
        tr.appendChild(el("td", null, row.name));
        tr.appendChild(el("td", "num", N.formatMoney(row.guest, row.market)));
        tr.appendChild(el("td", "num", N.formatMoney(row.commission, row.market)));
        var net = el("td", "num", N.formatMoney(row.net, row.market));
        if (row.net < 0n) net.classList.add("neg");
        tr.appendChild(net);
        tr.appendChild(el("td", "num", N.formatRate(row.share) + "%"));
        tr.appendChild(el("td", "num", row.floor === null ? "—" : N.formatMoney(row.floor, row.market)));
        var rm = el("td", "num");
        var btn = el("button", "rm", "remove");
        btn.type = "button";
        btn.addEventListener("click", function () { compared.splice(idx, 1); renderCompare(); });
        rm.appendChild(btn);
        tr.appendChild(rm);
        // On a phone the row stacks, and each figure needs its heading beside it.
        var heads = table.querySelectorAll("th");
        for (var c = 1; c < 6; c++) tr.children[c].setAttribute("data-label", heads[c].textContent);
        tb.appendChild(tr);
      })(compared[i], i);
    }
  }

  /* ---------- render ---------- */

  function render() {
    var r = N.evaluate(readForm());
    var confirmed = byId("confirmed").checked;
    byId("stamp").textContent = confirmed
      ? "Rates confirmed by you against your contract and the current rules."
      : "WORKING DRAFT — the rates below are unconfirmed. Tick the box in the form once you have checked each one.";

    var errs = byId("errors");
    show(errs, (r.errors || []).length > 0);
    errs.textContent = (r.errors || []).join(" ");

    if (!r.ok) {
      byId("net-main").textContent = "—";
      byId("net-main").classList.remove("neg");
      byId("net-sub").textContent = "No net is shown until every rate is entered.";
      show(byId("chain-table"), false);
      show(byId("chain-foot"), false);
      show(byId("rule-notes"), false);
      byId("chain").textContent = "";
      byId("blocked").hidden = false;
      byId("blocked-why").textContent = r.missing.length
        ? "A blank rate is not a zero, so nothing is calculated. Still needed:"
        : "Fix the entries above and the net will appear.";
      var ul = byId("blocked-list");
      ul.textContent = "";
      for (var i = 0; i < r.missing.length; i++) ul.appendChild(el("li", null, r.missing[i]));
      show(byId("band-body"), false);
      byId("band-empty").hidden = false;
      byId("band-empty").textContent = "Enter the rates above to see the band.";
      return;
    }

    byId("blocked").hidden = true;
    show(byId("chain-table"), true);
    show(byId("chain-foot"), true);
    renderChain(r);
    renderBand(r);
  }

  /* ---------- wiring ---------- */

  for (var i = 0; i < FIELDS.length; i++) byId(FIELDS[i]).addEventListener("input", render);
  for (var j = 0; j < SELECTS.length; j++) byId(SELECTS[j]).addEventListener("change", render);
  byId("directTariff").addEventListener("input", render);
  byId("channel").addEventListener("input", render);
  byId("confirmed").addEventListener("change", render);
  byId("taxOnCommission").addEventListener("change", function () {
    show(byId("commtax-field"), byId("taxOnCommission").checked);
    render();
  });

  var mBtns = document.querySelectorAll("[data-market]");
  for (var k = 0; k < mBtns.length; k++) {
    mBtns[k].addEventListener("click", (function (node) {
      return function () {
        var next = node.getAttribute("data-market");
        if (!N.MARKETS[next] || next === market) return;
        market = next;
        // Rates checked against one market's rules say nothing about the other's.
        N.MARKET_RATES.forEach(function (id) { byId(id).value = ""; });
        byId("confirmed").checked = false;
        applyMarket();
        render();
      };
    })(mBtns[k]));
  }

  byId("add").addEventListener("click", function () {
    var r = N.evaluate(readForm());
    if (!r.ok) {
      byId("compare-empty").hidden = false;
      byId("compare-empty").textContent = "Nothing to add: this channel has no net yet.";
      return;
    }
    compared.push({
      name: byId("channel").value.trim() || "Channel " + (compared.length + 1),
      market: market,
      guest: r.ota.guest,
      commission: r.ota.commission,
      net: r.ota.net,
      share: r.ota.netShare,
      floor: r.band.ok ? r.band.floorGuest : null
    });
    byId("compare-empty").textContent = "No channels added yet.";
    renderCompare();
  });

  byId("print").addEventListener("click", function () { window.print(); });

  byId("reset").addEventListener("click", function () {
    for (var n = 0; n < FIELDS.length; n++) byId(FIELDS[n]).value = "";
    byId("channel").value = "";
    byId("directTariff").value = "";
    byId("taxOnCommission").checked = true;
    byId("confirmed").checked = false;
    show(byId("commtax-field"), true);
    for (var s = 0; s < SELECTS.length; s++) byId(SELECTS[s]).selectedIndex = 0;
    render();
  });

  show(byId("commtax-field"), byId("taxOnCommission").checked);
  applyMarket();
  render();
  renderCompare();
})();
