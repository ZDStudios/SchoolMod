/*
 * MathspaceMod: content.js (theme engine)
 * ---------------------------------------------------------------------------
 * Visual changes only. This script:
 *   - injects <style id="msmod-theme"> (theme variables + override stylesheet)
 *   - tags elements with data-msmod-* attributes based on their ORIGINAL colours,
 *     so a white card becomes "surface", grey text becomes "muted" and so on.
 *     The stylesheet maps those tags to theme variables.
 *   - watches the page with a MutationObserver so React re-renders get tagged too
 *   - hides clutter cards the user switched off
 *   - draws the optional debug panel
 *
 * It never reads or changes answers, never clicks or types anything, never sends anything
 * anywhere and makes no network requests. Settings come from chrome.storage only.
 */
(() => {
  'use strict';
  if (window.__msmodLoaded) return;
  window.__msmodLoaded = true;

  const M = self.MSMOD;
  if (!M || !M.selectors || !M.buildOverrideCss || typeof chrome === 'undefined' || !chrome.storage) return;

  const S = M.selectors;
  const root = document.documentElement;
  const IS_TOP = window === window.top;
  const STYLE_ID = 'msmod-theme';
  const DEBUG_HOST_ID = 'msmod-debug-host';
  const RESCAN_CAP = 400;           // max descendants re-read when an element's class changes
  const BATCH = 250;                // elements per read/write batch
  const TAGS = [
    'data-msmod-bg', 'data-msmod-fg', 'data-msmod-bd', 'data-msmod-sh', 'data-msmod-rad', 'data-msmod-art', 'data-msmod-diagram',
    'data-msmod-grad', 'data-msmod-shf', 'data-msmod-pb', 'data-msmod-pa', 'data-msmod-gr', 'data-msmod-fix',
    'data-msmod-topbar', 'data-msmod-pic',
  ];
  // Inline custom properties we may set (original colours, rewritten fades, contrast fixes).
  const PROPS = ['--msm-ob', '--msm-of', '--msm-og', '--msm-osh', '--msm-pbg', '--msm-pbc', '--msm-pbs', '--msm-pag', '--msm-pac', '--msm-pas', '--msm-fixc', '--msm-oart'];
  const SHAPE_TAGS = ['data-msmod-icf', 'data-msmod-ics', 'data-msmod-df', 'data-msmod-ds'];
  const SHAPE_PROPS = ['--msm-odf', '--msm-ods'];

  /* ======================================================================
   * 1. Selectors: validate once, build unions
   * ==================================================================== */
  const probe = document.createDocumentFragment();
  const invalidSelectors = [];
  const validate = (list, where) => (list || []).filter((sel) => {
    try { probe.querySelector(sel); return true; } catch (_) { invalidSelectors.push(`${where}: ${sel}`); return false; }
  });

  const groups = {};
  for (const [key, g] of Object.entries(S.groups)) {
    const valid = validate(g.selectors, key);
    groups[key] = { ...g, valid, union: valid.join(', ') };
  }
  const unionOf = (keys) => keys.flatMap((k) => (groups[k] ? groups[k].valid : [])).join(', ');
  const THEMED_BG = unionOf(S.themedBgGroups);
  const QUESTION = unionOf(['questionArea']);
  const MATHS = unionOf(['maths']);
  const PAGE_ART = unionOf(['pageArt']);
  const CARDS = unionOf(['cards']);
  const NO_CLIMB = unionOf(['nav']);
  const NAV_SEL = unionOf(['nav']);
  const hideables = (S.hideables || []).map((h) => ({
    ...h,
    valid: validate(h.selectors, `hide:${h.id}`),
    titlesLc: (h.titles || []).map((t) => t.toLowerCase()),
    prefixesLc: (h.prefixes || []).map((t) => t.toLowerCase()),
  }));
  const fontExclude = validate(S.fontExclude, 'fontExclude');
  const SKIP = new Set(S.skipTags);
  const MEDIA = new Set(['svg', 'img', 'canvas', 'video']);

  const safeMatches = (el, sel) => { if (!sel) return false; try { return el.matches(sel); } catch (_) { return false; } };
  const safeClosest = (el, sel) => { if (!sel) return null; try { return el.closest(sel); } catch (_) { return null; } };

  const overrideCss = M.buildOverrideCss({
    groups: Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, g.valid])),
    colors: Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, g.color])),
    hideables: hideables.map((h) => h.id),
    fontExclude,
  });

  /* ======================================================================
   * 2. Settings (chrome.storage only)
   * ==================================================================== */
  let syncSettings = M.mergeSettings(null);
  let preview = null;              // live preview written by the popup while dragging
  let uploadedBg = '';
  let avatarLib = {};              // { characterId: uploaded picture } (chrome.storage.local)
  let legacyAvatar = '';           // picture saved by older versions (before several characters)
  let lastRealAvatar = null;       // Mathspace's own avatar picture, last seen (chrome.storage.local)
  /** The picture for a saved character (built drawing, or its uploaded picture). */
  const pictureFor = (c) => M.characterImage(c, avatarLib[c.id] || (c.id === 'legacy' ? legacyAvatar : ''));
  const showingCharacter = () => (settings.activeCharacter && settings.characters.find((c) => c.id === settings.activeCharacter)) || null;
  let settings = syncSettings;
  let theme = null;
  let styleEl = null;
  let running = false;
  let everRan = false;
  let lastContrastKey = '';
  const PREVIEW_MAX_AGE = 30000;

  function effectiveSettings() {
    if (preview && preview.settings && Date.now() - (preview.ts || 0) < PREVIEW_MAX_AGE) return M.mergeSettings(preview.settings);
    return syncSettings;
  }

  function setAttr(el, name, value) {
    if (value === null || value === undefined || value === false) { if (el.hasAttribute(name)) el.removeAttribute(name); }
    else if (el.getAttribute(name) !== String(value)) el.setAttribute(name, value === true ? '' : value);
  }

  function ensureStyle() {
    if (!styleEl) {
      styleEl = document.getElementById(STYLE_ID) || document.createElement('style');
      styleEl.id = STYLE_ID;
    }
    if (!styleEl.isConnected) root.appendChild(styleEl);
  }

  function apply() {
    settings = effectiveSettings();
    theme = M.resolveTheme(settings);
    const bgImage = M.resolveBackgroundImage(settings, uploadedBg);
    ensureStyle();
    const showing = M.characterImage ? showingCharacter() : null;
    const meOn = !!showing;
    const meCss = meOn ? `:root{--msm-me-img:url("${pictureFor(showing)}");}\n` : '';
    const css = `${M.themeToCss(theme, bgImage, settings.background.dim)}\n${meCss}${overrideCss}`;
    setAttr(root, 'data-msmod-char', meOn);
    if (styleEl.textContent !== css) styleEl.textContent = css;

    setAttr(root, 'data-msmod-mode', theme.mode);
    setAttr(root, 'data-msmod-theme', settings.themeId);
    setAttr(root, 'data-msmod-font', !!theme.font);
    setAttr(root, 'data-msmod-keepart', settings.background.siteArt === 'keep');
    setAttr(root, 'data-msmod-arttint', settings.background.siteArt === 'tint');
    setAttr(root, 'data-msmod-nobrand', !settings.recolorBrand);
    setAttr(root, 'data-msmod-hide', hideables.filter((h) => settings.hide[h.id]).map((h) => h.id).join(' ') || null);
    setAttr(root, 'data-msmod-cardgrad', !!(theme.grad && theme.grad.cardI));
    setAttr(root, 'data-msmod-diagrams', settings.diagrams);
    setAttr(root, 'data-msmod-guard', !!settings.contrastGuard);
    setAttr(root, 'data-msmod-on', !!settings.enabled);

    const wasRunning = running;
    if (settings.enabled) startEngine(); else stopEngine();
    // Contrast fixes are computed for specific colours: redo them when the colours change.
    const key = `${css.length}|${M.themeToCss(theme, bgImage, settings.background.dim)}|${settings.contrastGuard}|${settings.background.siteArt}`;
    if (key !== lastContrastKey) {
      const first = lastContrastKey === '';
      lastContrastKey = key;
      if (wasRunning && !first && settings.contrastGuard) scheduleContrastRepass();
    }
    if (IS_TOP) Debug.set(!!settings.debug);
    // Update the shop tiles straight away (Active/Use), not on the next background scan.
    try { ensureMyTiles(!!settings.enabled); } catch (_) { /* shop not open */ }
    scheduleHideScan();
  }

  /* ======================================================================
   * 3. Colour classification
   * ==================================================================== */
  const info = new WeakMap();      // element -> { bg, card }  (classification of ORIGINAL colours)
  const NEUTRAL = new Set(['none', 'surface', 'surface2', 'page', 'glass', 'tint', 'art', 'themed', 'fade', 'bar']);
  const CARDLIKE = new Set(['surface', 'surface2', 'glass', 'tint', 'bar']);
  const TOPBAR = new Set(['topbar', 'topbarInner']);
  const BG_ATTR = { surface: 'surface', surface2: 'surface2', glass: 'glass', tint: 'tint', page: 'page', brand: 'brand', bar: 'bar' };
  const FORMISH = new Set(['input', 'textarea', 'select', 'button']);

  /** Mathspace's purple / indigo brand colours. They get repainted with the accent. */
  const isBrand = (h, s, l) => h >= 225 && h <= 285 && s >= 0.3 && l >= 0.25 && l <= 0.75;
  const rgbStr = (c) => `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;

  function bgClass(c) {
    if (c.a < 0.25) return 'none';                       // faint overlays (hover rows, stripes) count as transparent
    const { h, s, l, chroma } = M.hsl(c);
    if (c.a < 0.95) return l > 0.85 && chroma < 0.15 ? 'glass' : 'other';
    // Pale tints have tiny chroma but clear saturation (#e3f6f1 "you" highlight), so check both.
    if (chroma < 0.03 || (chroma < 0.08 && s < 0.3)) {
      if (l >= 0.965) return 'surface';
      if (l >= 0.8) return 'surface2';
      return l < 0.3 ? 'dark' : 'other';
    }
    if (isBrand(h, s, l)) return 'brand';
    if (l >= 0.86) return 'tint';
    return l < 0.25 ? 'dark' : 'other';
  }

  /** Text colour class, given the (original) background behind it. */
  function fgClass(c, eb, isIcon) {
    const { h, s, l, chroma } = M.hsl(c);
    if (TOPBAR.has(eb)) {
      // Top bar text follows the bar style the user picked. Coloured bits (stats, badges) keep their colour.
      if (chroma < 0.12) return l > 0.82 || l < 0.3 ? 'tb' : 'tbmuted';
      if (isBrand(h, s, l) && !isIcon) return 'link';
      return null;
    }
    if (NEUTRAL.has(eb)) {
      if (chroma < 0.12) {
        const L = c.a < 1 ? 1 - (1 - l) * c.a : l;       // translucent text: its look on white
        if (L < 0.4) return 'text';
        if (L < 0.8) return 'muted';
        return null;                                      // light text: probably sits on an image or colour block, leave it
      }
      if (isBrand(h, s, l)) return 'link';
      return l < 0.75 ? 'tint' : null;
    }
    if (eb === 'brand') return chroma < 0.12 ? 'onaccent' : null;
    return null;                                          // coloured, dark or image background: leave it alone
  }

  /** Nearest classified background walking up from `n`. */
  function effBgFrom(n) {
    for (; n && n.nodeType === 1; n = n.parentElement) {
      const i = info.get(n);
      if (i && i.bg !== 'none') return i.bg;
    }
    return 'none';
  }

  /** Theme variable that matches a (original) background class, for repainting white fades on top of it. */
  // Over the page itself, --msm-bg-fade is slightly see-through when a gradient/image is active, so it blends in.
  const ctxVar = (cls) => (cls === 'surface' || cls === 'glass' || cls === 'tint' ? '--msm-surface' : cls === 'surface2' ? '--msm-surface2' : '--msm-bg-fade');

  const COLOR_TOKEN = /rgba?\([^)]*\)|color\(srgb[^)]*\)|#[0-9a-f]{3,8}\b|\btransparent\b/gi;
  const isNeutral = (c) => { const { s, chroma } = M.hsl(c); return chroma < 0.03 || (chroma < 0.08 && s < 0.3); };

  /**
   * Rewrite a gradient / box-shadow / colour whose colours are ALL white-ish or transparent into
   * theme variables (keeping each stop's transparency). Returns null if any colour is something
   * else: coloured gradients and normal dark shadows are left alone.
   * This is what turns Mathspace's white "fade" bands (sticky question header, bottom bar) dark.
   */
  function mapLightColors(str, baseVar) {
    if (!str || str === 'none') return null;
    let ok = true;
    let any = false;
    const out = str.replace(COLOR_TOKEN, (tok) => {
      const c = M.parseColor(tok);
      if (!c) { ok = false; return tok; }
      if (c.a < 0.02) return 'transparent';
      if (!isNeutral(c) || M.hsl(c).l < 0.8) { ok = false; return tok; }
      any = true;
      const v = M.hsl(c).l >= 0.965 ? baseVar : '--msm-surface2';
      const pct = Math.round(c.a * 100);
      return pct >= 100 ? `var(${v})` : `color-mix(in srgb, var(${v}) ${pct}%, transparent)`;
    });
    return ok && any ? out : null;
  }

  /** Highest alpha among the colours in a gradient string. */
  function maxAlpha(str) {
    let max = 0;
    for (const tok of str.match(COLOR_TOKEN) || []) { const c = M.parseColor(tok); if (c) max = Math.max(max, c.a); }
    return max;
  }

  /**
   * The bar across the very top of the page (dashboard nav, task header with the question bubbles).
   * Detected by position and shape, not class names: full width, 36-130px tall, at the top of the page,
   * with a background of its own. A full-size wrapper inside it is 'topbarInner' (made transparent).
   */
  // Once found, the top bar stays the top bar: opening the shop scroll-locks the page by shifting
  // everything up (the bar ends up at top: -400px), which would otherwise "un-detect" it.
  const knownTopbars = new WeakSet();
  function topbarKind(el, cs, R, vw, parentEb) {
    const kind = detectTopbar(el, cs, R, vw, parentEb);
    if (kind === 'topbar') knownTopbars.add(el);
    return kind || (knownTopbars.has(el) ? 'topbar' : null);
  }

  function detectTopbar(el, cs, R, vw, parentEb) {
    if (TOPBAR.has(parentEb)) {
      const c = M.parseColor(cs.backgroundColor);
      const r = R();
      return c && c.a >= 0.5 && r.width >= vw * 0.85 && r.height >= 30 ? 'topbarInner' : null;
    }
    const r = R();
    if (r.width < vw * 0.85 || r.height < 36 || r.height > 130) return null;
    const pos = cs.position;
    const atTop = (pos === 'fixed' || pos === 'sticky') ? r.top <= 6 && r.top >= -2 : r.top + window.scrollY <= 6 && r.top >= -2;
    if (!atTop) return null;
    const c = M.parseColor(cs.backgroundColor);
    const hasBg = (c && c.a >= 0.5) || (cs.backgroundImage && cs.backgroundImage !== 'none');
    // Mathspace's dashboard <nav> is see-through (it sits on the page), so a nav/header at the very
    // top counts even without a background of its own. Plain wrappers still need one.
    return hasBg || safeMatches(el, NAV_SEL) ? 'topbar' : null;
  }

  function hasOwnText(el) {
    for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.data)) return true;
    return false;
  }

  /** True if the element (or a close ancestor) is absolutely/fixed positioned, as background layers are. */
  function isLayered(el) {
    for (let n = el, d = 0; n && n.nodeType === 1 && d < 4; n = n.parentElement, d++) {
      const p = getComputedStyle(n).position;
      if (p === 'fixed' || p === 'absolute') return true;
    }
    return false;
  }

  function classify(el, vw, vh) {
    const name = el.localName;
    if (MEDIA.has(name)) return classifyMedia(el, vw, vh);

    const cs = getComputedStyle(el);
    const out = {};
    let rect = null;
    const R = () => rect || (rect = el.getBoundingClientRect());
    const parentEb = effBgFrom(el.parentElement);

    /* --- background --- */
    let bg = 'none';
    const img = cs.backgroundImage;
    const hasImg = !!img && img !== 'none';
    const isUrl = hasImg && img.includes('url(');
    const wide = () => R().width >= vw * 0.85;
    const topbar = name !== 'html' && name !== 'body' ? topbarKind(el, cs, R, vw, parentEb) : null;
    if (name === 'html' || name === 'body') bg = 'page';
    else if (topbar) { bg = topbar; out.topbar = topbar === 'topbar' ? '1' : 'inner'; }
    else if (TOPBAR.has(parentEb) && safeMatches(el, NAV_SEL)) bg = 'none';   // <nav> inside the top bar: see-through
    else if (safeMatches(el, THEMED_BG)) bg = 'themed';
    else {
      if (isUrl) {
        const big = R().width >= vw * 0.7 && R().height >= vh * 0.6;
        const named = safeMatches(el, PAGE_ART) && R().width >= vw * 0.5 && R().height >= vh * 0.4;
        if (big || named) { bg = 'art'; out.art = 'bg'; out.oart = img; }   // keep the original for "fade over it"
      } else if (hasImg) {
        // A gradient. White -> transparent fades get repainted with theme colours; anything coloured is left alone.
        const mapped = mapLightColors(img, ctxVar(parentEb));
        if (mapped) {
          // A faint, see-through white wash across the whole width (behind the dashboard banner) just becomes
          // a dark box in dark themes: remove it. Fades with a solid part (sticky headers) are kept.
          out.grad = wide() && maxAlpha(img) < 0.95 ? 'none' : mapped;
        } else bg = 'image';
      }
      if (bg === 'none') {
        const c = M.parseColor(cs.backgroundColor);
        if (c) {
          bg = bgClass(c);
          // Big white content areas (question workspace, page wrappers) are page background, not cards,
          // so gradients and background images show through them.
          if ((bg === 'surface' || bg === 'surface2') && R().width >= vw * 0.6 && R().height >= vh * 0.55) bg = 'page';
          // Full-width bars and full-height rails become frosted glass when a gradient/image is on.
          else if ((bg === 'surface' || bg === 'surface2')
            && ((wide() && R().height <= vh * 0.3) || (R().height >= vh * 0.85 && R().width <= vw * 0.25))) bg = 'bar';
          // Translucent white overlays spanning the width: drop them (see above).
          if (bg === 'glass' && wide()) { bg = 'none'; out.bg = 'clear'; }
          if (bg === 'tint') out.ob = rgbStr(c);
          if (BG_ATTR[bg]) out.bg = BG_ATTR[bg];
        }
        if (bg === 'none' && out.grad) bg = 'fade';
        else if (bg === 'none' && isUrl) bg = 'image';   // small url() image on a transparent box
      }
    }
    const eb = bg !== 'none' ? bg : parentEb;

    // Background pictures (avatars are round <div>s with a background image on Mathspace).
    // Size is checked later by scanMe: the element may be hidden (zero size) right now.
    if (isUrl && bg !== 'art') out.pic = '1';

    /* --- text --- */
    const isText = hasOwnText(el) || FORMISH.has(name);
    if (isText) {
      const fc = M.parseColor(cs.color);
      if (fc && fc.a > 0.1) {
        const t = fgClass(fc, eb, false);
        if (t) {
          out.fg = t;
          if (t === 'tint' || t === 'link') out.of = rgbStr(fc);
        }
      }
    }

    /* --- borders --- */
    if (NEUTRAL.has(eb) || bg === 'brand') {
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        if (!(parseFloat(cs[`border${side}Width`]) > 0) || cs[`border${side}Style`] === 'none') continue;
        const c = M.parseColor(cs[`border${side}Color`]);
        if (!c || c.a < 0.05) continue;
        const { h, s, l, chroma } = M.hsl(c);
        if (chroma < 0.12 && (l >= 0.6 || c.a < 0.5)) { out.bd = 'border'; break; }
        if (isBrand(h, s, l)) { out.bd = 'brand'; break; }
      }
    }

    /* --- shadow (white glows are fades too) & radius --- */
    const hasShadow = !!cs.boxShadow && cs.boxShadow !== 'none';
    if (hasShadow) {
      const glow = mapLightColors(cs.boxShadow, ctxVar(eb));
      if (glow) out.shf = glow;
      else if (CARDLIKE.has(bg) && !cs.boxShadow.includes('inset')) out.sh = '1';
    }
    const radRaw = cs.borderTopLeftRadius || '';
    const rad = radRaw.endsWith('%') ? 0 : parseFloat(radRaw) || 0;
    if (rad >= 2 && (CARDLIKE.has(bg) || bg === 'brand' || name === 'button')) {
      const r = R();
      const short = Math.min(r.width, r.height);
      if (short > 0 && rad < short / 2 - 1 && rad <= 28) out.rad = r.height < 44 ? 'sm' : 'lg';
    }

    /* --- gradient tint target: real cards only (no own background image, card-sized) --- */
    if (bg === 'surface' && !hasImg && R().width >= 120 && R().height >= 60) out.gr = '1';

    /* --- ::before / ::after overlays (fade masks are often pseudo-elements) --- */
    if (bg !== 'themed' && R().width >= 160) {
      for (const [pseudo, key] of [['::before', 'pb'], ['::after', 'pa']]) {
        const ps = getComputedStyle(el, pseudo);
        const content = ps.content;
        if (!content || content === 'none' || content === 'normal') continue;
        const base = ctxVar(eb);
        const tokens = [];
        const pimg = ps.backgroundImage;
        if (pimg && pimg !== 'none' && !pimg.includes('url(')) {
          const m = mapLightColors(pimg, base);
          if (m) { out[`${key}g`] = m; tokens.push('g'); }
        }
        const pc = M.parseColor(ps.backgroundColor);
        if (pc && pc.a >= 0.04) {
          const m = mapLightColors(ps.backgroundColor, base);
          if (m) { out[`${key}c`] = m; tokens.push('c'); }
        }
        if (ps.boxShadow && ps.boxShadow !== 'none') {
          const m = mapLightColors(ps.boxShadow, base);
          if (m) { out[`${key}s`] = m; tokens.push('s'); }
        }
        if (tokens.length) out[key] = tokens.join(' ');
      }
    }

    const card = (CARDLIKE.has(bg) && (rad >= 4 || hasShadow)) || safeMatches(el, CARDS);
    info.set(el, { bg, card, text: isText });
    return out;
  }

  /** How a diagram colour should be recoloured in dark themes (null = leave it). */
  function diagramTone(v, isTextShape, isStroke) {
    const c = M.parseColor(v);
    if (!c || c.a < 0.1) return null;
    const { l } = M.hsl(c);
    if (isNeutral(c)) {
      if (l < 0.45) return 'text';
      if (l < 0.72) return 'muted';
      if (isTextShape) return null;                     // white labels sit on coloured shapes: keep them
      if (isStroke) return l >= 0.965 ? 'surface' : 'border';
      return l >= 0.85 ? 'surface' : null;              // white panels/fills inside the diagram
    }
    return l < 0.35 ? 'tint' : null;                    // dark navy/brown lines: lighten, keep the hue
  }

  function classifyMedia(el, vw, vh) {
    info.set(el, { bg: 'none', card: false, text: false });
    const out = {};
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return out;
    const inQuestion = !!safeClosest(el, QUESTION);
    const inMaths = !!safeClosest(el, MATHS);
    const isSvg = el.localName === 'svg';

    if (!inQuestion && !inMaths) {
      const named = safeMatches(el, PAGE_ART) && r.width >= vw * 0.5 && r.height >= vh * 0.4;
      const big = r.width >= vw * 0.7 && r.height >= vh * 0.6 && isLayered(el);
      if (named || big) { out.art = 'el'; return out; }
    }

    const eb = effBgFrom(el.parentElement);
    const diagramSize = r.width >= 120 && r.height >= 80;

    // Raster diagrams can't be recoloured: give the ones in the question area a light backing in dark themes.
    if (!isSvg) {
      if (inQuestion && !inMaths && diagramSize) out.diagram = 'raster';
      return out;
    }
    if (inMaths) return out;

    if (diagramSize) {
      // SVG diagram (maps, graphs, shapes). Dark lines and labels get recoloured for dark themes
      // (or the whole thing gets a light backing, depending on the "diagrams" setting).
      out.diagram = 'svg';
      if (!NEUTRAL.has(eb)) return out;
      const shapes = el.querySelectorAll('path, circle, rect, ellipse, line, polyline, polygon, text, tspan');
      if (shapes.length > 800) return out;
      out.dshapes = [];
      const svgArea = r.width * r.height;
      for (const sh of shapes) {
        const scs = getComputedStyle(sh);
        const isTextShape = sh.localName === 'text' || sh.localName === 'tspan';
        let f = diagramTone(scs.fill, isTextShape, false);
        if (f === 'surface') {
          // Only big white panels get darkened; small white dots/markers on coloured shapes stay white.
          const b = sh.getBoundingClientRect();
          if (b.width * b.height < svgArea * 0.2) f = null;
        }
        const s = diagramTone(scs.stroke, isTextShape, true);
        if (f || s) out.dshapes.push([sh, f, s, f === 'tint' ? rgbStr(M.parseColor(scs.fill)) : null, s === 'tint' ? rgbStr(M.parseColor(scs.stroke)) : null]);
      }
      return out;
    }

    // Small icons: recolour dark-grey fills/strokes that would vanish on a dark surface
    // (and, in the top bar, white/grey icons follow the bar's text colour).
    if (r.width <= 64 && r.height <= 64) {
      if (!NEUTRAL.has(eb) && !TOPBAR.has(eb)) return out;
      const ok = (k) => k === 'text' || k === 'muted' || k === 'tb' || k === 'tbmuted';
      const col = M.parseColor(getComputedStyle(el).color);
      const t = col && fgClass(col, eb, true);
      if (ok(t)) out.fg = t;
      const shapes = el.querySelectorAll('path, circle, rect, ellipse, line, polyline, polygon, text');
      if (shapes.length <= 60) {
        out.shapes = [];
        const tone = (v) => {
          const c = M.parseColor(v);
          if (!c || c.a < 0.1) return null;
          const k = fgClass(c, eb, true);
          return ok(k) ? k : null;
        };
        for (const sh of shapes) {
          const scs = getComputedStyle(sh);
          const f = tone(scs.fill);
          const s = tone(scs.stroke);
          if (f || s) out.shapes.push([sh, f, s]);
        }
      }
    }
    return out;
  }

  /* ======================================================================
   * 4. Read / write in batches (all reads first, then all writes: one style recalc per batch)
   * ==================================================================== */
  function put(el, name, v) {
    if (v === undefined || v === null) { if (el.hasAttribute(name)) el.removeAttribute(name); }
    else if (el.getAttribute(name) !== v) el.setAttribute(name, v);
  }

  function clearProps(el, props) {
    const st = el.style;
    if (!st) return;
    for (const p of props) if (st.getPropertyValue(p)) st.removeProperty(p);
  }

  function strip(el) {
    for (const a of TAGS) if (el.hasAttribute(a)) el.removeAttribute(a);
    clearProps(el, PROPS);
    if (el.localName === 'svg') {
      for (const sh of el.querySelectorAll('[data-msmod-icf], [data-msmod-ics], [data-msmod-df], [data-msmod-ds]')) {
        for (const a of SHAPE_TAGS) sh.removeAttribute(a);
        clearProps(sh, SHAPE_PROPS);
      }
    }
  }

  function write(el, out) {
    put(el, 'data-msmod-bg', out.bg);
    put(el, 'data-msmod-fg', out.fg);
    put(el, 'data-msmod-bd', out.bd);
    put(el, 'data-msmod-sh', out.sh);
    put(el, 'data-msmod-rad', out.rad);
    put(el, 'data-msmod-art', out.art);
    put(el, 'data-msmod-diagram', out.diagram);
    put(el, 'data-msmod-gr', out.gr);
    put(el, 'data-msmod-topbar', out.topbar);
    put(el, 'data-msmod-pic', out.pic);
    put(el, 'data-msmod-grad', out.grad ? '' : null);
    put(el, 'data-msmod-shf', out.shf ? '' : null);
    put(el, 'data-msmod-pb', out.pb);
    put(el, 'data-msmod-pa', out.pa);
    const props = {
      '--msm-ob': out.ob, '--msm-of': out.of, '--msm-og': out.grad, '--msm-osh': out.shf,
      '--msm-pbg': out.pbg, '--msm-pbc': out.pbc, '--msm-pbs': out.pbs,
      '--msm-pag': out.pag, '--msm-pac': out.pac, '--msm-pas': out.pas, '--msm-oart': out.oart,
    };
    for (const [k, v] of Object.entries(props)) if (v) el.style.setProperty(k, v);
    if (out.shapes) for (const [sh, f, s] of out.shapes) { put(sh, 'data-msmod-icf', f); put(sh, 'data-msmod-ics', s); }
    if (out.dshapes) {
      for (const [sh, f, s, of, os] of out.dshapes) {
        put(sh, 'data-msmod-df', f);
        put(sh, 'data-msmod-ds', s);
        if (of) sh.style.setProperty('--msm-odf', of);
        if (os) sh.style.setProperty('--msm-ods', os);
      }
    }
  }

  /* ---------------- Contrast guard ----------------
   * After the theme is applied, every text element is checked against the colour actually
   * behind it (walking up the DOM and blending translucent layers). Anything under 4.5:1
   * (3:1 for large text) gets its own colour pushed lighter/darker until it passes, keeping its hue.
   * Text over images or unknown gradients is skipped: we can't know what's under it.
   */
  function pageColor() {
    if (settings.background.siteArt !== 'remove') return null;   // Mathspace's picture shows: unknown colour
    return M.parseColor(theme.pageApprox) || M.parseColor(theme.bg);
  }

  function over(top, under) {
    if (top.a >= 0.98 || !under) return top.a >= 0.98 ? { ...top, a: 1 } : null;
    const a = top.a;
    return { r: top.r * a + under.r * (1 - a), g: top.g * a + under.g * (1 - a), b: top.b * a + under.b * (1 - a), a: 1 };
  }

  function ownLayer(m, under) {
    const name = m.localName;
    if (m.getAttribute('data-msmod-topbar') === '1' && theme.tb) return M.parseColor(theme.tb.solid);
    const tag = m.getAttribute('data-msmod-bg');
    if (name === 'html' || name === 'body' || tag === 'page' || (m.getAttribute('data-msmod-art') === 'bg' && settings.background.siteArt === 'remove')) return pageColor();
    const cs = getComputedStyle(m);
    const img = cs.backgroundImage;
    // Our own repainted fades and card tints are close to their base colour; any other image is unknown.
    if (img && img !== 'none' && !tag && !m.hasAttribute('data-msmod-grad')) return null;
    const c = M.parseColor(cs.backgroundColor);
    if (!c || c.a < 0.02) return under;
    return over(c, under);
  }

  /** Composite background colour seen at element `n`, or null if an image is in the way. */
  function bgAt(n, cache) {
    const chain = [];
    let base;
    for (let m = n; ; m = m.parentElement) {
      if (!m || m.nodeType !== 1) { base = pageColor(); break; }
      if (cache.has(m)) { base = cache.get(m); break; }
      chain.push(m);
    }
    for (let i = chain.length - 1; i >= 0; i--) {
      base = ownLayer(chain[i], base);
      cache.set(chain[i], base);
    }
    return cache.get(n) === undefined ? base : cache.get(n);
  }

  function contrastPass(els) {
    if (!settings.contrastGuard || !theme) return;
    const cache = new Map();
    const fixes = [];
    for (const el of els) {
      if (!el.isConnected) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const fc = M.parseColor(cs.color);
      if (!fc || fc.a < 0.15) continue;
      const bg = bgAt(el, cache);
      if (!bg) continue;
      const fg = fc.a < 1 ? over(fc, bg) : fc;
      const size = parseFloat(cs.fontSize) || 16;
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const min = size >= 24 || (size >= 18.5 && weight >= 700) ? 3 : 4.5;
      if (M.contrast(fg, bg) >= min) continue;
      fixes.push([el, M.ensureContrast(M.toHex(fg), [M.toHex(bg)], min + 0.5)]);
    }
    for (const [el, hex] of fixes) {
      el.style.setProperty('--msm-fixc', hex);
      el.setAttribute('data-msmod-fix', '');
    }
  }

  function processBatch(batch) {
    const els = [];
    for (const [el, rescan] of batch) {
      if (!el.isConnected) continue;
      if (!rescan && info.has(el)) continue;
      // Freeze transitions while we read the original colours and swap in theme colours;
      // otherwise sites with `transition: background-color` animate from white to dark every time.
      el.setAttribute('data-msmod-nt', '');
      if (rescan) { strip(el); info.delete(el); }
      els.push(el);
    }
    if (!els.length) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const results = els.map((el) => {
      try { return classify(el, vw, vh); } catch (_) { return {}; }
    });
    for (let i = 0; i < els.length; i++) write(els[i], results[i]);
    // Second read (one more style recalc): check the final text colours.
    try { contrastPass(els.filter((el) => { const i = info.get(el); return i && i.text; })); } catch (_) { /* never break theming */ }
    // Let the final colours settle with transitions still frozen, then unfreeze.
    for (const el of els) void getComputedStyle(el).backgroundColor;
    for (const el of els) el.removeAttribute('data-msmod-nt');
  }

  /** Theme changed: re-check every text element's contrast (fixes depend on the theme's colours). */
  let repassTimer = 0;
  function scheduleContrastRepass() {
    clearTimeout(repassTimer);
    repassTimer = setTimeout(() => {
      if (!running) return;
      const all = [];
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      for (let n = tw.currentNode; n; n = tw.nextNode()) { const i = info.get(n); if (i && i.text) all.push(n); }
      let idx = 0;
      const step = () => {
        if (!running) return;
        const chunk = all.slice(idx, idx + 400);
        idx += 400;
        for (const el of chunk) { if (el.hasAttribute('data-msmod-fix')) el.removeAttribute('data-msmod-fix'); clearProps(el, ['--msm-fixc']); }
        try { contrastPass(chunk); } catch (_) { /* ignore */ }
        if (idx < all.length) setTimeout(step, 0);
      };
      step();
    }, 120);
  }

  /* ======================================================================
   * 5. Queue + MutationObserver
   * ==================================================================== */
  const queue = new Map();         // element -> needs rescan (strip + re-read)
  const rescanLog = new WeakMap();
  let frameQueued = false;

  function enqueue(el, rescan) {
    if (queue.has(el)) { if (rescan) queue.set(el, true); }
    else queue.set(el, !!rescan);
  }

  function collect(start, rescan, cap = Infinity) {
    if (!start || start.nodeType !== 1) return;
    if (start instanceof SVGElement && start.localName !== 'svg') {
      const owner = start.ownerSVGElement;
      if (owner) enqueue(owner, true);
      return;
    }
    const stack = [start];
    let count = 0;
    while (stack.length && count < cap) {
      const el = stack.pop();
      const name = el.localName;
      if (SKIP.has(name) || el.id === DEBUG_HOST_ID || el.id === CONFETTI_ID) continue;
      if (!rescan && info.has(el)) continue;
      enqueue(el, rescan);
      count++;
      if (name === 'svg') {
        // HTML labels inside SVG diagrams (KaTeX/MathJax in <foreignObject>) are normal text.
        for (const fo of el.querySelectorAll('foreignObject')) for (let c = fo.lastElementChild; c; c = c.previousElementSibling) stack.push(c);
        continue;
      }
      if (MEDIA.has(name)) continue;
      for (let c = el.lastElementChild; c; c = c.previousElementSibling) stack.push(c);
    }
  }

  /** Rescans of one element are rate-limited, so hover-driven class flicker can't flood the queue. */
  function rescanBudget(el) {
    const now = performance.now();
    const log = rescanLog.get(el);
    if (!log || now - log.t > 2000) { rescanLog.set(el, { t: now, n: 1 }); return RESCAN_CAP; }
    log.n++;
    return log.n > 6 ? 1 : RESCAN_CAP;
  }

  function flush(budgetMs) {
    const start = performance.now();
    while (queue.size) {
      const batch = [];
      for (const entry of queue) {
        batch.push(entry);
        queue.delete(entry[0]);
        if (batch.length >= BATCH) break;
      }
      processBatch(batch);
      if (performance.now() - start > budgetMs) break;
    }
    if (queue.size) flushSoon();
    else scheduleHideScan();       // card detection needs the colour pass to be complete
  }

  /** Next frame, with a timer fallback because rAF is paused in background tabs. */
  function flushSoon() {
    if (frameQueued) return;
    frameQueued = true;
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      frameQueued = false;
      if (running) flush(8);
    };
    requestAnimationFrame(run);
    setTimeout(run, 100);
  }

  /* ---------- Celebration: confetti when Mathspace shows "Correct!" ----------
   * Only watches text that appears on the page; it never reads or changes the answer, and the
   * confetti layer can't be clicked. Skipped when the computer asks for reduced motion.
   */
  const CONFETTI_ID = 'msmod-confetti';
  const CORRECT_RE = /^\s*(correct|that'?s correct|correct answer)\s*[!.]*\s*$/i;
  const startedAt = performance.now();
  let lastConfetti = 0;

  function maybeCelebrate(text, el) {
    if (!settings.enabled || !settings.celebrate || !text || text.length > 40 || !CORRECT_RE.test(text)) return;
    const now = performance.now();
    if (now - startedAt < 3000 || now - lastConfetti < 2500) return;   // not for answers already on screen at load
    const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    if (r && (!r.width || !r.height)) return;                           // hidden text doesn't count
    lastConfetti = now;
    confetti(r);
  }

  /** A newly added element (small ones only) might contain "Correct!". */
  function checkForCorrect(el) {
    if (!settings.celebrate || (el.textContent || '').length > 200) return;
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) if (CORRECT_RE.test(n.data)) { maybeCelebrate(n.data, n.parentElement); return; }
  }

  function confetti(rect) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.getElementById(CONFETTI_ID)?.remove();
    const c = document.createElement('canvas');
    c.id = CONFETTI_ID;
    c.setAttribute('aria-hidden', 'true');
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = h * dpr;
    root.appendChild(c);
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    const ox = rect ? rect.left + rect.width / 2 : w / 2;
    const oy = rect ? rect.top + rect.height / 2 : h / 3;
    const colors = [(theme && theme.accent) || '#7c6cff', '#ffd166', '#06d6a0', '#ef476f', '#4cc9f0', '#ffffff'];
    const parts = Array.from({ length: 90 }, (_, i) => {
      const a = Math.random() * Math.PI * 2;
      const v = 3 + Math.random() * 8;
      return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[i % colors.length] };
    });
    const start = performance.now();
    const DURATION = 1700;
    const frame = (t) => {
      const k = (t - start) / DURATION;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      for (const p of parts) {
        p.vy += 0.28;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (k < 1 && c.isConnected) requestAnimationFrame(frame);
      else c.remove();
    };
    requestAnimationFrame(frame);
  }

  function onMutations(records) {
    if (!running) return;
    for (const r of records) {
      if (r.type === 'childList') {
        for (const n of r.addedNodes) {
          if (n.nodeType === 1) { collect(n, false); checkForCorrect(n); }
          else if (n.nodeType === 3 && r.target.nodeType === 1 && /\S/.test(n.data)) {
            collect(r.target, true, 1);
            maybeCelebrate(n.data, r.target);
          }
        }
      } else if (r.type === 'characterData') {
        maybeCelebrate(r.target.data, r.target.parentElement);
      } else if (r.type === 'attributes') {
        const el = r.target;
        if (el === root || el === document.body) continue;
        collect(el, true, rescanBudget(el));
      }
    }
    if (styleEl && !styleEl.isConnected) root.appendChild(styleEl);
    // Synchronous within budget: MutationObserver callbacks run before paint, so new content never flashes white.
    if (queue.size) flush(12);
    scheduleHideScan();
    if (IS_TOP) Debug.scheduleRefresh();
  }

  const mo = new MutationObserver(onMutations);

  function startEngine() {
    if (running) return;
    running = true;
    mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], characterData: true });
    collect(root, everRan);        // after a disable/enable cycle, re-read everything
    everRan = true;
    flush(24);
  }

  function stopEngine() {
    if (!running) return;
    running = false;
    mo.disconnect();
    queue.clear();
  }

  let fullTimer = 0;
  function fullRescanSoon(delay = 300) {
    clearTimeout(fullTimer);
    fullTimer = setTimeout(() => {
      if (!running) return;
      collect(root, true);
      flush(16);
    }, delay);
  }

  // Late-loading stylesheets/images change what the "original" colours and sizes are.
  document.addEventListener('load', (e) => {
    if (!running) return;
    const t = e.target;
    if (!t || t.nodeType !== 1) return;
    if (t.localName === 'img') { enqueue(t, true); flushSoon(); }
    else if (t.localName === 'link') fullRescanSoon();
  }, true);
  window.addEventListener('load', () => fullRescanSoon(), { once: true });
  // Bars that fade in (transparent -> white) were read before their final colour: re-read untagged ones.
  const onSettled = (e) => {
    const t = e.target;
    if (!running || !t || t.nodeType !== 1 || t.hasAttribute('data-msmod-bg') || t.id === DEBUG_HOST_ID) return;
    collect(t, true, rescanBudget(t) > 1 ? 50 : 1);
    flushSoon();
  };
  document.addEventListener('transitionend', onSettled, true);
  document.addEventListener('animationend', onSettled, true);
  window.addEventListener('resize', () => fullRescanSoon(600));
  document.addEventListener('DOMContentLoaded', () => {
    // Move our stylesheet after everything in <head>, so it wins ties with late-injected site CSS.
    if (styleEl) root.appendChild(styleEl);
  }, { once: true });

  /* ======================================================================
   * 6. Declutter (hide cards the user switched off)
   * ==================================================================== */
  let hideTimer = 0;
  let hideCounts = {};

  function scheduleHideScan() {
    if (hideTimer) return;
    hideTimer = setTimeout(() => {
      hideTimer = 0;
      try { scanHideables(); } catch (_) { /* ignore */ }
      try { scanMe(); } catch (_) { /* ignore */ }
    }, 450);
  }

  /* ======================================================================
   * 6b. "Your character": show the user's own character instead of their Mathspace avatar
   *     (top-right avatar, the leaderboard "You" row, and anywhere the same picture appears).
   * ==================================================================== */
  let meKey = '';
  const meOrig = new WeakMap();    // element -> its original picture URL (before we swapped it)
  const AVATAR_EXCLUDE = validate(S.avatarExclude, 'avatarExclude').join(', ');
  const SHOP_LIST = validate(S.shopAvatarList, 'shopAvatarList').join(', ');

  function isRoundish(el, r) {
    for (let n = el, d = 0; n && n.nodeType === 1 && d < 4; n = n.parentElement, d++) {
      const rr = n.getBoundingClientRect();
      if (Math.abs(rr.width - r.width) > 14) break;
      const rad = getComputedStyle(n).borderTopLeftRadius || '';
      if (rad.endsWith('%') ? parseFloat(rad) >= 40 : parseFloat(rad) >= rr.width * 0.4) return true;
    }
    return false;
  }

  /** A round, roughly square picture (img, background-picture div, or colourful inline svg) between min and max px. */
  function avatarish(el, min, max) {
    if (el.localName === 'svg' && el.parentElement && el.parentElement.closest('svg')) return null;
    const r = el.getBoundingClientRect();
    if (r.width < min || r.width > max || Math.abs(r.width - r.height) > 6) return null;
    if (el.localName === 'svg') {
      const fills = new Set();
      for (const sh of el.querySelectorAll('path, circle, rect, ellipse, polygon')) {
        const f = getComputedStyle(sh).fill;
        if (f && f !== 'none') fills.add(f);
        if (fills.size >= 3) break;
      }
      if (fills.size < 3) return null;
    }
    return isRoundish(el, r) ? r : null;
  }

  /** Picture URL of an <img> (src) or of a div's CSS background (url(...)). */
  function picUrl(el) {
    if (el.localName === 'img') return el.currentSrc || el.src || '';
    // Computed styles always serialise as url("...") (with \" escapes inside), so read up to the closing ").
    const m = /url\("((?:[^"\\]|\\.)*)"\)/.exec(getComputedStyle(el).backgroundImage || '');
    return m ? m[1].replace(/\\(.)/g, '$1') : '';
  }
  // <img> sources aren't changed by our CSS, so always read them fresh (Mathspace may swap the src
  // when you equip a new avatar). Swapped <div>s show OUR picture, so use what they had before.
  const origUrl = (el) => (el.localName !== 'img' && meOrig.has(el) ? meOrig.get(el) : picUrl(el));
  /**
   * Compare avatar pictures by file path only: Mathspace serves the same avatar from different hosts
   * (a CDN for the top bar, the main site for the shop), checked on the live site.
   */
  function picKey(u) {
    if (!u) return '';
    if (u.startsWith('data:')) return u;
    try { return new URL(u, location.href).pathname; } catch (_) { return u; }
  }
  const isShopItem = (el) => !!(AVATAR_EXCLUDE && safeClosest(el, AVATAR_EXCLUDE));

  /** Change saved settings from the page: only used by our own shop tiles and the auto switch-off. */
  async function updateSettings(mutate) {
    try {
      const data = await chrome.storage.sync.get(M.STORAGE_KEY);
      const s = M.mergeSettings(data[M.STORAGE_KEY]);
      mutate(s);
      const copy = { ...s };
      delete copy.character;
      await chrome.storage.sync.set({ [M.STORAGE_KEY]: copy });
    } catch (_) { /* extension reloaded or storage unavailable: ignore */ }
  }

  function scanMe() {
    const found = new Set();
    const showing = showingCharacter();
    const on = !!(settings.enabled && document.body);
    if (on) {
      const vw = window.innerWidth;
      // 1. The right-most round picture in the top bar is your (real) Mathspace avatar.
      let best = null;
      let bestRight = -1;
      for (const el of document.querySelectorAll('[data-msmod-topbar] img, [data-msmod-topbar] svg, [data-msmod-topbar] [data-msmod-pic]')) {
        const r = avatarish(el, 28, 80);
        if (r && r.right >= vw * 0.75 && r.right > bestRight) { best = el; bestRight = r.right; }
      }
      if (best) {
        const real = picKey(origUrl(best));
        if (real) {
          // You equipped a different Mathspace avatar: stop showing your own character so you see it.
          // (Pick your character again any time from the shop or the popup.)
          if (showing && lastRealAvatar && real !== lastRealAvatar) updateSettings((s) => { s.activeCharacter = null; });
          if (real !== lastRealAvatar) {
            lastRealAvatar = real;
            try { chrome.storage.local.set({ [M.REAL_AVATAR_KEY]: real }); } catch (_) { /* ignore */ }
          }
          meKey = real;
        }
        if (showing) found.add(best);
      }
      if (showing) {
        // 2. The same picture anywhere else: leaderboard row, the shop window's coin pill ...
        //    (as <img> or as a round div with a background picture), but never the shop's items.
        if (meKey) {
          for (const el of document.querySelectorAll('img, [data-msmod-pic]')) {
            if (found.has(el) || isShopItem(el) || picKey(origUrl(el)) !== meKey) continue;
            const r = el.getBoundingClientRect();
            if (r.width <= 160 && r.height <= 160) found.add(el);   // avatar-sized only (0 = hidden for now: fine)
          }
        }
        // 3. Backup: the leaderboard row that says "You".
        const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        let budget = 30000;
        while ((n = tw.nextNode()) && budget-- > 0) {
          if (n.data.trim().toLowerCase() !== 'you' || !n.parentElement) continue;
          for (let row = n.parentElement, d = 0; row && d < 5; row = row.parentElement, d++) {
            if (row.getBoundingClientRect().width > vw * 0.6) break;
            const pic = [...row.querySelectorAll('img, svg, [data-msmod-pic]')].find((el) => !isShopItem(el) && avatarish(el, 18, 80));
            if (pic) { found.add(pic); break; }
          }
        }
      }
    }
    for (const el of document.querySelectorAll('[data-msmod-me]')) {
      if (found.has(el)) continue;
      el.removeAttribute('data-msmod-me');
      meOrig.delete(el);
    }
    for (const el of found) {
      if (el.hasAttribute('data-msmod-me')) continue;
      if (!meOrig.has(el)) meOrig.set(el, picUrl(el));
      el.setAttribute('data-msmod-me', '');
    }
    ensureMyTiles(on);
  }

  /** Small string hash, to notice when a tile's picture changed. */
  function hash(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i += 7) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return `${h.toString(36)}${str.length}`;
  }

  /**
   * A tile for one of your characters, at the top of the shop's avatar list. It's a copy of a
   * Mathspace tile (so it looks native) with your picture and name. Clicking it switches that
   * character on (or off again). It only changes MathspaceMod's own setting: nothing on
   * Mathspace is equipped, bought or sent anywhere.
   */
  function buildMyTile(source, c, state, picture) {
    const tile = source.cloneNode(true);
    tile.setAttribute('data-msmod-mytile', c.id);
    tile.setAttribute('aria-selected', String(state === 'on'));
    tile.setAttribute('aria-label', `${c.name}: your MathspaceMod character`);
    tile.removeAttribute('aria-disabled');
    tile.title = state === 'on'
      ? `${c.name} is showing (only on your screen). Click to go back to your Mathspace avatar.`
      : `Click to show ${c.name} instead of your Mathspace avatar (only on your screen).`;
    const picEl = tile.querySelector('img') || tile.querySelector('[data-msmod-pic]');   // find it before markings are cleared
    // Start the copy clean: no ids, and none of our own markings (colour tags, "Equipped" marker ...).
    // Otherwise the colour pass would read the copy's already-themed colours and get them wrong.
    for (const el of [tile, ...tile.querySelectorAll('*')]) {
      el.removeAttribute('id');
      el.removeAttribute('tabindex');
      for (const a of [...el.attributes]) if (a.name.startsWith('data-msmod-') && a.name !== 'data-msmod-mytile') el.removeAttribute(a.name);
      clearProps(el, PROPS);
    }
    const pic = picEl;
    if (!pic) return null;
    pic.setAttribute('data-msmod-mypic', '');
    if (pic.localName === 'img') {
      pic.removeAttribute('srcset');
      pic.removeAttribute('sizes');
      pic.setAttribute('src', picture);
    } else pic.style.setProperty('background-image', `url("${picture}")`, 'important');

    for (const b of tile.querySelectorAll('button, a, [role="button"]')) {
      const label = document.createElement('span');
      label.className = b.className;
      label.textContent = state === 'on' ? 'Active' : 'Use';
      label.setAttribute('data-msmod-mytag', '');
      b.replaceWith(label);
    }
    const texts = [];
    const tw = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) if (/\S/.test(n.data)) texts.push(n);
    let named = false;
    for (const t of texts) {
      const v = t.data.trim();
      if (/^(active|use)$/i.test(v)) {
        if (t.parentElement) t.parentElement.setAttribute('data-msmod-mytag', '');
      } else if (/^[\d,.\s]+$/.test(v)) t.data = '';          // a price
      else if (!named && /\p{L}/u.test(v)) { t.data = c.name; named = true; }
    }
    // If the copied tile had no button (it was the "Active" one) but this one is off, add a "Use" label.
    if (state === 'off' && !tile.querySelector('[data-msmod-mytag]')) {
      const label = document.createElement('span');
      label.textContent = 'Use';
      label.setAttribute('data-msmod-mytag', '');
      (tile.firstElementChild || tile).append(label);
    }

    const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };
    for (const type of ['dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'keydown']) tile.addEventListener(type, swallow);
    tile.addEventListener('click', (e) => {
      swallow(e);
      updateSettings((s) => { s.activeCharacter = s.activeCharacter === c.id ? null : c.id; });
    });
    return tile;
  }

  /**
   * The element whose own text is exactly "Active" in a shop tile (= the avatar equipped on Mathspace),
   * or null. Matches whole text nodes: a tile's combined text can run together ("ChameleonActive").
   */
  function activeLabel(li) {
    const tw = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) if (/^\s*active\s*$/i.test(n.data) && n.parentElement) return n.parentElement;
    return null;
  }

  // While your character shows, Mathspace's own equipped tile offers "Use": clicking it switches your
  // character off so that Mathspace avatar shows again (only MathspaceMod's setting changes).
  document.addEventListener('click', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('[data-msmod-realactive]') : null;
    if (!el || !root.hasAttribute('data-msmod-char')) return;
    e.preventDefault();
    e.stopPropagation();
    updateSettings((s) => { s.activeCharacter = null; });
  }, true);

  function markRealActive(lists) {
    for (const list of lists) {
      const real = [...list.children].find((li) => !li.hasAttribute('data-msmod-mytile') && activeLabel(li));
      if (!real) continue;
      activeLabel(real).setAttribute('data-msmod-realactive', '');
      if (real.firstElementChild) real.firstElementChild.setAttribute('data-msmod-realtile', '');
    }
  }

  function ensureMyTiles(on) {
    let lists = [];
    try { lists = SHOP_LIST ? [...document.querySelectorAll(SHOP_LIST)] : []; } catch (_) { /* ignore */ }
    const chars = on ? settings.characters : [];
    const wanted = new Set(chars.map((c) => c.id));
    // Only one tile should say "Active": while your character shows, Mathspace's own active tile reads "Equipped".
    for (const el of document.querySelectorAll('[data-msmod-realactive], [data-msmod-realtile]')) {
      el.removeAttribute('data-msmod-realactive');
      el.removeAttribute('data-msmod-realtile');
    }
    if (on && showingCharacter()) markRealActive(lists);
    for (const old of document.querySelectorAll('[data-msmod-mytile]')) {
      if (!wanted.has(old.getAttribute('data-msmod-mytile')) || !lists.includes(old.parentElement)) old.remove();
    }
    if (!chars.length) return;
    for (const list of lists) {
      const items = [...list.children].filter((c) => !c.hasAttribute('data-msmod-mytile'));
      if (!items.length) continue;
      const activeSource = items.find((li) => activeLabel(li)) || items[0];
      const plainSource = items.find((li) => li !== activeSource && li.querySelector('button')) || items.find((li) => li !== activeSource) || activeSource;
      chars.forEach((c, i) => {
        const state = c.id === settings.activeCharacter ? 'on' : 'off';
        const picture = pictureFor(c);
        const sig = `${state}|${c.name}|${hash(picture)}`;
        let tile = [...list.children].find((t) => t.getAttribute('data-msmod-mytile') === c.id);
        if (tile && tile.getAttribute('data-msmod-mysig') !== sig) { tile.remove(); tile = null; }
        if (!tile) {
          tile = buildMyTile(state === 'on' ? activeSource : plainSource, c, state, picture);
          if (!tile) return;
          tile.setAttribute('data-msmod-mysig', sig);
        }
        const target = list.children[i];
        if (target !== tile) list.insertBefore(tile, target || null);
      });
    }
  }

  function climbToCard(start, id) {
    const vw = window.innerWidth;
    for (let n = start, d = 0; n && n !== document.body && d < 14; n = n.parentElement, d++) {
      const prev = n.getAttribute('data-msmod-hidden');
      if (prev && prev.split(' ').includes(id)) return n;   // already hidden (so it has no size now)
      if (NO_CLIMB && safeMatches(n, NO_CLIMB)) return null;
      const i = info.get(n);
      if (i && i.card) {
        const r = n.getBoundingClientRect();
        if (r.width > vw * 0.85) return null;               // never hide a full-width column or page
        if (r.height >= 16) return n;
      }
    }
    return null;
  }

  function scanHideables() {
    const active = hideables.filter((h) => settings.hide[h.id] || (IS_TOP && settings.debug));
    const found = new Map();
    const add = (el, id) => { if (!found.has(el)) found.set(el, new Set()); found.get(el).add(id); };
    hideCounts = {};
    if (settings.enabled && active.length && document.body) {
      for (const h of active) {
        for (const sel of h.valid) { try { for (const el of document.querySelectorAll(sel)) add(el, h.id); } catch (_) { /* skip */ } }
      }
      const byText = active.filter((h) => h.titlesLc.length || h.prefixesLc.length);
      if (byText.length) {
        const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        let budget = 30000;
        while ((n = tw.nextNode()) && budget-- > 0) {
          // Ignore leading emoji/symbols ("🏆 Leaderboard") and surrounding whitespace.
          const txt = n.data.replace(/^[^\p{L}\p{N}]+/u, '').trim();
          if (!txt || txt.length > 80) continue;
          const low = txt.toLowerCase();
          for (const h of byText) {
            if (h.titlesLc.includes(low) || h.prefixesLc.some((p) => low.startsWith(p))) {
              const card = n.parentElement && climbToCard(n.parentElement, h.id);
              if (card) add(card, h.id);
            }
          }
        }
      }
    }
    for (const el of document.querySelectorAll('[data-msmod-hidden]')) if (!found.has(el)) el.removeAttribute('data-msmod-hidden');
    for (const [el, ids] of found) {
      const v = [...ids].join(' ');
      if (el.getAttribute('data-msmod-hidden') !== v) el.setAttribute('data-msmod-hidden', v);
      for (const id of ids) hideCounts[id] = (hideCounts[id] || 0) + 1;
    }
  }

  /* ======================================================================
   * 7. Debug panel (top frame only)
   * ==================================================================== */
  const Debug = (() => {
    let on = false;
    let host = null;
    let shadow = null;
    let timer = 0;
    let inspecting = false;
    let hovered = null;
    let picked = null;
    let collapsed = false;
    let lastStats = null;
    const show = new Set(Object.keys(groups));
    let showTags = false;
    const openGroups = new Set();

    const h = (tag, props, ...kids) => {
      const el = document.createElement(tag);
      if (props) for (const [k, v] of Object.entries(props)) {
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v === true ? '' : v);
      }
      for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
      return el;
    };

    function updateShowAttr() {
      const list = [...show];
      if (showTags) list.push('__tags');
      setAttr(root, 'data-msmod-dbg-show', list.join(' ') || null);
    }

    function set(v) {
      if (v === on) { if (on) scheduleRefresh(); return; }
      on = v;
      if (on) mount(); else unmount();
    }

    function mount() {
      root.setAttribute('data-msmod-debug', '');
      updateShowAttr();
      host = document.createElement('div');
      host.id = DEBUG_HOST_ID;
      host.style.cssText = 'all: initial; position: fixed; left: 12px; bottom: 12px; z-index: 2147483647;';
      shadow = host.attachShadow({ mode: 'open' });
      host.addEventListener('mouseenter', () => { overPanel = true; });
      host.addEventListener('mouseleave', () => {
        overPanel = false;
        if (renderPending && lastStats) { renderPending = false; render(lastStats); }
      });
      root.appendChild(host);
      refresh();
    }

    function unmount() {
      stopInspect();
      root.removeAttribute('data-msmod-debug');
      root.removeAttribute('data-msmod-dbg-show');
      if (host) host.remove();
      host = shadow = null;
      for (const el of document.querySelectorAll('[data-msmod-dbg], [data-msmod-inspect], [data-msmod-flash]')) {
        el.removeAttribute('data-msmod-dbg');
        el.removeAttribute('data-msmod-inspect');
        el.removeAttribute('data-msmod-flash');
      }
    }

    function scheduleRefresh() {
      if (!on || timer) return;
      timer = setTimeout(() => { timer = 0; refresh(); }, 700);
    }

    function collectStats() {
      const perGroup = {};
      const marks = new Map();
      for (const [k, g] of Object.entries(groups)) {
        const rows = [];
        const all = new Set();
        for (const sel of g.valid) {
          let list = [];
          try { list = document.querySelectorAll(sel); } catch (_) { /* validated already */ }
          rows.push([sel, list.length]);
          for (const el of list) all.add(el);
        }
        perGroup[k] = { rows, total: all.size };
        for (const el of all) {
          if (!marks.has(el)) marks.set(el, []);
          marks.get(el).push(k);
        }
      }
      for (const el of document.querySelectorAll('[data-msmod-dbg]')) if (!marks.has(el)) el.removeAttribute('data-msmod-dbg');
      for (const [el, ks] of marks) {
        const v = ks.join(' ');
        if (el.getAttribute('data-msmod-dbg') !== v) el.setAttribute('data-msmod-dbg', v);
      }
      const count = (sel) => document.querySelectorAll(sel).length;
      const tags = {
        'bg surface': count('[data-msmod-bg="surface"]'),
        'bg surface2': count('[data-msmod-bg="surface2"]'),
        'bg glass': count('[data-msmod-bg="glass"]'),
        'bg tint': count('[data-msmod-bg="tint"]'),
        'bg page': count('[data-msmod-bg="page"]'),
        'bg brand': count('[data-msmod-bg="brand"]'),
        'text': count('[data-msmod-fg="text"]'),
        'muted': count('[data-msmod-fg="muted"]'),
        'link': count('[data-msmod-fg="link"]'),
        'tinted text': count('[data-msmod-fg="tint"]'),
        'on-accent': count('[data-msmod-fg="onaccent"]'),
        'borders': count('[data-msmod-bd]'),
        'shadows': count('[data-msmod-sh]'),
        'radius': count('[data-msmod-rad]'),
        'bg art': count('[data-msmod-art]'),
        'diagrams': count('[data-msmod-diagram]'),
        'diagram parts': count('[data-msmod-df], [data-msmod-ds]'),
        'icon parts': count('[data-msmod-icf], [data-msmod-ics]'),
        'fades': count('[data-msmod-grad], [data-msmod-shf], [data-msmod-pb], [data-msmod-pa]'),
        'contrast fixes': count('[data-msmod-fix]'),
        'top bar': count('[data-msmod-topbar="1"]'),
        'bars/rails': count('[data-msmod-bg="bar"]'),
        'cleared washes': count('[data-msmod-bg="clear"], [data-msmod-grad][style*="--msm-og: none"]'),
        'character': count('[data-msmod-me]'),
      };
      let rules = 0;
      let sheetOk = false;
      try { rules = styleEl && styleEl.sheet ? styleEl.sheet.cssRules.length : 0; sheetOk = rules > 0; } catch (_) { /* ignore */ }
      return { perGroup, tags, rules, sheetOk };
    }

    function refresh() {
      if (!on || !shadow) return;
      const stats = collectStats();
      lastStats = stats;
      // Don't rebuild the panel under the user's cursor (it would eat clicks); render when they leave.
      if (overPanel) { renderPending = true; return; }
      render(stats);
    }
    let overPanel = false;
    let renderPending = false;

    function setFlash(k, value) {
      const sel = groups[k] && groups[k].union;
      if (!sel) return;
      try { for (const el of document.querySelectorAll(sel)) setAttr(el, 'data-msmod-flash', value ? '' : null); } catch (_) { /* skip */ }
    }

    function render(stats) {
      const body = shadow.querySelector('.body');
      const scroll = body ? body.scrollTop : 0;
      shadow.textContent = '';
      shadow.append(h('style', { text: PANEL_CSS }));

      const head = h('div', { class: 'head' },
        h('strong', { text: 'MathspaceMod debug' }),
        h('span', { class: 'sp' }),
        h('button', { class: inspecting ? 'on' : '', title: 'Pick an element on the page (Esc to cancel)', onclick: () => (inspecting ? stopInspect() : startInspect()) }, inspecting ? 'Picking…' : 'Inspect'),
        h('button', { title: 'Re-read every element', onclick: () => { fullRescanSoon(0); setTimeout(refresh, 250); } }, 'Rescan'),
        h('button', { title: 'Copy selector report (structure only, no page text)', onclick: (e) => copy(buildReport(), e.currentTarget) }, 'Copy report'),
        h('button', { title: collapsed ? 'Expand' : 'Collapse', onclick: () => { collapsed = !collapsed; render(lastStats); } }, collapsed ? '▴' : '▾'),
        h('button', { title: 'Turn debug off', onclick: turnOff }, '✕'),
      );
      const panel = h('div', { class: 'panel' }, head);
      shadow.append(panel);
      if (collapsed) return;

      const b = h('div', { class: 'body' });
      b.append(h('div', { class: stats.sheetOk ? 'ok' : 'bad' },
        stats.sheetOk ? `Stylesheet active: ${stats.rules} rules · theme "${settings.themeId}" · ${settings.enabled ? 'on' : 'OFF'}`
          : 'Stylesheet NOT applied. The page may block injected styles (CSP). See README → Troubleshooting.'));

      if (invalidSelectors.length) {
        b.append(h('div', { class: 'bad' }, `Invalid selectors (skipped): ${invalidSelectors.length}`));
        b.append(h('ul', { class: 'invalid' }, invalidSelectors.map((s) => h('li', { text: s }))));
      }

      // Heuristic tags
      const tagBox = h('details', { class: 'grp', open: openGroups.has('__tags') ? true : null, ontoggle: (e) => toggleOpen('__tags', e.currentTarget.open) },
        h('summary', null,
          h('input', { type: 'checkbox', checked: showTags ? true : null, title: 'Outline tagged elements', onclick: (e) => { e.stopPropagation(); showTags = e.currentTarget.checked; updateShowAttr(); } }),
          h('span', { class: 'dot', style: 'background:#00c8ff' }),
          h('span', { class: 'lbl', text: 'Colour tags (automatic)' }),
          h('span', { class: 'n', text: String(stats.tags['bg surface'] + stats.tags.text) })),
        h('div', { class: 'tags' }, Object.entries(stats.tags).map(([k, v]) => h('span', { class: v ? '' : 'zero', text: `${k}: ${v}` }))));
      b.append(tagBox);

      // Selector groups
      for (const [k, g] of Object.entries(groups)) {
        const st = stats.perGroup[k];
        const grp = h('details', { class: 'grp', open: openGroups.has(k) ? true : null, ontoggle: (e) => toggleOpen(k, e.currentTarget.open) },
          h('summary', { onmouseenter: () => setFlash(k, true), onmouseleave: () => setFlash(k, false) },
            h('input', { type: 'checkbox', checked: show.has(k) ? true : null, title: 'Outline matches', onclick: (e) => { e.stopPropagation(); if (e.currentTarget.checked) show.add(k); else show.delete(k); updateShowAttr(); } }),
            h('span', { class: 'dot', style: `background:${/^#[0-9a-f]{3,8}$/i.test(g.color) ? g.color : '#f0f'}` }),
            h('span', { class: 'lbl', text: g.label }),
            h('span', { class: st.total ? 'n' : 'n zero', text: String(st.total) })),
          h('table', null, st.rows.map(([sel, n]) => h('tr', { class: n ? '' : 'zero' }, h('td', null, h('code', { text: sel })), h('td', { class: 'num', text: String(n) })))));
        b.append(grp);
      }

      // Declutter
      const hideRows = hideables.map((hd) => h('span', { class: hideCounts[hd.id] ? '' : 'zero', text: `${hd.id}${settings.hide[hd.id] ? ' (on)' : ''}: ${hideCounts[hd.id] || 0}` }));
      b.append(h('div', { class: 'sec' }, h('div', { class: 'cap', text: 'Declutter matches' }), h('div', { class: 'tags' }, hideRows)));

      // Inspector
      const target = picked && picked.isConnected ? picked : hovered;
      const insp = h('div', { class: 'sec insp' }, h('div', { class: 'cap', text: inspecting ? 'Hover an element, then click to pick it' : picked ? 'Picked element' : 'Inspector: click "Inspect" to pick an element' }));
      if (target) {
        const d = describe(target);
        insp.append(h('pre', { text: d }));
        insp.append(h('button', { onclick: (e) => copy(d, e.currentTarget) }, 'Copy element info'));
      }
      b.append(insp);

      panel.append(b);
      b.scrollTop = scroll;
    }

    function toggleOpen(k, isOpen) { if (isOpen) openGroups.add(k); else openGroups.delete(k); }

    function turnOff() {
      chrome.storage.sync.get(M.STORAGE_KEY).then((data) => {
        const s = M.mergeSettings(data[M.STORAGE_KEY]);
        s.debug = false;
        return chrome.storage.sync.set({ [M.STORAGE_KEY]: s });
      }).catch(() => set(false));
    }

    /* ---- inspector ---- */
    const BLOCK = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick'];
    function fromPanel(e) { return host && e.composedPath().includes(host); }
    function onMove(e) {
      if (fromPanel(e)) return;
      const el = e.composedPath()[0];
      if (!(el instanceof Element) || el === hovered) return;
      if (hovered) hovered.removeAttribute('data-msmod-inspect');
      hovered = el;
      el.setAttribute('data-msmod-inspect', '');
      if (lastStats) render(lastStats);
    }
    function onBlock(e) {
      if (fromPanel(e)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.type === 'click') {
        const target = e.composedPath()[0];
        picked = target instanceof Element ? target : hovered;
        if (hovered && hovered !== picked) hovered.removeAttribute('data-msmod-inspect');
        hovered = picked;
        stopInspect();
      }
    }
    function onKey(e) { if (e.key === 'Escape') stopInspect(); }
    function startInspect() {
      inspecting = true;
      picked = null;
      window.addEventListener('mousemove', onMove, true);
      for (const t of BLOCK) window.addEventListener(t, onBlock, true);
      window.addEventListener('keydown', onKey, true);
      if (lastStats) render(lastStats);
    }
    function stopInspect() {
      if (!inspecting) return;
      inspecting = false;
      window.removeEventListener('mousemove', onMove, true);
      for (const t of BLOCK) window.removeEventListener(t, onBlock, true);
      window.removeEventListener('keydown', onKey, true);
      if (hovered && hovered !== picked) hovered.removeAttribute('data-msmod-inspect');
      if (picked) picked.setAttribute('data-msmod-inspect', '');
      if (lastStats) render(lastStats);
    }

    /** Short selector-ish name. Classes are truncated and no text content is ever included. */
    function hint(el) {
      let s = el.localName;
      if (el.id) s += `#${el.id}`;
      for (const a of ['data-testid', 'data-test', 'data-cy', 'data-qa', 'role']) {
        const v = el.getAttribute(a);
        if (v) s += `[${a}="${v.slice(0, 40)}"]`;
      }
      const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, 3);
      if (cls.length) s += cls.map((c) => `.${c.slice(0, 32)}`).join('');
      return s;
    }

    function describe(el) {
      const lines = [hint(el)];
      const attrs = [];
      for (const a of el.attributes) {
        if (a.name.startsWith('data-msmod') || a.name === 'class' || a.name === 'style' || a.name === 'id') continue;
        if (a.name.startsWith('aria-') || a.name === 'role' || a.name === 'type' || a.name === 'name') attrs.push(`${a.name}="${a.value.slice(0, 40)}"`);
        else if (a.name.startsWith('data-')) attrs.push(`${a.name}${a.value.length <= 30 ? `="${a.value}"` : ''}`);
        else if (a.name === 'src') attrs.push(`src=…/${(a.value.split('?')[0].split('/').pop() || '').slice(0, 40)}`);
      }
      if (attrs.length) lines.push(`attrs: ${attrs.join(' ')}`);
      const cls = (el.getAttribute('class') || '').split(/\s+/).filter((c) => c);
      if (cls.length > 3) lines.push(`classes: ${cls.map((c) => c.slice(0, 32)).join(' ')}`);
      const matched = Object.entries(groups).filter(([, g]) => g.union && safeMatches(el, g.union)).map(([k]) => k);
      lines.push(`groups: ${matched.join(', ') || '(none)'}`);
      const tags = TAGS.concat(['data-msmod-hidden', 'data-msmod-df', 'data-msmod-ds']).map((t) => (el.hasAttribute(t) ? `${t.replace('data-msmod-', '')}=${el.getAttribute(t) || '1'}` : null)).filter(Boolean);
      const i = info.get(el);
      lines.push(`tags: ${tags.join(' ') || '(none)'}${i ? ` · original bg class: ${i.bg}${i.card ? ' (card)' : ''}` : ''}`);
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      lines.push(`now: bg ${cs.backgroundColor} · color ${cs.color} · ${Math.round(r.width)}×${Math.round(r.height)}`);
      lines.push('ancestors:');
      for (let n = el.parentElement, d = 0; n && n !== root && d < 6; n = n.parentElement, d++) lines.push(`  ${'  '.repeat(d)}${hint(n)}`);
      return lines.join('\n');
    }

    function buildReport() {
      const st = lastStats || collectStats();
      const path = location.pathname.replace(/\/[0-9a-f-]{6,}(?=\/|$)/gi, '/#').replace(/\d+/g, '#');
      const out = [
        `MathspaceMod ${M.VERSION} debug report (page structure only, no page text)`,
        `path: ${path} · theme: ${settings.themeId} (${theme ? theme.mode : '?'}) · viewport ${window.innerWidth}x${window.innerHeight}`,
        `stylesheet: ${st.sheetOk ? `${st.rules} rules` : 'NOT APPLIED'}`,
        `invalid selectors: ${invalidSelectors.length ? invalidSelectors.join(' | ') : 'none'}`,
        '',
        'colour tags: ' + Object.entries(st.tags).map(([k, v]) => `${k}=${v}`).join(', '),
        'declutter: ' + hideables.map((hd) => `${hd.id}=${hideCounts[hd.id] || 0}${settings.hide[hd.id] ? '(on)' : ''}`).join(', '),
        '',
        'groups:',
      ];
      for (const [k, g] of Object.entries(groups)) {
        out.push(`  ${k} (${st.perGroup[k].total})`);
        for (const [sel, n] of st.perGroup[k].rows) out.push(`    ${n ? String(n).padStart(4) : '   0 ✗'}  ${sel}`);
      }
      if (picked && picked.isConnected) out.push('', 'picked element:', describe(picked));
      return out.join('\n');
    }

    function copy(text, btn) {
      const done = (ok) => { if (btn) { const t = btn.textContent; btn.textContent = ok ? 'Copied ✓' : 'Copy failed'; setTimeout(() => { btn.textContent = t; }, 1200); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
      else done(false);
    }

    const PANEL_CSS = `
      :host { all: initial; }
      .panel { font: 12px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: #e8e8ee; background: rgba(18,18,24,.97);
        border: 1px solid #3a3a48; border-radius: 10px; box-shadow: 0 10px 40px rgba(0,0,0,.5); width: 430px; max-width: calc(100vw - 24px); overflow: hidden; }
      .head { display: flex; align-items: center; gap: 4px; padding: 8px 10px; background: #23232e; border-bottom: 1px solid #3a3a48; }
      .head strong { font-size: 12px; white-space: nowrap; }
      .sp { flex: 1; }
      button { font: inherit; color: #e8e8ee; background: #34344a; border: 1px solid #4a4a60; border-radius: 6px; padding: 3px 7px; cursor: pointer; white-space: nowrap; }
      button:hover { background: #45455f; }
      button.on { background: #00a6c8; border-color: #00c8ef; color: #001; }
      .body { max-height: min(62vh, 560px); overflow: auto; padding: 8px 10px 10px; }
      .ok { color: #7ee2a8; margin-bottom: 6px; } .bad { color: #ff7a8a; margin: 4px 0; font-weight: 600; }
      ul.invalid { margin: 0 0 6px 16px; padding: 0; color: #ff9aa6; } ul.invalid li { word-break: break-all; }
      details.grp { border-top: 1px solid #2c2c38; }
      summary { display: flex; align-items: center; gap: 6px; padding: 5px 0; cursor: pointer; list-style: none; }
      summary::-webkit-details-marker { display: none; }
      summary::before { content: '▸'; color: #888; width: 10px; } details[open] > summary::before { content: '▾'; }
      .dot { width: 10px; height: 10px; border-radius: 3px; flex: none; }
      .lbl { flex: 1; } .n { font-variant-numeric: tabular-nums; color: #b8b8c8; } .n.zero { color: #ff7a8a; font-weight: 700; }
      table { width: 100%; border-collapse: collapse; margin: 0 0 6px; }
      td { padding: 2px 4px; border-top: 1px solid #262630; vertical-align: top; } td.num { text-align: right; width: 40px; color: #b8b8c8; }
      tr.zero td { color: #ff8a98; } tr.zero td.num { font-weight: 700; }
      code { font: 11px/1.35 ui-monospace, Consolas, monospace; word-break: break-all; color: inherit; }
      .tags { display: flex; flex-wrap: wrap; gap: 4px 10px; padding: 2px 0 8px 16px; color: #c8c8d4; } .tags .zero { color: #777; }
      .sec { border-top: 1px solid #2c2c38; padding-top: 6px; margin-top: 2px; } .cap { color: #9a9aac; margin-bottom: 4px; }
      pre { font: 11px/1.4 ui-monospace, Consolas, monospace; white-space: pre-wrap; word-break: break-all; background: #101016; border: 1px solid #2c2c38; border-radius: 6px; padding: 6px; margin: 0 0 6px; max-height: 220px; overflow: auto; }
      input[type=checkbox] { margin: 0; accent-color: #00c8ef; }
    `;

    return { set, scheduleRefresh };
  })();

  // Dev hook for dev/mock-dashboard.html only (never true on mathspace.co).
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__msmodDev = { info, scanHideables, climbToCard, hideCounts: () => hideCounts, settings: () => settings };
  }

  /* ======================================================================
   * 8. Boot
   * ==================================================================== */
  chrome.storage.onChanged.addListener((changes, area) => {
    let dirty = false;
    if (area === 'sync' && changes[M.STORAGE_KEY]) { syncSettings = M.mergeSettings(changes[M.STORAGE_KEY].newValue); dirty = true; }
    if (area === 'local' && changes[M.BG_UPLOAD_KEY]) { uploadedBg = changes[M.BG_UPLOAD_KEY].newValue || ''; dirty = true; }
    if (area === 'local' && changes[M.PREVIEW_KEY]) { preview = changes[M.PREVIEW_KEY].newValue || null; dirty = true; }
    if (area === 'local' && changes[M.AVATAR_LIB_KEY]) { avatarLib = changes[M.AVATAR_LIB_KEY].newValue || {}; dirty = true; }
    if (area === 'local' && changes[M.AVATAR_KEY]) { legacyAvatar = changes[M.AVATAR_KEY].newValue || ''; dirty = true; }
    if (dirty) apply();
  });

  Promise.all([
    chrome.storage.sync.get(M.STORAGE_KEY),
    chrome.storage.local.get([M.BG_UPLOAD_KEY, M.PREVIEW_KEY, M.AVATAR_LIB_KEY, M.AVATAR_KEY, M.REAL_AVATAR_KEY]),
  ]).then(([sync, local]) => {
    syncSettings = M.mergeSettings(sync[M.STORAGE_KEY]);
    uploadedBg = local[M.BG_UPLOAD_KEY] || '';
    avatarLib = local[M.AVATAR_LIB_KEY] || {};
    legacyAvatar = local[M.AVATAR_KEY] || '';
    lastRealAvatar = picKey(local[M.REAL_AVATAR_KEY] || '') || null;   // older versions stored the full URL
    preview = local[M.PREVIEW_KEY] || null;
    apply();
  }).catch((err) => {
    console.warn('[MathspaceMod] could not read settings; using defaults.', err);
    apply();
  });
})();
