# LinkedIn Data Scraper

Browser extension (Chrome / Edge, Manifest V3) that scrapes LinkedIn pages. No build step, no dependencies. Works like Instant Data Scraper but purpose-built for LinkedIn.

> **New? Read the [Detailed Installation & Usage Guide](GUIDE.md)** — step-by-step install for Chrome and Edge, every scraping mode explained, troubleshooting, and a deep dive into how it works.

## Install (load unpacked)

1. Open `chrome://extensions` (or `edge://extensions`)
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked**
4. Select this folder (`Linkedin Scraper`)
5. Pin the extension so the popup and badge counter are easy to reach

## How to use

1. Log in to LinkedIn in your browser and navigate to a target page
2. Open the extension popup
3. The recommended mode for the current page is highlighted in blue. Pick any mode, press **Start scraping**
4. It auto-scrolls to load more results, dedupes rows, and shows the count in the popup and on the badge
5. When it stops, export: **Download CSV** (opens in Excel) or **Copy CSV** (paste anywhere)

You can stop anytime; rows scraped so far are kept.

## Modes

| Mode | Page to be on |
|---|---|
| People search results | `linkedin.com/search/results/people/` |
| Jobs search results | `linkedin.com/jobs/search/` or `linkedin.com/jobs/search-results/` (clicks each job card and captures the details pane: description, employment type, workplace type, applicants, company details) |
| Companies search results | `linkedin.com/search/results/companies/` |
| My network (followers / following) | `linkedin.com/mynetwork/followers/`, `.../following/` or the network-manager pages `.../network-manager/people-follow/followers/` and `.../people-follow/following/` |
| My connections | `linkedin.com/mynetwork/invite-connect/connections/` (name, headline, profile URL, photo, connected-on date, member URN) |
| Profile activity | `linkedin.com/in/NAME/recent-activity/` (All / Posts / Comments / Images / Reactions tabs) or the profile details `connections` / `followers` / `following` pages. Pick a **Variant** in the popup: Posts (every activity card: author, text, images, reactions...), Comments (each comment with its replies), Images, Reactions, or Connections / Followers (profile details grid) |
| Received invitations | `linkedin.com/mynetwork/invitation-manager/` |
| Sent invitations | `linkedin.com/mynetwork/invitation-manager/sent/` |
| Post commenters + comments | a post page, `linkedin.com/feed/update/...` or `linkedin.com/posts/...` (captures top-level comments and replies; replies are flagged in the **Reply?** column) |
| Post likers / reactors | any post: click its reaction count to open the reactions panel, then Start |
| Generic auto-detect | any page with repeated cards, lists or tables |

## Controls

- **Auto-scroll** — scrolls the page (or the open reactions panel) until no new results appear; on search results it then clicks through the next pages automatically
- **Variant** — shown for multi-variant modes (Profile activity): Posts / Comments / Images / Reactions / Connections–Followers
- **Delay (sec)** — pause between scrolls / card clicks; raise it if LinkedIn starts slowing you down. Jobs search enforces a 10 s minimum (so the details pane loads between card clicks); other modes default to 10 s
- **Max rows** — stop after N rows; `0` = unlimited

## How it works

- `content/selectors.js` — page-type definitions with per-field CSS selector fallback chains
- `content/content.js` — scraping engine: auto-scroll loop, stall detection, dedupe, generic list detector
- `background.js` — badge counter + stores the last scrape in `chrome.storage.session`
- `popup/` — start/stop, progress, CSV download / clipboard export
- `lib/csv.js` — CSV builder with Excel-friendly UTF-8 BOM

The engine reads the visible DOM only. If LinkedIn changes its markup, the fallback selector chains usually still catch data; if a column comes up empty, update the selectors in `content/selectors.js`.

## Notes

- Scraping LinkedIn violates LinkedIn's User Agreement and can get your account temporarily restricted if you scrape heavily. Use responsibly: keep delays high, modest row limits, and don't run it unattended at scale.
- Respect privacy laws (e.g. GDPR) if you store or share personal data you scrape.
- LinkedIn shows a CAPTCHA / auth wall to automated traffic. This extension does not bypass it; it only reads the page you already have open.

## Regenerating icons

```powershell
powershell -ExecutionPolicy Bypass -File scripts\make-icons.ps1
```
