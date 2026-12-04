# Evidence — Phase 0

| Executed                                              | Outcome and scope                                                                                                                  |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| bin/doctor                                            | Node 24, npm, Python, Chromium and Git available. javac, sdkmanager and adb missing on PATH.                                       |
| bin/validate                                          | Validated 27 skill definitions/linked resources, 22 components, ten template memory files, scripts and the factory Node test file. |
| npm ci --cache /tmp/hesabyar-npm --no-audit --no-fund | Installed locked starter dependencies. First attempt with default cache failed.                                                    |
| npm run lint; npm test                                | ESLint passed. One Vitest passed for the starter draft migration and reopen.                                                       |
| CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e      | Four starter checks passed, including offline draft write/reload and 360/768/1280 layouts.                                         |

Phase 0 has no product build target, native project or product UI. No product screenshots or APK. The notes fixture is not a financial storage test. No native SQLite, cross-device backup, billing, SMS, cloud sync, security assessment or product performance claim.

For Phase 1 run the same repository contract suite against IndexedDB and a native SQLite device harness. Inject abort after journal header, during outbox insertion and during migration; assert all-or-none recovery. Reopen a populated database and verify financial totals plus receipt snapshots, attachment digests and pending operation keys. Use duplicate commands, conflicting key payloads and mixed-book foreign keys as negative cases.

Use PRD §64 for the full regression list. Exercise date-only Nowruz boundaries, leap Esfand and Tehran midnight. Validate money as integer strings past JS safe integer range; include half-rial, negatives via reversals, mixed rate precedence and exact transport/group examples from FINANCE. Scale trials need fixture sizes, hardware, runtime, p50/p95 and memory. Record actual results separately for browser, emulator, budget phone, authenticated backend and marketplace/provider sandbox. Final acceptance follows §70.

Phase 0 verification also checked all 72 original specification headings in sequence, generated factory version/profile, Persian Capacitor app name, web entry path and the 11,200,000 toman acceptance vector. The format check passed.

## Phase 1 browser preview

2026-12-04: Vite build, lint, formatting and one IndexedDB contract test passed. Five Playwright cases passed on the production web build: create/switch/reopen notebooks and persist theme, offline reload and creation after service-worker installation, and 360/768/1280 layouts. The initial workflow check used a hidden dialog heading as a click target; the final check selects the visible button by accessible role. The 360px screenshot was visually reviewed. HTTP port 3000 served the product entry document. Capacitor sync detected SQLite 8.1.1. Native execution and APK/AAB builds were not performed.

## Phase 2

Three Vitest cases and seven Playwright cases passed. Tests covered migration from browser schema 1, person reuse, notebook boundaries, stale revisions, historical assignments, archive/restore across reload and searching 1,000 generated workers with Persian digits. The directory renders 40 records initially. Scoped queries currently read the active notebook's directory and local person registry into memory; performance on budget Android hardware remains unmeasured. Native Capacitor sync passed; no device run or Android package build.

## Combined finance and reporting preview

Vitest covers exact fractional wages and large money values, precedence, advance application, settlement, receivables, reversal, FIFO allocation, replay/sequence conflicts, authenticated recovery, and duplicate restore rollback. Playwright posts a 500,000 toman wage and a 200,000 toman payment, reloads, verifies 300,000 on the receipt, renders a PDF, downloads XLSX and reads its report rows with ExcelJS. This suite does not establish physical Android print/share support or certify the ledger for commercial use. Browser reports currently read all journal rows in the selected notebook. Book recovery is additive; any ID collision aborts the transaction.

Document layout regression: uploaded a raster logo, set a Persian business title, reloaded, verified the receipt and filtered report, generated two A4 PDFs and reopened the exported workbook to check its embedded logo, title and attribution. Both test PDFs were one page and included the Persian footer in extracted text. Seven unit and eight Chromium tests passed. Device printing remains unverified.

Chromium verified mark upload, receipt rendering and the hide-stamp control. PDF page widths measured approximately 58 mm and 80 mm for the two 200 mm thermal sheets. A5 and A4 page sizes were also confirmed. Physical printer testing remains pending.
