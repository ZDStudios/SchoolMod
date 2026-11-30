/*
 * MathspaceMod: override-css.js
 * ---------------------------------------------------------------------------
 * Builds the override stylesheet from the (validated) selectors in selectors.js.
 * Every colour comes from a --msm-* variable, so switching theme only swaps the
 * variables and never rebuilds or re-scans anything.
 *
 * Every rule is scoped under html[data-msmod-on], so turning the extension off
 * is a single attribute flip.
 *
 * Two kinds of rules:
 *   1. Tag rules: content.js puts data-msmod-* attributes on elements based on
 *      their original colours (white card -> data-msmod-bg="surface").
 *   2. Selector rules: semantic parts (inputs, menus, nav, tables ...) styled
 *      through the selector groups.
 */
(function (root) {
  'use strict';
  const M = (root.MSMOD = root.MSMOD || {});

  const SAFE_KEY = /^[A-Za-z0-9_-]+$/;
  const SAFE_HEX = /^#[0-9a-fA-F]{3,8}$/;

  M.buildOverrideCss = function ({ groups, colors, hideables, fontExclude }) {
    const P = 'html[data-msmod-on]';
    const BRAND = 'html[data-msmod-on]:not([data-msmod-nobrand])';
    const NOBRAND = 'html[data-msmod-on][data-msmod-nobrand]';
    const ART = 'html[data-msmod-on]:not([data-msmod-keepart]):not([data-msmod-arttint])';
    const ARTTINT = 'html[data-msmod-on][data-msmod-arttint]';
    const DARK = 'html[data-msmod-on][data-msmod-mode="dark"]';
    const DIAG = 'html[data-msmod-on][data-msmod-mode="dark"]:not([data-msmod-diagrams="backing"])';
    const GUARD = 'html[data-msmod-on][data-msmod-guard]';
    const has = (k) => Array.isArray(groups[k]) && groups[k].length > 0;
    const is = (k) => `:is(${groups[k].join(', ')})`;
    const css = [];
    /** Emit `selectors { body }`, skipping selectors whose group is empty (an empty :is() would void the rule). */
    const rule = (selectors, body) => {
      const list = selectors.filter(Boolean);
      if (list.length) css.push(`${list.join(',\n')} { ${body} }`);
    };
    const g = (k, prefix = P, suffix = '') => (has(k) ? `${prefix} ${is(k)}${suffix}` : '');

    /* ---------- Base ---------- */
    css.push(`
/* Set for a moment while content.js swaps colours, so site transitions don't animate white -> dark. */
[data-msmod-nt], [data-msmod-nt]::before, [data-msmod-nt]::after { transition: none !important; }
`);
    css.push(`
${P} { color-scheme: var(--msm-scheme); accent-color: var(--msm-accent); scrollbar-color: var(--msm-scroll-thumb) var(--msm-scroll-track); }
${P}, ${P} body { background: var(--msm-page-bg) !important; color: var(--msm-text) !important; }
${P} ::selection { background-color: var(--msm-selection) !important; }
${P} :focus-visible { outline-color: var(--msm-accent) !important; }
${P} hr { border-color: var(--msm-border) !important; }
${P} :is(code, kbd, pre, samp) { background-color: var(--msm-surface2) !important; color: var(--msm-text) !important; border-color: var(--msm-border) !important; }
${P} dialog::backdrop { background: rgba(0, 0, 0, 0.55); }

/* ---------- Heuristic tags (set by content.js from each element's original colours) ---------- */
${P} [data-msmod-bg="surface"] { background-color: var(--msm-surface) !important; }
${P} [data-msmod-bg="surface2"] { background-color: var(--msm-surface2) !important; }
${P} [data-msmod-bg="glass"] { background-color: var(--msm-glass) !important; }
${P} [data-msmod-bg="tint"] { background-color: color-mix(in srgb, var(--msm-ob) var(--msm-tint-amt), var(--msm-surface)) !important; }
${P} [data-msmod-bg="page"] { background: var(--msm-page-bg) !important; }
${BRAND} [data-msmod-bg="brand"] { background-color: var(--msm-accent) !important; }

${P} [data-msmod-fg="text"] { color: var(--msm-text) !important; }
${P} [data-msmod-fg="muted"] { color: var(--msm-muted) !important; }
${P} [data-msmod-fg="tint"] { color: color-mix(in srgb, var(--msm-of) var(--msm-fg-tint-amt), var(--msm-text)) !important; }
${BRAND} [data-msmod-fg="link"] { color: var(--msm-link) !important; }
${NOBRAND} [data-msmod-fg="link"] { color: color-mix(in srgb, var(--msm-of) var(--msm-fg-tint-amt), var(--msm-text)) !important; }
${BRAND} [data-msmod-fg="onaccent"] { color: var(--msm-accent-text) !important; }
/* Contrast guard: last word on any text that still ended up hard to read (more specific than the tags above). */
${GUARD} [data-msmod-fix] { color: var(--msm-fixc) !important; }

${P} [data-msmod-bd="border"] { border-color: var(--msm-border) !important; }
${BRAND} [data-msmod-bd="brand"] { border-color: var(--msm-accent) !important; }
${P} [data-msmod-sh] { box-shadow: var(--msm-card-shadow) !important; }
${P} [data-msmod-rad="lg"] { border-radius: var(--msm-radius) !important; }
${P} [data-msmod-rad="sm"] { border-radius: var(--msm-radius-sm) !important; }

${P} [data-msmod-icf="text"] { fill: var(--msm-text) !important; }
${P} [data-msmod-icf="muted"] { fill: var(--msm-muted) !important; }
${P} [data-msmod-ics="text"] { stroke: var(--msm-text) !important; }
${P} [data-msmod-ics="muted"] { stroke: var(--msm-muted) !important; }

${ART} [data-msmod-art="bg"] { background: var(--msm-page-bg) !important; }
${ART} [data-msmod-art="el"] { visibility: hidden !important; }
/* "Keep my Mathspace background, with my fade over it": the original picture (saved in --msm-oart) under the fade. */
${ARTTINT} [data-msmod-art="bg"] { background-image: var(--msm-art-tint), var(--msm-oart, none) !important; }

/* Confetti layer for "Correct!" (never catches clicks). */
#msmod-confetti { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; pointer-events: none !important; z-index: 2147483646 !important; background: none !important; }

/* White fades, glows and overlay layers (sticky question header, bottom bar ...) repainted with theme colours. */
${P} [data-msmod-grad] { background-image: var(--msm-og) !important; }
${P} [data-msmod-shf] { box-shadow: var(--msm-osh) !important; }
${P} [data-msmod-pb~="g"]::before { background-image: var(--msm-pbg) !important; }
${P} [data-msmod-pb~="c"]::before { background-color: var(--msm-pbc) !important; }
${P} [data-msmod-pb~="s"]::before { box-shadow: var(--msm-pbs) !important; }
${P} [data-msmod-pa~="g"]::after { background-image: var(--msm-pag) !important; }
${P} [data-msmod-pa~="c"]::after { background-color: var(--msm-pac) !important; }
${P} [data-msmod-pa~="s"]::after { box-shadow: var(--msm-pas) !important; }

/* Wide see-through white washes are removed; full-width bars and side rails become frosted glass over gradients. */
${P} [data-msmod-bg="clear"] { background-color: transparent !important; }
${P} [data-msmod-bg="bar"] { background-color: var(--msm-bar-bg) !important; backdrop-filter: var(--msm-bar-filter); }

/* Top bar: whatever style the user picked; its text and icons follow. */
${P} [data-msmod-topbar="1"] { background: var(--msm-tb-bg) !important; backdrop-filter: var(--msm-tb-filter); border-color: var(--msm-tb-border) !important; color: var(--msm-tb-text) !important; box-shadow: none !important; }
${P} [data-msmod-topbar="inner"] { background: transparent !important; }
${P} [data-msmod-fg="tb"] { color: var(--msm-tb-text) !important; }
${P} [data-msmod-fg="tbmuted"] { color: var(--msm-tb-muted) !important; }
${P} [data-msmod-icf="tb"], ${P} [data-msmod-icf="tbmuted"] { fill: var(--msm-tb-text) !important; }
${P} [data-msmod-ics="tb"], ${P} [data-msmod-ics="tbmuted"] { stroke: var(--msm-tb-text) !important; }

/* Your character instead of your Mathspace avatar. */
html[data-msmod-on][data-msmod-char] img[data-msmod-me] { content: var(--msm-me-img) !important; object-fit: cover !important; border-radius: 50% !important; }
html[data-msmod-on][data-msmod-char] svg[data-msmod-me] { background: var(--msm-me-img) center / cover no-repeat !important; border-radius: 50% !important; }
html[data-msmod-on][data-msmod-char] svg[data-msmod-me] > * { visibility: hidden !important; }
/* Leaderboard and shop-header avatars are round <div>s with a background picture. */
html[data-msmod-on][data-msmod-char] [data-msmod-me]:not(img):not(svg) { background-image: var(--msm-me-img) !important; background-size: cover !important; background-position: center !important; background-repeat: no-repeat !important; }
/* Your characters' tiles in the shop: click one to show it (or click the active one to switch it off). */
html[data-msmod-on] [data-msmod-mytile] { cursor: pointer !important; }
html[data-msmod-on] [data-msmod-mytile]:hover { filter: brightness(1.08); }
/* While your character shows, Mathspace's own active avatar tile looks like a plain tile with no label (only one "Active"). */
html[data-msmod-on][data-msmod-char] [data-msmod-realactive] {
  font-size: 0 !important; cursor: pointer !important; display: inline-flex !important; align-items: center; justify-content: center;
  min-width: 60%; padding: 10px 24px !important; border-radius: 999px !important; background: var(--msm-surface2) !important; border: 0 !important;
}
html[data-msmod-on][data-msmod-char] [data-msmod-realactive]::after { content: "Try On"; font-size: 15px; font-weight: 600; color: var(--msm-link); }
html[data-msmod-on][data-msmod-char] [data-msmod-realtile] { border-color: var(--msm-border) !important; box-shadow: none !important; background-color: var(--msm-surface) !important; }
html[data-msmod-on] [data-msmod-mypic] { border-radius: 50% !important; object-fit: cover !important; background-size: cover !important; }
html[data-msmod-on] [data-msmod-mytile] [data-msmod-mytag] { color: var(--msm-link) !important; font-weight: 700; }

/* Optional gradient tint on cards. */
html[data-msmod-on][data-msmod-cardgrad] [data-msmod-gr] { background-image: var(--msm-card-grad) !important; }

/* Diagrams in dark themes: either recolour dark lines/labels (default) ... */
${DIAG} [data-msmod-df="text"] { fill: var(--msm-text) !important; }
${DIAG} [data-msmod-df="muted"] { fill: var(--msm-muted) !important; }
${DIAG} [data-msmod-df="surface"] { fill: var(--msm-surface) !important; }
${DIAG} [data-msmod-df="tint"] { fill: color-mix(in srgb, var(--msm-odf) 45%, var(--msm-text)) !important; }
${DIAG} [data-msmod-ds="text"] { stroke: var(--msm-text) !important; }
${DIAG} [data-msmod-ds="muted"] { stroke: var(--msm-muted) !important; }
${DIAG} [data-msmod-ds="surface"] { stroke: var(--msm-surface) !important; }
${DIAG} [data-msmod-ds="border"] { stroke: var(--msm-border) !important; }
${DIAG} [data-msmod-ds="tint"] { stroke: color-mix(in srgb, var(--msm-ods) 45%, var(--msm-text)) !important; }
/* ... or keep them as designed on a light panel. Raster images always get the panel. */
${DARK}[data-msmod-diagrams="backing"] [data-msmod-diagram], ${DARK} [data-msmod-diagram="raster"] { background-color: var(--msm-diagram-bg) !important; border-radius: 6px; }

/* Hover states for things we repainted (the site's own :hover colour is overridden by the tag). */
${P} :is(button, [role="button"], a[href], [role="menuitem"], [role="option"], [role="tab"], summary):is([data-msmod-bg="surface"], [data-msmod-bg="surface2"]):hover { background-color: var(--msm-hover) !important; }
${BRAND} :is(button, [role="button"], a[href])[data-msmod-bg="brand"]:hover { background-color: var(--msm-accent-hover) !important; }
`);

    /* ---------- Selector-driven parts ---------- */
    // Only borders: backgrounds of header/nav come from the colour tagger (and the top bar rule),
    // because Mathspace also uses <header> for see-through page sections.
    rule([g('nav', P, ':not([data-msmod-topbar]):not([data-msmod-topbar] *)')], 'border-color: var(--msm-border) !important;');

    rule([g('inputs'), g('mathInput')],
      'background-color: var(--msm-input-bg) !important; color: var(--msm-text) !important; border-color: var(--msm-border) !important; caret-color: var(--msm-accent);');
    rule([g('inputs', P, '::placeholder')], 'color: var(--msm-muted) !important; opacity: 1 !important;');
    rule([g('inputs', P, ':focus'), g('mathInput', P, ':focus-within')], 'border-color: var(--msm-accent) !important;');
    rule([`${P} :is(input, textarea, select):-webkit-autofill`],
      '-webkit-text-fill-color: var(--msm-text) !important; box-shadow: 0 0 0 1000px var(--msm-input-bg) inset !important;');
    rule([`${P} select option`, `${P} select optgroup`], 'background-color: var(--msm-surface) !important; color: var(--msm-text) !important;');

    rule([g('mathCursor')], 'border-color: var(--msm-text) !important;');
    rule([`${P} .mq-selection`, `${P} .mq-selection *`], 'background-color: var(--msm-selection) !important;');

    rule([g('dropdowns')],
      'background-color: var(--msm-surface) !important; color: var(--msm-text) !important; border: 1px solid var(--msm-border) !important; border-radius: var(--msm-radius-sm) !important; box-shadow: var(--msm-shadow-lg) !important;');
    rule([g('dropdownItems', P, ':is(:hover, :focus, [aria-selected="true"], [data-highlighted], [data-focus])')],
      'background-color: var(--msm-hover) !important;');

    rule([g('modals', P, ':is([data-msmod-bg="surface"], [data-msmod-bg="surface2"], [data-msmod-bg="glass"])')],
      'border-radius: var(--msm-radius) !important; box-shadow: var(--msm-shadow-lg) !important;');

    rule([g('tooltips')],
      'background-color: var(--msm-tooltip-bg) !important; color: var(--msm-text) !important; border: 1px solid var(--msm-border) !important; box-shadow: var(--msm-shadow-lg) !important;');

    rule([g('tables')], 'border-color: var(--msm-border) !important;');
    rule([g('tableHeaders')], 'background-color: var(--msm-surface2) !important; color: var(--msm-text) !important;');

    if (has('links')) {
      rule([`${P} ${is('links')}`], 'text-decoration-color: color-mix(in srgb, currentColor 45%, transparent);');
      rule([`${P} :is(p, td, dd, blockquote, figcaption) ${is('links')}`], 'color: var(--msm-link) !important;');
    }

    rule([g('buttons')], 'transition: background-color .15s ease, border-color .15s ease, color .15s ease;');
    rule([g('buttons', P, ':focus-visible')], 'outline: 2px solid var(--msm-accent) !important; outline-offset: 2px !important;');

    /* ---------- Font (only when the user picked one) ---------- */
    const FONT = 'html[data-msmod-on][data-msmod-font]';
    const notList = (fontExclude || []).join(', ');
    css.push(`${FONT} body, ${FONT} body ${notList ? `:not(${notList})` : '*'} { font-family: var(--msm-font) !important; }`);

    /* ---------- Declutter ---------- */
    for (const id of hideables || []) {
      if (!SAFE_KEY.test(id)) continue;
      css.push(`${P}[data-msmod-hide~="${id}"] [data-msmod-hidden~="${id}"] { display: none !important; }`);
    }

    /* ---------- Debug outlines (independent of on/off so you can compare) ---------- */
    css.push(`
html[data-msmod-debug][data-msmod-dbg-show~="__tags"] [data-msmod-bg] { outline: 1px dotted #00c8ff !important; outline-offset: -1px !important; }
html[data-msmod-debug][data-msmod-dbg-show~="__tags"] [data-msmod-fg] { text-decoration: underline dotted #ffb000 !important; }`);
    for (const k of Object.keys(groups)) {
      if (!SAFE_KEY.test(k)) continue;
      const color = SAFE_HEX.test((colors && colors[k]) || '') ? colors[k] : '#ff00ff';
      css.push(`html[data-msmod-debug][data-msmod-dbg-show~="${k}"] [data-msmod-dbg~="${k}"] { outline: 2px dashed ${color} !important; outline-offset: -2px !important; }`);
    }
    css.push(`
html[data-msmod-debug] [data-msmod-inspect] { outline: 3px solid #00e5ff !important; outline-offset: 1px !important; }
html[data-msmod-debug] [data-msmod-flash] { outline: 4px solid #ffe600 !important; outline-offset: 2px !important; }`);

    return css.join('\n');
  };
})(typeof self !== 'undefined' ? self : globalThis);
