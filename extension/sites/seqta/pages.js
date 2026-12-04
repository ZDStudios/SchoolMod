/*
 * SchoolMod pages inside SEQTA (Home, Games), plus small DOM helpers.
 *
 * Each page lives at its own route (#?page=/schoolmod, #?page=/schoolmod-games).
 * SEQTA renders routes it doesn't know as an empty page; this router fills it,
 * sets the title, marks the right nav item active, and re-mounts if SEQTA
 * rebuilds #main underneath it. Leaving the route runs the page's cleanup, so
 * timers and games stop.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const html = document.documentElement;

  /* ---------- DOM helpers shared by every SchoolMod page ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        // Object.assign(el.style, ...) silently drops custom properties
        // (--sm-subject), so set each one explicitly.
        for (const [prop, val] of Object.entries(v)) {
          if (prop.startsWith('--')) el.style.setProperty(prop, val);
          else el.style[prop] = val;
        }
      } else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }
  /** Parse OUR OWN static SVG markup. Never pass it anything from SEQTA. */
  const svg = (markup) => {
    const t = document.createElement('template');
    t.innerHTML = markup.trim();
    return t.content.firstChild;
  };
  SM.dom = { h, svg };

  /* ---------- router ---------- */
  const pages = new Map(); // route -> { id, title, enabled(s), render(container, s) -> cleanup?, remountOnSettings }
  let settings = null;
  let current = null;
  let root = null;
  let cleanup = null;

  const routeNow = () => new URLSearchParams(location.hash.replace(/^#\??/, '')).get('page');
  const go = (route) => { location.hash = '#?page=' + route; };

  function unmount() {
    try { cleanup?.(); } catch { /* a page's cleanup failing mustn't block the next page */ }
    cleanup = null;
    root?.remove();
    root = null;
  }

  function mount(route) {
    const main = document.querySelector('#main');
    if (!main) return; // SEQTA hasn't built the page yet; the observer retries
    unmount();
    const def = pages.get(route);
    root = h('div', { id: 'sm-page', class: `sm-page sm-page-${def.id}`, 'data-route': route });
    main.append(root);
    cleanup = def.render(root, settings) || null;
  }

  function sync() {
    const route = routeNow();
    html.setAttribute('data-sm-route', route || ''); // CSS keys off it (e.g. countdown on Home only)
    const def = settings?.enabled ? pages.get(route) : null;
    const on = !!(def && def.enabled(settings));
    html.toggleAttribute('data-sm-route-page', on);
    if (on) {
      current = route;
      // SEQTA doesn't know this route, so it leaves the previous page's item
      // highlighted and its title in the header. Fix both.
      document.querySelectorAll('#menu > ul > li.item.active').forEach((li) => li.dataset.path !== route && li.classList.remove('active'));
      document.querySelector(`#menu > ul > li.item[data-path="${route}"]`)?.classList.add('active');
      const title = document.querySelector('h1#title span') || document.querySelector('h1#title');
      if (title) title.textContent = def.title;
      document.title = `${def.title} — SEQTA Learn`;
      if (!root || !root.isConnected || root.dataset.route !== route) mount(route);
    } else {
      document.querySelectorAll('#menu > ul > li.sm-page-item.active').forEach((li) => li.classList.remove('active'));
      current = null;
      unmount();
    }
    SM.dock?.syncActive();
  }

  /* Side-menu entries for our pages (used with the sidebar layout). Same
     markup as SEQTA's own items, so its stylesheet lays them out identically. */
  function ensureMenuItems() {
    const ul = document.querySelector('#menu > ul');
    if (!ul) return;
    for (const [route, def] of pages) {
      const existing = ul.querySelector(`:scope > li.sm-page-item[data-path="${route}"]`);
      const want = settings?.enabled && def.enabled(settings);
      if (!want) { existing?.remove(); continue; }
      if (existing) continue;
      const li = h('li', { class: 'item sm-page-item', 'data-key': `schoolmod-${def.id}`, 'data-path': route },
        h('label', {}, svg(def.icon), def.title));
      li.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(route); });
      if (def.menuFirst) ul.prepend(li);
      else ul.append(li);
    }
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;
    addEventListener('hashchange', sync);
    // SEQTA re-renders the menu and #main as it boots and navigates.
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!settings?.enabled) return;
        ensureMenuItems();
        if (pages.has(routeNow()) && (!root || !root.isConnected)) sync();
      });
    }).observe(html, { childList: true, subtree: true });
  }

  SM.pages = {
    register(route, def) { pages.set(route, { remountOnSettings: true, ...def }); },
    list: () => [...pages.entries()].map(([route, def]) => ({ route, ...def })),
    go,
    current: () => current,
    routeNow,
    apply(s) {
      const prev = settings;
      settings = s;
      start();
      ensureMenuItems();
      // Re-draw the open page for a settings change, unless it opts out (a
      // game shouldn't restart because the accent colour changed).
      if (root?.isConnected && prev && current && pages.get(current)?.remountOnSettings) mount(current);
      sync();
    },
  };
})();
