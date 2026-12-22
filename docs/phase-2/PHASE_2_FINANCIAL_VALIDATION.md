# Phase 2 financial validation

`lib/finance.ts`, `lib/gst.ts` and `lib/invoice-number.ts` are unchanged.

## Flow tested in the browser (made-up data)
| Step | Expected | Seen |
|---|---|---|
| New client, 7,000 a month | billed once due | yes |
| Payment 2,500 by UPI, submit double-clicked | one record | one record |
| Edit to 3,000 | received 3,000, outstanding 4,000 | yes |
| Void | filtered total 0, record kept | yes |
| Restore | total 3,000 | yes (settled value) |
| Receipt | 3,000, balance 4,000 | yes |
| Invoice PDF | 3,000, balance 4,000, part payment | yes |

## Invoice layout
Eleven made-up cases were rendered (with and without GST, intra and inter state, long text, voided, due invoices, Hindi). Taxable plus tax matched the total in every GST case.

## Labels
- The collected chart compares fees falling due ("expected") with payments received; it is not "billed".
- "All time" on the dashboard now says it leaves out archived clients, while "Received this month" includes their payments.

## Defect found in the redesign and fixed
The count-up animation showed part-way rupee amounts for over a second and "0" for figures below the fold. It now lasts 0.5s, runs only for figures on screen and always ends on the real value.

## For an accountant (not changed)
- The tax invoice has no HSN/SAC code or place of supply.
- The on-screen receipt has no GST split or GSTIN, so printing it differs from the tax invoice PDF. Give students the PDF.