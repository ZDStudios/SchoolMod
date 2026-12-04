/*
 * SchoolMod notifications: SchoolMod's own bell and panel in place of SEQTA's.
 *
 * The list comes from the same place SEQTA's bell gets it: the heartbeat SEQTA
 * already sends every so often (/seqta/student/heartbeat), which returns your
 * notifications. Dismissing one, or clearing them all, is handed to SEQTA's own
 * (hidden) bell, so SEQTA stays in charge of what's been seen, exactly as if
 * you'd used its bell yourself.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const { h, svg } = SM.dom;
  const html = document.documentElement;
  const POLL = 60 * 1000;

  const ICON = {
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    message: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>',
    assessment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><path d="m9 14 2 2 4-4"/></svg>',
    notice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11v2a1 1 0 0 0 1 1h2l5 4V6L7 10H5a1 1 0 0 0-1 1z"/><path d="M16 9a3 3 0 0 1 0 6M18.5 6.5a7 7 0 0 1 0 11"/></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    done: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
  };

  let on = false;
  let btn = null;
  let panel = null;
  let items = [];
  let timer = 0;
  let lastIds = '';
  let loading = false;

  /* ---------- data ---------- */
  async function load() {
    if (loading) return;
    loading = true;
    try {
      const res = await fetch('/seqta/student/heartbeat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ timestamp: '1970-01-01 00:00:00.0', hash: location.hash }),
      });
      const json = await res.json();
      items = (json?.payload?.notifications || []).map(normalise).sort((a, b) => b.when - a.when);
      const ids = items.map((i) => i.id).join(',');
      if (lastIds && ids !== lastIds && items.length && btn) {
        btn.classList.remove('has-new');
        void btn.offsetWidth; // restart the ring animation
        btn.classList.add('has-new');
      }
      lastIds = ids;
      paint();
    } catch {
      /* signed out or offline: keep what we had */
    } finally {
      loading = false;
    }
  }

  /**
   * SEQTA's notifications look like { notificationID, type, timestamp, <type>: { title, subtitle, ... } }.
   * Types other than "message" vary by school, so anything unknown still shows
   * with whatever title it carries.
   */
  function normalise(n) {
    const inner = n[n.type] || Object.values(n).find((v) => v && typeof v === 'object') || {};
    const kind = /message/i.test(n.type) ? 'message' : /assess|task|homework|coneqt/i.test(n.type) ? 'assessment' : /notice/i.test(n.type) ? 'notice' : /report/i.test(n.type) ? 'report' : 'other';
    const route = { message: '/messages', assessment: '/assessments/upcoming', notice: '/notices', report: '/reports' }[kind] || null;
    // Some notification types carry the subject's ids: look for them anywhere inside.
    const ids = {};
    (function find(v, depth) {
      if (!v || typeof v !== 'object' || depth > 4) return;
      for (const [k, x] of Object.entries(v)) {
        if (/programme/i.test(k) && /^\d+$/.test(String(x))) ids.programme ??= String(x);
        else if (/metaclass/i.test(k) && /^\d+$/.test(String(x))) ids.metaclass ??= String(x);
        else find(x, depth + 1);
      }
    })(n, 0);
    return {
      id: String(n.notificationID),
      kind,
      path: ids.programme && ids.metaclass ? `/assessments/${ids.programme}:${ids.metaclass}` : null,
      title: String(inner.title || inner.subject || n.type || 'Notification'),
      sub: String(inner.subtitle || inner.from || ''),
      when: new Date(String(n.timestamp || '').replace(' ', 'T')).getTime() || 0,
      route,
    };
  }

  /* ---------- UI ---------- */
  function ago(t) {
    if (!t) return '';
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'now';
    if (s < 3600) return `${Math.floor(s / 60)}m`;
    if (s < 86400) return `${Math.floor(s / 3600)}h`;
    const d = new Date(t);
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
  function groupOf(t) {
    const d = new Date(t);
    const today = new Date();
    const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === y.toDateString()) return 'Yesterday';
    return 'Earlier';
  }

  function mount() {
    if (btn?.isConnected) return;
    btn = h('button', { class: 'sm-notif-btn', type: 'button', title: 'Notifications', 'aria-label': 'Notifications', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' },
      svg(ICON.bell), h('span', { class: 'sm-notif-count', hidden: true }));
    btn.addEventListener('click', () => toggle(false));
    panel = h('section', { class: 'sm-notif-panel', role: 'dialog', 'aria-label': 'Notifications', hidden: true });
    // <html>, not <body>: SEQTA rebuilds body as it boots.
    html.append(btn, panel);
    paint();
  }

  function unmount() {
    btn?.remove();
    panel?.remove();
    btn = panel = null;
  }

  function paint() {
    if (!btn) return;
    for (const count of document.querySelectorAll('.sm-notif-btn .sm-notif-count, .sm-dock-bell .sm-notif-count')) {
      count.hidden = !items.length;
      count.textContent = items.length > 9 ? '9+' : String(items.length);
    }
    btn.title = items.length ? `${items.length} notification${items.length === 1 ? '' : 's'}` : 'No new notifications';
    if (panel.hidden) return;

    let lastGroup = '';
    const rows = [];
    for (const it of items) {
      const g = groupOf(it.when);
      if (g !== lastGroup) rows.push(h('li', { class: 'sm-notif-group' }, (lastGroup = g)));
      const row = h('li', {},
        h('a', { class: 'sm-notif-item', href: it.route ? `#?page=${it.route}` : '#', onclick: (e) => { e.preventDefault(); close(); go(it); } },
          h('span', { class: 'sm-notif-icon' }, svg(ICON[it.kind] || ICON.bell)),
          h('span', { class: 'sm-notif-body' },
            h('span', { class: 'sm-notif-title' }, it.title),
            it.sub ? h('span', { class: 'sm-notif-sub' }, it.sub) : null),
          h('span', {},
            h('span', { class: 'sm-notif-time' }, ago(it.when)),
            h('button', { class: 'sm-notif-x', type: 'button', title: 'Dismiss', 'aria-label': `Dismiss ${it.title}`,
              onclick: (e) => { e.preventDefault(); e.stopPropagation(); dismiss(it.id); } }, '×'))));
      rows.push(row);
    }

    panel.replaceChildren(
      h('header', { class: 'sm-notif-head' },
        h('h2', {}, 'Notifications', items.length ? h('small', {}, String(items.length)) : null),
        h('div', { class: 'sm-notif-tools' },
          h('button', { type: 'button', onclick: () => load() }, 'Refresh'))),
      items.length
        ? h('ul', { class: 'sm-notif-list' }, rows)
        : h('div', { class: 'sm-notif-empty' }, svg(ICON.done), h('b', {}, "You're all caught up"), 'New messages and alerts from SEQTA show up here.'),
      items.length
        ? h('footer', { class: 'sm-notif-foot' },
            h('button', { type: 'button', onclick: () => { close(); SM.pages.go('/messages'); } }, 'Open messages'),
            h('button', { type: 'button', onclick: clearAll }, 'Clear all'))
        : null);
  }

  /** Where SEQTA's own bell links each notification ({ id: "#?page=..." }), read when the panel opens. */
  let seqtaLinks = {};
  async function readSeqtaLinks() {
    await withSeqtaBell((wrap) => {
      for (const a of wrap.querySelectorAll('a[data-id]')) seqtaLinks[a.dataset.id] = a.getAttribute('href') || '';
      return true;
    });
  }
  const pageOf = (href) => new URLSearchParams(String(href || '').replace(/^.*?#\??/, '')).get('page');

  /**
   * Open what a notification is about. Assessments need more than a link:
   * SEQTA never puts the chosen assessment in the address, so SM.assess opens
   * the subject's page and selects it there.
   */
  function go(it) {
    const link = seqtaLinks[it.id] || '';
    const seqtaPage = pageOf(link);
    // SEQTA's own link already names one assessment (…&item=<id>): use it as is.
    if (/^\/assessments\/(?:[^/]+\/)?\d+:\d+/.test(seqtaPage || '') && /[?&]item=\d+/.test(link)) {
      location.hash = link.slice(link.indexOf('#'));
      return;
    }
    if (it.kind === 'assessment' || /^\/assessments\//.test(seqtaPage || '')) {
      const path = it.path || (/^\/assessments\/(?:[^/]+\/)?\d+:\d+/.test(seqtaPage || '') ? seqtaPage : null);
      return SM.assess?.open({ path, title: it.title, subject: it.sub });
    }
    const page = seqtaPage || it.route;
    if (page) SM.pages.go(page);
  }

  function open(fromDock) {
    panel.classList.toggle('from-dock', !!fromDock);
    panel.hidden = false;
    readSeqtaLinks().catch(() => {});
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.remove('has-new');
    paint();
    load();
  }
  function close() {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }
  const toggle = (fromDock) => (panel.hidden || panel.classList.contains('from-dock') !== !!fromDock ? open(fromDock) : close());

  /* ---------- dismiss / clear, done by SEQTA's own bell ---------- */
  // SEQTA only builds its list while its bell is open, so open it (it's
  // hidden), press the button, and close it again.
  async function withSeqtaBell(fn) {
    const wrap = document.querySelector('.connectedNotificationsWrapper');
    const seqtaBtn = wrap?.querySelector('[data-testid="notification-button"]');
    if (!seqtaBtn) return false;
    const wasOpen = !!wrap.querySelector('[data-testid="notification-list"]');
    if (!wasOpen) seqtaBtn.click();
    for (let i = 0; i < 20 && !wrap.querySelector('[data-testid="notification-list"], [class*="notifications__actions"]'); i++) {
      await new Promise((r) => setTimeout(r, 50));
    }
    const ok = fn(wrap);
    await new Promise((r) => setTimeout(r, 150));
    if (!wasOpen && wrap.querySelector('[data-testid="notification-list"]')) seqtaBtn.click();
    return ok;
  }
  async function dismiss(id) {
    items = items.filter((i) => i.id !== id); // feels instant; the reload below confirms it
    paint();
    await withSeqtaBell((wrap) => {
      const x = wrap.querySelector(`[data-id="${CSS.escape(id)}"] [class*="notifications__dismiss"]`);
      x?.click();
      return !!x;
    });
    setTimeout(load, 600);
  }
  async function clearAll() {
    items = [];
    paint();
    await withSeqtaBell((wrap) => {
      const b = [...wrap.querySelectorAll('[class*="notifications__actions"] button')].find((x) => /clear/i.test(x.textContent));
      b?.click();
      return !!b;
    });
    setTimeout(load, 600);
  }

  // Close on outside click or Escape.
  addEventListener('mousedown', (e) => {
    if (!panel || panel.hidden) return;
    if (!panel.contains(e.target) && !btn.contains(e.target) && !e.target.closest?.('.sm-dock-bell')) close();
  }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  addEventListener('hashchange', close);
  document.addEventListener('visibilitychange', () => { if (on && !document.hidden) load(); });

  SM.notify = {
    /** The dock's bell (when the bell isn't shown on every page). */
    toggle: (fromDock) => { if (panel) toggle(fromDock); },
    repaint: () => paint(),
    apply(s) {
      const want = !!(s.enabled && s.notifications);
      html.toggleAttribute('data-sm-notify', want);
      if (want === on) return;
      on = want;
      clearInterval(timer);
      if (!on) return unmount();
      const start = () => { mount(); load(); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
      else start();
      timer = setInterval(() => { if (!document.hidden) load(); }, POLL);
      // SEQTA rebuilds the page while it boots: put the bell back if it goes.
      new MutationObserver(() => { if (on && !btn?.isConnected) mount(); }).observe(html, { childList: true });
    },
  };
})();
