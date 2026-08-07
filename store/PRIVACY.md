# Privacy Policy — LinkedIn Data Scraper

*Last updated: 2026-08-03*

This privacy policy explains how the LinkedIn Data Scraper browser extension ("the extension") handles data. It is published to comply with the Chrome Web Store developer program policies.

## Short version

The extension runs entirely on your device. It does not collect, transmit, or store any data about you or your browsing anywhere outside your own browser. There are no servers, no analytics, no advertising, and no third-party SDKs.

## What the extension does

The extension reads the LinkedIn page that is already open in your browser tab and extracts the visible content (for example names, headlines, job postings, comments, and profile links shown in search results or lists) into a table in its popup window. You can then export that table as a CSV or XLSX file, or copy it to the clipboard, or clear it.

## Data handling

| Item | How it is handled |
|---|---|
| Page content (scraped rows) | Read from the visible DOM of the LinkedIn tab you opened. Held in your browser's memory and in `chrome.storage.session`, which is scoped to the extension and cleared when the browser restarts. It is never sent anywhere. |
| Your settings (mode, delay, max rows, hidden columns) | Stored locally in `chrome.storage.local` on your device. Never transmitted. |
| LinkedIn login/cookies | Never accessed, read, or transmitted. The extension only reads page content you can already see. |
| Personal or sensitive data | If the page you scrape contains personal data (e.g. names or profile URLs), it exists only in the export file you create. You decide whether to store, share, or delete it. |

## Data transmission

The extension makes no network requests of its own. The only connections are the normal page loads of `linkedin.com` that your browser makes because you are logged in and browsing LinkedIn. The extension does not contact any server run by the extension's developer, and does not use any analytics or error-reporting service.

## Permissions used

- **storage** — saves your settings locally and keeps scraped rows in the session store.
- **scripting** — injects the scraper into the LinkedIn tab you have open, so it can read that page's content.
- **clipboardWrite** — lets the "Copy CSV / Copy XLSX" buttons write to your clipboard when you click them.
- **Host access to `https://www.linkedin.com/*`** — the extension only operates on LinkedIn pages you visit. It has no access to any other site.

## Retention and deletion

Scraped rows remain in the extension's session store until the browser restarts, or until you press **Clear** in the popup (also: clearing the extension's site data in `chrome://settings` removes everything). No data is retained by the developer at any time.

## Third parties

None. The extension has no third-party code, no trackers, and no dependencies.

## Questions

For questions about this policy, contact the extension's developer via the feedback section of the extension's help dialog.
