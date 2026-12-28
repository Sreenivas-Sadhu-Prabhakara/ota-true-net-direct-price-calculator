"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const N = require("../assets/net.js");

const RS = N.RS;                       // 1000n rate units per 1%
const M = (major) => BigInt(major) * 100n;   // rupees/pesos -> paise/centavos
const P = (percent) => BigInt(percent) * RS; // percent -> rate units

// The README's worked example: a 3,000 room on an 18% channel, India.
const WORKED = {
  tariff: M(3000),
  roomTaxRate: P(5),
  commissionRate: P(18),
  commissionBase: "gross",
  commissionTaxRate: P(18),
  withholdingRate: 500n,                 // 0.5%
  withholdingBase: "net",
  gatewayRate: P(2),
  gatewayFixed: 0n,
  gatewayBase: "payout",
  directGatewayRate: P(2),
  directGatewayFixed: 0n
};
const v = (over) => Object.assign({}, WORKED, over);

/* ---------- money primitives ---------- */

test("rounding is half away from zero, at the boundary", () => {
  assert.equal(N.divRound(5n, 2n), 3n);     // 2.5 -> 3
  assert.equal(N.divRound(-5n, 2n), -3n);   // -2.5 -> -3
  assert.equal(N.divRound(4n, 2n), 2n);
  assert.equal(N.divRound(7n, 3n), 2n);     // 2.33 -> 2
  // 1 paise either side of a half-paise commission
  assert.equal(N.pct(2500n, P(1)), 25n);
  assert.equal(N.pct(250n, P(1)), 3n);      // 2.5 paise -> 3
  assert.equal(N.pct(249n, P(1)), 2n);      // 2.49 paise -> 2
});

test("blank is not zero, and junk is not zero either", () => {
  assert.equal(N.parseMoney(""), null);
  assert.equal(N.parseMoney("   "), null);
  assert.equal(N.parseMoney("abc"), null);
  assert.equal(N.parseMoney("-5"), null);
  assert.equal(N.parseMoney("0"), 0n);
  assert.equal(N.parseMoney("3,000"), M(3000));
  assert.equal(N.parseMoney("2,999.995"), 300000n); // third decimal rounds half up
  assert.equal(N.parseRate("17.5"), 17500n);
  assert.equal(N.parseRate("0"), 0n);
});

test("money formats in the market's own grouping", () => {
  assert.equal(N.formatMoney(123456789n, "IN"), "₹12,34,567.89");
  assert.equal(N.formatMoney(123456789n, "PH"), "₱1,234,567.89");
  assert.equal(N.formatMoney(-5000n, "IN"), "−₹50.00");
  assert.equal(N.formatRate(17500n), "17.5");
  assert.equal(N.formatRate(18000n), "18");
});

/* ---------- the chain ---------- */

test("worked example: every line and the net", () => {
  const c = N.chain(WORKED);
  assert.equal(c.roomTax, M(150));           // 5% of 3,000
  assert.equal(c.guest, M(3150));            // what the guest pays on the channel
  assert.equal(c.commission, M(567));        // 18% of the guest total
  assert.equal(c.commissionTax, 10206n);     // 18% of 567.00
  assert.equal(c.withholding, M(15));        // 0.5% of the tariff
  assert.equal(c.payout, 246594n);           // guest - commission - tax - withholding
  assert.equal(c.gatewayFee, 4932n);         // 2% of the payout = 49.3188 -> 49.32
  assert.equal(c.cash, 226662n);             // the money that arrives now
  assert.equal(c.net, 228162n);              // plus the 15.00 credited to the owner's tax account
  assert.equal(c.netShare, 72432n);          // 72.432% of what the guest paid
});

test("tax held back at source lowers the cash, not the true net", () => {
  const g = (rate) => N.chain(v({ withholdingRate: rate, gatewayBase: "guest" }));
  assert.equal(g(500n).net, g(0n).net);
  assert.equal(g(0n).cash - g(500n).cash, M(15));
  // so it does not move the direct break-even either
  assert.equal(N.band(v({ withholdingRate: 500n, gatewayBase: "guest" })).floorTariff,
    N.band(v({ withholdingRate: 0n, gatewayBase: "guest" })).floorTariff);
});

test("India: entries are questioned on each side of the 7,500 line", () => {
  const at = (tariff, roomTaxRate, commissionTaxRate) =>
    N.notes(v({ market: "IN", tariff, roomTaxRate, commissionTaxRate }));
  assert.deepEqual(at(M(7500), P(5), P(18)), []);
  assert.deepEqual(at(M(7500) + 1n, P(18), P(18)), []);
  assert.match(at(M(7500), P(12), P(18))[0], /is 5%/);
  assert.match(at(M(7500) + 1n, P(5), P(18))[0], /is 18%/);
  // credit for the tax on commission: none at 5% or for an unregistered owner, possible at 18%
  assert.match(at(M(7500), P(5), null)[0], /cannot claim it back/);
  assert.match(at(M(9000), 0n, null)[0], /cannot claim it back/);
  assert.deepEqual(at(M(9000), P(18), null), []);
  // no room slab in the Philippines
  assert.deepEqual(N.notes(v({ market: "PH", roomTaxRate: P(12), commissionTaxRate: null })), []);
});

test("India: a direct tariff across the 7,500 line is taxed at its own rate", () => {
  // An 8,000 room at 18%, credit claimed. Break-even worked out by a separate script: 6,278.63 + 5%.
  const high = v({ market: "IN", tariff: M(8000), roomTaxRate: P(18), commissionTaxRate: null });
  const b = N.band(high);
  assert.equal(b.otaNet, 614678n);
  assert.equal(b.floorTariff, 627863n);
  assert.equal(b.floorGuest, 659256n);          // 742851n when the 18% was used on the direct room
  assert.equal(N.directChain(high, M(7500)).roomTax, M(375));
  assert.equal(N.directChain(high, M(7500) + 1n).roomTax, 135000n);
  assert.match(N.directNote(high, M(7500)), /taxed at 5%, not the 18%/);
  assert.equal(N.directNote(high, M(7500) + 1n), "");
  // a rate that is not today's is kept, and so is every Philippine rate
  assert.equal(N.directChain(v({ market: "IN", tariff: M(8000), roomTaxRate: 0n }), M(7000)).roomTax, 0n);
  assert.equal(N.directChain(v({ market: "PH", tariff: M(8000), roomTaxRate: P(18) }), M(7000)).roomTax, M(1260));
});

test("India: the floor is right when the net drops just above the 7,500 line", () => {
  // 2% on the guest total: 7,342.50 at 7,500.00 but 7,323.01 at 7,500.01.
  const at = (commissionRate) => N.band(v({ market: "IN", tariff: M(7600), roomTaxRate: P(18), commissionRate,
    commissionBase: "net", commissionTaxRate: null, gatewayBase: "guest" }));
  const low = at(P(1));      // channel net 7,344.64: only a tariff above the line matches it
  assert.equal(low.otaNet, 734464n);
  assert.ok(low.floorTariff > M(7500));
  const line = at(1100n);    // channel net 7,337.04: a tariff just under the line matches it
  assert.equal(line.otaNet, 733704n);
  assert.ok(line.floorTariff <= M(7500));
  assert.ok(N.directChain(v({ market: "IN", tariff: M(7600), roomTaxRate: P(18) }), line.floorTariff - 1n).net < line.otaNet);
});

test("India: 0% room tax says who pays the tax on the channel", () => {
  const n = N.notes(v({ market: "IN", roomTaxRate: 0n }));
  assert.match(n.join(" "), /s\.9\(5\).*₹3,150\.00 there, not ₹3,000\.00/);
});

test("Philippines: 3% is not added to the guest's bill, and credit needs VAT", () => {
  const at = (roomTaxRate, commissionTaxRate) => N.notes(v({ market: "PH", roomTaxRate, commissionTaxRate }));
  assert.match(at(P(3), P(12))[0], /enter 0 here/);
  assert.match(at(0n, null)[0], /net is too high/);
  assert.deepEqual(at(0n, P(12)), []);
  assert.doesNotMatch(N.RULES.PH.roomTax, /Otherwise 3%/);
});

test("changing the market drops the rates set by the other country's law", () => {
  assert.deepEqual(N.MARKET_RATES, ["roomTaxRate", "commissionTaxRate", "withholdingRate"]);
  const app = require("node:fs").readFileSync(require("node:path").join(__dirname, "../assets/app.js"), "utf8");
  assert.match(app, /MARKET_RATES\.forEach/);
});

test("the chain reconciles exactly: guest total - every cost = net", () => {
  // Awkward paise everywhere, so a percentage-of-a-percentage can compound.
  const cases = [
    WORKED,
    v({ tariff: 333333n, roomTaxRate: 12500n, commissionRate: 17499n, gatewayRate: 2350n }),
    v({ tariff: 1n, roomTaxRate: P(5), commissionRate: P(25), gatewayFixed: 1n }),
    v({ tariff: 99999n, commissionBase: "net", gatewayBase: "guest", withholdingBase: "gross" }),
    v({ tariff: M(12345), commissionRate: 23457n, commissionTaxRate: 18333n })
  ];
  for (const c of cases.map(N.chain)) {
    for (const k of ["roomTax", "commission", "commissionTax", "withholding", "gatewayFee", "net"]) {
      assert.equal(typeof c[k], "bigint", k + " must be whole minor units");
    }
    const lines = c.roomTax + c.commission + c.commissionTax + c.gatewayFee;
    assert.equal(lines, c.deductions);
    assert.equal(c.payout - c.gatewayFee - c.roomTax, c.cash);
    assert.equal(c.cash + c.withholding, c.net);
    assert.equal(c.guest - c.deductions, c.net, "no rounding residue may be absorbed");
  }
});

test("commission on the gross differs from commission on the tariff", () => {
  const gross = N.chain(v({ commissionBase: "gross" }));
  const net = N.chain(v({ commissionBase: "net" }));
  assert.equal(gross.commissionBaseAmt, M(3150));
  assert.equal(net.commissionBaseAmt, M(3000));
  assert.equal(gross.commission - net.commission, 2700n); // 18% of the 150 room tax
  assert.ok(net.net > gross.net, "charging commission on the tax costs the owner more");
});

test("tax on the commission, included or excluded, moves the payout by its own amount", () => {
  const inc = N.chain(v({ commissionTaxRate: P(18) }));
  const exc = N.chain(v({ commissionTaxRate: null }));
  assert.equal(inc.commissionTax, 10206n);
  assert.equal(exc.commissionTax, null);
  assert.equal(exc.payout - inc.payout, 10206n);
  // The net moves by LESS than the tax, because a fee charged on the payout rises with it:
  // 102.06 comes back, and the gateway takes 2% of it. Order of operations, made visible.
  assert.ok(exc.net - inc.net < 10206n);
  assert.equal(exc.net - inc.net, 10002n);
  // On the guest total the fee does not move, so the whole tax comes back.
  const g = (over) => N.chain(v(Object.assign({ gatewayBase: "guest" }, over)));
  assert.equal(g({ commissionTaxRate: null }).net - g({ commissionTaxRate: P(18) }).net, 10206n);
});

test("the payment fee on the guest total is not the fee on the payout", () => {
  const onGuest = N.chain(v({ gatewayBase: "guest" }));
  const onPayout = N.chain(v({ gatewayBase: "payout" }));
  assert.equal(onGuest.gatewayFee, 6300n);   // 2% of 3,150
  assert.equal(onPayout.gatewayFee, 4932n);  // 2% of the 2,465.94 payout
  assert.equal(onGuest.net + 1368n, onPayout.net);
});

test("withholding base changes the figure", () => {
  assert.equal(N.chain(v({ withholdingBase: "net" })).withholding, M(15));
  assert.equal(N.chain(v({ withholdingBase: "gross" })).withholding, 1575n);
});

test("a zero-commission channel keeps everything but the owner's own costs", () => {
  const c = N.chain(v({ commissionRate: 0n, commissionTaxRate: null, withholdingRate: 0n }));
  assert.equal(c.commission, 0n);
  assert.equal(c.payout, M(3150));
  assert.equal(c.gatewayFee, 6300n);                    // 2% of the payout
  assert.equal(c.net, M(3150) - M(150) - 6300n);        // tariff less the owner's own fee
  assert.equal(c.net, 293700n);
});

test("fees above the rate give a negative net, reported as a loss not a zero", () => {
  const c = N.chain(v({ commissionRate: P(90), gatewayFixed: M(500), gatewayBase: "guest" }));
  assert.ok(c.net < 0n, "the booking costs more than it brings in");
  assert.equal(c.guest - c.deductions, c.net);
  // the gateway fee never turns into a credit when the payout is already negative
  const broke = N.chain(v({ commissionRate: P(120 - 20), withholdingRate: P(30), gatewayBase: "payout", gatewayRate: P(2) }));
  assert.ok(broke.payout < 0n);
  assert.equal(broke.gatewayFee, broke.gatewayFixed || 0n);
  assert.ok(broke.gatewayFee >= 0n);
});

/* ---------- the direct-price band ---------- */

test("the band's floor is the lowest direct price that still matches the channel", () => {
  const b = N.band(WORKED);
  assert.equal(b.ok, true);
  assert.equal(b.ceilTariff, M(3000));
  assert.equal(b.ceilGuest, M(3150));
  assert.equal(b.floorGuest, 244709n);       // the README's band
  assert.equal(b.guestRoom, 70291n);
  assert.equal(b.ownerRoom, 65538n);
  assert.ok(b.floorTariff < b.ceilTariff);
  // the defining property, checked on both sides of the boundary
  assert.ok(N.directChain(WORKED, b.floorTariff).net >= b.otaNet);
  assert.ok(N.directChain(WORKED, b.floorTariff - 1n).net < b.otaNet);
  assert.equal(b.guestRoom, b.ceilGuest - b.floorGuest);
  assert.ok(b.guestRoom > 0n, "the guest has something to gain");
  assert.ok(b.ownerRoom > 0n, "and so does the owner");
});

test("anywhere inside the band both sides are better off; outside it they are not", () => {
  const b = N.band(WORKED);
  const mid = N.midpoint(b);
  const at = N.atTariff(WORKED, mid);
  assert.equal(at.bothBetter, true);
  assert.ok(at.ownerGain > 0n);
  assert.ok(at.guestSaving > 0n);
  // the two gains together are the channel's cut, less what the owner's own fee eats
  assert.ok(at.ownerGain + at.guestSaving > 0n);

  const below = N.atTariff(WORKED, b.floorTariff - 100n);
  assert.equal(below.bothBetter, false);
  assert.ok(below.ownerGain < 0n, "under the floor the owner loses");
  const above = N.atTariff(WORKED, b.ceilTariff + 100n);
  assert.equal(above.bothBetter, false);
  assert.ok(above.guestSaving < 0n, "over the ceiling the guest loses");
});

test("the band collapses when going direct costs more than the channel", () => {
  // No commission, no tax, no channel fee: the channel already pays the full guest price,
  // so any payment fee of the owner's own puts direct behind.
  const free = v({
    roomTaxRate: 0n, commissionRate: 0n, commissionTaxRate: null, withholdingRate: 0n,
    gatewayRate: 0n, gatewayFixed: 0n, directGatewayRate: P(2)
  });
  const b = N.band(free);
  assert.equal(b.ok, false);
  assert.equal(b.reason, "direct-costs-more");
  assert.equal(b.otaNet, M(3000));
  assert.ok(b.matchNet < b.otaNet);
});

test("the band is empty, not a point, when break-even is the channel's own price", () => {
  const same = v({
    roomTaxRate: 0n, commissionRate: 0n, commissionTaxRate: null, withholdingRate: 0n,
    gatewayRate: P(2), gatewayBase: "guest", gatewayFixed: 0n, directGatewayRate: P(2)
  });
  const b = N.band(same);
  assert.equal(b.ok, false);
  assert.equal(b.reason, "no-room");
  assert.equal(b.floorTariff, M(3000));
});

/* ---------- blank rates must never produce a net ---------- */

const RAW = {
  market: "IN", tariff: "3000", roomTaxRate: "5", commissionRate: "18",
  commissionBase: "gross", taxOnCommission: true, commissionTaxRate: "18",
  gatewayRate: "2", gatewayFixed: "0", gatewayBase: "payout",
  withholdingRate: "0.5", withholdingBase: "net",
  directGatewayRate: "2", directGatewayFixed: "0", directTariff: ""
};
const raw = (over) => Object.assign({}, RAW, over);

test("with a rate left blank there is no net at all", () => {
  for (const key of ["tariff", "roomTaxRate", "commissionRate", "commissionTaxRate",
    "gatewayRate", "gatewayFixed", "withholdingRate"]) {
    const r = N.evaluate(raw({ [key]: "" }));
    assert.equal(r.ok, false, key + " blank must block the net");
    assert.deepEqual(r.missing, [N.LABELS[key]]);
    assert.equal(r.ota, undefined);
  }
});

test("an explicit zero is an answer; blank is not", () => {
  const zero = N.evaluate(raw({ commissionRate: "0", withholdingRate: "0", roomTaxRate: "0" }));
  assert.equal(zero.ok, true);
  assert.equal(zero.ota.commission, 0n);
  assert.equal(zero.ota.net, M(3000) - N.pct(M(3000), 2000n));
});

test("a blank direct fee blocks the band but not the net", () => {
  const r = N.evaluate(raw({ directGatewayRate: "" }));
  assert.equal(r.ok, true);
  assert.equal(r.ota.net, 228162n);
  assert.equal(r.band.ok, false);
  assert.equal(r.band.reason, "missing-direct");
  assert.deepEqual(r.band.missing, [N.LABELS.directGatewayRate]);
  assert.equal(r.point, undefined);
});

test("excluding the tax on commission does not demand its rate", () => {
  const r = N.evaluate(raw({ taxOnCommission: false, commissionTaxRate: "" }));
  assert.equal(r.ok, true);
  assert.equal(r.ota.commissionTax, null);
});

test("junk and impossible rates are errors, not silent zeros", () => {
  const bad = N.evaluate(raw({ commissionRate: "eighteen" }));
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.length, 1);
  assert.match(bad.errors[0], /not a number/);

  const over = N.evaluate(raw({ gatewayRate: "120" }));
  assert.equal(over.ok, false);
  assert.match(over.errors[0], /above 100%/);

  const nil = N.evaluate(raw({ tariff: "0" }));
  assert.equal(nil.ok, false);
  assert.match(nil.errors[0], /rate the guest is charged/);
});

test("evaluate defaults the chosen direct price to the middle of the band", () => {
  const r = N.evaluate(RAW);
  assert.equal(r.ok, true);
  assert.equal(r.chosenTariff, N.midpoint(r.band));
  assert.equal(r.point.bothBetter, true);
  const picked = N.evaluate(raw({ directTariff: "2,900" }));
  assert.equal(picked.chosenTariff, M(2900));
  assert.equal(picked.point.direct.tariff, M(2900));
});

test("an amount never wraps away from its minus sign on a phone", () => {
  const css = require("node:fs").readFileSync(require("node:path").join(__dirname, "../assets/accent.css"), "utf8");
  assert.match(css, /\.breakdown td\.num\{white-space:nowrap\}/);
});

test("README's 8,000 slab example is the worked example with commission GST claimed back", () => {
  const r = N.band(v({ tariff: M(8000), roomTaxRate: P(18), commissionTaxRate: null, market: "IN" }));
  assert.equal(N.formatMoney(r.floorTariff, "IN"), "₹6,278.63");
  assert.equal(N.formatMoney(r.floorGuest, "IN"), "₹6,592.56");
});
