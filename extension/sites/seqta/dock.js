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
    bell: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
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
    const name = labelFor(item);
    const b = h('button', { class: 'sm-dock-item', 'data-key': item.key, title: name, 'aria-haspopup': item.subs.length ? 'menu' : null },
      item.icon || (item.url ? h('span', { class: 'sm-dock-letter' }, name.charAt(0).toUpperCase()) : svg(ICON.more)),
      h('span', {}, name));
    b.addEventListener('click', () => {
      if (item.url) return void open(item.url, '_blank', 'noopener');
      if (!item.subs.length) return go(item.path);
      openPop(b, [
        popItem(`All ${name}`, () => go(item.path), null, routeNow() === item.path),
        h('hr'),
        ...item.subs.map((s) => popItem(SM.schedule.subjectName(s.label), () => go(s.path), s.colour, routeNow() === s.path)),
      ]);
    });
    return b;
  }

  /** The student's own name for an item, else a dock-sized one ("Direqt Messages" -> "Messages"). */
  const labelFor = (item) =>
    (settings.dockLabels || {})[item.key] || (item.label === 'Direqt Messages' ? 'Messages' : item.label);

  /**
   * Remember this school's menu (key + label) so the settings page can list
   * the pages THIS school actually has. Only SEQTA's own items: SchoolMod's
   * pages are listed separately. Saved only when it changes.
   */
  let savedMenu = '';
  function rememberMenu(items) {
    const menu = items.filter((i) => !i.key.startsWith('schoolmod-')).map(({ key, label }) => ({ key, label }));
    const json = JSON.stringify(menu);
    if (!menu.length || json === savedMenu) return;
    savedMenu = json;
    chrome.storage.local.set({ [SM.KEYS.menu]: menu }).catch(() => {});
  }

  function build() {
    if (!settings?.enabled || settings.nav !== 'dock') return remove();
    const all = readMenu();
    if (!all.length) return; // SEQTA hasn't built its menu yet
    rememberMenu(all);
    // The settings page has its own button at the end of the dock.
    const items = all.filter((i) => i.key !== 'schoolmod-settings' && !settings.hiddenMenu.includes(i.key));
    const links = (settings.dockLinks || []).map((l) => ({ key: 'link:' + l.id, label: l.name || l.url, url: l.url, subs: [] }));
    const seqtaMenu = all.filter((i) => !i.key.startsWith('schoolmod-')).map(({ key, label }) => ({ key, label }));
    const order = SM.dockOrder(seqtaMenu, settings);

    const sig = JSON.stringify([items.map((i) => [i.key, i.label, i.subs.length]), order, settings.dockLabels, settings.dockLinks, settings.avatar, readIds(), settings.notifications, settings.extrasEverywhere]);
    if (dock?.isConnected && sig === signature) return syncActive();
    signature = sig;

    const byKey = new Map([...items, ...links].map((i) => [i.key, i]));
    const pinned = order.map((k) => byKey.get(k)).filter(Boolean);
    const rest = items.filter((i) => !order.includes(i.key));

    dock?.remove();
    closePop();
    const moreBtn = h('button', { class: 'sm-dock-item', title: 'More', 'aria-haspopup': 'menu' }, svg(ICON.more), h('span', {}, 'More'));
    moreBtn.addEventListener('click', () =>
      openPop(moreBtn, [
        ...rest.map((i) => popItem(labelFor(i), () => go(i.path), null, isActive(i))),
        rest.length ? h('hr') : null,
        popItem('Customise the dock…', () => go('/schoolmod-settings')),
      ]));

    const settingsBtn = h('button', { class: 'sm-dock-item', 'data-key': 'schoolmod-settings', title: 'SchoolMod settings' }, svg(ICON.gear), h('span', {}, 'SchoolMod'));
    const ids = idChip(readIds());
    // With "Countdown and bell on every page" off, the bell lives here instead.
    let bell = null;
    if (settings.notifications && !settings.extrasEverywhere) {
      bell = h('button', { class: 'sm-dock-item sm-dock-bell', title: 'Notifications', 'aria-label': 'Notifications' },
        svg(ICON.bell), h('span', {}, 'Alerts'), h('span', { class: 'sm-notif-count', hidden: true }));
      bell.addEventListener('click', () => SM.notify?.toggle(true));
    }
    settingsBtn.addEventListener('click', () => go('/schoolmod-settings'));

    const me = h('button', { class: 'sm-dock-me', title: 'You', 'aria-haspopup': 'menu' }, h('span', { class: 'sm-dock-avatar' }, '·'));
    paintAvatar(me.querySelector('.sm-dock-avatar'), me);
    me.addEventListener('click', () =>
      openPop(me, [
        h('p', { class: 'sm-dock-pop-note' }, me.dataset.name || 'Signed in'),
        popItem('Change profile picture…', () => go('/schoolmod-settings')),
        popItem('Log out', () => {
          closePop();
          // SEQTA's own log-out button is in the hidden sidebar: press it.
          document.querySelector('#userActions .logout, #userActions button')?.click();
        }),
      ]));

    dock = h('nav', { class: 'sm-dock', 'aria-label': 'SEQTA' },
      h('div', { class: 'sm-dock-items' }, pinned.map(button), moreBtn),
      h('div', { class: 'sm-dock-end' }, ids, bell, settingsBtn, me));
    html.appendChild(dock); // <html>, not <body>: SEQTA rebuilds body
    syncActive();
    SM.notify?.repaint?.(); // fill in the bell's count
  }

  /**
   * Your student IDs, as SEQTA shows them under your name ("12345 // 67890123").
   * SEQTA's sidebar (where they normally are) is hidden in the dock layout.
   */
  function readIds() {
    const text = document.querySelector('#userActions .code')?.textContent || '';
    return text.split(/\s*(?:\/\/|\||,)\s*/).map((t) => t.trim()).filter(Boolean).slice(0, 4);
  }

  /**
   * The IDs stay blurred until the mouse comes close (or the chip gets keyboard
   * focus), so they aren't on show when your screen is shared or projected.
   * Click one to copy it.
   */
  function idChip(list) {
    if (!list.length) return null;
    const chip = h('div', { class: 'sm-dock-ids', title: 'Your student IDs. Click one to copy it.' },
      h('span', { class: 'sm-dock-ids-label' }, list.length > 1 ? 'IDs' : 'ID'),
      list.map((id) => {
        const b = h('button', { class: 'sm-dock-id', type: 'button', 'aria-label': `Copy student ID ${id}` }, id);
        b.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(id);
            b.textContent = 'Copied';
            setTimeout(() => { b.textContent = id; }, 1100);
          } catch { /* clipboard blocked: nothing to do */ }
        });
        return b;
      }));
    return chip;
  }

  // Reveal the IDs when the pointer is within REVEAL px of them.
  const REVEAL = 70;
  let pointerQueued = false;
  addEventListener('mousemove', (e) => {
    if (pointerQueued) return;
    pointerQueued = true;
    requestAnimationFrame(() => {
      pointerQueued = false;
      const chip = dock?.querySelector('.sm-dock-ids');
      if (!chip) return;
      const r = chip.getBoundingClientRect();
      const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
      const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      chip.classList.toggle('near', Math.hypot(dx, dy) < REVEAL);
    });
  }, { passive: true });
  document.addEventListener('mouseleave', () => dock?.querySelector('.sm-dock-ids')?.classList.remove('near'));

  /** Initials, the SEQTA photo, or the student's own picture. */
  async function paintAvatar(el, holder) {
    const m = await SM.seqtaApi.me().catch(() => ({}));
    holder.dataset.name = m.name || '';
    el.textContent = (m.name || '').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '·';
    el.style.backgroundImage = '';
    el.classList.remove('has-picture');
    let url = '';
    if (settings.avatar === 'custom') {
      url = (await chrome.storage.local.get(SM.KEYS.avatarImage).catch(() => ({})))[SM.KEYS.avatarImage] || '';
    } else if (settings.avatar === 'photo') {
      url = await SM.seqtaApi.photo().catch(() => '');
    }
    if (url) {
      el.textContent = '';
      el.style.backgroundImage = `url("${url}")`;
      el.classList.add('has-picture');
    }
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
      const item = items.find((i) => i.key === b.dataset.key) || (b.dataset.key === 'schoolmod-settings' ? { path: '/schoolmod-settings' } : null);
      b.classList.toggle('active', !!item && isActive(item));
    }
  }

  // Close popovers on outside click, Escape, or navigation.
  addEventListener('mousedown', (e) => {
    if (pop && !pop.contains(e.target) && !e.target.closest?.('.sm-dock')) closePop();
  }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  addEventListener('hashchange', () => { closePop(); syncActive(); });
  chrome.storage.onChanged.addListener((c) => {
    if (c[SM.KEYS.avatarImage] && dock) { signature = ''; build(); }
  });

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
