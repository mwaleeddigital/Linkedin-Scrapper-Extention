# LinkedIn Data Scraper — Detailed Installation & Usage Guide

This guide walks you through installing the extension in Chrome or Edge, explains every
scraping mode, and describes exactly how the extension works under the hood.

---

## 1. What is this?

A browser extension (Manifest V3) for Chrome / Edge that scrapes data from LinkedIn pages
you already have open: search results (people, jobs, companies), your network
(connections, followers, invitations), profile activity, and post interactions (likers,
commenters). Results are exported as CSV or copied to the clipboard as CSV / XLSX.

- No build step, no dependencies, no installers — it's plain JavaScript.
- Everything runs locally in your browser. Nothing is uploaded anywhere.
- Works like "Instant Data Scraper" but purpose-built for LinkedIn.

---

## 2. Requirements

| Requirement | Detail |
|---|---|
| Browser | Google Chrome or Microsoft Edge (recent version) |
| Operating system | Windows, macOS, or Linux |
| LinkedIn account | You must be **logged in** to LinkedIn in the browser |
| Internet | Only needed to load LinkedIn — the extension is fully offline |

---

## 3. Installation (Chrome)

1. Download this repository as a ZIP:
   - GitHub → green **Code** button → **Download ZIP**, then extract it to a folder.
   - Or clone it: `git clone https://github.com/mwaleeddigital/Linkedin-Scrapper-Extention.git`
2. Open Chrome and go to: `chrome://extensions`
3. Toggle **Developer mode** **ON** (top-right corner).
4. Click **Load unpacked**.
5. Select the folder that contains `manifest.json` (the project root, e.g. `Linkedin Scraper`).
6. You should see the **LinkedIn Data Scraper** card appear. Click the puzzle-piece icon
   in the toolbar and pin the extension so the icon and row counter badge are always visible.
7. **Optional:** click the extension's **Details** button → **Allow in Incognito** if you
   want to use it in private windows.

> You can also skip steps 4–5 by unzipping `store/linkedin-data-scraper.zip` and loading
> that folder instead — it is the exact same code, pre-packaged.

## 4. Installation (Edge)

The same extension works in Edge with the exact same code:

1. Unzip / clone the project to a folder (same as Chrome step 1).
2. Open Edge and go to: `edge://extensions`
3. Toggle **Developer mode** **ON** (bottom-left).
4. Click **Load unpacked** and select the project folder.
5. Pin the extension from the toolbar (puzzle-piece icon).

---

## 5. First run — quick start

1. Log in to LinkedIn in your browser.
2. Navigate to a page the extension supports (see the mode table below).
3. Click the extension icon — a popup window opens with the current page's recommended
   mode highlighted in blue.
4. Press **Start scraping**.
5. Watch the progress bar and row counter. The badge on the toolbar icon shows the live count.
6. When scraping finishes (or you press **Stop**), export:
   - **Download CSV** — saves a file that opens cleanly in Excel.
   - **Copy CSV** — copies tab-separated text you can paste anywhere.
   - **Copy XLSX** — copies a real spreadsheet (paste into Excel / Google Sheets as a table).

You can **Stop** at any time — every row scraped so far is kept, and you can still export it.

---

## 6. Supported pages & modes

Open the extension popup on the page you want, pick the matching mode, then Start.

| Mode | Page to be on | What it captures |
|---|---|---|
| **People search results** | `linkedin.com/search/results/people/` | Name, headline, location, company, profile URL, photo, member URN, "open to" status |
| **Jobs search results** | `linkedin.com/jobs/search/` or `.../jobs/search-results/` | Clicks every job card, then captures the details pane: job title, company, location, description, employment type, workplace type, applicants, posted date |
| **Companies search results** | `linkedin.com/search/results/companies/` | Company name, industry, location, followers, employee count, company URL |
| **My network (followers / following)** | `linkedin.com/mynetwork/followers/`, `.../following/`, or the network-manager pages | Name, headline, profile URL, photo, connection date |
| **My connections** | `linkedin.com/mynetwork/invite-connect/connections/` | Name, headline, profile URL, photo, connected-on date, member URN |
| **Profile activity** | `linkedin.com/in/NAME/recent-activity/` | Pick a **Variant**: Posts (author, text, images, reactions, reposts), Comments (each comment + replies), Images, Reactions, or Connections / Followers (profile-details grid) |
| **Received invitations** | `linkedin.com/mynetwork/invitation-manager/` | Sender name, headline, profile URL, message, received date |
| **Sent invitations** | `linkedin.com/mynetwork/invitation-manager/sent/` | Recipient name, headline, profile URL, sent date |
| **Post commenters + comments** | a post page: `linkedin.com/feed/update/...` or `linkedin.com/posts/...` | Commenter name, headline, profile URL, comment text, date; replies are flagged in the **Reply?** column |
| **Post likers / reactors** | any post — click the reaction count to open the reactions panel, then Start | Reactor name, headline, profile URL, reaction type |
| **Generic auto-detect** | any page with repeated cards, lists, or tables | Automatically detects repeated elements and extracts columns + links |

---

## 7. Controls explained

| Control | What it does |
|---|---|
| **Auto-scroll / go to next page** | Scrolls the page until no new results appear (auto-stops after ~10 tries without new data). On search results it then automatically clicks through the pagination ("Next page") and keeps going. If the reactions panel is open on a post, it scrolls that panel instead. |
| **Variant** | Only appears for multi-variant modes (Profile activity): Posts / Comments / Images / Reactions / Connections–Followers. |
| **Delay (sec)** | Pause between scrolls / job-card clicks. Default **10 s**. Raise it if LinkedIn slows you down or limits you. Jobs mode enforces a minimum of **10 s** so the details pane has time to load — Start is blocked until the delay is raised. |
| **Max rows** | Stop after N rows. `0` = unlimited. |
| **Start / Stop** | Begins / ends the scrape. Rows already collected are always kept. |

---

## 8. How it works (under the hood)

The extension is 100% client-side. It reads the DOM of the page you already have open — it
never sends requests, never intercepts traffic, and never runs headless.

```
linkedin.com page (already open, logged in)
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│ content/content.js  ── scraping engine (injected into   │
│ content/selectors.js   every LinkedIn page)             │
└─────────────────────────────────────────────────────────┘
        │  messages (SCRAPE_PROGRESS, SCRAPE_DONE, ...)
        ▼
┌─────────────────────────────────────────────────────────┐
│ background.js ── badge counter + stores last scrape in  │
│                  chrome.storage.session                 │
└─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│ popup/window.html + window.js ── UI: modes, progress,   │
│ lib/csv.js ── CSV/XLSX export                            │
└─────────────────────────────────────────────────────────┘
```

### The pieces

- **`manifest.json`** — Manifest V3 definition: declares the `storage`, `clipboardWrite`
  and `scripting` permissions, host permission for `https://www.linkedin.com/*`, the
  background service worker, the toolbar action, and the content-script injection.
- **`content/selectors.js`** — the "dictionary" of the extension. Every page type (people
  search, jobs, network, invitations, post comments, ...) is defined here with per-field
  **CSS selector fallback chains**: if the primary selector returns nothing (LinkedIn
  changed its markup), the next one is tried. This is the first file to edit if a column
  comes up empty.
- **`content/content.js`** — the engine:
  1. `collect()` grabs all matching card elements on the page and extracts each column
     via `textOf()` / `hrefOf()` / `attrOf()`.
  2. Rows are **deduplicated** by key (`keyOf()`) so re-scrolled cards are never repeated.
  3. The **auto-scroll loop** scrolls to the bottom, waits `Delay` seconds, collects again,
     and stops when no new rows appear for several consecutive passes (stall detection).
  4. On search results it then finds the "Next page" button, clicks it, and repeats.
  5. Jobs mode additionally clicks each job card first so the **details pane** on the right
     loads, then extracts the extra columns.
  6. Progress messages are sent to the background worker; `SCRAPE_DONE` stores the full
     result in `chrome.storage.session` so the popup can display and export it.
- **`background.js`** — service worker: listens for scrape messages, updates the toolbar
  **badge counter** (`setBadge()`), and persists the last scrape. Clicking the toolbar
  icon opens (or re-focuses) the popup window via `chrome.windows.create`.
- **`popup/window.html` + `popup/window.js`** — the UI: mode cards (best mode auto-
  detected from the URL), delay/limit controls, live progress bar, result table, and the
  Download / Copy / Clear buttons. `window.css` + `tokens.css` are the styles.
- **`lib/csv.js`** — builds CSV with a UTF-8 BOM so Excel opens it without mojibake, and
  builds the XLSX clipboard payload (a real spreadsheet blob for pasting).
- **`icons/`** — extension icons at 16/32/48/128 px.

### Data flow in one scrape

1. Popup sends the chosen mode + options to the content script.
2. Content script scrolls / clicks / collects in a loop, deduping as it goes.
3. After each pass it messages the background worker, which updates the badge.
4. On finish/stop, the final rows are stored in `chrome.storage.session`.
5. The popup reads them, renders the table, and lets you download/copy.

---

## 9. Troubleshooting

| Problem | Solution |
|---|---|
| "This tab is not a LinkedIn page" | You opened the popup on a non-LinkedIn tab. Click **Open LinkedIn** or switch to the LinkedIn tab and click **Reload tab**. |
| No rows after starting | LinkedIn may need a moment; the engine retries for ~10 s. Make sure you're on the exact URL type listed for the mode, and that the page actually shows results (try a manual scroll first). |
| A column is empty | LinkedIn changed its markup. Edit the selector chain for that field in `content/selectors.js` (see the per-field `selectors:` arrays) and reload the extension (`chrome://extensions` → refresh icon). |
| Jobs mode won't start | The delay must be **10 s or more** — set it and press Start again. |
| LinkedIn shows a CAPTCHA / limits | You're scraping too fast. Raise the **Delay**, lower **Max rows**, and pause for a while. The extension does not (and cannot) bypass LinkedIn's checks — it only reads what's already rendered. |
| Badge shows "!" | A scrape error occurred; the rows collected so far are still in the table. |
| Table empty after reload | Scrapes are stored in `chrome.storage.session`, which is cleared when the browser closes. Export your data before closing. |

---

## 10. Responsible use — please read

- Scraping **violates LinkedIn's User Agreement** and aggressive scraping can get your
  account temporarily restricted. Use high delays, modest row limits, and never run it
  unattended at scale.
- Respect privacy laws (e.g. GDPR / CCPA) if you store or share personal data.
- The extension does **not** bypass CAPTCHAs, auth walls, or LinkedIn's rate limiting.

---

## 11. Developer notes

- **No build step**: edit, reload the extension, done.
- **Regenerate icons**: `powershell -ExecutionPolicy Bypass -File scripts\make-icons.ps1`
- **Store packaging**: `scripts\make-store-zip.ps1` rebuilds `store\linkedin-data-scraper.zip`;
  `scripts\make-promo-tiles.ps1` regenerates the Chrome Web Store promo images.
- **Testing**: see `QA-REPORT.md` for the mode-by-mode QA results.
