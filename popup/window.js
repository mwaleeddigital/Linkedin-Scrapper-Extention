const $ = function (s) { return document.querySelector(s); };

let tabId = null;
let pageInfo = null;
let selectedMode = null;
let pollTimer = null;
let wasRunning = false;
let lastData = null;
let hiddenKeys = new Set();
let delayTouched = false;
let hasSavedDelay = false;
let selectedVariant = null;

function defaultDelay() {
  return 10;
}

function applyDelayDefault() {
  if (delayTouched || hasSavedDelay) return;
  const def = defaultDelay();
  const cur = parseFloat($('#delay').value);
  if (cur !== def) $('#delay').value = def;
}

function sendToTab(msg) {
  return new Promise(function (resolve) {
    if (!tabId) return resolve(null);
    try {
      chrome.tabs.sendMessage(tabId, msg, function (resp) {
        if (chrome.runtime.lastError) { resolve(null); return; }
        resolve(resp);
      });
    } catch (e) { resolve(null); }
  });
}

async function init() {
  loadControls();
  $('#openLinkedInBtn').addEventListener('click', function () {
    chrome.tabs.create({ url: 'https://www.linkedin.com/feed' });
  });
  $('#reloadTabBtn').addEventListener('click', function () {
    if (tabId != null) chrome.tabs.reload(tabId);
  });
  $('#helpBtn').addEventListener('click', openHelp);
  $('#helpClose').addEventListener('click', closeHelp);
  $('#helpModal').addEventListener('click', function (e) {
    if (e.target === $('#helpModal')) closeHelp();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('#helpModal').hidden) closeHelp();
  });
  const tabs = await chrome.tabs.query({ url: '*://*.linkedin.com/*' });
  tabs.sort(function (a, b) { return (b.lastAccessed || 0) - (a.lastAccessed || 0); });
  const tab = tabs[0];
  tabId = tab && tab.id;
  if (!tab) {
    showOffSite();
    return;
  }
  let resp = await sendToTab({ type: 'GET_PAGE_INFO' });
  if (!resp) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content/selectors.js', 'content/content.js']
      });
      await new Promise(function (r) { setTimeout(r, 250); });
    } catch (e) {}
    resp = await sendToTab({ type: 'GET_PAGE_INFO' });
  }
  if (!resp) {
    showOffSite();
    return;
  }
  pageInfo = resp;
  if (!selectedMode || !pageInfo.modes.some(function (m) { return m.id === selectedMode; })) {
    selectedMode = pageInfo.best || 'generic';
  }
  applyDelayDefault();
  render();
  $('#startBtn').addEventListener('click', onStart);
  $('#downloadBtn').addEventListener('click', onDownload);
  $('#copyBtn').addEventListener('click', onCopy);
  $('#xlsxBtn').addEventListener('click', onCopyXlsx);
  $('#clearBtn').addEventListener('click', onClear);
  $('#autoScroll').addEventListener('change', saveControls);
  $('#delay').addEventListener('change', function () { delayTouched = true; saveControls(); });
  $('#limit').addEventListener('change', saveControls);
  $('#variant').addEventListener('change', function () {
    selectedVariant = $('#variant').value;
    saveControls();
  });
  $('#modeList').addEventListener('click', function (e) {
    const btn = e.target.closest('.mode-btn');
    if (!btn || btn.disabled) return;
    selectedMode = btn.dataset.id;
    applyDelayDefault();
    render();
  });
  await loadRows();
  startPolling();
}

function showOffSite() {
  $('#offSite').hidden = false;
  $('#mainUi').hidden = true;
}

function openHelp() {
  $('#helpModal').hidden = false;
  $('#helpClose').focus();
}

function closeHelp() {
  $('#helpModal').hidden = true;
  $('#helpBtn').focus();
}

function pageLabel(url) {
  try { url = new URL(url).pathname; } catch (e) { return url || ''; }
  if (/\/feed\/update\/|\/posts\//.test(url)) return '/post';
  if (/\/search\/results\/people\//.test(url)) return '/people';
  if (/\/jobs\/search(-results)?\//.test(url)) return '/jobs';
  if (/\/search\/results\/companies\//.test(url)) return '/companies';
  if (/\/details\/(connections|followers|following)\/?$/.test(url)) return '/connections';
  if (/\/mynetwork\/invite-connect\/connections/.test(url)) return '/connections list';
  if (/\/mynetwork\/invitation-manager\/sent\//.test(url)) return '/sent invitations';
  if (/\/mynetwork\//.test(url)) return '/my network';
  if (/\/recent-activity\//.test(url)) return '/activity';
  if (/\/in\/[^/]+\/?$/.test(url)) return '/profile';
  return url;
}

function render() {
  $('#mainUi').hidden = false;
  $('#pageLabel').textContent = pageLabel(pageInfo.url);
  const list = $('#modeList');
  list.innerHTML = '';
  for (const m of pageInfo.modes) {
    const btn = document.createElement('button');
    btn.className = 'mode-btn' + (m.id === selectedMode ? ' selected' : '') + (m.recommended ? ' rec' : '');
    btn.dataset.id = m.id;
    btn.textContent = m.label;
    btn.disabled = !m.available && m.id !== selectedMode;
    if (!m.available) btn.title = 'Go to the right page: ' + m.hint;
    list.appendChild(btn);
  }
  const modeCfg = pageInfo.modes.find(function (m) { return m.id === selectedMode; });
  $('#hint').textContent = modeCfg ? modeCfg.hint : '';
  renderVariantSelect(modeCfg);
  updateStatus();
  renderTable();
}

function renderVariantSelect(modeCfg) {
  const wrap = $('#variantWrap');
  const sel = $('#variant');
  const variants = modeCfg && modeCfg.variants;
  wrap.hidden = !variants;
  if (!variants) return;
  sel.innerHTML = '';
  let firstAvail = null;
  for (const v of variants) {
    const opt = document.createElement('option');
    opt.value = v.id;
    opt.textContent = v.label;
    sel.appendChild(opt);
    if (!firstAvail && v.available) firstAvail = v.id;
  }
  let keep = null;
  for (const v of variants) {
    if (v.id === selectedVariant && v.available) { keep = v.id; break; }
  }
  selectedVariant = keep || firstAvail || variants[0].id;
  sel.value = selectedVariant;
}

function updateStatus() {
  const running = pageInfo && pageInfo.running;
  $('#startBtn').textContent = running ? 'Stop scraping' : 'Start scraping';
  $('#startBtn').classList.toggle('stop', !!running);
  const count = (pageInfo && pageInfo.count) || (lastData ? lastData.meta.count : 0);
  const fill = $('#progressFill');
  if (running) {
    fill.classList.add('indeterminate');
    fill.style.width = '';
    $('#countText').textContent = 'Scraping... ' + count + ' rows';
  } else {
    fill.classList.remove('indeterminate');
    const cap = 500;
    fill.style.width = Math.min(100, (count / cap) * 100) + '%';
    $('#countText').textContent = count ? 'Done: ' + count + ' rows' : 'Ready';
  }
  const has = lastData && lastData.rows && lastData.rows.length;
  $('#downloadBtn').disabled = !has;
  $('#copyBtn').disabled = !has;
  $('#xlsxBtn').disabled = !has;
  $('#clearBtn').disabled = !has;
}

function getConfig() {
  return {
    autoScroll: $('#autoScroll').checked,
    delay: Math.max(500, (parseFloat($('#delay').value) || defaultDelay()) * 1000),
    limit: Math.max(0, parseInt($('#limit').value, 10) || 0),
    variant: selectedVariant || ''
  };
}

async function onStart() {
  if (pageInfo.running) {
    await sendToTab({ type: 'SCRAPE_STOP' });
    pageInfo.running = false;
    await loadRows();
    updateStatus();
    if (!pollTimer) startPolling();
    return;
  }
  if (selectedMode === 'jobs' && (parseFloat($('#delay').value) || defaultDelay()) < 10) {
    showError('Please set the delay to at least 10 sec to get all the data (jobs search needs the details pane to load between card clicks).');
    $('#delay').focus();
    return;
  }
  const resp = await sendToTab({ type: 'SCRAPE_START', mode: selectedMode, config: getConfig() });
  if (resp === null) {
    showError('Cannot reach the page. Reload the tab and try again.');
    return;
  }
  if (!resp.ok) {
    showError(resp.error);
    return;
  }
  hideError();
  pageInfo.running = true;
  render();
  startPolling();
}

function startPolling() {
  stopPolling();
  pollTimer = setInterval(async function () {
    const info = await sendToTab({ type: 'GET_PAGE_INFO' });
    if (!info) return;
    const urlChanged = !pageInfo || info.url !== pageInfo.url;
    pageInfo = info;
    if (info.running) {
      wasRunning = true;
      updateStatus();
      return;
    }
    if (urlChanged) {
      wasRunning = false;
      selectedMode = info.best || 'generic';
      render();
      return;
    }
    if (wasRunning) {
      wasRunning = false;
      await loadRows();
      render();
      showError(lastError());
    }
  }, 900);
}

function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  wasRunning = false;
}

async function loadRows() {
  const data = await chrome.storage.session.get('liScraper');
  lastData = data.liScraper || null;
  updateStatus();
  renderTable();
}

function renderTable() {
  const headRow = $('#headRow');
  const tbody = $('#bodyRows');
  const empty = $('#tableEmpty');
  headRow.innerHTML = '';
  tbody.innerHTML = '';
  const cols = lastData && lastData.meta && lastData.meta.columns ? lastData.meta.columns : [];
  const rows = lastData && lastData.rows ? lastData.rows : [];
  if (!rows.length) {
    empty.hidden = false;
  } else {
    empty.hidden = true;
  }
  if (!cols.length) return;
  const visible = cols.filter(function (c) { return !hiddenKeys.has(c.key); });
  const tr = document.createElement('tr');
  for (const c of cols) {
    const hidden = hiddenKeys.has(c.key);
    const th = document.createElement('th');
    if (hidden) th.className = 'col-off';
    th.title = c.label;
    const title = document.createElement('div');
    title.className = 'col-title';
    title.textContent = c.label;
    const off = document.createElement('button');
    off.type = 'button';
    off.className = 'col-off-btn';
    off.textContent = '\u2713';
    off.title = hidden ? 'Show column' : 'Hide column';
    off.setAttribute('aria-label', (hidden ? 'Show' : 'Hide') + ' column ' + c.label);
    off.addEventListener('click', function () {
      if (hidden) hiddenKeys.delete(c.key); else hiddenKeys.add(c.key);
      saveHidden();
      renderTable();
    });
    const head = document.createElement('div');
    head.className = 'col-head';
    head.appendChild(off);
    head.appendChild(title);
    th.appendChild(head);
    tr.appendChild(th);
  }
  headRow.appendChild(tr);
  for (const row of rows) {
    const tr2 = document.createElement('tr');
    for (const c of cols) {
      if (hiddenKeys.has(c.key)) {
        const td = document.createElement('td');
        td.className = 'col-hidden';
        tr2.appendChild(td);
        continue;
      }
      const td = document.createElement('td');
      const v = row[c.key];
      td.textContent = v === undefined || v === null ? '' : String(v);
      td.title = td.textContent;
      tr2.appendChild(td);
    }
    tbody.appendChild(tr2);
  }
}

const HIDDEN_KEY = 'liScraperHiddenCols';

function saveHidden() {
  chrome.storage.local.set({ [HIDDEN_KEY]: Array.from(hiddenKeys) });
}

function loadHidden() {
  chrome.storage.local.get(HIDDEN_KEY, function (data) {
    hiddenKeys = new Set(data[HIDDEN_KEY] || []);
    renderTable();
  });
}

chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'session' && changes.liScraper && changes.liScraper.newValue) {
    lastData = changes.liScraper.newValue;
    updateStatus();
    renderTable();
  }
});

function exportCols() {
  if (!lastData || !lastData.meta || !lastData.meta.columns) return [];
  return lastData.meta.columns.filter(function (c) { return !hiddenKeys.has(c.key); });
}

function currentCsv() {
  if (!lastData || !lastData.rows || !lastData.rows.length) return '';
  return LiCsv.build(lastData.rows, exportCols());
}

function onDownload() {
  const csv = currentCsv();
  if (!csv) return;
  const mode = (lastData.meta && lastData.meta.mode) || 'scrape';
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  LiCsv.download(csv, 'linkedin-' + mode + '-' + ts + '.csv');
}

async function onCopy() {
  const csv = currentCsv();
  if (!csv) return;
  try {
    await navigator.clipboard.writeText(csv);
    const btn = $('#copyBtn');
    const old = btn.textContent;
    btn.textContent = 'Copied!';
    setTimeout(function () { btn.textContent = old; }, 1200);
  } catch (e) {
    showError('Could not copy: ' + e.message);
  }
}

async function onCopyXlsx() {
  if (!lastData || !lastData.rows || !lastData.rows.length) return;
  const cols = exportCols();
  const btn = $('#xlsxBtn');
  const old = btn.textContent;
  try {
    const blob = LiCsv.xlsx(lastData.rows, cols);
    const item = new ClipboardItem({
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': blob
    });
    await navigator.clipboard.write([item]);
    btn.textContent = 'Copied!';
  } catch (e) {
    const tsv = '\uFEFF' + LiCsv.tsv(lastData.rows, cols);
    try {
      await navigator.clipboard.writeText(tsv);
      btn.textContent = 'Copied (text)!';
    } catch (e2) {
      showError('Could not copy XLSX: ' + (e2.message || e.message));
      return;
    }
  }
  setTimeout(function () { btn.textContent = old; }, 1200);
}

async function onClear() {
  await chrome.storage.session.remove('liScraper');
  lastData = null;
  updateStatus();
  renderTable();
}

function lastError() {
  return (lastData && lastData.meta && lastData.meta.error) || null;
}

function showError(text) {
  if (!text) return;
  const el = $('#error');
  el.textContent = text;
  el.hidden = false;
}

function hideError() {
  $('#error').hidden = true;
}

const CONTROL_KEYS = ['autoScroll', 'delay', 'limit', 'variant'];

function saveControls() {
  const data = {
    autoScroll: $('#autoScroll').checked,
    delay: $('#delay').value,
    limit: $('#limit').value,
    variant: selectedVariant || ''
  };
  chrome.storage.local.set(data);
}

function loadControls() {
  chrome.storage.local.get(CONTROL_KEYS, function (data) {
    if (typeof data.autoScroll === 'boolean') $('#autoScroll').checked = data.autoScroll;
    if (data.delay !== undefined) {
      hasSavedDelay = true;
      const d = parseFloat(data.delay) || 10;
      $('#delay').value = d >= 1000 ? Math.round(d / 1000) : d;
    }
    if (data.limit !== undefined) $('#limit').value = data.limit;
    if (typeof data.variant === 'string') selectedVariant = data.variant;
  });
}

loadHidden();
init();
