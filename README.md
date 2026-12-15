# OTA true-net & direct-price calculator

A free, single-page calculator for **homestays and small hotels**: it works out what a
booking actually pays you after the channel's commission, the tax the channel charges on
that commission, the payment fee and any collection at source — line by line, in the order
*you* say those deductions happen — and then shows the **band of direct prices** that leaves
both you and the guest better off. Part of the **Open MSME** family of free tools for micro
and small businesses in **India and the Philippines**.

Nothing leaves the browser: no network calls, no storage, no analytics.

## What it does

The channel shows a headline rate. Owners see that number and assume the commission is the
only thing between it and their bank account. It rarely is, and where each deduction lands
changes the answer:

* **Commission on the guest total, or on the tariff before room tax.** Commission charged on
  the tax-inclusive total means paying commission on tax you never keep.
* **Tax on the commission.** The channel invoices you for its fee with tax on that fee. It is
  a real cost — unless you claim it back as input credit, in which case it is not. That is a
  switch in the tool, because it changes the net.
* **Collection at source.** Whatever the channel deducts and deposits against your account,
  on the tariff or on the guest total.
* **The payment fee on the guest total, or on the payout.** On a payout base the fee moves
  whenever anything above it moves — exclude the tax on the commission and you do not get all
  of it back, because the fee rises with the payout.
* **Your own output tax on the room**, which passes through you and was never yours.

The result panel shows the whole chain: guest total at the top, every deduction with the rate
and the base it was taken on, the channel's payout, and your true net at the bottom — plus
what percentage of the guest's money you actually keep. Add each channel to a side-by-side
table to see which one really pays best.

### The direct price is a band

Any direct price **above your break-even and below what the guest pays on the channel** makes
both of you better off. A single "optimal" price would be a lie — where to sit inside the band
is a commercial judgement, not arithmetic. So the tool computes and names both endpoints:

* **Floor** — the lowest direct price at which a direct booking (no commission, no tax on
  commission, no collection at source, but your own payment fee and the same room tax) still
  nets you exactly what the channel nets you.
* **Ceiling** — what the guest pays on the channel today.

Pick any price in between and it shows your gain and the guest's saving at that price. If the
floor lands at or above the ceiling, it says so plainly instead of offering a number: with a
low commission and a payment fee of your own, direct can be the worse deal.

### Worked example

A ₹3,000 tariff, 12% room tax, 18% commission on the guest total, 18% tax on that commission,
1% collected at source on the tariff, 2% payment fee on the payout, 2% on your own direct
payments. (Every one of those figures is an input — none of them ships with the tool.)

| Line | | Amount |
|---|---|---|
| Room tariff | your rate | ₹3,000.00 |
| Room tax charged to the guest | 12% of the tariff | ₹360.00 |
| **Guest pays on the channel** | | **₹3,360.00** |
| − Commission | 18% of ₹3,360.00 | −₹604.80 |
| − Tax on the commission | 18% of ₹604.80 | −₹108.86 |
| − Collected at source | 1% of ₹3,000.00 | −₹30.00 |
| Channel payout to you | | ₹2,616.34 |
| − Payment fee | 2% of the payout | −₹52.33 |
| − Room tax you remit | passes through you | −₹360.00 |
| **True net per booking** | **65.596% of what the guest paid** | **₹2,204.01** |

The direct band for that booking runs from **₹2,525.05** all-in (your break-even) to
**₹3,360.00** (the channel's price): ₹834.95 of guest saving and up to ₹728.79 of extra net to
divide between you. At the midpoint, ₹2,942.52 all-in, you gain ₹364.39 and the guest saves
₹417.48.

## Who it's for

Homestays, guesthouses and small hotels in India and the Philippines selling through online
travel agents, who want to know what a booking really pays and what to offer a guest who asks
for a direct rate.

## The named rules it implements

**This tool ships no rates.** Commission varies by channel, by contract and by how much
visibility you buy. Tax on accommodation is set by statute, is tied to the tariff itself, and
has changed. A plausible number in a blank field is worse than a blank field — so every rate
starts empty, and **with any rate left blank the tool shows no net at all, not a zero**. An
explicit `0` is an answer; blank is not.

What the tool knows is where each head lands in the chain:

| Head | Market | Where it lands | What you supply |
|---|---|---|---|
| Output tax on the room (GST on accommodation) | India | Charged to the guest on the tariff; remitted by you | the rate — check current rules |
| VAT, or percentage tax for a non-VAT taxpayer, on the room | Philippines | Charged to the guest on the tariff; remitted by you | the rate — check current rules |
| GST charged by the channel on its commission | India | On the commission; a cost unless you claim input credit | the rate, and whether you claim credit |
| VAT charged by the channel on its commission | Philippines | On the commission; a cost unless you claim input credit | the rate, and whether you claim credit |
| Tax collected at source by an electronic commerce operator (CGST Act), and income-tax deduction on payments to e-commerce participants | India | Deducted by the channel from the payout | the rate and the base — check current rules |
| Withholding by the payor on the channel's remittance | Philippines | Deducted by the channel from the payout | the rate and the base — check current rules |

These heads exist and are named here by their real names. This tool deliberately states **no
rate, no slab boundary, no threshold and no section number** for any of them: confirm each
against the current notification or circular, or with your accountant, before you price on it.
Until you tick the confirmation box in the form, the calculation is stamped a working draft.

## Install and run

A static page — no build step, no dependencies, no network calls. Serve the folder:

```sh
python3 -m http.server 20049
```

Then open <http://127.0.0.1:20049/>. Opening `index.html` directly works too.

The arithmetic lives in `assets/net.js` as a module with no DOM access, so it runs under Node:

```sh
node --test
```

## Scope and accuracy

* **One room, one night, one channel.** It does not model length-of-stay discounts,
  cancellation and no-show revenue, the channel's own guest-facing service fee, promotions and
  loyalty discounts, commission on extras, or the cost of creating direct demand.
* **One collection-at-source line.** If more than one deduction at source applies to you —
  in India the GST collection and the income-tax deduction are separate provisions on
  different bases — run the tool once for each, or enter a combined rate only when both sit on
  the same base. The tool will not pretend one line is two.
* **Rate parity.** Many channel contracts restrict advertising a public price below the
  channel's. Read yours. This tool does arithmetic; it does not know your contract and it is
  not advice on whether you may use the number it gives you.
* **Money.** Every figure is held as whole paise or centavos — never a binary float — and every
  percentage is applied and rounded *half away from zero* to a whole minor unit before the next
  deduction is taken from it, which is how a commission invoice and a payout statement round.
  The net is the guest total minus the lines above it, so no rounding residue is absorbed
  anywhere; the test suite asserts that reconciliation on awkward amounts.
* **A negative net is reported as a loss**, not clamped to zero: a channel whose fees exceed
  the rate says so.
* **Not tax advice and not a compliance check.** The rates are yours; so is the decision.
* **Your data.** Everything runs in the page. The comparison rows live in the browser tab only
  and are gone when you close it. Nothing is stored and nothing is sent anywhere.

MIT licensed.
