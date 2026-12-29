# RecoverFlow functional audit

**29 December 2026 UTC · Local portfolio prototype · All financial values and integrations simulated**

## Decision summary

The baseline passed its existing tests, but four additional checks failed. The most consequential error assigned a pre-transfer settlement to the postpaid channel. It changed the source breakdown while leaving the total collected correct. All four defects were fixed and retested. Immediate postpaid transfer and the guided visitor demo were tested as new capabilities.

| Suite | Original pass / fail | Updated pass / fail |
| --- | ---: | ---: |
| Existing domain and contract tests | 7 / 0 | 7 / 0 |
| Added business-rule audit A1–A8 | 6 / 2 | 8 / 0 |
| Strategy, state and guided scenario tests Z1–Z6 and G | — | 8 / 0 |
| Policy matrix and seed reconciliation M1–M2 | — | 2 / 0 |
| Original Chrome walkthrough | 1 / 0 | 1 / 0 |
| Storage and empty-window checks B1–B6 | 4 / 2 | 6 / 0 |
| Visitor, day-zero and export checks F1–F6 | — | 6 / 0 |
| **Total** | **18 / 4** | **38 / 0** |

Each Node test counts once. The original browser script counts as one walkthrough. The two additional browser scripts report six named checks each. Individual assertions, viewport sizes and the 48 combinations inside M1 are not counted separately. A dash means the suite was added after the baseline run. The updated total includes **25 Node tests and 13 browser checks**. Build verification is separate.

## Defects and recommended fixes

High means a material financial reporting error or a broken primary workflow. Medium means misleading comparisons or an inconsistent saved workspace. Low means inaccurate wording where the underlying state is correct. Severity applies to the simulated prototype.

| ID | Severity | Reproduction and observed result | Recommended fix and retest |
| --- | --- | --- | --- |
| RF-01 · A1 | High | Disable automatic transfer. Fail $125 and advance seven days with declines. Settle $25, manually transfer the $100 balance and settle it on the same UTC day. Baseline reported $0 direct and $125 postpaid. | Process transfers in ledger order instead of classifying all same-day credits from the final transfer date. **Fixed, PASS** with $25 direct, $100 postpaid and $125 total. |
| RF-02 · A2 | Low | With the default policy, let all attempts fail. The day-seven event said “Service restored” even though automatic transfer kept access active. | Use distinct automatic and manual transfer messages. **Fixed, PASS** for new events. Original stored messages are preserved. |
| RF-03 · B2 | Medium | Select seven days and advance the clock by seven days without new failures. The empty current cohort appeared to drop 57.9 percentage points from the seeded prior period. | Display N/A for a rate with no failed dollars and suppress comparisons if either denominator is absent. **Fixed, PASS**. A real unpaid cohort still has 0% recovery. |
| RF-04 · B3 | Medium | In a fresh test profile change an open payment’s stored balance to zero without a credit, then reload. The baseline accepted the inconsistency without warning. | Reconcile balances, attempts, statuses, transfers, references and policy snapshots before accepting saved state. **Fixed, PASS**. A warning and temporary seed appear. The original record is retained until confirmed reset. |

There were no open failures in the executed checks. The two requested features and broader simulation labels were treated as new acceptance criteria.

## Functional evidence

| Area | Cases and expected result | Updated |
| --- | --- | --- |
| State transitions | Default grace schedules retries, then stays in grace when attempts run out. Expiry transfers automatically or suspends until manual action. Recovery rejects a second settlement, transfer or retry. A later failure gets a new ID. | PASS · engine, A1, A4, A7 |
| Scheduling | An early manual retry consumes one slot. A one-cent remainder is collected exactly once on day 3. Minimum and maximum grace, empty and eight-attempt schedules, and one-day versus batched advancement agree. | PASS · A6, A7, M1 |
| Amounts and cohorts | On $125 and $375 simulated failures, $24.99 received on day one leaves $475.01 at risk. The next $100.01 is collected on day two. Across both days the dollar-weighted recovery rate is 25% and risk is $375. | PASS · A3 |
| Reporting sources | Retry receipts, direct settlements and postpaid settlements sum to collected revenue. Prior periods ignore future credits. Full seed checks cover 7, 30, 90 and 180 days before and after a mixed-policy advance. | PASS · A1, A3, M2 |
| Plan controls | Partial payment with one cent left keeps the restriction. Full payoff permits plan change. Current lock changes apply across policy snapshots. No duplicate open failure per account. | PASS · engine, A5, Z3, Z5 |
| Mock API | All ten route examples succeed against eligible synthetic records. Domain commands and mock writes produce identical state. Invalid JSON, unknown IDs, conflicts and invalid inputs return 400, 404, 409 and 422 with no state mutation. | PASS · engine, A5, A8, Z1–Z4 |
| Local persistence | Reload preserves clock, reporting window, payment details and rules. Broken JSON and unreconciled balances warn without overwriting the original. A denied storage write produces a session warning. Cancel and confirm reset were tested separately. | PASS · B1, B3–B6, Z6 |
| Immediate strategy | On day 0 a single failure transaction appends failure then transfer, with the original balance outstanding, zero attempts, null next retry and $0 collected. After 90 days there is no repeated transfer or collection. Invalid zero-day combinations fail. | PASS · Z1–Z5, F3–F4 |
| UI and API agreement | The UI creates a $125 payment and records $25.01. GET returns 9,999 cents open. The mock API settles it, changes the plan, then creates a new $123.45 failure. After reload the customer row shows Scale, Postpaid and $123.45. | PASS · F3–F4 |
| Guided demo | Both paths end with $125 recovered and a successful plan change. Closing and reloading resumes progress. Tour reset leaves workspace data unchanged. Full reset clears tour progress and restores the seven-day policy. | PASS · G, F1–F2, F6 |
| Navigation and layout | Exercised filtering, search, no-match handling, pagination, comparison toggle, reporting ranges, analytics drill-down, settings and mobile navigation. Checked for page overflow at 360, 390, 1024 and 1280 CSS pixels and reviewed the 1440-pixel dashboard. | PASS · browser.cjs, F2 |
| Export and isolation | Compared all 30 daily CSV rows against independent sums from payment records and credits. Verified simulated column labels, simulated mock response envelopes and no HTTP(S) requests or uncaught page errors in the feature walkthrough. | PASS · F4–F6 |

## Reproduction

The original HTML matched the original clean build by SHA-256 (`8E173C4A0D42E2661EAEAF8B515E9E941AC649AD3FB562D969DF205AFD9CDDAA`). The original source was compared with the extracted archive before changes. Tests ran in isolated profiles against the local standalone file on Windows with Node 24.24.0, Playwright and headless Google Chrome 158.0.8127.108. The TypeScript and Vite build was also checked from a clean dependency install.

From the extracted updated source, with Node and npm installed, run the following.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The tested standalone HTML has SHA-256 `0A2F2292C66653A49F8CA2CC552D67E1F98CDC2DD045D86EEEB8E0999665BB9C`. The offline npm install emitted peer-resolution warnings for Tailwind's optional WASM dependencies. Installation, type checking, bundling and all test commands completed successfully on the Windows test host.

Alternatively use installed Chrome by setting `$env:TEST_BROWSER_CHANNEL="chrome"` in PowerShell before browser testing. The scripts are in `tests/`. To repeat only the original regression findings, run `node --test tests/audit.test.ts` and `node tests/storage.cjs` with the corresponding original or updated source and standalone build. Use a disposable profile for any manual storage corruption scenario.

## Remaining limits and recommendations

- Only Chrome was exercised. Mobile checks used emulated viewport sizes. Safari, Firefox, physical touch devices and assistive technology remain unverified.
- Storage failure was injected. Browser eviction, concurrent tabs and long-running high-volume workloads remain untested. Use one tab and one origin for a portfolio session.
- The workspace uses simulated clock advances, synthetic subscription data and an in-process mock API. No external payment processor, customer notification, authentication, production database or live integration was exercised.
- Keep the same-day classification, missing-denominator and saved-ledger tests in every regression run. Before broader demonstrations, repeat keyboard and narrow-screen checks on additional browsers.
