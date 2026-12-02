/*
 * SchoolMod settings, inside SEQTA, at #?page=/schoolmod-settings.
 *
 * The same controls as the extension's options page (shared/seqta-controls.js),
 * so there's one copy of each setting. Every change saves straight away and the
 * rest of SEQTA (theme, dock, Home) updates live underneath.
 *
 * The page sits in a shadow root: SEQTA's ID-based stylesheet can't reach in,
 * and the options page's stylesheet (shared/ui.css) can't leak out. ui.css is
 * written against a few colour variables; :host maps those onto the current
 * SchoolMod theme, so picking a theme here recolours this page too.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const { h } = SM.dom;
  const ROUTE = '/schoolmod-settings';

  const HOST_CSS = `
:host {
  /* The SEQTA theme palette is "r, g, b" triples; fallbacks are SEQTA's own light look. */
  --crust: rgb(var(--sm-crust, 226, 230, 236));
  --mantle: rgba(var(--sm-mantle, 255, 255, 255), var(--sm-glass, 1));
  --base: rgba(var(--sm-text, 30, 30, 46), 0.05);
  --surface: rgba(var(--sm-text, 30, 30, 46), 0.1);
  --surface-2: rgba(var(--sm-text, 30, 30, 46), 0.18);
  --overlay: rgb(var(--sm-sub, 108, 111, 133));
  --sub: rgb(var(--sm-sub, 108, 111, 133));
  --text: rgb(var(--sm-text, 30, 30, 46));
  --line-rgb: var(--sm-text, 30, 30, 46);
  --lavender: var(--sm-accent, #1e66f5);
  --blue: var(--sm-accent, #1e66f5);
  --accent: var(--sm-accent, #1e66f5);
  --radius: var(--sm-radius, 14px);
  display: block;
  height: 100%;
  overflow: auto;
  color: var(--text);
  font: 14px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
}
* { box-sizing: border-box; }
.wrap { max-width: 1180px; margin: 0 auto; padding: 8px 24px 120px; }
.head { display: flex; align-items: center; gap: 14px; margin: 8px 0 18px; }
.head img { width: 40px; height: 40px; }
.head h1 { margin: 0; font-size: 28px; font-weight: 760; letter-spacing: -0.03em; line-height: 1.1; }
.head p { margin: 2px 0 0; color: var(--sub); }
.jump { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 16px; }
.jump a {
  padding: 6px 12px; border-radius: 99px; background: var(--mantle); color: var(--text);
  text-decoration: none; font-size: 13px; border: 1px solid rgba(var(--line-rgb), 0.08);
}
.jump a:hover { border-color: var(--accent); }
.grid { columns: 2 460px; column-gap: 14px; }
.card { break-inside: avoid; margin: 0 0 14px; display: block;
  backdrop-filter: blur(14px) saturate(1.2); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.08); }
.card + .card { margin-top: 0; }
.card h2 { font-size: 12px; }
.card .lead { margin: -4px 0 10px; color: var(--sub); font-size: 13px; }
.more { display: flex; flex-wrap: wrap; gap: 8px; }
.ver { color: var(--overlay); font-size: 12px; margin-top: 10px; }
/* Accent fills are pastel in every theme: dark text reads on all of them. */
.seg button[aria-pressed='true'], .btn.primary { color: #11111b; }
/* Plain tiles follow the theme's text colour (light themes have light tiles). */
.wall-none, .wall-image { color: var(--text); text-shadow: none; }
`;

  const SECTIONS = [
    { id: 'appearance', title: 'Appearance', lead: 'Pick a theme and watch SEQTA change behind this page.', mount: (el) => SM.mountSeqtaControls(el) },
    { id: 'dock', title: 'Dock & navigation', lead: "Everything in the bar along the bottom: what's in it, its order and its names.", mount: (el) => SM.mountNavControls(el) },
    { id: 'profile', title: 'Profile picture', mount: (el) => SM.mountProfileControls(el) },
    { id: 'home', title: 'Home page', mount: (el) => SM.mountHomeControls(el) },
    { id: 'pages', title: 'Hide pages', mount: (el) => SM.mountSidebarControls(el) },
  ];

  function render(container) {
    const host = h('div', { id: 'sm-settings' });
    container.append(host);
    const shadow = host.attachShadow({ mode: 'open' });

    const icon = chrome.runtime.getURL('icons/icon48.png');
    const cards = SECTIONS.map((sec) => {
      const body = h('div', {});
      sec.mount(body);
      return h('section', { class: 'card', id: `s-${sec.id}` },
        h('h2', {}, sec.title),
        sec.lead ? h('p', { class: 'lead' }, sec.lead) : null,
        body);
    });

    const more = h('section', { class: 'card', id: 's-more' },
      h('h2', {}, 'More'),
      h('p', { class: 'lead' }, 'Adding another school, Mathspace and Education Perfect settings live on the full settings page.'),
      h('div', { class: 'more' },
        h('button', { class: 'btn', onclick: () => chrome.runtime.sendMessage({ type: 'SM_OPEN_OPTIONS' }).catch(() => {}) }, 'Open full settings'),
        h('button', { class: 'btn', onclick: () => SM.pages.go('/schoolmod') }, 'Back to Home')),
      h('div', { class: 'notice-ai', style: { marginTop: '12px' } },
        h('div', {},
          h('b', {}, 'Made with AI. '),
          'Most of SchoolMod was written with AI tools and checked by a person. It reads your SEQTA data only to show it back to you, and sends nothing anywhere else.')),
      h('p', { class: 'ver' }, `SchoolMod ${chrome.runtime.getManifest().version}`));

    shadow.append(
      h('link', { rel: 'stylesheet', href: chrome.runtime.getURL('shared/ui.css') }),
      h('style', {}, HOST_CSS),
      h('div', { class: 'wrap' },
        h('header', { class: 'head' },
          h('img', { src: icon, alt: '' }),
          h('div', {}, h('h1', {}, 'SchoolMod settings'), h('p', {}, 'Changes save as you make them.'))),
        h('nav', { class: 'jump', 'aria-label': 'Sections' },
          [...SECTIONS, { id: 'more', title: 'More' }].map((sec) =>
            h('a', { href: `#s-${sec.id}`, onclick: (e) => { e.preventDefault(); shadow.getElementById(`s-${sec.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, sec.title))),
        h('div', { class: 'grid' }, cards, more)));
  }

  SM.pages.register(ROUTE, {
    id: 'settings',
    title: 'SchoolMod',
    icon: '<svg width="24" height="24" viewBox="0 0 24 24"><g style="fill: currentcolor;"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.6 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.4 2.5h4l.4-2.5c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></g></svg>',
    enabled: () => true,
    // The controls redraw themselves on every change; re-mounting would lose
    // the scroll position and whatever you were typing.
    remountOnSettings: false,
    render,
  });
})();
