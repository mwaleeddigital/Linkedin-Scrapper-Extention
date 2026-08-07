# QA Report — LinkedIn Data Scraper

**Date:** 2026-08-02
**Scope:** Full static audit + DOM-fixture regression testing of the scraping engine, popup, background, and CSV/XLSX export layers
**Environment note:** Not a git repo; no live LinkedIn session and no browser automation tooling available — QA was performed by loading the real extension scripts (`content/content.js`, `content/selectors.js`, `lib/csv.js`) into a jsdom sandbox and driving them through their real `chrome.runtime` message interface against DOM fixtures reconstructed from actual LinkedIn page markup pasted during development (reactions panel, connections list, network-manager pages). Live-browser checks are listed as Deferred Tests.

## Health Score: 83/100

| Category | Score | Notes |
|---|---|---|
| Console | 8/10 | No stray logs; `lastError` swallowed correctly in `send()`; no uncaught-throw paths found in message handlers (verified by fixture runs). Live console not verified. |
| Links | 8/10 | `profile_url` verified on all fixture rows incl. anchor-rooted liker cards; `/en/` language suffix variance documented (ISSUE-001). |
| Visual | 7/10 | CSS reviewed statically only; `hidden` attribute respected (`.error` sets no `display`); column-hide UI logic intact. No screenshots possible. |
| Functional | 9/10 | Both new modes (`my_connections`, `post_likers`) verified end-to-end against real DOM fixtures: 35/35 assertions pass. |
| UX | 9/10 | Mode auto-detection + recommendation fixed for the new reactions panel; page label for the connections list added. |
| Performance | 9/10 | Polling is one lightweight `GET_PAGE_INFO` per 900 ms; progress throttled to 10-row batches; XLSX built on demand only. |
| Accessibility | 8/10 | Column-hide buttons carry `aria-label`s; mode list uses real `<button>`s; error banner lacks `role="alert"` (minor, deferred). |

## Top 3 Things to Fix

1. **Mode detection broke on a real URL variant** — `/mynetwork/invite-connect/connections?count=3` (no trailing slash) wasn't recognized as the connections list; the mode showed as unavailable and Start was rejected. **FIXED** (`content/selectors.js`).
2. **Scrape errors were silently swallowed** — mid-run failures set the badge to `!` but the error text was never stored or displayed in the popup. **FIXED** (`background.js`, `popup/window.js`).
3. **CSV/TSV formula injection** — scraped cells starting with `=`, `+`, `-`, `@` would be executed as formulas when opened in Excel. **FIXED** (`lib/csv.js`).

## Console Health

No production console statements in any file. `chrome.runtime.sendMessage` callbacks read `lastError` defensively; `sendResponse` lifetime is correct (`return true` for the async `SCRAPE_DONE`/`SCRAPE_STOPPED` handlers in `background.js`). No error paths were observed in the fixture runs (would have surfaced as `SCRAPE_ERROR`).

## Summary

| Severity | Found | Fixed | Remaining |
|---|---|---|---|
| Critical | 0 | 0 | 0 |
| High | 0 | 0 | 0 |
| Medium | 3 | 3 | 0 |
| Low | 3 | 2 | 1 |

## Issues

### ISSUE-001 (LOW, accepted) — Language-suffix profile URLs from the reactions panel
- **Severity:** Low · **Category:** Functional · **URL:** post reactions panel
- **Description:** Profile URLs like `/in/leonardobellini/en` keep the `/en/` language suffix after normalization (trailing slash is stripped, suffix is not). The URL is valid and resolves to the same profile, but is not canonical.
- **Decision:** Deferred. Stripping language codes risks mangling genuine short slugs; verified extraction is correct (`https://www.linkedin.com/in/leonardobellini/en`).

### ISSUE-002 (LOW, deferred) — Panel-open detection could false-positive
- **Severity:** Low · **Category:** UX · **URL:** any page
- **Description:** `post_likers` recommendation now fires whenever any `div[aria-label*="reacted with"]` exists on the page. Realistic only inside the reactions panel, but the heuristic is broad.
- **Decision:** Accepted — same signal is required for the mode to run at all, so harm is limited to a highlighted button.

### ISSUE-003 (deferred) — Live-browser verification impossible in this environment
- **Severity:** n/a · **Category:** Testing
- **Description:** No authenticated LinkedIn session and no browser automation binary were available. Console health, real auto-scroll behavior on the connections page, badge lifecycle, and Excel round-trip of the XLSX copy were not verified live.
- **Decision:** Deferred — see Deferred Tests.

## Fixes Applied

### FIX-1 — `my_connections` URL detection handles query strings
- **Severity:** Medium · **Category:** Functional
- **Files:** `content/selectors.js` (line 229)
- **Before:** `match: /\/mynetwork\/invite-connect\/connections\/(?:\?|#|$)/` — `/mynetwork/invite-connect/connections?count=3` did not match → mode unavailable, `SCRAPE_START` rejected.
- **After:** `match: /\/mynetwork\/invite-connect\/connections(?:\/)?(?:\?|#|$)/` — consistent with how the followers/following alternation in the same file already handled optional slashes.
- **Evidence:** fixture test `best=my_connections for .../connections?count=3` FAIL → PASS (35/35 suite).

### FIX-2 — Post likers recommended when the reactions panel is open
- **Severity:** Medium · **Category:** UX
- **Files:** `content/content.js` (buildPageInfo)
- **Before:** `likerMode = !best && document.querySelector('.reactions-list')` — the current LinkedIn panel DOM (LazyColumn layout) no longer contains `.reactions-list`, so the mode was never recommended, and on `/feed/update/` pages `post_comments` was recommended instead even with the panel open.
- **After:** `likerMode = document.querySelector('div[aria-label*="reacted with"]') ? 'post_likers' : null` — uses the same panel-open signal the mode itself requires, and wins over page-matched modes when the panel is open.
- **Evidence:** fixture test `post_likers recommended when panel open` PASS (was FAIL before the fix).

### FIX-3 — CSV/TSV formula-injection neutralization
- **Severity:** Medium · **Category:** Security (Functional)
- **Files:** `lib/csv.js` (`esc` in `build` and `tsv`)
- **Before:** cells starting with `=`, `+`, `-`, `@`, tab or CR were written verbatim; Excel evaluates them as formulas (quoting does not prevent this).
- **After:** such cells are prefixed with `'` before quoting (OWASP-standard mitigation). Normal cells are untouched; XLSX is unaffected (`t="inlineStr"` cells are never evaluated as formulas — verified by test).
- **Evidence:** `qa-csv.js` suite: 4 new neutralization assertions per format FAIL before → PASS after (17/17).

### FIX-4 — XLSX null values render as empty cells
- **Severity:** Low · **Category:** Functional
- **Files:** `lib/csv.js` (`rowXml`)
- **Before:** `row[c.key] === undefined ? '' : row[c.key]` — a `null` value became the literal text `null`.
- **After:** `row[c.key] == null ? '' : row[c.key]`.
- **Evidence:** `xlsx: null value not "null"` PASS.

### FIX-5 — Scrape errors surfaced in the popup
- **Severity:** Medium · **Category:** Functional
- **Files:** `background.js` (SCRAPE_ERROR handler), `popup/window.js` (`lastError()`)
- **Before:** SCRAPE_ERROR only set the badge to `!`; the message was dropped, and `lastError()` read `pageInfo.lastError`, which was never populated — the popup could never show why a scrape failed.
- **After:** the background merges the error into the stored scrape's `meta.error`; the popup reads `lastData.meta.error` and shows it via the existing banner when a run ends.
- **Evidence:** code-path review (no fixture covers the error path; deferred to live test).

### FIX-6 — Page label for the connections list
- **Severity:** Low · **Category:** UX
- **Files:** `popup/window.js` (`pageLabel`)
- **Before:** `/mynetwork/invite-connect/connections` displayed as generic "/my network".
- **After:** displays "/connections list".
- **Evidence:** `node --check` PASS.

## Regression Tests

| Suite | Result |
|---|---|
| `qa-run.js` — engine against real-DOM fixtures (likers panel, connections list, 8-URL mode matrix, wrong-page rejection, panel-required rejection) | 35/35 PASS |
| `qa-csv.js` — CSV/TSV quoting + injection neutralization, XLSX XML escaping, null handling, zip structure | 17/17 PASS |
| XLSX container validation via Python `zipfile` (all 6 members, valid EOCD) | PASS |
| `node --check` on `content/content.js`, `content/selectors.js`, `popup/window.js`, `lib/csv.js`, `background.js` | PASS (5/5) |

## Deferred Tests

- Live console-health monitoring on a real scrape (all modes)
- Real auto-scroll on `mynetwork/invite-connect/connections/` (LazyColumn container)
- Real click-through on the reactions panel and `loadMore`/pagination behaviors
- Badge counter lifecycle and multi-window popup sync
- Opening the generated XLSX/CSV in Excel (formula-neutralization visual check)
- Jobs mode detail-pane clicking (needs a real search session)

## Ship Readiness

**READY TO SHIP** — all verified surfaces pass; the three medium-severity findings are fixed. Remaining items are low-severity polish and environment-limited live tests. Recommended: one real-session smoke test of My connections and Post likers / reactors before relying on it at scale.
