/* OTA True-Net & Direct-Price Calculator — pure logic, no DOM, no network.

   Money is BigInt paise/centavos. Rates are BigInt with 3 decimal places (RS units
   per 1%), so 18% is 18000n and 100% is HUNDRED. Every money figure is a whole
   minor unit, rounded HALF AWAY FROM ZERO, and each deduction is rounded before the
   next one is taken from it — the way a commission invoice and a payout statement
   actually round. The net is the subtraction of the rounded lines from the guest
   total, so no rounding residue can hide inside it.

   No rate is filled in. Commission, fees, withholding and tax rates are all the
   operator's own input: a blank rate yields NO net, never a zero. RULES holds today's
   published tax rates, only to show as hints and to question an entry that differs.

   Works as a browser global (window.OtaNet) and a CommonJS module. */
(function (root) {
  "use strict";

  var RS = 1000n;              // rate units per 1%
  var HUNDRED = 100n * RS;     // 100%
  var MAX_MONEY = 10n ** 13n;  // 1,000 crore in paise — far beyond one room night

  /* Published tax rates, checked 22 December 2026. The only place they live in the code;
     the README rules table repeats them with their source links.
       IN room GST: from 22 September 2025, GST Council FAQ of September 2025, Q71 (12% and 18% before)
       IN GST TCS:  Notification 15/2024-Central Tax, 0.5% in total from 10 July 2024 (1% before)
       IN income tax: Income-tax Act 2025 s.393(1), 0.1%, from 1 April 2026 (s.194-O before)
       PH room tax: Tax Code s.108 (VAT 12%) and s.116 (percentage tax 3%)
       PH platform withholding: RR 16-2023 as amended by RR 5-2025, 0.5% */
  var RULES = {
    IN: {
      slabTariff: 750000n, lowRate: 5n * RS, highRate: 18n * RS,
      roomTaxExample: "5", withholdingExample: "0.5",
      roomTax: "Since 22 September 2025: 5% on a room at ₹7,500 a night or less, 18% above that. " +
        "Until then it was 12% and 18%.",
      commissionTax: "At the 5% room rate you cannot claim this tax back, so leave it ticked. Untick it " +
        "only if you are GST-registered, your room is taxed at 18% and you claim the credit.",
      withholding: "GST collection is 0.5% of the tariff since 10 July 2024 (it was 1%). Income tax of " +
        "0.1% of the gross sale is separate: add it if your statement shows it. Both are credited to you, so they are " +
        "cash held back, not a cost."
    },
    PH: {
      roomTaxExample: "12", withholdingExample: "0.5",
      roomTax: "12% VAT if you are VAT-registered or sell more than ₱3,000,000 a year. Otherwise enter 0. " +
        "The 3% percentage tax (none if you chose the 8% income tax) is on your own receipts, not added to " +
        "the guest's bill, so take it off the net yourself.",
      commissionTax: "Untick it only if you are VAT-registered and claim it back as input VAT.",
      withholding: "0.5% of what the platform remits to you, once your receipts from all platforms pass " +
        "₱500,000 a year. You credit it with BIR Form 2307, so it is cash held back, not a cost."
    }
  };

  var MARKETS = {
    IN: {
      currency: "INR", minor: "paise", symbol: "₹", grouping: "indian",
      roomTax: "GST on the room tariff",
      commissionTax: "GST the channel charges on its commission",
      withholding: "TCS / tax collected at source by the channel"
    },
    PH: {
      currency: "PHP", minor: "centavos", symbol: "₱", grouping: "western",
      roomTax: "VAT on the room",
      commissionTax: "VAT the channel charges on its commission",
      withholding: "withholding tax deducted by the channel"
    }
  };

  var BASE_LABEL = {
    gross: "the guest total (tariff + room tax)",
    net: "the tariff only (before room tax)",
    guest: "the guest total",
    payout: "the channel's payout to you"
  };

  /* ---------- parsing and money ---------- */

  function isBlank(text) { return String(text == null ? "" : text).trim() === ""; }

  // Non-negative decimal string -> BigInt with `dp` decimal places. Commas ignored.
  // Blank or malformed -> null (the caller decides which it was). Extra digits round half up.
  function parseScaled(text, dp) {
    var t = String(text == null ? "" : text).trim().replace(/,/g, "");
    if (t === "") return null;
    var m = /^(\d*)(?:\.(\d*))?$/.exec(t);
    if (!m || (m[1] === "" && !m[2])) return null;
    var frac = m[2] || "";
    var v = BigInt((m[1] || "0") + (frac + "0".repeat(dp)).slice(0, dp));
    if (frac.length > dp && frac.charCodeAt(dp) >= 53) v += 1n; // '5'..'9'
    return v;
  }
  function parseMoney(t) { return parseScaled(t, 2); }
  function parseRate(t) { return parseScaled(t, 3); }

  // Integer division rounded half away from zero. d > 0.
  function divRound(n, d) {
    var neg = n < 0n;
    var a = neg ? -n : n;
    var q = (2n * a + d) / (2n * d);
    return neg ? -q : q;
  }
  function pct(amount, rate) { return divRound(amount * rate, HUNDRED); }

  function group(digits, style) {
    if (style === "indian") {
      if (digits.length <= 3) return digits;
      return digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + digits.slice(-3);
    }
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function formatMoney(minor, market) {
    var m = MARKETS[market] || MARKETS.IN;
    var neg = minor < 0n;
    var a = neg ? -minor : minor;
    var frac = (a % 100n).toString().padStart(2, "0");
    return (neg ? "−" : "") + m.symbol + group((a / 100n).toString(), m.grouping) + "." + frac;
  }
  function formatRate(rate) {
    var neg = rate < 0n;
    var a = neg ? -rate : rate;
    var frac = (a % RS).toString().padStart(3, "0").replace(/0+$/, "");
    return (neg ? "−" : "") + (a / RS).toString() + (frac ? "." + frac : "");
  }
  // share of a whole, as a rate (3 dp); 0 when the whole is 0
  function shareOf(part, whole) { return whole > 0n ? divRound(part * HUNDRED, whole) : 0n; }

  /* ---------- the deduction chain ----------

     ORDER MATTERS, so every base is an explicit choice, not a convention:

       room tax      = tariff x roomTaxRate            (the guest pays it on top)
       guest total   = tariff + room tax
       commission    = commissionBase x commissionRate  (gross = guest total, net = tariff)
       tax on comm.  = commission x commissionTaxRate   (null = excluded from the chain)
       withholding   = withholdingBase x withholdingRate
       payout        = guest total - commission - tax on commission - withholding
       gateway fee   = gatewayBase x gatewayRate + fixed  (guest total, or the payout)
       CASH NOW      = payout - room tax you remit - gateway fee
       TRUE NET      = cash now + withholding

     Tax held back at source is not a cost: it is credited to the owner's own tax account
     (GST cash ledger and income tax in India, BIR Form 2307 in the Philippines).

     The room tax is shown twice on purpose: once as what the guest pays on top of the
     tariff, once as what leaves again when it is remitted. It was never the owner's money.  */

  function chain(v) {
    var tariff = v.tariff;
    var roomTax = pct(tariff, v.roomTaxRate);
    var guest = tariff + roomTax;

    var commissionBaseAmt = v.commissionBase === "gross" ? guest : tariff;
    var commission = pct(commissionBaseAmt, v.commissionRate);

    var commissionTax = v.commissionTaxRate === null ? null : pct(commission, v.commissionTaxRate);

    var withholdingBaseAmt = v.withholdingBase === "gross" ? guest : tariff;
    var withholding = pct(withholdingBaseAmt, v.withholdingRate);

    var payout = guest - commission - (commissionTax === null ? 0n : commissionTax) - withholding;

    // A payout can go negative once fees exceed the rate; a percentage of a negative
    // payout would read as a refund from the gateway, which never happens.
    var gatewayBaseAmt = v.gatewayBase === "guest" ? guest : (payout > 0n ? payout : 0n);
    var gatewayFee = pct(gatewayBaseAmt, v.gatewayRate) + v.gatewayFixed;

    var cash = payout - roomTax - gatewayFee;
    var net = cash + withholding;

    return {
      tariff: tariff,
      roomTaxRate: v.roomTaxRate,
      roomTax: roomTax,
      guest: guest,
      commission: commission,
      commissionBase: v.commissionBase,
      commissionBaseAmt: commissionBaseAmt,
      commissionTax: commissionTax,
      withholding: withholding,
      withholdingBase: v.withholdingBase,
      withholdingBaseAmt: withholdingBaseAmt,
      payout: payout,
      gatewayFee: gatewayFee,
      gatewayBase: v.gatewayBase,
      gatewayBaseAmt: gatewayBaseAmt,
      cash: cash,
      net: net,
      // everything the guest pays that is never yours; tax held back at source is yours
      deductions: roomTax + commission + (commissionTax === null ? 0n : commissionTax) +
        gatewayFee,
      netShare: shareOf(net, guest)
    };
  }

  /* ---------- the direct channel and the price band ----------

     A direct booking carries no channel commission, no tax on that commission and no
     collection at source by an operator; it does carry the owner's own payment fee (0 for
     cash or bank transfer) and room tax on its own tariff. */

  // In India a direct tariff on the other side of the slab line is taxed at the other rate. Only
  // when the rate typed for the channel is today's: a 0 or an older rate is kept as typed.
  function directRate(v, tariff) {
    return v.market === "IN" && v.roomTaxRate === slabRate(v.tariff) ? slabRate(tariff) : v.roomTaxRate;
  }

  function directInput(v, tariff) {
    return {
      tariff: tariff,
      roomTaxRate: directRate(v, tariff),
      commissionRate: 0n, commissionBase: "net",
      commissionTaxRate: null,
      withholdingRate: 0n, withholdingBase: "net",
      gatewayRate: v.directGatewayRate, gatewayFixed: v.directGatewayFixed,
      gatewayBase: "guest"
    };
  }
  function directChain(v, tariff) { return chain(directInput(v, tariff)); }

  /* The band of direct prices that leaves BOTH sides better off:
       floor  = the lowest tariff whose direct net still matches the channel's true net
       ceiling= the channel's own tariff, i.e. the price the guest sees today
     Where in between to sit is the owner's commercial judgement, not arithmetic. */
  function band(v) {
    var ota = chain(v);
    var ceil = v.tariff;
    var netAt = function (t) { return directChain(v, t).net; };

    // The payment fee is charged on the tax too, so just above the slab line the net drops: a tariff
    // at the line can match the channel where slightly dearer ones do not.
    var line = RULES.IN.slabTariff;
    var split = ceil > line && directRate(v, line) !== v.roomTaxRate;
    var lineWorks = split && netAt(line) >= ota.net;

    if (netAt(ceil) < ota.net && !lineWorks) {
      // Even charging the guest exactly what the channel charges, direct pays less.
      return { ok: false, reason: "direct-costs-more", otaNet: ota.net, matchNet: netAt(ceil) };
    }

    var lo = split && !lineWorks ? line + 1n : 0n, hi = lineWorks ? line : ceil;
    while (lo < hi) {
      var mid = (lo + hi) / 2n;
      if (netAt(mid) >= ota.net) hi = mid; else lo = mid + 1n;
    }
    var floorT = lo;

    // Monotonicity is assumed (a payment fee below 100%). Check the answer rather than
    // trust it: a wrong floor would read as a safe price, which is the worse failure.
    if (netAt(floorT) < ota.net || (floorT > 0n && netAt(floorT - 1n) >= ota.net)) {
      return { ok: false, reason: "unsolvable", otaNet: ota.net, matchNet: netAt(ceil) };
    }
    if (floorT >= ceil) {
      // Break-even only at the channel's own price: nothing left over for the guest.
      return { ok: false, reason: "no-room", otaNet: ota.net, floorTariff: floorT, matchNet: netAt(ceil) };
    }

    var floorChain = directChain(v, floorT);
    return {
      ok: true,
      otaNet: ota.net,
      floorTariff: floorT,
      floorGuest: floorChain.guest,
      floorNet: floorChain.net,
      ceilTariff: ceil,
      ceilGuest: ota.guest,
      guestRoom: ota.guest - floorChain.guest,      // the most a guest can save
      // the most the owner can gain
      ownerRoom: (lineWorks && netAt(line) > netAt(ceil) ? netAt(line) : netAt(ceil)) - ota.net
    };
  }

  // What one chosen direct tariff does for each side.
  function atTariff(v, tariff) {
    var ota = chain(v);
    var d = directChain(v, tariff);
    return {
      direct: d,
      ownerGain: d.net - ota.net,
      guestSaving: ota.guest - d.guest,
      bothBetter: d.net > ota.net && d.guest < ota.guest
    };
  }

  function midpoint(b) { return (b.floorTariff + b.ceilTariff) / 2n; }

  /* ---------- questions about an entry ----------

     Never changes a figure: it says where an entry and today's rule part ways. */

  function slabRate(tariff) { return tariff <= RULES.IN.slabTariff ? RULES.IN.lowRate : RULES.IN.highRate; }

  function notes(v) {
    var out = [];
    if (v.market === "PH") {
      if (v.roomTaxRate === 3n * RS) {
        out.push("3% is the percentage tax on your own receipts, not a tax added to the guest's bill. Unless you add it " +
          "to the bill, enter 0 here and take 3% of the guest total off your net.");
      }
      if (v.commissionTaxRate === null && v.roomTaxRate !== 12n * RS) {
        out.push("The VAT on the commission is left out, so this net is too high. Only a VAT-registered owner, who " +
          "charges 12%, can claim it back. Tick the box and enter its rate.");
      }
      return out;
    }
    var due = slabRate(v.tariff), limit = formatMoney(RULES.IN.slabTariff, "IN");
    // 0 is a real answer: an owner who is not registered charges no GST.
    if (v.roomTaxRate !== 0n && v.roomTaxRate !== due) {
      out.push("You entered " + formatRate(v.roomTaxRate) + "% room tax. For stays since 22 September 2025, GST on a room at " +
        formatMoney(v.tariff, "IN") + " a night is " + formatRate(due) + "% (5% up to " + limit + ", 18% above).");
    }
    if (v.commissionTaxRate === null && (due === RULES.IN.lowRate || v.roomTaxRate === 0n)) {
      out.push("The GST on the commission is left out, so this net is too high. " + (v.roomTaxRate === 0n
        ? "An owner who charges no GST cannot claim it back."
        : "A room at " + limit + " a night or less is taxed at 5% without input credit, so you cannot claim it back.") +
        " Tick the box and enter its rate.");
    }
    if (v.roomTaxRate === 0n) {
      out.push("0% room tax fits only an owner who is not liable to register for GST. A booking platform then adds and " +
        "pays the room GST itself (CGST Act s.9(5)), so a guest pays about " +
        formatMoney(v.tariff + pct(v.tariff, due), "IN") + " there, not " + formatMoney(v.tariff, "IN") +
        ", and it collects no GST from you at source.");
    }
    return out;
  }

  function directNote(v, tariff) {
    var due = directRate(v, tariff);
    if (due === v.roomTaxRate) return "";
    return "A direct tariff of " + formatMoney(tariff, "IN") + " is taxed at " + formatRate(due) + "%, not the " +
      formatRate(v.roomTaxRate) + "% you typed for the channel: GST is 5% up to " + formatMoney(RULES.IN.slabTariff, "IN") +
      " a night and 18% above. The direct price here uses " + formatRate(due) + "% at that tariff.";
  }

  /* ---------- input reading ----------

     Blank is not zero. A blank rate means "not entered yet", and the tool shows no net
     at all rather than an authoritative figure built on an assumed rate. An explicit 0
     is a real answer (a zero-commission channel, an unregistered owner) and is accepted. */

  // Rates that belong to one country's law: cleared when the market changes.
  var MARKET_RATES = ["roomTaxRate", "commissionTaxRate", "withholdingRate"];

  var LABELS = {
    tariff: "Room tariff on the channel",
    roomTaxRate: "Room tax rate",
    commissionRate: "Channel commission",
    commissionTaxRate: "Tax on the commission",
    gatewayRate: "Payment fee %",
    gatewayFixed: "Payment fee, fixed part",
    withholdingRate: "Withholding / collection at source",
    directGatewayRate: "Your own payment fee %",
    directGatewayFixed: "Your own payment fee, fixed part"
  };

  function parseInputs(raw) {
    var missing = [], missingDirect = [], errors = [];
    var value = {};

    function read(key, dp, cap, into) {
      var text = raw[key];
      if (isBlank(text)) { into.push(LABELS[key]); value[key] = null; return; }
      var n = dp === 2 ? parseMoney(text) : parseRate(text);
      if (n === null) { errors.push(LABELS[key] + ": “" + String(text).trim() + "” is not a number."); value[key] = null; return; }
      if (cap !== null && n > cap) {
        errors.push(LABELS[key] + ": " + (dp === 2 ? "that is larger than this tool handles." : "a rate above 100% is almost certainly a typo."));
        value[key] = null; return;
      }
      value[key] = n;
    }

    read("tariff", 2, MAX_MONEY, missing);
    if (value.tariff === 0n) errors.push(LABELS.tariff + ": enter the rate the guest is charged.");
    read("roomTaxRate", 3, HUNDRED, missing);
    read("commissionRate", 3, HUNDRED, missing);
    read("gatewayRate", 3, HUNDRED, missing);
    read("gatewayFixed", 2, MAX_MONEY, missing);
    read("withholdingRate", 3, HUNDRED, missing);

    value.commissionBase = raw.commissionBase === "net" ? "net" : "gross";
    value.withholdingBase = raw.withholdingBase === "gross" ? "gross" : "net";
    value.gatewayBase = raw.gatewayBase === "payout" ? "payout" : "guest";

    // Tax on the commission is a deduction only when it is a real cost. Exclude it only when
    // you can claim it as input credit — that choice changes the net, so it is explicit.
    if (raw.taxOnCommission) {
      read("commissionTaxRate", 3, HUNDRED, missing);
    } else {
      value.commissionTaxRate = null;
    }

    read("directGatewayRate", 3, HUNDRED, missingDirect);
    read("directGatewayFixed", 2, MAX_MONEY, missingDirect);

    value.market = MARKETS[raw.market] ? raw.market : "IN";
    return { value: value, missing: missing, missingDirect: missingDirect, errors: errors };
  }

  /* One entry point: raw strings in, everything the page shows out. */
  function evaluate(raw) {
    var p = parseInputs(raw);
    if (p.errors.length || p.missing.length) {
      return { ok: false, market: p.value.market, missing: p.missing, errors: p.errors };
    }
    var v = p.value;
    var out = { ok: true, market: v.market, input: v, ota: chain(v), notes: notes(v), errors: [], missing: [] };

    if (p.missingDirect.length) {
      out.band = { ok: false, reason: "missing-direct", missing: p.missingDirect };
      return out;
    }
    out.band = band(v);
    if (out.band.ok) {
      var chosen = isBlank(raw.directTariff) ? midpoint(out.band) : parseMoney(raw.directTariff);
      if (chosen === null || chosen > MAX_MONEY) {
        out.errors.push("Direct tariff: “" + String(raw.directTariff).trim() + "” is not a number.");
        chosen = midpoint(out.band);
      }
      out.chosenTariff = chosen;
      out.point = atTariff(v, chosen);
      out.directNote = directNote(v, chosen) || directNote(v, out.band.floorTariff);
    }
    return out;
  }

  var api = {
    RS: RS, HUNDRED: HUNDRED, MAX_MONEY: MAX_MONEY, MARKETS: MARKETS, RULES: RULES, BASE_LABEL: BASE_LABEL,
    LABELS: LABELS, MARKET_RATES: MARKET_RATES,
    isBlank: isBlank, parseMoney: parseMoney, parseRate: parseRate,
    divRound: divRound, pct: pct, shareOf: shareOf,
    formatMoney: formatMoney, formatRate: formatRate,
    notes: notes, directNote: directNote,
    chain: chain, directChain: directChain, band: band, atTariff: atTariff, midpoint: midpoint,
    parseInputs: parseInputs, evaluate: evaluate
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OtaNet = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
