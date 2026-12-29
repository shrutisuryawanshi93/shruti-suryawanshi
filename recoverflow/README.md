# RecoverFlow

**A revenue assurance sandbox for subscription businesses.** RecoverFlow gives a billing operator a way to find failed renewals, decide when service should continue, and measure how much cash came back. The product demo uses synthetic companies and transactions throughout. No credentials, payment methods or network services are required.

## Start the demo

Open **RecoverFlow.html** in a modern desktop browser. The standalone build contains React, styles, icons, and the Inter font. Browser storage for local files varies. Serve the project over HTTP for a stable storage origin.

### Guided demo for portfolio visitors

All financial metrics, customer activity and integrations are **simulated**. Open **Guided demo** from the sidebar, Settings or the top simulation badge. Select a strategy, then use the action button at each step. The tour runs the same transaction code against one isolated customer.

| Path | Simulated sequence |
| --- | --- |
| Seven-day grace | Fail a $125 renewal, decline the first attempt on day 1, then advance through declines on days 3 and 5 to automatic transfer on day 7 |
| Immediate transfer | Fail the same $125 renewal and move it to postpaid on day 0. Service continues. No retries run |

Both paths then collect $25, show the $100 outstanding balance and plan restriction, collect the rest and change the plan to Scale. Compare **when** debt transfers with **when** money is recovered. A transfer itself recovers $0.

Close and reopen the tour to resume. **Reset tour** restarts the isolated scenario without changing the workspace or its clock. **Settings → Reset demo data** asks before replacing the entire sandbox, including tour progress, the reporting range and recovery rules. A completed tour can also be reset.

### Configure the workspace

Open **Recovery rules → Recovery strategy**, choose **Immediate postpaid transfer (0 days)** and save. A new simulated failure now creates two ordered events in one transaction. The original charge remains outstanding on postpaid, no retry is scheduled and service remains available. Use **Settle balance** to collect some or all of it. Plan changes follow the global restriction switch. Existing failures retain their original schedules. To return to grace-based recovery, select **Grace period and retries**, review the schedule and save. After a saved immediate policy is reloaded, the grace editor starts with the default seven days and retries on days 1, 3 and 5.

### Manual walkthrough using the default grace strategy

1. In **Dashboard**, switch between 7, 30, and 90 days. Toggle the dashed comparison series or inspect a point with the arrow keys. Choose a failure reason to open the matching payments.
2. Choose **Simulate event → Payment failure**. Accept the suggested synthetic account, enter $125.00 and submit. Note its payment ID. Open the company from payment details and check that plan changes are restricted.
3. Under **Manage payment**, retry immediately and choose **Failed**. The retry count increases and the next scheduled date changes.
4. Advance the simulation clock seven days with failed retries. This processes every eligible account in the workspace. Find the payment again with Ctrl+K or Cmd+K. Under the default policy, the whole $125 is now postpaid.
5. Settle $25. The remaining $100 still blocks a plan change. Settle the rest, open the company and change the monthly plan.
6. In **Analytics**, inspect sources of recovered revenue, outstanding balances and results by failure reason. Export daily data to CSV. Open **API explorer** to inspect the same records as JSON.
7. To repeat the walkthrough, use **Settings → Reset demo data**. This replaces all local changes after confirmation.

## Local development

Use Node.js 22.18 or newer and npm. The reference build was tested with Node 24.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. There is no environment file or backend configuration.

| Command | Purpose |
| --- | --- |
| `npm test` | Run domain, reporting and mock contract tests using the Node test runner |
| `npm run build` | Run strict TypeScript checks, build static assets and generate the single-file demo |
| `npm run preview` | Serve the production build locally |
| `npx playwright install chromium` | Install a browser for end-to-end testing if needed |
| `npm run test:browser` | Run the original workflow, storage checks and feature checks in fresh browser contexts against the standalone build |
| `npm run format` | Format source, configuration and tests with Prettier |

Run the build before the browser suite. To use installed Google Chrome, set `TEST_BROWSER_CHANNEL=chrome`. In PowerShell use `$env:TEST_BROWSER_CHANNEL="chrome"`. Set `SCREENSHOTS` to an existing directory to capture test views.

## Product assumptions and trade-offs

The primary user is a billing operations lead. A product manager can use the simulator to compare service continuity against unpaid exposure. Longer grace keeps customers connected, but leaves balances open for longer. The dashboard tracks recovered cash alongside unresolved risk. The history is synthetic and cannot establish how real customers would respond.

- Each company has one monthly subscription and at most one open failed payment. The failed charge can differ from the monthly price. A plan change affects future pricing only.
- The default policy gives seven calendar days of access and schedules retries on days 1, 3 and 5 from failure. The initial decline does not count as a retry. Manual retry consumes the next slot immediately.
- Grace-based recovery supports 1–60 days and zero to eight increasing retry days strictly before expiry. Day zero is reserved for immediate automatic transfer with an empty schedule. Changes to scheduling and transfer apply to future failures. Every payment retains its original policy snapshot.
- With the global plan restriction on, every open balance immediately blocks a plan change. Turning the switch off permits changes even with debt. Partial settlement reduces the next collection amount. Paying the full balance ends retries and clears the restriction. A successful retry collects the entire remainder.
- At expiry, automatic transfer keeps service available and classifies outstanding debt as postpaid. With automatic transfer off, service is suspended until full settlement or a manual transfer. A transfer moves the existing receivable and records no revenue.
- The clock starts at the current UTC day and only moves when advanced. Each advance spans 1–90 days. A chosen result applies to every retry due in that interval. There is no background scheduler. The sidebar count is the number of overdue payments awaiting manual action.
- Seed history covers 180 days and includes older policies with manual transfer. Company marks, names and contacts are fictional. Historic balances can predate the selected dashboard range.

## Simulated financial metrics

The dashboard shows N/A for recovery rate if no amount failed in the period. A rate comparison also needs a nonempty prior cohort. A genuine 0% rate for an unpaid cohort remains measurable. The ledger distinguishes direct and postpaid receipts by event order, including two settlements on opposite sides of a same-day transfer. The CSV uses UTC day, simulated count and three simulated USD columns for failed, collected and open cohort amounts.

| Measure | Definition |
| --- | --- |
| Recovered revenue | Sum of successful retry and settlement credits dated inside the window, regardless of failure date |
| Recovery rate | Percentage of original dollars failed inside the window collected by the window end. Partial credits contribute proportionally |
| Revenue at risk | Remaining amount at window end for failures originating inside the window, including postpaid balances |
| Failed payments | New failed charges in the window, including those recovered later. Repeat attempts do not create new failures |
| Time to recovery | Average whole-day difference between failure and full settlement for closed payments in the selected failure cohort |
| Outstanding balances | All open items as of the current clock day, independent of the cohort window |

Comparisons use the immediately preceding window of equal length and its own closing balances. Rate differences use percentage points. Other changes are relative percentages, with N/A for a zero baseline. Cards round USD to whole dollars. Detail views and CSV retain cents. Sparklines show up to the last 16 daily observations. Weekly groups start on the first selected day and can end with a partial week. The trend uses actual receipt dates. The outcome table uses failure dates, so these two totals can differ.

## Architecture

React and TypeScript render a browser-only application built with Vite and Tailwind CSS. The local transaction layer is shared by the UI and mock API. No payment provider SDK, remote database, authentication service, API token or analytics tracker is included.

| Module | Responsibility |
| --- | --- |
| `src/model.ts` | Typed commands, monetary validation, retry scheduling, policy checks, account status and event recording |
| `src/demo.ts`, `src/guide.tsx` | Isolated visitor scenario, deterministic replay and guided dialog |
| `src/storage.ts` | Checks restored snapshots against account references, policies, attempts, transfers, balances and ledger credits |
| `src/seed.ts` | Repeatable synthetic history anchored to the first UTC day |
| `src/metrics.ts` | Daily totals, as-of balances, failure cohorts and collection channels |
| `src/api.ts` | Local request parsing, endpoint examples and status codes |
| `src/main.tsx` | App shell, hash routing, dialogs, global search, storage and error boundary |
| `src/ui.tsx` | Shared controls, status chips, company marks, pagination and event history |
| `src/records.tsx` | Searchable directories and customer and payment details |
| `src/workflows.tsx` | Simulator, rules, policy preview and API explorer |
| `src/reports.tsx` | Dashboard, responsive SVG charts, analytics, drill-downs and CSV export |
| `src/style.css` | Layout, typography, component styles and mobile adaptations |

A command validates a cloned state and appends events. A rejected command leaves the committed state intact. A successful transaction replaces the workspace and triggers a local save. Reporting reads the same ledger. The mock transport returns a response and the next state without making an HTTP call.

## Data model

The existing v1 workspace key is retained. Compatible saved policies with positive grace use the original behavior. Malformed or inconsistent workspace records trigger a warning and temporary synthetic state. The saved workspace is left untouched until a confirmed reset. The tour stores only its day, path and step under `recoverflow.guided.v1`. It replays commands in memory and contributes nothing to the dashboard.

- **State** stores the clock, accounts, payments, current rules, chronological event log and a notification read cursor. Storage keys are `recoverflow.sandbox.v1` and `recoverflow.sandbox.v1.days`. The reporting range persists separately. Search, modals and directory filters are transient.
- **Account** has a synthetic CUS identifier, company name, logo index and plan. Its SUB identifier derives from the customer ID. Service state is calculated from its current balance and grace status.
- **Payment** stores a PAY identifier, customer reference, original amount, outstanding balance, reason, failure day, policy snapshot, attempt count and optional transfer and closure dates.
- **Rules** contain grace, retries, autoTransfer and lock. Only the current workspace lock controls plan eligibility.
- **Entry** contains the day, kind, description and optional account, payment and credit amount. Only credits contribute to revenue.
- All monetary fields use positive integer USD cents on input. The maximum single amount is 999999999 cents. Balances can reach zero. Dates are integer UTC days since 1970-01-01. Events on the same day follow insertion order.

## Simulated integration and mock API contracts

The explorer displays the local response envelope `{simulated: true, code, data}`. Each successful response in the table describes **data**. Errors place the message in `data.error`. The in-process adapter also returns the next state to the app, which is omitted from the displayed response.

The explorer accepts JSON objects. GET parameters, including path IDs, are entered in the parameters editor. Select **Load example** to populate eligible IDs from the current workspace. Writes persist in the same browser. Substitute displayed IDs in the examples below.

| Operation | Example input | Successful response |
| --- | --- | --- |
| GET /payments | `{"limit":5,"offset":0}` | Total and newest-first payments with status and nextRetry. Limit 1–100 |
| GET /customers/:id | `{"id":"CUS-4001"}` | Account with subscription state, outstanding cents and open payment ID or null |
| GET /rules | `{}` | Active workspace policy |
| PUT /rules | `{"grace":7,"retries":[1,3,5],"autoTransfer":true,"lock":true}` | Rules update event |
| PUT /rules | `{"grace":0,"retries":[],"autoTransfer":true,"lock":true}` | Immediate strategy. A retry list with entries or disabled automatic transfer returns 422 |
| POST /failures | `{"customer":"CUS-4001","amount":24900,"reason":"Expired card"}` | Created event and payment, status 201 |
| POST /retry | `{"payment":"PAY-10001","success":false}` | Retry event and payment |
| POST /advance | `{"days":7,"success":false}` | Clock event with processed event count |
| POST /transfer | `{"payment":"PAY-10001"}` | Transfer event and postpaid payment. Requires overdue status |
| POST /settle | `{"payment":"PAY-10001","amount":5000}` | Credit event and updated payment |
| PATCH /subscription | `{"customer":"CUS-4001","plan":"Scale"}` | Plan change event |

For **POST /failures**, the response also contains `events` in insertion order. The primary `event` is always the failure. In immediate mode the second event is the debt transfer, and the returned payment has status Postpaid, zero attempts, a null nextRetry and a transfer date equal to the failure date. Repeating the transfer or requesting a retry returns 409. The existing **POST /transfer** endpoint remains available for overdue manual transfers.

Successful requests return 200 unless noted. Writes return `{event, payment?}`. Errors return `{"error":"message"}` with 400 for malformed input, 404 for missing records, 409 for business conflicts, and 422 for validation errors. Valid plans are Starter, Growth, Scale and Enterprise. Valid reasons are Insufficient funds, Expired card, Bank declined, Processing error and Other. A simulated decline is a successfully recorded business event and returns 200.

## Test scenarios

See [QA report](QA-REPORT.md) for baseline failures, severity, retests, references to automated cases and remaining limitations. Run `npm test`, `npm run build` and `npm run test:browser` in that order. All scenarios use synthetic data.

| Scenario | Expected outcome |
| --- | --- |
| Fail twice for one account | Second failure rejected with 409. First balance remains unchanged |
| Retry now, then advance past its original date | Consumed slot never runs twice |
| Set three-day grace, retry on days 1 and 2, disable automatic transfer, then fail and advance three days with declines | Suspension and overdue status. Manual transfer restores service with debt outstanding |
| Edit the schedule after failure | The existing retry date stays unchanged. The new plan restriction applies immediately |
| Partially pay, transfer, then settle the remainder | Direct and postpaid receipts reconcile to the original amount. Plan access returns only after payoff when restrictions are on |
| Submit an excessive settlement, duplicate retry days or malformed JSON | Visible validation message. No transaction is committed |
| Advance beyond the latest activity | Empty charts and zero totals without invalid percentages |
| Search, filter, reload, export and reset | Browser checks cover filters, keyboard search, persistence, CSV download and confirmed reset |
| Save immediate transfer and fail a payment | Day-zero transfer, no suspension, no revenue credit, no future retries |
| Switch strategies with open payments | Both old and new policies honor their snapshots. The current lock applies to all open balances |
| Resume and reset the tour | Both paths finish at $125 simulated recovered. Workspace data remains unchanged |
| Corrupt a stored balance in a disposable test profile | A warning appears and the app uses temporary data. Canceling reset preserves the prior record |

## Deployment and limitations

Run `npm ci` and `npm run build`, then publish the contents of `dist/` to a static host. Use `index.html` as the entry point. Assets have relative paths, and hash navigation requires no server-side route rewrites. For an offline presentation, copy `dist/RecoverFlow.html` alone. No public deployment is performed by the build.

Use one tab per demo. Storage is per browser and origin with no cross-tab reconciliation, multi-user access control or durable audit log. Private browsing, file URL policies, quota limits and clearing site data can affect persistence. The UI warns when storage is unavailable. Resetting replaces all local changes. The prototype omits real billing, background jobs, webhook delivery, customer outreach, taxes, proration, multi-currency accounting and production authorization. Use synthetic data only.

Third-party font and library notices are included in the generated distribution.
