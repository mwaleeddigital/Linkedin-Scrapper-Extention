# Chrome Web Store Submission — Checklist & Assets

Everything needed to publish **LinkedIn Data Scraper** to the Chrome Web Store.

## 0. Pre-flight (already done)

- [x] Manifest V3, no remote code, no `eval`, no inline scripts (reviewer-safe)
- [x] Minimal permissions: `storage`, `clipboardWrite`, `scripting` — all actually used
- [x] Host permission limited to `https://www.linkedin.com/*`
- [x] Icons 16/32/48/128 (`icons/*.png`)
- [x] Version `1.0.0`, valid semver
- [x] Project cleaned of dev/QA artifacts (no `node_modules`, no test folders in the package)

## 1. Account (one-time, before first upload)

- [ ] Create a **Google Developer account** at https://chrome.google.com/webstore/devconsole
- [ ] Pay the **one-time $5 registration fee**
- [ ] Set up **two-step verification** on the developer account (required)

## 2. Upload package — `store/linkedin-data-scraper.zip` (regenerate with the script below)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\make-store-zip.ps1
```

- [ ] ZIP contains `manifest.json` at the root (no wrapping folder)
- [ ] Contains only: `background.js`, `manifest.json`, `package.json`, `tokens.css`, `README.md`, `content/`, `popup/`, `lib/`, `icons/`, `scripts/` (make-icons only — harmless, keep or exclude)
- [ ] NO `store/`, `QA-REPORT.md` inside the package (optional either way; excluded by the script)

## 3. Store listing — copy these values

| Field | Value |
|---|---|
| **Name** | `LinkedIn Data Scraper` |
| **Short description** (≤132 chars) | `Scrape people, jobs, companies, connections, invitations, post likers and commenters from LinkedIn. Export to CSV or clipboard.` (current manifest text — 123 chars) |
| **Detailed description** | see `store/DETAILED-DESCRIPTION.md` (draft ready) |
| **Category** | Productivity |
| **Language** | English (United States) |
| **Homepage URL** | *(optional)* your GitHub repo / landing page |
| **Privacy policy URL** | **REQUIRED** — host `store/PRIVACY.md` (e.g. on GitHub Pages or a gist) and paste the URL here |

### Screenshots (required: at least 1, max 5)
- Format: 1280×800 or 640×400 PNG (1280×800 recommended)
- [ ] Screenshot 1 — popup with a scraped table + progress bar, on a People search page
- [ ] Screenshot 2 — mode list showing recommended mode highlighted
- [ ] Screenshot 3 — a jobs scrape with the details pane visible
- [ ] Screenshot 4 — CSV download dialog / Excel file open
- [ ] Screenshot 5 — Copy XLSX pasted into Excel

Capture them by loading the unpacked extension and running a short scrape on your real LinkedIn account (keep Max rows low, e.g. 20).

### Promo tiles (generated — `store/`)
- [x] `promo-small-440x280.png` — required
- [x] `promo-large-920x680.png` — optional but recommended
- [x] `promo-marquee-1400x560.png` — optional, for homepage feature

Regenerate/edit with `scripts/make-promo-tiles.ps1`. The generator produces simple branded tiles (logo + name + tagline on the paper background). If you want fancier tiles, replace the PNGs before uploading.

## 4. Permissions justification (paste into the listing)

> **Storage** — saves the user's settings (mode, delay, max rows, hidden columns) locally and keeps scraped rows in the browser's session store.
>
> **Scripting** — injects the scraper code into the LinkedIn tab the user has open, so it can read that page's content on demand.
>
> **Clipboard write** — allows the "Copy CSV" and "Copy XLSX" buttons to place the exported data on the clipboard.
>
> **Host access to linkedin.com** — the extension only operates on LinkedIn pages the user visits; it has no access to any other website.

## 5. CWS policy notes (things reviewers look at for scrapers)

- **Single purpose**: "Scrape structured data from LinkedIn pages the user has open" — the listing description must stay focused on this.
- **User data / privacy**: because the extension processes personal data (names, profiles), a **privacy policy URL is mandatory** — this is the #1 reason scraper submissions get rejected. `store/PRIVACY.md` covers it; host it somewhere public and stable.
- **Trademark**: "LinkedIn" appears in the name/description for accuracy. Do not use LinkedIn's logo as your icon — the current "in" mark is *similar*, so if review flags it, replace the icon with a neutral one (re-run `make-icons.ps1` with a different glyph or regenerate from scratch).
- **Abusive behavior**: the extension only reads the DOM of a page the user opened; no credential capture, no deception, no clickjacking. The README already warns users to respect LinkedIn's ToS and rate limits.
- **Remote code**: none. Everything is bundled. Keep it that way — no `eval`, no remote scripts, no external fetches.

## 6. Publish

- [ ] Draft uploaded, "Testing" → install the ZIP from the dev console and smoke-test all modes
- [ ] Submit for review (typically 1–4 business days)
- [ ] After approval: push to production (public visibility)
- [ ] Keep the version number bumped for every subsequent update
