if (typeof LINKEDIN_MODES === 'undefined') {
function itemPTexts(item) {
  const out = [];
  const ps = item.querySelectorAll('p');
  for (let i = 0; i < ps.length; i++) {
    const t = (ps[i].innerText || '').replace(/\s+/g, ' ').trim();
    if (t) out.push(t);
  }
  return out;
}

function lineAt(item, i) {
  const l = itemPTexts(item);
  return (l && l[i]) || '';
}

function lineBy(item, re) {
  for (const t of itemPTexts(item)) {
    if (re.test(t)) return t;
  }
  return '';
}

function personName(item) {
  const n = lineAt(item, 0);
  if (n) return n;
  const a = item.querySelector('a[href*="/in/"]');
  const at = a ? (a.innerText || '').replace(/\s+/g, ' ').trim() : '';
  if (at) return at;
  const im = item.querySelector('img[alt*="profile picture"], svg[role="img"][aria-label*="profile picture"]');
  const lbl = im && (im.getAttribute('alt') || im.getAttribute('aria-label') || '');
  return lbl ? lbl.replace(/'s\s*profile\s*picture$/i, '').trim() : '';
}

function headlineOf(item) {
  const lines = itemPTexts(item);
  for (let i = 1; i < lines.length; i++) {
    const t = lines[i];
    if (/^(Sent|Connected|Following|Follow|Mutual)\b/i.test(t)) continue;
    if (/mutual connections?/i.test(t) && /^\d/.test(t)) continue;
    return t;
  }
  return '';
}

var ACTIVITY_CARD_COLUMNS = [
  { key: 'urn', label: 'Post URN', via: 'attr', attr: 'data-urn', selectors: ['[data-urn]'] },
  { key: 'post_url', label: 'Post URL', via: 'fn', value: function (item) {
    const u = item.getAttribute && item.getAttribute('data-urn');
    return u ? 'https://www.linkedin.com/feed/update/' + u + '/' : '';
  } },
  { key: 'type', label: 'Type', via: 'fn', value: function (item) {
    if (item.querySelector('a.update-components-mini-update-v2__link-to-details-page')) return 'Reshare';
    if (item.querySelector('.update-components-entity a[href*="/jobs/view/"]')) return 'Job';
    if (item.querySelector('article.update-components-article')) return 'Article';
    if (item.querySelector('.update-components-linkedin-video, video')) return 'Video';
    if (item.querySelector('img.update-components-image__image')) return 'Image';
    return 'Post';
  } },
  { key: 'author', label: 'Author', via: 'text', selectors: ['.update-components-actor__title span[aria-hidden="true"]', '.update-components-actor__title'] },
  { key: 'author_url', label: 'Author URL', via: 'href', selectors: ['a.update-components-actor__meta-link', 'a[href*="/in/"]', 'a[href*="/company/"]'], pattern: /\/in\/|\/company\// },
  { key: 'author_headline', label: 'Author headline', via: 'text', selectors: ['.update-components-actor__description span[aria-hidden="true"]', '.update-components-actor__description'] },
  { key: 'author_meta', label: 'Author meta', via: 'text', selectors: ['.update-components-actor__supplementary-actor-info'] },
  { key: 'time', label: 'Time', via: 'fn', value: function (item) {
    const el = item.querySelector('.update-components-actor__sub-description .visually-hidden, .update-components-actor__sub-description time, .update-components-actor__sub-description');
    if (!el) return '';
    const t = el.innerText.replace(/\s+/g, ' ').trim();
    const part = t.split('•')[0].trim();
    return part || t;
  } },
  { key: 'text', label: 'Post text', via: 'text', selectors: ['.update-components-update-v2__commentary span.break-words', '.update-components-update-v2__commentary'] },
  { key: 'reshare_text', label: 'Reshare text', via: 'text', selectors: ['a.update-components-mini-update-v2__link-to-details-page'] },
  { key: 'reshare_url', label: 'Reshare URL', via: 'href', selectors: ['a.update-components-mini-update-v2__link-to-details-page'], pattern: /\/feed\/update\// },
  { key: 'image_urls', label: 'Image URLs', via: 'fn', value: function (item) {
    return Array.from(item.querySelectorAll('img.update-components-image__image'))
      .map(function (i) { return i.getAttribute('src') || i.getAttribute('data-src') || ''; })
      .filter(Boolean).join(' | ');
  } },
  { key: 'video_url', label: 'Video URL', via: 'fn', value: function (item) {
    const v = item.querySelector('video');
    if (v && v.getAttribute('src')) return v.getAttribute('src');
    const p = item.querySelector('.vjs-poster-background');
    if (p) {
      const m = /url\(["']?(.*?)["']?\)/.exec(getComputedStyle(p).backgroundImage || '');
      if (m) return m[1];
    }
    return '';
  } },
  { key: 'job_title', label: 'Job title', via: 'text', selectors: ['.update-components-entity__title'] },
  { key: 'job_company', label: 'Job company', via: 'text', selectors: ['.update-components-entity__subtitle'] },
  { key: 'job_location', label: 'Job location', via: 'text', selectors: ['.update-components-entity__description'] },
  { key: 'article_title', label: 'Article title', via: 'text', selectors: ['.update-components-article__title'] },
  { key: 'article_source', label: 'Article source', via: 'text', selectors: ['.update-components-article__subtitle--inset', '.update-components-article__subtitle'] },
  { key: 'article_url', label: 'Article URL', via: 'href', selectors: ['article.update-components-article a[href^="http"]'], pattern: /^https?:\/\/(?!www\.linkedin\.com)/ },
  { key: 'reactions', label: 'Reactions', via: 'fn', value: function (item) {
    const b = item.querySelector('button[data-reaction-details]');
    const n = b && b.getAttribute('aria-label');
    const m = n && n.match(/([\d,]+\.?\d*[KM]?)\s+\w+/i);
    if (m) return m[1];
    const s = item.querySelector('.social-details-social-counts__reactions-count');
    return s ? s.innerText.replace(/\s+/g, ' ').trim() : '';
  } },
  { key: 'comments', label: 'Comments', via: 'fn', value: function (item) {
    const b = item.querySelector('button[aria-label*="comments"]');
    if (!b) return '';
    const m = b.getAttribute('aria-label').match(/([\d,]+\.?\d*[KM]?)\s+comments?/i);
    return m ? m[1] : b.innerText.replace(/\s+/g, ' ').trim();
  } },
  { key: 'reposts', label: 'Reposts', via: 'fn', value: function (item) {
    const b = item.querySelector('button[aria-label*="repost"]');
    if (!b) return '';
    const m = b.getAttribute('aria-label').match(/([\d,]+\.?\d*[KM]?)\s+reposts?/i);
    return m ? m[1] : b.innerText.replace(/\s+/g, ' ').trim();
  } }
];

var COMMENT_ROW_COLUMNS = [
  { key: 'post_url', label: 'Post URL', via: 'fn', value: function (item) {
    const c = item.querySelector('article.comments-comment-entity[data-id^="urn:li:comment:"]');
    if (!c) return '';
    const m = /^urn:li:comment:\(([^,()]+),/.exec(c.getAttribute('data-id') || '');
    return m ? 'https://www.linkedin.com/feed/update/urn:li:' + m[1] + '/' : '';
  } },
  { key: 'comment_id', label: 'Comment ID', via: 'fn', value: function (item) {
    const c = item.querySelector('article.comments-comment-entity[data-id^="urn:li:comment:"]');
    return c ? (c.getAttribute('data-id') || '') : '';
  } },
  { key: 'actor', label: 'Actor', via: 'text', selectors: ['.update-components-actor__title span[aria-hidden="true"]', '.update-components-actor__title'] },
  { key: 'header_action', label: 'Action', via: 'text', selectors: ['.update-components-header__text-view'] },
  { key: 'post_text', label: 'Post text', via: 'text', selectors: ['.update-components-update-v2__commentary span.break-words', '.update-components-update-v2__commentary'] },
  { key: 'commenter', label: 'Commenter', via: 'text', selectors: ['article.comments-comment-entity .comments-comment-meta__description-title', 'span.comments-comment-meta__description-title'] },
  { key: 'commenter_headline', label: 'Commenter headline', via: 'text', selectors: ['article.comments-comment-entity .comments-comment-meta__description-subtitle', 'div.comments-comment-meta__description-subtitle'] },
  { key: 'commenter_meta', label: 'Commenter meta', via: 'text', selectors: ['article.comments-comment-entity span.comments-comment-meta__data', 'span.comments-comment-meta__data'] },
  { key: 'comment_time', label: 'Comment time', via: 'text', selectors: ['article.comments-comment-entity time.comments-comment-meta__data', 'time.comments-comment-meta__data'] },
  { key: 'comment', label: 'Comment', via: 'text', selectors: ['article.comments-comment-entity span.comments-comment-item__main-content', 'span.comments-comment-item__main-content', 'div.update-components-text'] },
  { key: 'comment_reactions', label: 'Comment reactions', via: 'attr', attr: 'aria-label', pattern: /(\d+)\s+Reactions?/i, selectors: ['article.comments-comment-entity button.comments-comment-social-bar__reactions-count--cr', 'button.comments-comment-social-bar__reactions-count--cr'] },
  { key: 'replies_count', label: 'Replies count', via: 'text', selectors: ['span.comments-comment-social-bar__replies-count--cr'] },
  { key: 'replies', label: 'Replies', via: 'fn', value: function (item) {
    const parts = [];
    for (const r of item.querySelectorAll('article.comments-comment-entity--reply')) {
      const whoEl = r.querySelector('.comments-comment-meta__description-title');
      const txtEl = r.querySelector('span.comments-comment-item__main-content');
      const who = whoEl ? whoEl.innerText.replace(/\s+/g, ' ').trim() : '';
      const txt = txtEl ? txtEl.innerText.replace(/\s+/g, ' ').trim() : '';
      parts.push((who ? who + ': ' : '') + txt);
    }
    return parts.join(' | ');
  } }
];

var IMAGE_GRID_COLUMNS = [
  { key: 'author', label: 'Author', via: 'attr', attr: 'aria-label', pattern: /^(.+?)[’']s\s+image\s+post/i, selectors: ['button[aria-label*="image post"]'] },
  { key: 'index', label: 'Image #', via: 'attr', attr: 'aria-label', pattern: /no\.\s*(\d+)/i, selectors: ['button[aria-label*="image post"]'] },
  { key: 'image_url', label: 'Image URL', via: 'attr', attr: 'src', selectors: ['img.profile-creator-shared-image__img', 'img.ivm-view-attr__img--centered'] },
  { key: 'age', label: 'Age', via: 'attr', attr: 'alt', pattern: /from\s+(.+)$/i, selectors: ['img.profile-creator-shared-image__img'] },
  { key: 'alt', label: 'Alt', via: 'attr', attr: 'alt', selectors: ['img.profile-creator-shared-image__img'] }
];

var REACTION_ROW_COLUMNS = [
  { key: 'reactor', label: 'Reactor', via: 'text', selectors: ['.update-components-header__text-view a', '.update-components-header__text-view span a'] },
  { key: 'reactor_url', label: 'Reactor URL', via: 'href', selectors: ['.update-components-header__text-wrapper a[href*="/in/"]', '.update-components-header__text-wrapper a'], pattern: /\/in\/|\/company\// },
  { key: 'header', label: 'Header', via: 'text', selectors: ['.update-components-header__text-view'] },
  { key: 'post_url', label: 'Post URL', via: 'fn', value: function (item) {
    const u = item.getAttribute && item.getAttribute('data-urn');
    return u ? 'https://www.linkedin.com/feed/update/' + u + '/' : '';
  } },
  { key: 'urn', label: 'Post URN', via: 'attr', attr: 'data-urn', selectors: ['[data-urn]'] }
];

var LINKEDIN_MODES = [
  {
    id: 'people',
    label: 'People search results',
    hint: 'Runs on linkedin.com/search/results/people/. Collects name, profile URL, location, headline + summary in one column, connection level, mutual connections and the open-to-work flag. Auto-pages through the results.',
    match: /\/search\/results\/people\//,
    paginate: true,
    itemSelector: ['div[role="listitem"]', 'li.reusable-search__result-container', 'li[data-chameleon-result-urn]'],
    columns: [
      { key: 'name', label: 'Name', via: 'fn', value: function (item) {
        const a = item.querySelector('a[href*="/in/"]');
        let n = a ? (a.innerText || '').replace(/\s+/g, ' ').trim() : '';
        if (!n) n = personName(item);
        return n.replace(/\s*[•·]\s*(?:1st|2nd|3rd|\d+th).*$/i, '').trim();
      } },
      { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['a[href*="/in/"]', 'p[class*="_4f1497cd"] a', 'p[componentkey] a', '.entity-result__title-line', '.app-aware-link'], pattern: /\/in\// },
      { key: 'location', label: 'Location', via: 'fn', value: function (item) {
        const el = item.querySelector('p[class*="location"] span, div[class*="location"] p, p[class*="secondary"] span, span[class*="location"]');
        let t = el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
        if (!t) t = lineAt(item, 2);
        return t;
      } },
      { key: 'headline_summary', label: 'Headline / Summary', via: 'fn', value: function (item) {
        const head = lineAt(item, 1);
        let s = '';
        const sn = item.querySelector('[id*="snippet"], [componentkey*="snippet"], p[class*="_4f6d6b3a"], [class*="snippet"], .entity-result__summary');
        if (sn) s = (sn.innerText || '').replace(/\s+/g, ' ').trim().replace(/What\s+is\s+this\??\s*/g, '');
        const parts = [];
        if (head) parts.push(head);
        if (s) parts.push(s);
        return parts.join(' — ');
      } },
      { key: 'connections', label: 'Connection level', via: 'regex', pattern: /\b(1st|2nd|3rd|\d+th)\b/ },
      { key: 'mutual_connections', label: 'Mutual connections', via: 'regex', pattern: /(.+?)\s+(?:other\s+)?mutual connections?/i },
      { key: 'open_to_work', label: 'Open to work', via: 'flag', pattern: /is open to work/i }
    ]
  },
  {
    id: 'jobs',
    label: 'Jobs search results',
    hint: 'Runs on linkedin.com/jobs/search/ or linkedin.com/jobs/search-results/. Collects title, company, location, posted date, easy-apply flag and job URL, then clicks each job card and captures the details pane: job description, employment type, workplace type, applicants, promoted / actively-reviewing flags and company details.',
    match: /\/jobs\/search(-results)?\//,
    paginate: true,
    itemSelector: ['div[role="button"][componentkey^="job-card-component-ref-"]', 'div[role="listitem"]', 'li.scaffold-layout__list-item', '.job-card-container'],
    columns: [
      { key: 'title', label: 'Job title', via: 'text', selectors: ['p[class*="b36aec85"] span[aria-hidden="true"]', 'p[class*="b36aec85"] span[class*="_01aeb3ef"]', 'p[class*="_4f1497cd"] span', '.job-card-list__title span', '.job-card-list__title', '.job-card-container__link', 'a[href*="/jobs/view/"]'] },
      { key: 'url', label: 'Job URL', via: 'fn', value: function (item) {
        const ckEl = item.hasAttribute && item.hasAttribute('componentkey') ? item : item.querySelector('[componentkey*="job-card-component-ref-"]');
        const ck = ckEl && ckEl.getAttribute('componentkey');
        if (ck) {
          const m = /(\d+)$/.exec(ck);
          if (m) return 'https://www.linkedin.com/jobs/view/' + m[1] + '/';
        }
        const a = item.querySelector('a[href*="/jobs/view/"]');
        return a ? (a.getAttribute('href') || '').split('?')[0] : '';
      } },
      { key: 'company', label: 'Company', via: 'text', selectors: ['div[data-display-contents="true"] + div > p', 'p[class*="_84cc9f9e"]', '.job-card-container__company-name', '[class*="company-name"]', '.job-card-container__primary-description'] },
      { key: 'location', label: 'Location', via: 'text', selectors: ['div[data-display-contents="true"] + div + p', 'p[class*="_553e4287"]', '.job-card-container__metadata-item', '[class*="metadata-item"]'] },
      { key: 'salary', label: 'Salary', via: 'fn', value: function (item) {
        for (const s of item.querySelectorAll('span')) {
          const t = (s.innerText || '').replace(/\s+/g, ' ').trim();
          if (/^\$[\d,+KMB]/.test(t)) return t;
        }
        return '';
      } },
      { key: 'benefits', label: 'Benefits', via: 'fn', value: function (item) {
        for (const s of item.querySelectorAll('span')) {
          const t = (s.innerText || '').replace(/\s+/g, ' ').trim();
          if (/^\$/.test(t)) continue;
          if (/(?:Medical|Vision|Dental|401\(k\)|\d+\s+benefits?)/i.test(t)) return t;
        }
        return '';
      } },
      { key: 'posted', label: 'Posted', via: 'text', selectors: ['p[class*="_39c15f3f"] span[class*="_01aeb3ef"]', 'p[class*="_4f6d6b3a"] span[class*="_187a531a"]', '[class*="posted-at"]', '[class*="listed-job"]', 'time'] },
      { key: 'easy_apply', label: 'Easy Apply', via: 'flag', pattern: /Easy Apply/ },
      { key: 'connections_here', label: 'Connections here', via: 'regex', pattern: /([\d,]+)\s+connections? work here/i }
    ],
    detail: {
      rootSelector: ['[data-sdui-screen*="SemanticJobDetails"]', '[data-testid="lazy-column"]', '[class*="job-details"]'],
      columns: [
        { key: 'about', label: 'About the job', via: 'text', selectors: ['[id^="JobDetails_AboutTheJob_"] [data-testid="expandable-text-box"]', '[data-testid="expandable-text-box"]', '[id^="JobDetails_AboutTheJob_"]'] },
        { key: 'employment_type', label: 'Employment type', via: 'regex', pattern: /\b(Full-time|Part-time|Contract|Temporary|Internship|Freelance)\b/i },
        { key: 'workplace_type', label: 'Workplace type', via: 'regex', pattern: /\b(On-site|Remote|Hybrid)\b/i },
        { key: 'applicants', label: 'Applicants', via: 'regex', pattern: /\b((?:Over|Under)?\s*[\d,+KMB]+\s+applicants?)\b/i },
        { key: 'promoted', label: 'Promoted', via: 'flag', pattern: /Promoted by hirer/i },
        { key: 'actively_reviewing', label: 'Actively reviewing', via: 'flag', pattern: /Actively reviewing applicants/i },
        { key: 'company_details', label: 'Company details', via: 'text', selectors: ['[id^="JobDetails_AboutTheCompany_"]'] },
        { key: 'match_insight', label: 'Match insight', via: 'text', selectors: ['[id^="JobMatchRef_"]'] }
      ]
    }
  },
  {
    id: 'companies',
    label: 'Companies search results',
    hint: 'Runs on linkedin.com/search/results/companies/. Collects name, industry, location, details and company URL. Auto-pages through the results.',
    match: /\/search\/results\/companies\//,
    paginate: true,
    itemSelector: ['div[role="listitem"]', 'li.reusable-search__result-container', 'li[data-chameleon-result-urn]'],
    columns: [
      { key: 'name', label: 'Company', via: 'fn', value: function (item) {
        const a = item.querySelector('a[href*="/company/"]');
        if (a) {
          const n = (a.innerText || '').replace(/\s+/g, ' ').trim();
          if (n) return n;
        }
        return personName(item);
      } },
      { key: 'url', label: 'Company URL', via: 'href', selectors: ['a[href*="/company/"]', 'p[class*="_4f1497cd"] a', 'p[componentkey] a', '.entity-result__title-line'], pattern: /\/company\// },
      { key: 'industry', label: 'Industry', via: 'fn', value: function (item) {
        const t = lineAt(item, 1);
        if (t) return t;
        const el = item.querySelector('.entity-result__primary-subtitle, [class*="primary-subtitle"], p[class*="_8245f008"]');
        return el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
      } },
      { key: 'location', label: 'Location', via: 'fn', value: function (item) {
        const el = item.querySelector('p[class*="location"] span, div[class*="location"] p, p[class*="secondary"] span, span[class*="location"]');
        let t = el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
        if (!t) t = lineAt(item, 2);
        return t;
      } },
      { key: 'details', label: 'Details', via: 'text', selectors: ['[id*="snippet"] span', '[id*="snippet"] p', '[componentkey*="snippet"]', 'p[class*="_4f6d6b3a"] span', 'p[class*="_4f6d6b3a"]', '[class*="snippet"] span', '.entity-result__summary', '[class*="summary"]'] }
    ]
  },
  {
    id: 'connections',
    label: 'My network (followers / following)',
hint: 'Runs on the followers / following grids: linkedin.com/mynetwork/followers/, .../following/ and the network-manager pages /mynetwork/network-manager/people-follow/followers/ and .../people-follow/following/. Collects name, headline, profile URL, following flag, presence status and member URN. Auto-scrolls the list to load more.',
    match: /\/mynetwork\/?(?:\?|#|$)|\/mynetwork\/(?:followers|following|network-manager\/people-follow\/(?:followers|following))(?:\/)?(?:\?|#|$)/,
    scroll: ['.scaffold-finite-scroll__content', 'div[data-testid="lazy-column"]', '.scaffold-layout__main', 'main'],
    itemSelector: ['a[tabindex="0"][href*="/in/"]', 'div[data-chameleon-result-urn^="urn:li:member:"]', 'li[data-chameleon-result-urn]', '.mn-connection-card', 'li.mn-connection-card'],
    columns: [
      { key: 'name', label: 'Name', via: 'fn', value: personName },
      { key: 'headline', label: 'Headline', via: 'fn', value: headlineOf },
      { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['a[href*="/in/"]', '.mn-connection-card__link'], pattern: /\/in\// },
      { key: 'following', label: 'Following', via: 'fn', value: function (item) {
        const b = item.querySelector('button[aria-label*="Following, click to unfollow"], button[aria-label^="Click to stop following"], button[aria-label^="Follow"]');
        if (b) {
          const lbl = b.getAttribute('aria-label') || '';
          if (/unfollow|stop following/i.test(lbl)) return 'Yes';
          if (/^Follow\b/i.test(lbl)) return 'No';
          return '';
        }
        return /(?:^|\n)Following(?:$|\n)/.test(item.innerText || '') ? 'Yes' : '';
      } },
      { key: 'status', label: 'Status', via: 'fn', value: function (item) {
        const el = item.querySelector('.presence-entity__indicator');
        if (!el) return '';
        if (el.classList.contains('presence-indicator--is-reachable')) return 'Reachable';
        const st = el.querySelector('.visually-hidden');
        if (st) return (st.innerText || '').replace(/Status is\s*/i, '').replace(/\s+/g, ' ').trim();
        return '';
      } },
      { key: 'member_urn', label: 'Member URN', via: 'attr', attr: 'data-chameleon-result-urn', selectors: ['[data-chameleon-result-urn]'] }
    ]
  },
  {
    id: 'my_connections',
    label: 'My connections',
    hint: 'Runs on the connections list linkedin.com/mynetwork/invite-connect/connections/. Collects name, headline, profile URL, photo, connected-on date and member URN per connection. Auto-scrolls the list to load more.',
    match: /\/mynetwork\/invite-connect\/connections(?:\/)?(?:\?|#|$)/,
    scroll: ['div[data-testid="lazy-column"]', '.scaffold-finite-scroll__content', 'main'],
    itemSelector: ['div[data-testid="lazy-column"][componentkey="ConnectionsPage_ConnectionsList"] div[componentkey^="auto-component-"]', '[data-testid="lazy-column"] hr + div:has(a[href*="/in/"]), [data-testid="lazy-column"] div:has(a[href*="/in/"]):has(+ hr)'],
    columns: [
      { key: 'name', label: 'Name', via: 'fn', value: personName },
      { key: 'headline', label: 'Headline', via: 'fn', value: headlineOf },
      { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['a[href*="/in/"]'], pattern: /\/in\// },
      { key: 'photo_url', label: 'Photo URL', via: 'fn', value: function (item) {
        const im = item.querySelector('img[alt*="profile picture"], img[class*="cfaf734c"]');
        if (im) return im.getAttribute('src') || '';
        const sv = item.querySelector('svg[role="img"][aria-label*="profile picture"]');
        return sv ? (sv.getAttribute('aria-label') || '') : '';
      } },
      { key: 'connected_on', label: 'Connected on', via: 'fn', value: function (item) {
        return lineBy(item, /^Connected\s+on\b/i);
      } },
      { key: 'member_urn', label: 'Member URN', via: 'fn', value: function (item) {
        const a = item.querySelector('a[href*="/messaging/compose/"]');
        if (!a) return '';
        const m = (a.getAttribute('href') || '').match(/profileUrn=([^&]+)/);
        return m ? decodeURIComponent(m[1]) : '';
      } },
      { key: 'not_connected', label: 'Not connected', via: 'fn', value: function (item) {
        const b = item.querySelector('button[aria-label^="More actions for "]');
        const connected = lineBy(item, /^Connected\s+on\b/i);
        return (b && !connected) ? 'Yes' : '';
      } }
    ]
  },
  {
    id: 'profile_activity',
    label: 'Profile activity',
    hint: 'Runs on linkedin.com/in/NAME/recent-activity/ (All / Posts / Comments / Images / Reactions tabs) or on the profile details Connections / Followers / Following pages. Pick a variant below: Posts scrapes every activity card (author, text, images, reactions, ...); Comments scrapes each comment with its replies; Images scrapes the image grid (author, image URL, age); Reactions scrapes each liked post with the reactor header (who liked) and the post link; Connections / Followers scrapes the profile details grid.',
    match: /\/recent-activity\/|\/in\/[^/]+\/details\/(connections|followers|following)/,
    scroll: '.scaffold-finite-scroll__content',
    variants: {
      posts: {
        label: 'Posts',
        match: /\/recent-activity\//,
        itemSelector: ['div.feed-shared-update-v2[data-urn^="urn:li:activity:"]', 'div.feed-shared-update-v2'],
        loadMore: function () { return document.querySelector('button.scaffold-finite-scroll__load-button'); },
        columns: ACTIVITY_CARD_COLUMNS
      },
      comments: {
        label: 'Comments',
        match: /\/recent-activity\//,
        itemSelector: ['div.feed-shared-update-v2[data-urn^="urn:li:activity:"]', 'div.feed-shared-update-v2'],
        itemFilter: function (el) { return !!el.querySelector('article.comments-comment-entity[data-id^="urn:li:comment:"]'); },
        loadMore: function () { return document.querySelector('button.scaffold-finite-scroll__load-button'); },
        columns: COMMENT_ROW_COLUMNS
      },
      images: {
        label: 'Images',
        match: /\/recent-activity\//,
        itemSelector: ['li.profile-creator-shared-image__container', 'button[aria-label*="image post"]'],
        loadMore: function () { return document.querySelector('button.scaffold-finite-scroll__load-button'); },
        columns: IMAGE_GRID_COLUMNS
      },
      reactions: {
        label: 'Reactions',
        match: /\/recent-activity\//,
        itemSelector: ['div.feed-shared-update-v2[data-urn^="urn:li:activity:"]', 'div.feed-shared-update-v2'],
        itemFilter: function (el) { return !!el.querySelector('.update-components-header__text-view'); },
        loadMore: function () { return document.querySelector('button.scaffold-finite-scroll__load-button'); },
        columns: REACTION_ROW_COLUMNS
      },
      connections: {
        label: 'Connections / Followers',
        match: /\/in\/[^/]+\/details\/(connections|followers|following)/,
        paginate: true,
        scroll: null,
        itemSelector: ['div[role="listitem"]', '.mn-connection-card', 'li.mn-connection-card', 'li.reusable-search__result-container'],
        columns: [
          { key: 'name', label: 'Name', via: 'text', selectors: ['p[class*="_4f1497cd"] a', 'p[componentkey] a', 'a[href*="/in/"] strong', '.mn-connection-card__name', '[class*="connection-card__name"]', '.entity-result__title-text a span'] },
          { key: 'headline', label: 'Headline', via: 'text', selectors: ['p[class*="_8245f008"] span', '.mn-connection-card__occupation', '[class*="occupation"]', '.entity-result__primary-subtitle'] },
          { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['p[class*="_4f1497cd"] a', 'p[componentkey] a', '.mn-connection-card__link', 'a[href*="/in/"]'], pattern: /\/in\// }
        ]
      }
    }
  },
  {
    id: 'received',
    label: 'Received invitations',
    hint: 'Runs on linkedin.com/mynetwork/invitation-manager/received/. Collects pending received invitations.',
    match: /\/mynetwork\/invitation-manager\/(?:received\/?)?$/,
    itemSelector: ['div[role="listitem"]', '.invitation-card', '.mn-invitation-manager__card', 'li[data-urn]'],
    columns: [
      { key: 'name', label: 'Name', via: 'fn', value: personName },
      { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['a[href*="/in/"]', 'a.invitation-card__link'], pattern: /\/in\// },
      { key: 'headline', label: 'Headline', via: 'fn', value: headlineOf },
      { key: 'mutual_connections', label: 'Mutual connections', via: 'fn', value: function (item) {
        const t = lineBy(item, /mutual connections?/i);
        if (!t) return '';
        const m = t.match(/([\d,]+)\s+mutual connections?/i);
        return m ? m[1] : t;
      } },
      { key: 'message', label: 'Message', via: 'fn', value: function (item) {
        const el = item.querySelector('span[data-testid="expandable-text-box"]');
        return el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
      } },
      { key: 'accept_url', label: 'Accept URL', via: 'fn', value: function (item) {
        const a = item.querySelector('a[href*="/mynetwork/invitation-manager/"]');
        if (a && /accept/i.test(a.innerText || '')) return (a.getAttribute('href') || '').split('?')[0];
        const b = item.querySelector('button[aria-label*="accept" i], button[aria-label*="Accept"]');
        return b ? (b.innerText || '').replace(/\s+/g, ' ').trim() : '';
      } },
      { key: 'decline_url', label: 'Decline URL', via: 'fn', value: function (item) {
        const a = item.querySelector('a[href*="/mynetwork/invitation-manager/"]');
        if (a && /decline|ignore/i.test(a.innerText || '')) return (a.getAttribute('href') || '').split('?')[0];
        const b = item.querySelector('button[aria-label*="decline" i], button[aria-label*="ignore" i], button[aria-label*="Decline"]');
        return b ? (b.innerText || '').replace(/\s+/g, ' ').trim() : '';
      } },
      { key: 'verified', label: 'Verified', via: 'attr', attr: 'aria-label', selectors: ['span[role="img"][aria-label="Verified"]'] },
      { key: 'premium', label: 'Premium', via: 'attr', attr: 'aria-label', selectors: ['span[role="img"][aria-label="Premium"]'] }
    ]
  },
  {
    id: 'sent',
    label: 'Sent invitations',
    hint: 'Runs on linkedin.com/mynetwork/invitation-manager/sent/. Collects invitations you sent.',
    match: /\/mynetwork\/invitation-manager\/sent(?:\/)?(?:\?|#|$)/,
    itemSelector: ['div[role="listitem"]', '.invitation-card', 'li[data-urn]'],
    columns: [
      { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['a[href*="/in/"]'], pattern: /\/in\// },
      { key: 'name', label: 'Name', via: 'fn', value: personName },
      { key: 'headline', label: 'Headline', via: 'fn', value: headlineOf },
      { key: 'sent', label: 'Sent', via: 'fn', value: function (item) {
        const t = lineBy(item, /^Sent\s/i);
        if (t) return t;
        const el = item.querySelector('time');
        return el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
      } },
      { key: 'message', label: 'Message', via: 'fn', value: function (item) {
        const el = item.querySelector('span[data-testid="expandable-text-box"]');
        return el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
      } },
      { key: 'withdraw_url', label: 'Withdraw URL', via: 'fn', value: function (item) {
        const a = item.querySelector('a[href*="/mynetwork/invitation-manager/sent/"]');
        return a ? (a.getAttribute('href') || '').split('?')[0] : '';
      } }
    ]
  },
  {
    id: 'post_comments',
    label: 'Post commenters + comments',
    hint: 'Runs on a post page (linkedin.com/feed/update/... or linkedin.com/posts/...). One row per top-level comment; replies to that comment are written into the same row (Replies column) as "Name: reply text".',
    match: /\/feed\/update\/|\/posts\//,
    loadMore: function () {
      return document.querySelector('button.comments-comments-list__load-more-comments-button--cr, button.comments-comments-list__load-more-comments-button');
    },
    itemSelector: ['article.comments-comment-entity', 'div[id^="replaceableComment_urn:li:comment:"]', '.comments-comment-item'],
    itemFilter: function (el) { return !el.classList.contains('comments-comment-entity--reply'); },
    columns: [
      { key: 'commenter', label: 'Commenter', via: 'text', selectors: ['span.comments-comment-meta__description-title', 'a[href*="/in/"] span', 'a[href*="/company/"] span', '[class*="comment-item__actor"] span[aria-hidden="true"]', '[class*="comment-item__actor"]', '.comments-post-meta__name-text span'] },
      { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['a.comments-comment-meta__image-link', 'a.comments-comment-meta__description-container', 'a[href*="/in/"]', 'a[href*="/company/"]'], pattern: /\/in\/|\/company\// },
      { key: 'headline', label: 'Commenter headline', via: 'text', selectors: ['div.comments-comment-meta__description-subtitle', '[class*="comment-item__actor"] [class*="subtitle"]', 'p[class*="_4f6d6b3a"]', 'span[class*="_4f6d6b3a"]', '[class*="comment-item__actor"] p'] },
      { key: 'comment', label: 'Comment', via: 'text', selectors: ['span.comments-comment-item__main-content', 'span[data-testid="expandable-text-box"]', '.comments-comment-item-content__text', '.feed-shared-inline-show-more-text'] },
      { key: 'time', label: 'Time', via: 'text', selectors: ['time.comments-comment-meta__data', 'p[class*="_2df8cc80"] span', 'time'] },
      { key: 'reactions', label: 'Reactions', via: 'attr', attr: 'aria-label', pattern: /(\d+)\s+Reactions?/i, selectors: ['button.comments-comment-social-bar__reactions-count--cr'] },
      { key: 'replies_count', label: 'Replies count', via: 'text', selectors: ['span.comments-comment-social-bar__replies-count--cr'] },
      { key: 'replies', label: 'Replies', via: 'fn', value: function (item) {
        const parts = [];
        const nodes = item.querySelectorAll('article.comments-comment-entity--reply');
        for (const r of nodes) {
          const whoEl = r.querySelector('span.comments-comment-meta__description-title');
          const txtEl = r.querySelector('span.comments-comment-item__main-content');
          const who = whoEl ? whoEl.innerText.replace(/\s+/g, ' ').trim() : '';
          const txt = txtEl ? txtEl.innerText.replace(/\s+/g, ' ').trim() : '';
          parts.push((who ? who + ': ' : '') + txt);
        }
        return parts.join(' | ');
      } },
      { key: 'post_url', label: 'Post URL', via: 'const', value: function () { return location.href.split('?')[0]; } }
    ]
  },
  {
    id: 'post_likers',
    label: 'Post likers / reactors',
    hint: 'First click a post\'s reaction count (e.g. the number of likes) to open the reactions panel. Then press Start.',
    match: null,
    active: function () { return !!document.querySelector('div[aria-label*="reacted with"]'); },
    itemSelector: ['a[href*="/in/"]', 'a[href*="/company/"]', '.reactions-list__item'],
    itemFilter: function (a) { return a.querySelector('div[aria-label*="reacted with"]'); },
    scroll: ['.artdeco-modal__content [data-testid="lazy-column"]', '[data-testid="lazy-column"]', '.artdeco-modal__content'],
    columns: [
      { key: 'name', label: 'Name', via: 'attr', attr: 'aria-label', pattern: /^(.+?)\s+reacted with\b/, selectors: ['div[aria-label*="reacted with"]'] },
      { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['a[href*="/in/"]', 'a[href*="/company/"]'], pattern: /\/in\/|\/company\// },
      { key: 'headline', label: 'Headline', via: 'text', selectors: ['p[class*="_8245f008"] span', '[class*="subtitle"]', '[class*="occupation"]'] },
      { key: 'connection', label: 'Connection level', via: 'regex', pattern: /\b(1st|2nd|3rd|\d+th)\b/ },
      { key: 'reaction', label: 'Reaction', via: 'attr', attr: 'aria-label', pattern: /reacted with\s+([A-Za-z]+)/, selectors: ['div[aria-label*="reacted with"]'] }
    ]
  },
  {
    id: 'group_members',
    label: 'Group members',
    hint: 'Runs on a group members list page (linkedin.com/groups/<id>/members/...). Collects one row per member visible on the list.',
    match: /\/groups\/.*members/i,
    scroll: ['.scaffold-finite-scroll__content', '[data-testid="lazy-column"]', 'main'],
    itemSelector: ['li.artdeco-list__item.groups-members-list__typeahead-result', 'li.groups-members-list__typeahead-result', 'li[class*="members-list__typeahead-result"]', '.artdeco-entity-lockup'],
    columns: [
      { key: 'name', label: 'Name', via: 'text', selectors: ['.artdeco-entity-lockup__title span', '.artdeco-entity-lockup__title', '.art-entity-lockup__title span', '.art-entity-lockup__title', '.entity-action-title bold span', '.entity-action-title', 'a[href*="/in/"] span'] },
      { key: 'profile_url', label: 'Profile URL', via: 'href', selectors: ['a[href*="/in/"]', 'a.art-entity-action-row__link', '.entity-action-row__link'], pattern: /\/in\// },
      { key: 'headline', label: 'Headline', via: 'text', selectors: ['.artdeco-entity-lockup__subtitle', '.art-entity-lockup__subtitle', '[class*="lockup__subtitle"]', 'div.text-body-small'] },
      { key: 'connection', label: 'Connection level', via: 'regex', pattern: /\b(1st|2nd|3rd|\d+th)\b/ },
      { key: 'presence', label: 'Presence status', via: 'regex', pattern: /Status is\s+(\w+)/ },
      { key: 'verified', label: 'Verified member', via: 'fn', value: function (item) {
        return !!item.querySelector('svg[data-test-icon="verified-small"], [aria-label*="is a Verified member"]') ? 'Yes' : '';
      } },
      { key: 'premium', label: 'Premium member', via: 'fn', value: function (item) {
        return !!item.querySelector('svg[data-test-icon*="premium"], [aria-label*="is a Premium member"]') ? 'Yes' : '';
      } },
      { key: 'open_to_work', label: 'Open to work', via: 'fn', value: function (item) {
        const imgs = item.querySelectorAll('img');
        for (const im of imgs) {
          if (/(#)?OPEN_TO_WORK/i.test(im.getAttribute('alt') || '')) return 'Yes';
        }
        return '';
      } },
      { key: 'photo_url', label: 'Photo URL', via: 'attr', attr: 'src', selectors: ['img[class*="presence-entity"]', 'div.artdeco-entity-lockup__image img', 'img[src*="profile-displayphoto"]'] }
    ]
  },
  {
    id: 'generic',
    label: 'Generic: auto-detect lists',
    hint: 'Instant Data Scraper style. Auto-detects repeated cards, lists or tables on any LinkedIn page and extracts their text fields.',
    match: null,
    generic: true
  }
];
}
