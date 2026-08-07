(function () {
  if (window.__liScraperContentLoaded) return;
  window.__liScraperContentLoaded = true;

  const state = {
    running: false,
    mode: null,
    rows: [],
    seen: new Set(),
    genericCols: null,
    lastSent: 0
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function waitForItems(selectors, timeoutMs) {
    const deadline = Date.now() + (timeoutMs || 10000);
    while (Date.now() < deadline) {
      if (!state.running) return false;
      for (const sel of selectors) {
        if ($$(sel).length) return true;
      }
      await sleep(250);
    }
    return false;
  }

  function normUrl(h) {
    if (!h) return '';
    h = h.split('?')[0];
    try { h = decodeURIComponent(h); } catch (e) {}
    return h.replace(/\/$/, '');
  }

  function textOf(el, sels) {
    for (const s of sels) {
      const n = $(s, el);
      if (n) {
        const t = n.innerText.replace(/\s+/g, ' ').trim();
        if (t) return t;
      }
    }
    return '';
  }

  function hrefOf(el, sels, re) {
    for (const s of sels) {
      if (el.matches && el.matches(s)) {
        const h = el.getAttribute('href');
        if (h && (!re || re.test(h))) return normUrl(h);
      }
      const n = $(s, el);
      const h = n && n.getAttribute('href');
      if (h && (!re || re.test(h))) return normUrl(h);
    }
    if (re) {
      for (const a of $$('a[href]', el)) {
        const h = a.getAttribute('href');
        if (h && re.test(h)) return normUrl(h);
      }
    }
    return '';
  }

  function attrOf(el, sels, attr) {
    for (const s of sels) {
      const n = $(s, el);
      if (n) {
        const v = n.getAttribute(attr);
        if (v) return v;
      }
    }
    return '';
  }

  function keyOf(row, cols) {
    if (!cols) return '';
    return cols.map(function (c) { return row[c.key]; }).filter(Boolean).join('|').toLowerCase();
  }

  function finalColumns(modeCfg) {
    if (modeCfg.generic) {
      const cols = (state.genericCols || []).map(function (k) { return { key: k, label: k }; });
      cols.push({ key: 'profile_url', label: 'Profile URL' });
      cols.push({ key: 'link', label: 'Link' });
      return cols;
    }
    const cols = (modeCfg.columns || []).slice();
    if (modeCfg.detail && modeCfg.detail.columns) {
      for (const c of modeCfg.detail.columns) {
        if (!cols.some(function (x) { return x.key === c.key; })) cols.push(c);
      }
    }
    return cols;
  }

  async function collect(modeCfg, cfg) {
    const items = [];
    for (const sel of modeCfg.itemSelector) {
      let found = $$(sel);
      if (modeCfg.itemFilter) found = found.filter(modeCfg.itemFilter);
      if (found.length) { items.push.apply(items, found); break; }
    }
    let added = 0;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const row = {};
      for (const c of modeCfg.columns) {
        if (c.via === 'text') row[c.key] = textOf(item, c.selectors);
        else if (c.via === 'href') row[c.key] = hrefOf(item, c.selectors, c.pattern);
        else if (c.via === 'attr') {
          let v = attrOf(item, c.selectors, c.attr);
          if (v && c.pattern) {
            const m = v.match(c.pattern);
            v = m ? (m[1] !== undefined ? m[1] : m[0]) : '';
          }
          row[c.key] = v;
        }
        else if (c.via === 'const') row[c.key] = c.value();
        else if (c.via === 'fn') row[c.key] = typeof c.value === 'function' ? c.value(item) : '';
        else if (c.via === 'regex') {
          const m = (item.innerText || '').match(c.pattern);
          row[c.key] = m ? (m[1] !== undefined ? m[1] : m[0]) : '';
        }
        else if (c.via === 'flag') row[c.key] = c.pattern.test(item.innerText || '') ? 'Yes' : '';
        else if (c.via === 'nested') {
          const sel = c.selectors && c.selectors[0];
          const a = sel ? item.closest(sel) : null;
          row[c.key] = a && a !== item ? 'Yes' : '';
        }
      }
      const key = keyOf(row, modeCfg.columns);
      if (!key || state.seen.has(key)) continue;
      if (modeCfg.detail && modeCfg.detail.columns) await readDetail(modeCfg, item, row);
      state.seen.add(key);
      state.rows.push(row);
      added++;
      if (cfg.limit && state.rows.length >= cfg.limit) break;
      if (modeCfg.detail && modeCfg.detail.columns && i < items.length - 1) await sleep(cfg.delay);
    }
    return added;
  }

  function jobIdOf(item) {
    const ckEl = item.hasAttribute && item.hasAttribute('componentkey') ? item : item.querySelector('[componentkey*="job-card-component-ref-"]');
    const ck = ckEl && ckEl.getAttribute('componentkey');
    if (ck) {
      const m = /(\d+)$/.exec(ck);
      if (m) return m[1];
    }
    const a = item.querySelector('a[href*="/jobs/view/"]');
    if (a) {
      const m = /\/(\d+)\//.exec(a.getAttribute('href') || '');
      if (m) return m[1];
    }
    return '';
  }

  function detailRoot(modeCfg) {
    const sels = (modeCfg.detail && modeCfg.detail.rootSelector) || [];
    for (const s of sels) {
      const n = $(s);
      if (n) return n;
    }
    return null;
  }

  function detailJobId(root) {
    if (!root) return '';
    const a = root.querySelector('a[href*="/jobs/view/"]');
    if (a) {
      const m = /\/(\d+)\//.exec(a.getAttribute('href') || '');
      if (m) return m[1];
    }
    const sec = root.querySelector('[id^="JobDetails_AboutTheJob_"]');
    if (sec) {
      const m = /(\d+)$/.exec(sec.id);
      if (m) return m[1];
    }
    return '';
  }

  async function readDetail(modeCfg, item, row) {
    const id = jobIdOf(item);
    const t0 = Date.now();
    let root = detailRoot(modeCfg);
    if (!(root && id && detailJobId(root) === id)) {
      try { item.click(); } catch (e) {}
      while (Date.now() - t0 < 10000) {
        await sleep(300);
        root = detailRoot(modeCfg);
        if (root && (!id || detailJobId(root) === id)) break;
      }
    }
    if (!root) return;
    const more = root.querySelector('[data-testid="expandable-text-button"]');
    if (more && /more/i.test(more.textContent || '')) {
      try { more.click(); } catch (e) {}
      await sleep(500);
    }
    for (const c of modeCfg.detail.columns) {
      if (c.via === 'text') row[c.key] = textOf(root, c.selectors);
      else if (c.via === 'href') row[c.key] = hrefOf(root, c.selectors, c.pattern);
      else if (c.via === 'attr') {
        let v = attrOf(root, c.selectors, c.attr);
        if (v && c.pattern) {
          const m = v.match(c.pattern);
          v = m ? (m[1] !== undefined ? m[1] : m[0]) : '';
        }
        row[c.key] = v;
      }
      else if (c.via === 'const') row[c.key] = c.value();
      else if (c.via === 'fn') row[c.key] = typeof c.value === 'function' ? c.value(root) : '';
      else if (c.via === 'regex') {
        const m = (root.innerText || '').match(c.pattern);
        row[c.key] = m ? (m[1] !== undefined ? m[1] : m[0]) : '';
      }
      else if (c.via === 'flag') row[c.key] = c.pattern.test(root.innerText || '') ? 'Yes' : '';
      else if (c.via === 'nested') row[c.key] = '';
    }
  }

  function childKey(el) {
    const cls = (el.className && typeof el.className === 'string')
      ? el.className.trim().split(/\s+/).sort().join(' ')
      : '';
    return el.tagName + '|' + cls;
  }

  function detectGeneric() {
    let best = null;
    const cands = document.querySelectorAll('li, article, tr, div[class]');
    for (const el of cands) {
      if (el.children.length < 4) continue;
      const counts = new Map();
      for (const c of el.children) {
        const k = childKey(c);
        counts.set(k, (counts.get(k) || 0) + 1);
      }
      let topKey = null, topN = 0;
      counts.forEach(function (n, k) { if (n > topN) { topN = n; topKey = k; } });
      if (topN >= 4) {
        const score = topN * 10
          + (el.querySelectorAll('a[href*="/in/"]').length ? 20 : 0)
          - (el.children.length > 40 ? 30 : 0);
        if (!best || score > best.score) best = { el: el, key: topKey, score: score };
      }
    }
    if (!best) return null;
    return {
      getItems: function () {
        return Array.from(best.el.children).filter(function (c) { return childKey(c) === best.key; });
      }
    };
  }

  function genericFields(item, cols) {
    const rec = {};
    let i = 0;
    for (const ch of item.children) {
      if (ch.tagName === 'A' || ch.tagName === 'BUTTON' || ch.tagName === 'UL' || ch.tagName === 'OL') { i++; continue; }
      const t = ch.innerText.replace(/\s+/g, ' ').trim();
      const label = 'col_' + i;
      i++;
      if (!t) continue;
      if (cols && cols.indexOf(label) === -1) cols.push(label);
      if (!(label in rec)) rec[label] = t;
    }
    const profile = hrefOf(item, ['a[href*="/in/"]'], /\/in\//);
    if (profile) rec.profile_url = profile;
    const ext = hrefOf(item, ['a[href*="http"]'], /^https?:\/\/(?!www\.linkedin\.com)/);
    if (ext) rec.link = ext;
    return rec;
  }

  function pickScrollContainer(containerSel) {
    const sels = Array.isArray(containerSel) ? containerSel : [containerSel];
    const seen = new Set();
    let best = null;
    for (const s of sels) {
      if (!s) continue;
      for (const node of $$(s)) {
        if (seen.has(node)) continue;
        seen.add(node);
        const sh = node.scrollHeight || 0;
        const ch = node.clientHeight || 0;
        if (sh > ch) { if (!best || sh - ch > (best.scrollHeight - best.clientHeight)) best = node; }
      }
    }
    if (!best) {
      for (const node of $$('div, main, section, ul')) {
        if (seen.has(node)) continue;
        seen.add(node);
        if (!node.scrollHeight || node.clientHeight <= 0) continue;
        if (node.scrollHeight <= node.clientHeight) continue;
        const ov = window.getComputedStyle(node).overflowY;
        if (ov !== 'auto' && ov !== 'scroll') continue;
        if (!best || node.scrollHeight - node.clientHeight > best.scrollHeight - best.clientHeight) best = node;
      }
    }
    return best;
  }

  async function scrollToBottom(containerSel) {
    const el = pickScrollContainer(containerSel);
    if (el) {
      const start = el.scrollTop || 0;
      const target = el.scrollHeight;
      const step = Math.max(Math.round((target - start) / 6), 400);
      for (let i = 0; i < 6 + 1; i++) {
        const pos = Math.min(start + step * (i + 1), target);
        el.scrollTop = pos;
        if (pos >= target) break;
        await sleep(120);
      }
      el.scrollTop = target;
    } else {
      const de = document.scrollingElement || document.documentElement;
      window.scrollTo(0, de.scrollHeight);
    }
  }

  function nextPageButton() {
    const next = $('button[data-testid="pagination-controls-next-button-visible"]');
    if (next && !next.disabled) return next;
    let curNum = 0;
    for (const b of $$('button[data-testid^="pagination-indicator-"]')) {
      if (b.hasAttribute('aria-current')) {
        const m = /\d+/.exec(b.getAttribute('aria-label') || b.innerText || '');
        curNum = m ? parseInt(m[0], 10) : 0;
        break;
      }
    }
    let best = null;
    let bestNum = Infinity;
    for (const b of $$('button[data-testid^="pagination-indicator-"]')) {
      if (b.disabled || b.hasAttribute('aria-current')) continue;
      const m = /\d+/.exec(b.getAttribute('aria-label') || b.innerText || '');
      const n = m ? parseInt(m[0], 10) : 0;
      if (n > curNum && n < bestNum) { best = b; bestNum = n; }
    }
    return best;
  }

  function send(msg) {
    return new Promise(function (res) {
      try {
        chrome.runtime.sendMessage(msg, function () {
          void chrome.runtime.lastError;
          res();
        });
      } catch (e) { res(); }
    });
  }

  function sendProgress(modeCfg) {
    const count = state.rows.length;
    if (count - state.lastSent < 10) return;
    state.lastSent = count;
    send({
      type: 'SCRAPE_PROGRESS',
      count: count,
      mode: modeCfg.id,
      modeLabel: modeCfg.label,
      url: location.href.split('?')[0],
      columns: finalColumns(modeCfg),
      rows: state.rows
    });
  }

  function resolveVariant(modeCfg, cfg) {
    if (!modeCfg.variants) return modeCfg;
    const keys = Object.keys(modeCfg.variants);
    const want = cfg && cfg.variant;
    if (want && modeCfg.variants[want] && (!modeCfg.variants[want].match || modeCfg.variants[want].match.test(location.href))) {
      return Object.assign({}, modeCfg, modeCfg.variants[want]);
    }
    for (const k of keys) {
      const v = modeCfg.variants[k];
      if (!v.match || v.match.test(location.href)) return Object.assign({}, modeCfg, v);
    }
    return Object.assign({}, modeCfg, modeCfg.variants[keys[0]] || {});
  }

  function startScrape(modeId, cfg) {
    const modeCfg = LINKEDIN_MODES.find(function (m) { return m.id === modeId; });
    if (!modeCfg) return { ok: false, error: 'Unknown mode' };
    if (modeCfg.active && !modeCfg.active()) return { ok: false, error: 'Required UI is not open on this page. ' + (modeCfg.hint || '') };
    if (modeCfg.match && !modeCfg.match.test(location.href)) return { ok: false, error: 'Not the right page for this mode. ' + (modeCfg.hint || '') };
    if (state.running) return { ok: false, error: 'A scrape is already running' };
    cfg = cfg || {};
    cfg.limit = Math.max(0, parseInt(cfg.limit, 10) || 0);
    cfg.autoScroll = !!cfg.autoScroll;

    state.running = true;
    state.mode = modeId;
    state.rows = [];
    state.seen = new Set();
    state.genericCols = null;
    state.lastSent = 0;
    state.flushedOnStop = false;

    if (modeCfg.generic) {
      const det = detectGeneric();
      if (!det) {
        state.running = false;
        return { ok: false, error: 'Could not auto-detect a repeated list or table on this page.' };
      }
      state.genericDetector = det;
      state.genericCols = [];
    }

    const eff = resolveVariant(modeCfg, cfg);
    state.eff = eff;
    send({ type: 'SCRAPE_STARTED', count: 0 });
    scrapeLoop(eff, cfg);
    return { ok: true };
  }

  async function scrapeLoop(modeCfg, cfg) {
    const maxStall = Math.min(5, Math.max(3, Math.ceil(cfg.delay / 600)));
    const maxPasses = cfg.maxScrolls || 500;
    const maxPages = cfg.maxPages || 110;
    let stall = 0;
    let passes = 0;
    let pages = 0;
    let noGain = 0;

    try {
      if (!modeCfg.generic && modeCfg.itemSelector && state.rows.length === 0) {
        await waitForItems(modeCfg.itemSelector, 8000);
        if (!state.running) return;
      }
      while (state.running) {
        if (cfg.limit && state.rows.length >= cfg.limit) break;
        let added = 0;
        if (modeCfg.generic) {
          for (const item of state.genericDetector.getItems()) {
            const row = genericFields(item, state.genericCols);
            const key = keyOf(row, modeCfg.columns) || (row.profile_url || row.col_0 || '').toLowerCase();
            if (!key || state.seen.has(key)) continue;
            state.seen.add(key);
            state.rows.push(row);
            added++;
            if (cfg.limit && state.rows.length >= cfg.limit) break;
          }
        } else {
          added = await collect(modeCfg, cfg);
        }

        if (cfg.limit && state.rows.length >= cfg.limit) break;
        if (added > 0) { stall = 0; noGain = 0; } else stall++;
        if (!cfg.autoScroll) break;
        if (stall >= maxStall) {
          let clicked = false;
          if (modeCfg.loadMore) {
            const lm = modeCfg.loadMore();
            const dead = !lm || lm.disabled || lm.getAttribute && lm.getAttribute('aria-disabled') === 'true';
            if (!dead && pages < maxPages) {
              lm.click();
              pages++;
              stall = 0;
              clicked = true;
              await sleep(Math.max(cfg.delay * 2, 1200));
              sendProgress(modeCfg);
              if (added === 0) {
                noGain++;
                if (noGain >= 2) break;
              }
              continue;
            }
          }
          if (!clicked) {
            if (!modeCfg.paginate) break;
            if (pages >= 1 && state.rows.length === 0) break;
            const btn = nextPageButton();
            if (!btn || pages >= maxPages) break;
            btn.click();
            pages++;
            stall = 0;
            await sleep(Math.max(cfg.delay * 2, 1200));
            sendProgress(modeCfg);
            if (added === 0) {
              noGain++;
              if (noGain >= 2) break;
            }
            continue;
          }
        }
        if (passes >= maxPasses) break;
        if (modeCfg.id === 'post_likers' && modeCfg.active && !modeCfg.active()) break;

        await scrollToBottom(modeCfg.scroll);
        await sleep(cfg.delay);
        passes++;
        sendProgress(modeCfg);
      }
    } catch (e) {
      await send({ type: 'SCRAPE_ERROR', error: String((e && e.message) || e) });
      state.running = false;
      return;
    }

    if (!state.flushedOnStop) {
      await send({
        type: state.rows.length ? 'SCRAPE_DONE' : 'SCRAPE_STOPPED',
        mode: modeCfg.id,
        modeLabel: modeCfg.label,
        url: location.href.split('?')[0],
        columns: finalColumns(modeCfg),
        rows: state.rows,
        count: state.rows.length
      });
    }
    state.running = false;
  }

  function buildPageInfo() {
    const modes = LINKEDIN_MODES.map(function (m) {
      const info = {
        id: m.id,
        label: m.label,
        hint: m.hint || '',
        available: !!((m.active && m.active()) || (m.match && m.match.test(location.href)) || m.generic),
        recommended: false
      };
      if (m.variants) {
        info.variants = Object.keys(m.variants).map(function (k) {
          const v = m.variants[k];
          return { id: k, label: v.label || k, available: !!(v.match ? v.match.test(location.href) : true) };
        });
      }
      return info;
    });
    const best = LINKEDIN_MODES.find(function (m) { return m.match && m.match.test(location.href); });
    const likerMode = document.querySelector('div[aria-label*="reacted with"]') ? 'post_likers' : null;
    const bestId = likerMode || (best ? best.id : 'generic');
    const rec = modes.find(function (m) { return m.id === bestId; });
    if (rec) rec.recommended = true;
    return {
      url: location.href,
      running: state.running,
      count: state.rows.length,
      modes: modes,
      best: bestId
    };
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    switch (msg.type) {
      case 'GET_PAGE_INFO':
        sendResponse(buildPageInfo());
        break;
      case 'SCRAPE_START':
        sendResponse(startScrape(msg.mode, msg.config));
        break;
      case 'SCRAPE_STOP':
        state.running = false;
        if (state.mode && state.rows.length && state.eff) {
          state.flushedOnStop = true;
          send({
            type: 'SCRAPE_STOPPED',
            mode: state.mode,
            modeLabel: state.eff.label,
            url: location.href.split('?')[0],
            columns: finalColumns(state.eff),
            rows: state.rows.slice(),
            count: state.rows.length
          });
        }
        sendResponse({ ok: true });
        break;
    }
  });
})();
