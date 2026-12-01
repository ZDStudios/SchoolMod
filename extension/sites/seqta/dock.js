/*
 * SchoolMod dock: SEQTA's navigation, moved from the sidebar to a bar along
 * the bottom of the screen.
 *
 * The items are read from SEQTA's own menu (#menu > ul > li.item), including
 * their icons, so the dock is always right for the school's SEQTA, and pages
 * SEQTA adds later appear automatically. Which items sit in the dock, and in
 * what order, is up to the student; everything else lives under "More".
 * SEQTA's sidebar stays in the page (hidden), so nothing about how SEQTA
 * itself works changes.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const { h, svg } = SM.dom;
  const html = document.documentElement;

  let settings = null;
  let dock = null;
  let pop = null; // the open popover (sub-pages, More, profile)
  let signature = '';

  const ICON = {
    more: '<svg width="22" height="22" viewBox="0 0 24 24"><g style="fill: currentcolor;"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g></svg>',
    gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  };

  /** Everything SEQTA's sidebar offers, as plain data. */
  function readMenu() {
    const label = (li) => li.querySelector(':scope > label')?.textContent.trim() || '';
    return [...document.querySelectorAll('#menu > ul > li.item[data-key]')].map((li) => ({
      key: li.dataset.key,
      path: li.dataset.path,
      label: label(li),
      // SEQTA's icon is our own reading of its DOM: clone the node, never re-parse markup.
      icon: li.querySelector(':scope > label > svg')?.cloneNode(true) || null,
      subs: [...li.querySelectorAll('.sub li.item[data-path]')].map((s) => ({
        path: s.dataset.path,
        label: label(s),
        colour: s.style.getPropertyValue('--item-colour').trim() || null,
      })),
    }));
  }

  const routeNow = () => SM.pages.routeNow() || '';
  const isActive = (item) => {
    const r = routeNow();
    return r === item.path || (item.path && r.startsWith(item.path + '/'));
  };
  const go = (path) => { closePop(); location.hash = '#?page=' + path; };

  function closePop() {
    pop?.remove();
    pop = null;
    dock?.querySelectorAll('[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  }

  /** A panel that opens above `anchor`. */
  function openPop(anchor, children) {
    const wasOpen = anchor.getAttribute('aria-expanded') === 'true';
    closePop();
    if (wasOpen) return;
    anchor.setAttribute('aria-expanded', 'true');
    pop = h('div', { class: 'sm-dock-pop', role: 'menu' }, children);
    html.appendChild(pop);
    const a = anchor.getBoundingClientRect();
    const p = pop.getBoundingClientRect();
    pop.style.left = `${Math.max(12, Math.min(innerWidth - p.width - 12, a.left + a.width / 2 - p.width / 2))}px`;
    pop.style.bottom = `${innerHeight - a.top + 10}px`;
  }

  const popItem = (text, onclick, colour, active) =>
    h('button', { class: 'sm-dock-pop-item' + (active ? ' active' : ''), role: 'menuitem', style: colour ? { '--sm-subject': colour } : null, onclick }, text);

  function button(item) {
    const b = h('button', { class: 'sm-dock-item', 'data-key': item.key, title: item.label, 'aria-haspopup': item.subs.length ? 'menu' : null },
      item.icon || svg(ICON.more),
      h('span', {}, shortLabel(item.label)));
    b.addEventListener('click', () => {
      if (!item.subs.length) return go(item.path);
      openPop(b, [
        popItem(`All ${item.label}`, () => go(item.path), null, routeNow() === item.path),
        h('hr'),
        ...item.subs.map((s) => popItem(SM.schedule.subjectName(s.label), () => go(s.path), s.colour, routeNow() === s.path)),
      ]);
    });
    return b;
  }

  /** "Direqt Messages" -> "Messages": the dock has room for a word, not a phrase. */
  const shortLabel = (l) => (l === 'Direqt Messages' ? 'Messages' : l);

  function build() {
    if (!settings?.enabled || settings.nav !== 'dock') return remove();
    const items = readMenu().filter((i) => !settings.hiddenMenu.includes(i.key));
    if (!items.length) return; // SEQTA hasn't built its menu yet
    const sig = JSON.stringify([items.map((i) => [i.key, i.label, i.subs.length]), settings.dock]);
    if (dock?.isConnected && sig === signature) return syncActive();
    signature = sig;

    const byKey = new Map(items.map((i) => [i.key, i]));
    const pinned = settings.dock.map((k) => byKey.get(k)).filter(Boolean);
    const rest = items.filter((i) => !settings.dock.includes(i.key));

    dock?.remove();
    closePop();
    const moreBtn = h('button', { class: 'sm-dock-item', title: 'More', 'aria-haspopup': 'menu' }, svg(ICON.more), h('span', {}, 'More'));
    moreBtn.addEventListener('click', () =>
      openPop(moreBtn, rest.length
        ? rest.map((i) => popItem(i.label, () => go(i.path), null, isActive(i)))
        : [h('p', { class: 'sm-dock-pop-note' }, 'Everything is already in the dock.')]));

    const settingsBtn = h('button', { class: 'sm-dock-item', title: 'SchoolMod settings' }, svg(ICON.gear), h('span', {}, 'SchoolMod'));
    settingsBtn.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'SM_OPEN_OPTIONS' }));

    const me = h('button', { class: 'sm-dock-me', title: 'You', 'aria-haspopup': 'menu' }, h('span', { class: 'sm-dock-avatar' }, '·'));
    SM.seqtaApi.me().then((m) => {
      const initials = (m.name || '').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
      me.querySelector('.sm-dock-avatar').textContent = initials || '·';
      me.dataset.name = m.name || '';
    }, () => {});
    me.addEventListener('click', () =>
      openPop(me, [
        h('p', { class: 'sm-dock-pop-note' }, me.dataset.name || 'Signed in'),
        popItem('Log out', () => {
          closePop();
          // SEQTA's own log-out button is in the hidden sidebar: press it.
          document.querySelector('#userActions .logout, #userActions button')?.click();
        }),
      ]));

    dock = h('nav', { class: 'sm-dock', 'aria-label': 'SEQTA' },
      h('div', { class: 'sm-dock-items' }, pinned.map(button), rest.length ? moreBtn : null),
      h('div', { class: 'sm-dock-end' }, settingsBtn, me));
    html.appendChild(dock); // <html>, not <body>: SEQTA rebuilds body
    syncActive();
  }

  function remove() {
    closePop();
    dock?.remove();
    dock = null;
    signature = '';
  }

  function syncActive() {
    if (!dock) return;
    const items = readMenu();
    for (const b of dock.querySelectorAll('.sm-dock-item[data-key]')) {
      const item = items.find((i) => i.key === b.dataset.key);
      b.classList.toggle('active', !!item && isActive(item));
    }
  }

  // Close popovers on outside click, Escape, or navigation.
  addEventListener('mousedown', (e) => {
    if (pop && !pop.contains(e.target) && !e.target.closest?.('.sm-dock')) closePop();
  }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  addEventListener('hashchange', () => { closePop(); syncActive(); });

  let started = false;
  SM.dock = {
    syncActive,
    apply(s) {
      settings = s;
      html.setAttribute('data-sm-nav', s.enabled ? s.nav : 'off');
      signature = '';
      build();
      if (started) return;
      started = true;
      // SEQTA builds and rebuilds its menu after load; follow it.
      let queued = false;
      new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; build(); });
      }).observe(html, { childList: true, subtree: true });
    },
  };
})();
