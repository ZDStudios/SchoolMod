/*
 * SchoolMod for SEQTA Learn: applies your settings to the page.
 *
 * Visual changes only. The home page and countdown READ your own timetable,
 * assessments and notices from SEQTA (see api.js); nothing is ever written
 * back, and nothing is sent anywhere else.
 *
 * How theming works: SEQTA Learn drives its colours from CSS variables on
 * :root (--theme-bg-parts, --theme-fg-parts, --navy and friends). seqta.css
 * re-points those per theme, so most of the page follows along and survives
 * SEQTA updates. This script sets attributes on <html> that the CSS keys off,
 * and runs the countdown pill, Home and quick search.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const html = document.documentElement;
  const CACHE = 'schoolmod.seqta'; // page-local copy so the theme lands before first paint

  // Only act on a real SEQTA Learn page. Schools added in settings are matched
  // by host alone, so check before touching anything.
  const looksLikeSeqta = () =>
    /SEQTA/i.test(document.title) || !!document.querySelector('#container > #menu, body.legacy-root');

  function apply(s) {
    const on = !!s.enabled;
    if (!on || s.theme === 'native') html.removeAttribute('data-sm-theme');
    else html.setAttribute('data-sm-theme', s.theme);

    html.toggleAttribute('data-sm-on', on);
    html.setAttribute('data-sm-look', on ? s.look : 'off');
    html.setAttribute('data-sm-wallpaper', on && s.theme !== 'native' ? s.wallpaper : 'none');
    html.toggleAttribute('data-sm-animate', on && s.animations);
    html.toggleAttribute('data-sm-compact-menu', on && s.compactMenu);
    html.toggleAttribute('data-sm-rounded', on && s.roundedCards);
    html.toggleAttribute('data-sm-hide-sentence', on && s.hideSentenceGenerator);
    html.toggleAttribute('data-sm-hide-motd', on && s.hideMessageOfTheDay);
    html.toggleAttribute('data-sm-skin', on && s.skin && s.theme !== 'native');
    html.toggleAttribute('data-sm-everywhere', on && s.extrasEverywhere);
    html.style.setProperty('--sm-accent', s.accent || '#89b4fa');
    hideMenuItems(on ? s.hiddenMenu : []);
    if (on && s.wallpaper === 'image') loadWallpaperImage();

    bell.set(on && s.bellPill);
    SM.search.set(on && s.search);
    SM.pages.apply(s); // Home and Games
    SM.home.apply(s); // "open Home first"
    SM.dock.apply(s); // bottom navigation (or none, for the sidebar layout)
    SM.notify.apply(s); // SchoolMod's notification bell
    SM.brand.apply(s); // tab icon/title, logo, themed notice and message text
    SM.assess.apply(s); // averages on the Assessments pages
    try { localStorage.setItem(CACHE, JSON.stringify(s)); } catch { /* storage blocked: fine */ }
  }

  /* ---------- hide sidebar items ---------- */
  function hideMenuItems(keys) {
    let style = document.getElementById('sm-hidden-menu');
    if (!keys?.length) return style?.remove();
    if (!style) {
      style = document.createElement('style');
      style.id = 'sm-hidden-menu';
      html.appendChild(style);
    }
    // data-key is SEQTA's own stable id for each item ("documents", "portals"...).
    style.textContent = keys
      .filter((k) => /^[a-z0-9:_-]+$/i.test(k))
      .map((k) => `#menu > ul > li.item[data-key="${k}"]{display:none!important}`)
      .join('\n');
  }

  async function loadWallpaperImage() {
    const got = await chrome.storage.local.get(SM.KEYS.wallpaperImage).catch(() => ({}));
    const url = got[SM.KEYS.wallpaperImage];
    if (url && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(url)) html.style.setProperty('--sm-wallpaper-img', `url("${url}")`);
    else html.style.removeProperty('--sm-wallpaper-img');
  }

  /* ---------- countdown pill, driven by your own timetable ---------- */
  const bell = (() => {
    let el = null;
    let timer = 0;
    let lessons = null;
    let refreshAt = 0;

    async function load() {
      try {
        lessons = await SM.seqtaApi.lessons();
      } catch {
        lessons = null; // not signed in yet, or offline: the pill just stays hidden
      }
      refreshAt = Date.now() + 10 * 60 * 1000;
    }

    function render() {
      if (!el) return;
      if (Date.now() > refreshAt) load();
      if (!lessons) return (el.hidden = true);
      const S = SM.schedule;
      const st = S.dayState(lessons);
      let label, time = '', title = '';
      const subject = st.current || st.next;
      const slot = (l) => [l.period, S.range(l.start, l.end)].filter(Boolean).join(', ');
      if (st.phase === 'lesson') {
        label = `${st.current.short} · ends ${S.clock(st.current.end)}`;
        time = S.countdown(st.secondsLeft);
        title = `${st.current.name} (${slot(st.current)})` + (st.next ? `\nNext: ${st.next.name} at ${S.clock(st.next.start)}` : '\nLast class today');
      } else if (st.phase === 'break') {
        label = `Break · ${st.next.short} at ${S.clock(st.next.start)}`;
        time = S.countdown(st.secondsLeft);
        title = `Next: ${st.next.name} (${slot(st.next)})`;
      } else if (st.phase === 'before') {
        label = `${st.next.short} at ${S.clock(st.next.start)}`;
        time = S.countdown(st.secondsLeft);
        title = `First class: ${st.next.name} (${slot(st.next)})`;
      } else if (st.phase === 'after') {
        label = st.next ? `Done · ${S.dayLabel(st.next.date)} ${S.clock(st.next.start)}` : 'Done for today';
        title = st.next ? `First up: ${st.next.name} (${slot(st.next)})` : 'No more classes on your timetable this week';
      } else {
        label = 'No classes';
      }
      el.hidden = false;
      el.dataset.phase = st.phase;
      el.style.setProperty('--sm-subject', subject?.colour || 'var(--sm-accent)');
      el.querySelector('.sm-bell-status').textContent = label;
      el.querySelector('.sm-bell-time').textContent = time;
      el.querySelector('.sm-bell-time').hidden = !time;
      el.querySelector('.sm-bell-bar > i').style.width = `${Math.round(Math.min(1, st.progress) * 100)}%`;
      el.title = title;
    }

    function mount() {
      if (el && el.isConnected) return;
      el = document.createElement('div');
      el.className = 'sm-bell';
      el.setAttribute('role', 'status');
      el.hidden = true;
      for (const cls of ['sm-bell-dot', 'sm-bell-status', 'sm-bell-time', 'sm-bell-bar']) {
        const s = document.createElement('span');
        s.className = cls;
        el.append(s);
      }
      el.querySelector('.sm-bell-bar').append(document.createElement('i'));
      // Attached to <html>, not <body>: SEQTA rebuilds body's contents as it
      // boots, which silently deleted the pill when it lived there.
      html.appendChild(el);
      load().then(render);
      clearInterval(timer);
      timer = setInterval(render, 1000);
    }

    function unmount() {
      clearInterval(timer);
      el?.remove();
      el = null;
    }

    return { set: (on) => (on ? mount() : unmount()) };
  })();

  /* ---------- boot ---------- */
  // 1. Paint from the page-local cache immediately (no flash of white).
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE) || 'null');
    if (cached) apply({ ...SM.SEQTA_DEFAULTS, ...cached });
  } catch { /* no cache yet */ }

  // 2. Then load the real settings and keep in sync with the popup/options.
  const real = (s) => (looksLikeSeqta() ? apply(s) : apply({ ...s, enabled: false }));
  SM.getSeqta().then(async (s) => {
    // 3.8: the dock shows your SEQTA photo by default. Earlier versions saved
    // "initials" into everyone's settings, so switch those over once.
    if (!s.avatarPhotoDefault) {
      s = await SM.setSeqta({ avatarPhotoDefault: true, ...(s.avatar === 'initials' ? { avatar: 'photo' } : {}) }).catch(() => s);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => real(s), { once: true });
    else real(s);
  });
  SM.onSeqtaChange((s) => (looksLikeSeqta() ? apply(s) : null));
  chrome.storage.onChanged.addListener((c) => {
    if (c[SM.KEYS.wallpaperImage]) loadWallpaperImage();
  });
})();
