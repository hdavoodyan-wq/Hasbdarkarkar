# Financial decisions and acceptance vectors

Canonical amount = integer rial, 10 rial = 1 toman. Parse normalized digits as strings, including decimal toman to one place. Reject extra precision and invalid grouping; convert directly to BigInt. Preserve fractional toman in display (105 rial = ۱۰٫۵ تومان). JSON integers travel as decimal strings. SQLite signed 64-bit and PostgreSQL BIGINT limits checked before writes. Accumulate in wider exact arithmetic, including reports. Never route bridge values through unsafe Number.

Quantities use nonnegative integers scaled by 1000, reject excess digits; unit matches historical rate unit. Rates are nonnegative integer rial per unit/day. Full = 1, half default = 1/2, absent = 0, part-time = exact worked minutes / agreed daily minutes. Require positive denominator and part-time within one day. Missing required rate is an error. For each line multiply rate × quantity or attendance fraction × headcount using exact numerators, then round once to nearest rial, halves away from zero. Add rounded components for mixed work and add integer bonus less deduction once per record. Negative net requires explicit separate adjustment. A reversal exactly negates original postings without rerounding.

Resolve on business date, eligible unit, wage type and beneficiary. Explicit confirmed record override first, then worker (named only), group, project and notebook. Within scope prefer matching work type then gender-specific then effective dated override over open default. A dated override must contain the date. Disallow ambiguous equal-rank overlapping intervals transactionally; never silently choose creation order. Date-limited candidates outside their interval fall away. Mixed pay resolves daily and piece components independently. Freeze scope, rule/version, operands, rounding and result with the record. Later rate or membership edits affect future selections only.

| Operation                  | Debit                     | Credit                                                   |
| -------------------------- | ------------------------- | -------------------------------------------------------- |
| Work accrual               | Project wage expense      | Worker or group payable                                  |
| Move group share to worker | Group payable             | Worker payable                                           |
| Driver service             | Project transport expense | Driver payable                                           |
| Pay against earned amount  | Same beneficiary payable  | Cash/bank                                                |
| Unapplied payment          | Beneficiary advance asset | Cash/bank                                                |
| Apply advance to new work  | Same beneficiary payable  | Advance asset                                            |
| Bill employer              | Employer receivable       | Billed revenue                                           |
| Receive client payment     | Cash/bank                 | Employer receivable (excess to client deposit liability) |
| Other project cost         | Project other expense     | Payable or cash, per actual event                        |

No extra expense on payment or assignment. Names on group attendance are descriptive until allocated. Aggregate work creates one group accrual. Transfers may not exceed remaining group entitlement; allocation of already paid items adjusts the liability and assigned payment together or is rejected. Anonymous work has no synthetic person. Sum project expense-side postings once; receipt, allocation, trip detail and settlement summaries create no duplicated cost.

Explicit typed allocations win; remaining eligible funds go oldest due first by (date, UUID) within selected book/project/role/payee. Unassigned project funds stay as unapplied credit until explicit allocation. Prevent over-allocation under concurrent writes. Display outstanding and unapplied amount separately plus signed net. Settled means all specified open items reconcile to zero at a captured cutoff; later accruals reopen the current account. Exclude clients with zero/credit net receivable from active debtors. Credit notes, reversals and client deposits remain visible historically.

One transaction validates expected version/open amounts, records command + canonical payload hash, writes balanced journal, allocations, audit and sync queue. Enforce unique original reversal and opposite lines; dependent applications must be unwound in reverse dependency order under the same confirmation, or reject with details. Corrections reverse original then post replacement linked to original. Never update posted money. Show duplicate hints for same amount/date/party/project/reference and require an explicit reason for legitimate repeats with a fresh command.

Acceptance examples (toman unless specified):

- 10 × 500,000 + 5 × 400,000 = group accrual 7,000,000. Transfer 500,000 to one worker → group 6,500,000, worker 500,000, total project wages 7,000,000.
- 3 outbound + 3 return at 700,000 = 4,200,000. With those wages and no other costs project expense 11,200,000. Paying driver 1,000,000 leaves driver due 3,200,000 and expense 11,200,000.
- Employer billed 12,000,000 and received 9,000,000 → receivable 3,000,000 independently of project expense. Remaining receipt closes debtor entry and preserves full history.
- 1.125 kg × 12 rial = 13.5 → 14 rial. Half day at 101 rial → 51. Mixed total 65 rial before bonus/deduction. Reversal = −65 rial.
- Worker earned 100, paid 130 → payable 0, advance 30. Next work earns 50; apply 30 → payable 20. Retry same payment command: no additional cash posting. Same person driving has independent payable.
