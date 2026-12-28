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
  a real cost — unless you can claim it back as input credit. In India you cannot when your
  rooms are taxed at 5%; at 18% a registered owner can. That is a switch in the tool, on by
  default, and the tool objects when it is off for a room that gets no credit.
* **Collection at source.** Whatever the channel deducts and deposits against your account,
  on the tariff or on the guest total. It is credited to you, so it lowers the cash you get now
  and not your true net; the tool shows both figures.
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
  commission, no collection at source, but your own payment fee and the room tax) still
  nets you exactly what the channel nets you.
* **Ceiling** — what the guest pays on the channel today.

Pick any price in between and it shows your gain and the guest's saving at that price. If the
floor lands at or above the ceiling, it says so plainly instead of offering a number: with a
low commission and a payment fee of your own, direct can be the worse deal.

### Worked example

A ₹3,000 tariff, 5% room tax, 18% commission on the guest total, 18% tax on that commission,
0.5% collected at source on the tariff, 2% payment fee on the payout, 2% on your own direct
payments. (Every one of those figures is an input — the tool fills in none of them.)

| Line | | Amount |
|---|---|---|
| Room tariff | your rate | ₹3,000.00 |
| Room tax charged to the guest | 5% of the tariff | ₹150.00 |
| **Guest pays on the channel** | | **₹3,150.00** |
| − Commission | 18% of ₹3,150.00 | −₹567.00 |
| − Tax on the commission | 18% of ₹567.00 | −₹102.06 |
| − Collected at source | 0.5% of ₹3,000.00 | −₹15.00 |
| Channel payout to you | | ₹2,465.94 |
| − Payment fee | 2% of the payout | −₹49.32 |
| − Room tax you remit | passes through you | −₹150.00 |
| Cash you keep now | | ₹2,266.62 |
| + Tax held back at source | credited to your tax account | ₹15.00 |
| **True net per booking** | **72.432% of what the guest paid** | **₹2,281.62** |

The direct band for that booking runs from **₹2,447.09** all-in (your break-even) to
**₹3,150.00** (the channel's price): ₹702.91 of guest saving and up to ₹655.38 of extra net to
divide between you. At the midpoint, ₹2,798.54 all-in, you gain ₹327.69 and the guest saves
₹351.46.

## Who it's for

Homestays, guesthouses and small hotels in India and the Philippines selling through online
travel agents, who want to know what a booking really pays and what to offer a guest who asks
for a direct rate.

## The named rules it implements

**This tool fills in no rate.** Commission varies by channel, by contract and by how much
visibility you buy. Tax on accommodation is set by statute, is tied to the tariff itself, and
has changed. A plausible number in a blank field is worse than a blank field — so every rate
starts empty, and **with any rate left blank the tool shows no net at all, not a zero**. An
explicit `0` is an answer; blank is not.

It prints the published tax rates beside the fields, and says so when an Indian entry does not
match them. They live in one place, `RULES` in `assets/net.js`. Checked on 22 December 2026:

| Rule | Rate and date | Source |
|---|---|---|
| GST on a room, India | 5% without input credit up to ₹7,500 per room per night, 18% with credit above it, from 22 September 2025. Before that 12% and 18% | [GST Council FAQ, Q71, September 2025](https://gstcouncil.gov.in/sites/default/files/2025-09/faq.pdf); [Notification 06/2026-CT(Rate), 27 October 2026](https://www.caalley.com/gst26/cgst-rate-notification-06.pdf) |
| GST on the channel's commission, India | A cost when your rooms are at 5%; creditable by a registered owner when they are at 18% | same two sources |
| GST collected at source by an e-commerce operator, CGST Act s.52, India | 0.5% in total of taxable sales, from 10 July 2024 (Notification 15/2024-CT). 1% before | [CGST Act s.52, CBIC](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter10/section52_v1.00.html); [rate, a tax guide](https://taxgst.in/gst-tcs-ecommerce-sellers-section-52/) |
| Room GST paid by the booking platform itself, India | When the owner is not liable to register: CGST Act s.9(5), Notification 17/2017-CT(Rate), item (ii) | [Notification as amended to 1 January 2019, GST Council](https://gstcouncil.gov.in/sites/default/files/2024-02/17-eco_notification-cgst.pdf); [West Bengal's matching notification, updated to 2026](https://comtax.wb.gov.in/GST/GST_PPU/Services%20through%20ECO%20Consolidated%201141FT_20260416.pdf) |
| Income tax deducted by an e-commerce operator, India | 0.1% of the gross sale, Income-tax Act 2025 s.393(1) (s.194-O up to 31 March 2026). None for an individual or Hindu undivided family with sales through that operator of ₹5,00,000 a year or less who gave PAN or Aadhaar | [Income-tax Act 2025, gazette](https://egazette.gov.in/WriteReadData/2025/265620.pdf); [rate table](https://taxguru.in/income-tax/tds-rates-income-tax-act-2025-1-april-2026.html) |
| VAT on a room, Philippines | 12% VAT if VAT-registered or above ₱3,000,000 a year. Otherwise no VAT: the owner pays 3% percentage tax on gross receipts, unless they chose the 8% income tax. That is not added to the guest's bill and not in the chain | [RA 11976 (2024), Tax Code s.108](https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html); [RA 11534 (2021), s.109(CC) and s.116](https://lawphil.net/statutes/repacts/ra2021/ra_11534_2021.html) |
| Withholding by online platforms, Philippines | 0.5% of the amount remitted, once yearly receipts from all platforms pass ₱500,000; creditable with BIR Form 2307 | RR 16-2023 as amended by RR 5-2025 (27 February 2025), read through [a law firm note](https://www.aureadalaw.com/post/bir-rmc-no-55-2026-alphalist-deadlines-for-e-marketplace-operators-and-dfsps), not the regulation itself |

Where each head lands in the chain:

| Head | Market | Where it lands | What you supply |
|---|---|---|---|
| Output tax on the room (GST on accommodation) | India | Charged to the guest on the tariff; remitted by you | the rate — check current rules |
| VAT on the room (0 for an owner without VAT) | Philippines | Charged to the guest on the tariff; remitted by you | the rate — check current rules |
| GST charged by the channel on its commission | India | On the commission; a cost unless you can claim input credit (not at the 5% room rate) | the rate, and whether you claim credit |
| VAT charged by the channel on its commission | Philippines | On the commission; a cost unless you claim input credit | the rate, and whether you claim credit |
| Tax collected at source by an electronic commerce operator (CGST Act), and income-tax deduction on payments to e-commerce participants | India | Deducted by the channel from the payout, then added back as your credit | the rate and the base — check current rules |
| Withholding by the payor on the channel's remittance | Philippines | Deducted by the channel from the payout, then added back as your credit | the rate and the base — check current rules |

Rates change. Confirm each against the current notification or circular, or with your
accountant, before you price on it.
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
* **The India slab line and your direct price.** When the channel room is taxed at 18% and the direct
  tariff is ₹7,500 or less, the direct price uses 5%, and the page says so. A ₹8,000 room at 18%, with the
  worked example's other rates and the commission GST claimed back as credit, breaks even direct at a ₹6,278.63 tariff, ₹6,592.56 with 5% tax. If you typed a rate that is not
  today's (0, or an older 12%), the direct price keeps your rate.
* **Unregistered owners in India.** Where you are not liable to register, the platform adds and pays
  the room GST itself. Enter 0: the tool says roughly what the guest pays there, but the ceiling of
  the band stays at your tariff, so it is lower than it could be.
* **Owners without VAT in the Philippines.** Enter 0 for room tax. The 3% percentage tax is on your own
  receipts; the tool does not take it off the net.
* **Rate parity.** Many channel contracts restrict advertising a public price below the
  channel's. Read yours. This tool does arithmetic; it does not know your contract and it is
  not advice on whether you may use the number it gives you.
* **Money.** Every figure is held as whole paise or centavos — never a binary float — and every
  percentage is applied and rounded *half away from zero* to a whole minor unit before the next
  deduction is taken from it, which is how a commission invoice and a payout statement round.
  The net is the guest total minus the lines you never get back, so no rounding residue is absorbed
  anywhere; the test suite asserts that reconciliation on awkward amounts.
* **A negative net is reported as a loss**, not clamped to zero: a channel whose fees exceed
  the rate says so.
* **Not tax advice and not a compliance check.** The rates are yours; so is the decision.
* **Your data.** Everything runs in the page. The comparison rows live in the browser tab only
  and are gone when you close it. Nothing is stored and nothing is sent anywhere.

MIT licensed.
