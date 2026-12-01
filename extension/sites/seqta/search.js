/*
 * SchoolMod quick search for SEQTA: Ctrl+K (or "/" when you're not typing)
 * opens a box that jumps to any page, subject or upcoming assessment.
 *
 * The index is built when the box opens, from SEQTA's own sidebar (every item
 * carries a stable data-path) plus the upcoming assessments Home already
 * fetched. Nothing is stored.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;

  let enabled = false;
  let box = null;

  const go = (path) => { location.hash = '#?page=' + path; };
  const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

  async function buildIndex() {
    const out = [];
    const label = (li) => li.querySelector(':scope > label')?.textContent.trim() || '';
    for (const li of document.querySelectorAll('#menu > ul > li.sm-page-item')) out.push({ title: label(li), kind: 'SchoolMod', path: li.dataset.path });
    for (const li of document.querySelectorAll('#menu > ul > li.item[data-path]:not(.sm-page-item)')) {
      out.push({ title: label(li), kind: 'Page', path: li.dataset.path });
      for (const sub of li.querySelectorAll('.sub li.item[data-path]')) {
        const name = label(sub);
        if (name) out.push({ title: name, kind: label(li), path: sub.dataset.path, colour: getComputedStyle(sub).getPropertyValue('--item-colour').trim() || null });
      }
    }
    try {
      for (const a of await SM.seqtaApi.upcoming()) out.push({ title: a.title, kind: `Due · ${SM.schedule.subjectName(a.subject)}`, path: a.path, colour: a.colour });
    } catch { /* offline or not loaded yet: pages still searchable */ }
    return out;
  }

  /** Every word of the query has to appear somewhere; earlier matches in the title rank higher. */
  function rank(items, q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return items.filter((i) => i.kind === 'Page' || i.kind === 'SchoolMod').slice(0, 9);
    return items
      .map((i) => {
        const hay = `${i.title} ${i.kind}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return null;
        const pos = i.title.toLowerCase().indexOf(words[0]);
        return { i, score: (pos < 0 ? 100 : pos) + (i.kind === 'Page' ? 0 : 5) };
      })
      .filter(Boolean)
      .sort((a, b) => a.score - b.score)
      .slice(0, 9)
      .map((r) => r.i);
  }

  async function open() {
    if (box) return;
    const items = await buildIndex();
    let shown = [];
    let sel = 0;

    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = 'Jump to a page, subject or assessment…';
    input.setAttribute('aria-label', 'Search SEQTA');
    const list = document.createElement('ul');
    list.setAttribute('role', 'listbox');

    function paint() {
      shown = rank(items, input.value);
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      list.replaceChildren(...shown.map((it, i) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(i === sel));
        li.style.setProperty('--sm-subject', it.colour || 'var(--sm-accent)');
        const t = document.createElement('b');
        t.textContent = it.title;
        const k = document.createElement('small');
        k.textContent = it.kind;
        li.append(t, k);
        li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(it); });
        return li;
      }));
      if (!shown.length) {
        const li = document.createElement('li');
        li.className = 'none';
        li.textContent = 'No matches';
        list.append(li);
      }
    }
    function pick(it) {
      close();
      go(it.path);
    }

    input.addEventListener('input', () => { sel = 0; paint(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, shown.length - 1); paint(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); paint(); e.preventDefault(); }
      else if (e.key === 'Enter' && shown[sel]) { pick(shown[sel]); e.preventDefault(); }
      else if (e.key === 'Escape') { close(); e.preventDefault(); }
    });

    const panel = document.createElement('div');
    panel.className = 'sm-search-panel';
    panel.append(input, list);
    const hint = document.createElement('p');
    hint.className = 'sm-search-hint';
    hint.textContent = '↑ ↓ to choose · Enter to open · Esc to close';
    panel.append(hint);
    box = document.createElement('div');
    box.className = 'sm-search';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Quick search');
    box.addEventListener('mousedown', (e) => { if (e.target === box) close(); });
    box.append(panel);
    document.documentElement.appendChild(box); // <html>, not <body>: SEQTA rebuilds body
    paint();
    input.focus();
  }

  function close() {
    box?.remove();
    box = null;
  }

  addEventListener('keydown', (e) => {
    if (!enabled) return;
    const combo = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k';
    const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !typing(document.activeElement);
    if (!combo && !slash) return;
    e.preventDefault();
    box ? close() : open();
  }, true);

  SM.search = {
    set(on) {
      enabled = !!on;
      if (!enabled) close();
    },
  };
})();
