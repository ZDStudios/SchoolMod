/*
 * SchoolMod for SEQTA Learn.
 *
 * Everything here is visual. It never reads or changes your schoolwork, sends
 * nothing anywhere, and makes no network requests.
 *
 * How theming works: SEQTA Learn already drives its colours from CSS variables
 * on :root (--theme-bg-parts, --theme-fg-parts, --theme-sel-bg-parts, --navy and
 * friends). seqta.css re-points those per theme, so most of the page follows
 * along for free and survives SEQTA updates. This script only sets a few
 * attributes on <html> and adds the bell pill.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const html = document.documentElement;
  const CACHE = 'schoolmod.seqta'; // page-local copy so the theme lands before first paint

  // Only act on a real SEQTA Learn page. Dynamically-added school sites are
  // matched by host alone, so check before touching anything.
  const looksLikeSeqta = () =>
    /SEQTA/i.test(document.title) || !!document.querySelector('#container > #menu, body.legacy-root');

  function apply(s) {
    if (!s.enabled || s.theme === 'native') {
      html.removeAttribute('data-sm-theme');
    } else {
      html.setAttribute('data-sm-theme', s.theme);
    }
    html.toggleAttribute('data-sm-on', !!s.enabled);
    html.toggleAttribute('data-sm-compact-menu', s.enabled && s.compactMenu);
    html.toggleAttribute('data-sm-rounded', s.enabled && s.roundedCards);
    html.toggleAttribute('data-sm-hide-sentence', s.enabled && s.hideSentenceGenerator);
    html.toggleAttribute('data-sm-hide-motd', s.enabled && s.hideMessageOfTheDay);
    html.style.setProperty('--sm-accent', s.accent || '#89b4fa');
    bell.set(s.enabled && s.bellPill);
    try { localStorage.setItem(CACHE, JSON.stringify(s)); } catch { /* storage blocked: fine */ }
  }

  /* ---------- bell pill ---------- */
  const bell = (() => {
    const school = SM.bells.schoolForHost(location.hostname);
    let el = null;
    let timer = 0;

    function render() {
      const st = SM.bells.bellState(school);
      if (!el) return;
      const countdown = st.secondsLeft == null ? '' : SM.bells.mmss(st.secondsLeft);
      el.dataset.phase = st.phase;
      el.querySelector('.sm-bell-status').textContent = st.status;
      el.querySelector('.sm-bell-time').textContent = countdown;
      el.querySelector('.sm-bell-time').hidden = !countdown;
      el.querySelector('.sm-bell-bar > i').style.width = `${Math.round(Math.min(1, st.progress) * 100)}%`;
      el.title = [st.rangeLabel, st.nextLabel && `Next: ${st.nextLabel}`].filter(Boolean).join('\n');
    }

    function mount() {
      if (el && el.isConnected) return;
      el = document.createElement('div');
      el.className = 'sm-bell';
      el.setAttribute('role', 'status');
      el.innerHTML =
        '<span class="sm-bell-dot"></span>' +
        '<span class="sm-bell-status"></span>' +
        '<span class="sm-bell-time"></span>' +
        '<span class="sm-bell-bar"><i></i></span>';
      // Attached to <html>, not <body>: SEQTA rebuilds body's contents as it
      // boots, which silently deleted the pill when it lived there.
      document.documentElement.appendChild(el);
      render();
      timer = setInterval(render, 1000);
    }

    function unmount() {
      clearInterval(timer);
      el?.remove();
      el = null;
    }

    return {
      // No bell profile for this school -> never show anything.
      set: (on) => (on && school ? mount() : unmount()),
    };
  })();

  /* ---------- boot ---------- */
  // 1. Paint from the page-local cache immediately (no flash of white).
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE) || 'null');
    if (cached) apply({ ...SM.SEQTA_DEFAULTS, ...cached });
  } catch { /* no cache yet */ }

  // 2. Then load the real settings and keep in sync with the popup.
  SM.getSeqta().then((s) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => (looksLikeSeqta() ? apply(s) : apply({ ...s, enabled: false })), { once: true });
    } else {
      looksLikeSeqta() ? apply(s) : apply({ ...s, enabled: false });
    }
  });
  SM.onSeqtaChange((s) => (looksLikeSeqta() ? apply(s) : null));
})();
