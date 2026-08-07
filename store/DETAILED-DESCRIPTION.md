# Detailed Description (paste into the store listing)

**LinkedIn Data Scraper** turns the LinkedIn page you are already looking at into structured data. Pick a mode, press Start, and it collects the visible results into a table you can download as CSV or XLSX, or copy to the clipboard.

## What you can scrape

- **People search** — name, headline, location, company, profile URL, photo
- **Jobs search** — job title, company, location, posted date, and full details from each job's detail pane (description, employment type, workplace type, applicants)
- **Companies search** — company cards and their details
- **My network** — followers and following, with profile links
- **My connections** — name, headline, profile URL, photo, connected-on date, member URN
- **Profile activity** — posts, comments, images, and reactions from any LinkedIn profile's activity page
- **Invitations** — received and sent, with names and profile URLs
- **Post commenters** — top-level comments and replies, with a Reply? flag
- **Post likers** — anyone who reacted to a post
- **Generic auto-detect** — any page with repeated cards, lists, or tables

## How it works

1. Log in to LinkedIn and navigate to a target page (search results, a profile, a post, the network pages).
2. Open the extension popup. The recommended mode is highlighted automatically.
3. Press **Start scraping**. It auto-scrolls to load more results, dedupes rows, and shows progress in the popup and on the toolbar badge.
4. Export: **Download CSV** (opens in Excel), **Copy CSV**, or **Copy XLSX** (pastes a real spreadsheet).

## Controls

- **Auto-scroll** — loads more results until nothing new appears; on search results it also pages through automatically
- **Variant** — for multi-variant modes (e.g. profile activity: Posts / Comments / Images / Reactions)
- **Delay** — pause between scrolls and card clicks; jobs search enforces a 10-second minimum so each job's details pane can load
- **Max rows** — stop after N rows (0 = unlimited)
- **Stop anytime** — rows scraped so far are kept and exportable

## Privacy & responsible use

- The extension reads only the page you have open. No data ever leaves your browser; there are no servers, no analytics, no trackers.
- Scrape responsibly: keep delays high and limits modest, and respect LinkedIn's User Agreement and applicable privacy laws (e.g. GDPR).
