# Remediation Plan — `finance` repo (based on AUDIT_REPORT.md)

Status: **DRAFT — awaiting user approval before any code changes.**
Goal: resolve all 17 audit findings (1 Critical, 4 High, 7 Medium, 5 Low) in a safe, sequenced order.

---

## ⚠️ Decisions Needed From You Before Execution

1. **Backend (`tables/...` API) — in or out of scope?**
   The repo has no backend code; all data calls hit an undocumented `tables/` REST API. Do you want this plan to:
   - (a) Treat backend as out-of-scope (assume it exists elsewhere) — plan only touches frontend files, or
   - (b) Also document/stub a minimal local backend so the app is runnable standalone?
   **Default assumption if you don't answer: (a) — frontend-only.**

2. **Add `package.json` + tooling (Phase 3)?**
   Introducing a `package.json`, ESLint/Prettier config, and a lightweight test runner (e.g. Vitest) means the project stops being "just open index.html" and needs `npm install`. Are you OK with that, or should we keep it dependency-free?
   **Default assumption if you don't answer: yes, add minimal tooling.**

3. **CSV parsing library dependency (fixes H2)?**
   Proper CSV parsing (quoted fields, escaping) is hard to hand-roll correctly. Plan proposes a small dependency (e.g. `papaparse`, ~20KB) loaded via CDN `<script>` tag (no build step needed). OK to add an external library, or must stay 100% dependency-free (hand-rolled parser with documented limitations)?
   **Default assumption if you don't answer: use CDN-loaded papaparse.**

4. **Shared module strategy (fixes M1/M2)?**
   Since there's no bundler, a shared `Js/shared.js` file included via `<script>` tag on every HTML page (before the page-specific script) is the simplest fix. Confirm this approach vs. introducing ES modules (`type="module"`, which requires updating all `<script>` tags to `type="module"` and being served over HTTP, not `file://`).
   **Default assumption if you don't answer: plain shared.js script tag (no ES modules, keeps `file://` compatibility).**

*(If you approve this plan as-is, I'll proceed with the default assumptions above.)*

---

## Phase 1 — Critical + High (Security & Reliability) — Effort: **M**

Must ship first; everything else builds on a safe, validated data layer.

| # | Finding | File(s) / Function(s) | Approach |
|---|---------|------------------------|----------|
| 1.1 | **C1 — XSS via innerHTML** | `Js/app.js: renderTransactionsList()`; `Js/assistant.js: addUserMessage(), addBotMessage()`; `Js/goals.js: renderBudgets(), renderGoals()` | Add a shared `escapeHtml(str)` helper (in new `Js/shared.js`, see 4.x) that HTML-entity-escapes text. Apply it to every interpolated user-controlled field (`description`, `category`, chat `message`, goal `title`) before inserting into template strings. For chat messages specifically, switch to building nodes with `textContent` instead of `innerHTML` where feasible. |
| 1.2 | **H4 — fetch responses not checked** | All `fetch()` call sites in `app.js`, `goals.js`, `insights.js`, `assistant.js` | Create a shared `apiFetch(url, options)` wrapper (in `Js/shared.js`) that checks `response.ok`, throws a descriptive `Error` on failure, and returns parsed JSON. Replace all raw `fetch(...).then(r=>r.json())` calls with it. |
| 1.3 | **H3 — swallowed errors, no user feedback** | Same `loadCategories/loadTransactions/loadGoals/loadBudgets` functions across all 4 JS files | Add a small shared `showErrorBanner(message)` UI helper (simple dismissible banner element injected into each page's `<body>`). Call it from each `catch` block instead of only `console.error`. |
| 1.4 | **H1 — no input validation on forms** | `Js/app.js` (transaction form submit, ~line 508-532); `Js/goals.js` (budget form ~337-360, goal form ~377-410, plan form ~309-322) | Add a shared `validateAmount(value)` / `validatePositiveNumber(value)` helper; call before building the payload; if invalid, show inline field error and `return` without submitting. |
| 1.5 | **H2 — unsafe CSV import** | `Js/assistant.js: parseAndImportCsv(), handleFile()` | Replace hand-rolled `split(',')` parsing with a proper CSV parser (papaparse via CDN, pending decision #3). Sanitize every imported field (reuse `escapeHtml` before storing description). Add explicit format-detection fallback with a user-facing warning if date format is ambiguous. Batch the import POSTs (see 2.x performance note) instead of one-by-one sequential awaits. |

**Verification for Phase 1:** manually test — (a) enter `<img src=x onerror=alert(1)>` as a transaction description → must render as literal text, not execute; (b) submit empty/invalid amount → inline error, no request sent; (c) simulate a failed fetch (e.g. wrong endpoint) → banner shown, not blank screen; (d) import a CSV with a quoted field containing a comma → parses correctly.

---

## Phase 2 — Medium (Refactor & Consistency) — Effort: **M**

Builds the shared infrastructure hinted at in Phase 1, then cleans up duplication.

| # | Finding | File(s) | Approach |
|---|---------|---------|----------|
| 2.1 | **M1 — code duplication** | New `Js/shared.js`; remove duplicated code from `app.js`, `goals.js`, `insights.js`, `assistant.js` | Extract `formatCurrency()`, `getLastMonthTransactions()`, `getPreviousMonthTransactions()`, `getExpensesByCategory()`, `escapeHtml()`, `apiFetch()`, `showErrorBanner()`, `validateAmount()` into `Js/shared.js`. Add `<script src="Js/shared.js"></script>` before each page's own script tag in all 4 HTML files. |
| 2.2 | **M2 — global namespace pollution** | All `Js/*.js` | Wrap each page script body in an IIFE `(function(){ ... })();` to avoid leaking `transactions`, `categories`, etc. as `window` globals — except functions intentionally exposed for inline `onclick` handlers (keep those explicit `window.xxx = ...` assignments, ideally documented with a comment explaining why). |
| 2.3 | **M3 — localStorage without try/catch** | `Js/goals.js: loadPlan()` | Wrap `JSON.parse(localStorage.getItem(...))` in try/catch; on parse failure, log a warning, clear the corrupted key, and fall back to "no plan" state instead of throwing. |
| 2.4 | **M4 — race conditions on rapid submits** | `Js/app.js` (transaction form submit handler), `Js/goals.js` (budget/goal form submit handlers) | Disable the submit button at the start of the async handler, re-enable in a `finally` block. |
| 2.5 | **M5 — prompt() for goal amount updates** | `Js/goals.js: window.updateGoalAmount()` | Replace `prompt()` with a small inline modal (reuse existing modal CSS pattern) with a validated numeric input (`> 0`). |
| 2.6 | **M6 — inconsistent currency formatting** | All raw `${'₪' + x.toFixed(0)}` usages across `assistant.js`, `goals.js`, `insights.js` | Replace every raw inline currency string with calls to shared `formatCurrency()` (from 2.1). |
| 2.7 | **M7 — unvalidated parseFloat/NaN propagation** | All `reduce((sum,t)=>sum+parseFloat(t.amount...))` sites across all 4 JS files | Add shared `toNumber(value, fallback=0)` helper (returns `fallback` if `isNaN`); replace raw `parseFloat(...)` calls in aggregation code with it, so a single bad record can't propagate `NaN` through totals/charts. |

**Verification for Phase 2:** re-run the Phase 1 manual tests (regression check) + verify no duplicate global variable warnings in console + verify currency displays consistently (e.g. "₪12,000" everywhere, not "₪12000" in some places).

---

## Phase 3 — Low / Style + Tooling — Effort: **S–M** (depends on decision #2)

Optional polish, but recommended given "financial system" framing.

| # | Finding | Approach |
|---|---------|----------|
| 3.1 | **L1 — inconsistent style / no linter** | Add `.eslintrc.json` + `.prettierrc` (basic recommended config); run once to auto-fix formatting. |
| 3.2 | **L2 — magic numbers** | Extract constants: `OVERSPEND_WARNING_MULTIPLIER = 1.5`, `OVERSPEND_ALERT_MULTIPLIER = 2`, `MS_PER_WEEK = 7*24*60*60*1000`, etc. into `Js/shared.js` or a `Js/constants.js`. |
| 3.3 | **L3 — thin README** | Expand `README.md`: setup instructions, description of the required `tables/` backend contract (schema for transactions/categories/goals/budgets), screenshots, and known limitations (this is also where decision #1 gets documented). |
| 3.4 | **L4 — no tests / package.json** | Add minimal `package.json` (name, private:true, scripts for lint). If decision #2 = yes: add Vitest with unit tests for the pure money-math functions extracted in Phase 2 (`toNumber`, `formatCurrency`, `getExpensesByCategory`, financial-score calculation logic) — these are the highest-value/lowest-effort tests since they're pure functions. |
| 3.5 | **L5 — inline onclick mixed with addEventListener** | Where feasible without major restructuring, convert simple inline `onclick="fn('${id}')"` handlers to `addEventListener` with `data-id` attributes read at click time (reduces risk of attribute-injection and keeps the `window.xxx` exposure surface smaller after 2.2's IIFE wrapping). Lower priority — can be deferred if time-constrained. |

**Verification for Phase 3:** `npm run lint` passes clean; `npm test` passes (if tests added); README review.

---

## Summary Table

| Phase | Findings covered | Effort | Depends on decisions |
|-------|-------------------|--------|----------------------|
| 1 | C1, H1-H4 | M | #3 (CSV lib), #4 (shared.js) |
| 2 | M1-M7 | M | #4 (shared.js pattern) |
| 3 | L1-L5 | S–M | #1 (backend docs), #2 (tooling) |

**Total estimated effort: M overall** (roughly: Phase 1 ~half a day, Phase 2 ~half a day, Phase 3 ~2-4 hours if tooling included) for a solo review pass — actual time depends on how thoroughly each page is manually tested after changes.

---

## Execution Order (once approved)
1. Create `Js/shared.js` with all helpers (escapeHtml, apiFetch, toNumber, formatCurrency, getLastMonthTransactions, getPreviousMonthTransactions, getExpensesByCategory, showErrorBanner, validateAmount) — needed by both Phase 1 and 2 fixes.
2. Wire `<script src="Js/shared.js">` into all 4 HTML pages.
3. Apply Phase 1 fixes (security/reliability) using the shared helpers.
4. Manual regression test of Phase 1.
5. Apply Phase 2 fixes (dedup, IIFE wrapping, remaining consistency items).
6. Manual regression test of Phase 2.
7. Apply Phase 3 (tooling/style), if approved.
8. Final full manual walkthrough of all 4 pages (dashboard, goals, insights, assistant) covering every fixed finding.
