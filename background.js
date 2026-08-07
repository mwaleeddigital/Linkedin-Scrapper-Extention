chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {
    case 'SCRAPE_STARTED':
      chrome.storage.session.set({ liScraper: null });
      setBadge(sender.tab && sender.tab.id, msg.count);
      break;
    case 'SCRAPE_PROGRESS':
      setBadge(sender.tab && sender.tab.id, msg.count);
      if (msg.rows) {
        chrome.storage.session.set({
          liScraper: {
            meta: {
              mode: msg.mode,
              modeLabel: msg.modeLabel,
              url: msg.url,
              columns: msg.columns,
              ts: Date.now(),
              count: msg.count
            },
            rows: msg.rows
          }
        });
      }
      break;
    case 'SCRAPE_DONE':
      setBadge(sender.tab && sender.tab.id, msg.count);
      chrome.storage.session.set(
        {
          liScraper: {
            meta: {
              mode: msg.mode,
              modeLabel: msg.modeLabel,
              url: msg.url,
              columns: msg.columns,
              ts: Date.now(),
              count: msg.count
            },
            rows: msg.rows
          }
        },
        function () { sendResponse({ ok: true }); }
      );
      return true;
    case 'SCRAPE_ERROR':
      setBadge(sender.tab && sender.tab.id, '!');
      chrome.storage.session.get('liScraper', function (data) {
        const cur = data.liScraper || { meta: { columns: [] }, rows: [] };
        chrome.storage.session.set({
          liScraper: {
            meta: Object.assign({}, cur.meta, { error: msg.error || 'Scrape error', count: (cur.rows || []).length }),
            rows: cur.rows || []
          }
        });
      });
      break;
    case 'SCRAPE_STOPPED':
      setBadge(sender.tab && sender.tab.id, msg.count);
      chrome.storage.session.set(
        {
          liScraper: {
            meta: {
              mode: msg.mode,
              modeLabel: msg.modeLabel,
              url: msg.url,
              columns: msg.columns,
              ts: Date.now(),
              count: msg.count
            },
            rows: msg.rows
          }
        },
        function () { sendResponse({ ok: true }); }
      );
      return true;
  }
  sendResponse({ ok: true });
});

function setBadge(tabId, text) {
  if (!tabId) return;
  chrome.action.setBadgeText({ tabId, text: text ? String(text) : '' });
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#0a66c2' });
}

chrome.action.onClicked.addListener(async () => {
  const winUrl = chrome.runtime.getURL('popup/window.html');
  try {
    const stored = await chrome.storage.session.get('scraperWinId');
    if (stored.scraperWinId) {
      const win = await chrome.windows.get(stored.scraperWinId);
      await chrome.windows.update(win.id, { focused: true });
      return;
    }
  } catch (e) {}
  const win = await chrome.windows.create({ url: winUrl, type: 'popup', width: 980, height: 720 });
  chrome.storage.session.set({ scraperWinId: win.id });
});
