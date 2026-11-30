/*
 * MathspaceMod: themes.js
 * ---------------------------------------------------------------------------
 * Theme definitions, colour maths, the settings schema and validation.
 * Shared by the content script, the popup and the options page.
 *
 * A theme is a flat JSON object:
 *   { id, name, mode, bg, surface, surface2, text, muted, accent, border, radius, font, shadow }
 * Everything else (link colour, text-on-accent, hover, input background ...) is derived in
 * deriveTheme(), which also nudges text colours until they reach readable contrast.
 */
(function (root) {
  'use strict';
  const M = (root.MSMOD = root.MSMOD || {});

  M.VERSION = '0.1.0';
  M.STORAGE_KEY = 'msmod';             // chrome.storage.sync: all settings
  M.BG_UPLOAD_KEY = 'msmodBgUpload';   // chrome.storage.local: uploaded background (too big for sync)
  // chrome.storage.local (pictures are too big for sync):
  M.AVATAR_LIB_KEY = 'msmodAvatarLib';        // { characterId: cropped 256px picture }
  M.AVATAR_SRC_LIB_KEY = 'msmodAvatarSrcLib'; // { characterId: uncropped 640px picture, for re-zooming }
  M.REAL_AVATAR_KEY = 'msmodRealAvatar';      // the Mathspace avatar picture last seen (to notice when you change it)
  M.AVATAR_KEY = 'msmodAvatar';               // OLD single-picture keys, migrated into the library
  M.AVATAR_SRC_KEY = 'msmodAvatarSrc';
  M.PREVIEW_KEY = 'msmodPreview';      // chrome.storage.local: live preview while dragging a slider/picker
  M.THEME_FORMAT = 'mathspace-mod-theme';

  const COLOR_KEYS = ['bg', 'surface', 'surface2', 'text', 'muted', 'accent', 'border'];
  M.COLOR_KEYS = COLOR_KEYS;
  M.COLOR_LABELS = {
    bg: 'Page background',
    surface: 'Cards & panels',
    surface2: 'Chips, rows & inputs',
    text: 'Text',
    muted: 'Muted text',
    accent: 'Accent',
    border: 'Borders',
  };

  M.SHADOWS = {
    none: 'none',
    soft: '0 1px 2px rgba(0,0,0,.06), 0 2px 8px rgba(0,0,0,.06)',
    medium: '0 1px 3px rgba(0,0,0,.14), 0 6px 18px rgba(0,0,0,.14)',
    strong: '0 2px 6px rgba(0,0,0,.35), 0 12px 32px rgba(0,0,0,.35)',
  };

  // Only fonts that ship with Windows/macOS/ChromeOS, so no font is ever downloaded.
  // Entries marked * are used only if installed, with a readable fallback otherwise.
  M.FONTS = [
    { label: 'Mathspace default', value: '' },
    { label: 'System UI', value: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
    { label: 'Segoe UI', value: '"Segoe UI", Tahoma, Geneva, sans-serif' },
    { label: 'Verdana (very readable)', value: 'Verdana, Geneva, sans-serif' },
    { label: 'Trebuchet MS', value: '"Trebuchet MS", "Segoe UI", sans-serif' },
    { label: 'Georgia (serif)', value: 'Georgia, "Times New Roman", serif' },
    { label: 'Comic Sans MS', value: '"Comic Sans MS", "Comic Neue", "Segoe UI", sans-serif' },
    { label: 'Atkinson Hyperlegible*', value: '"Atkinson Hyperlegible", Lexend, Verdana, sans-serif' },
    { label: 'OpenDyslexic*', value: 'OpenDyslexic, "Comic Sans MS", Verdana, sans-serif' },
    { label: 'Monospace', value: 'Consolas, "Cascadia Mono", "Courier New", monospace' },
  ];

  M.THEMES = [
    {
      id: 'light', name: 'Light', mode: 'light',
      bg: '#f3f4f9', surface: '#ffffff', surface2: '#eef0f6',
      text: '#1b1d2a', muted: '#555b70', accent: '#5b4fe0', border: '#dcdfea',
      radius: 12, font: '', shadow: '0 1px 3px rgba(20,22,40,.08), 0 4px 14px rgba(20,22,40,.06)',
    },
    {
      id: 'dark', name: 'Dark', mode: 'dark',
      bg: '#121418', surface: '#1c1f26', surface2: '#262a33',
      text: '#e9ebf1', muted: '#a6acbb', accent: '#8f85ff', border: '#343946',
      radius: 12, font: '', shadow: '0 1px 2px rgba(0,0,0,.45), 0 8px 24px rgba(0,0,0,.35)',
    },
    {
      id: 'amoled', name: 'AMOLED Black', mode: 'dark',
      bg: '#000000', surface: '#0a0a0c', surface2: '#16161a',
      text: '#f4f4f7', muted: '#a2a2ad', accent: '#a594ff', border: '#26262d',
      radius: 12, font: '', shadow: 'none',
    },
    {
      id: 'midnight', name: 'Midnight Blue', mode: 'dark',
      bg: '#0a1120', surface: '#111b2e', surface2: '#192740',
      text: '#e3ebfa', muted: '#9eb1d0', accent: '#5eaaff', border: '#26375a',
      radius: 12, font: '', shadow: '0 1px 2px rgba(0,0,0,.5), 0 8px 24px rgba(2,8,20,.5)',
    },
    {
      id: 'forest', name: 'Forest', mode: 'dark',
      bg: '#0e1912', surface: '#15241b', surface2: '#1d3125',
      text: '#e2efe5', muted: '#9fbca7', accent: '#5fd68a', border: '#2a4334',
      radius: 14, font: '', shadow: '0 1px 2px rgba(0,0,0,.45), 0 8px 24px rgba(0,10,4,.4)',
    },
    {
      id: 'sunset', name: 'Sunset', mode: 'dark',
      bg: '#1c111f', surface: '#29192b', surface2: '#352137',
      text: '#fbebe6', muted: '#d7b0b3', accent: '#ff8a5c', border: '#4a2e47',
      radius: 14, font: '', shadow: '0 1px 2px rgba(0,0,0,.45), 0 8px 24px rgba(20,4,12,.45)',
    },
    {
      id: 'pastel', name: 'Pastel', mode: 'light',
      bg: '#f6f1fb', surface: '#ffffff', surface2: '#f2ecf9',
      text: '#2c2540', muted: '#625879', accent: '#8259d0', border: '#e4d9f2',
      radius: 16, font: '', shadow: '0 1px 3px rgba(80,50,120,.08), 0 6px 18px rgba(80,50,120,.08)',
    },
  ];

  M.CUSTOM_DEFAULT = { ...M.THEMES[1], id: 'custom', name: 'Custom' };

  /**
   * Gradient fades. They work with every theme: the gradient is laid over the theme's page
   * colour at `intensity` %, so cards stay solid and text contrast is still guaranteed
   * (deriveTheme checks text against the blended colours).
   * 'accent' follows the active theme's accent; 'custom' uses settings.gradient.from/to.
   */
  M.GRADIENTS = [
    { id: 'none', label: 'None' },
    { id: 'accent', label: 'Accent' },
    { id: 'aurora', label: 'Aurora', from: '#22d3ee', to: '#a855f7' },
    { id: 'sunset', label: 'Sunset', from: '#ff7a59', to: '#ff3d8b' },
    { id: 'ocean', label: 'Ocean', from: '#2563eb', to: '#14b8a6' },
    { id: 'forest', label: 'Forest', from: '#22c55e', to: '#0ea5e9' },
    { id: 'candy', label: 'Candy', from: '#f472b6', to: '#60a5fa' },
    { id: 'ember', label: 'Ember', from: '#f59e0b', to: '#ef4444' },
    { id: 'custom', label: 'Custom' },
  ];
  M.GRADIENT_TYPES = [
    { id: 'linear', label: 'Linear fade' },
    { id: 'radial', label: 'Corner glow' },
  ];

  /** Friendly colours used everywhere in the simple UI (no hex codes needed). */
  M.PALETTE = [
    { name: 'Purple', hex: '#7c6cff' }, { name: 'Blue', hex: '#3b82f6' }, { name: 'Sky', hex: '#0ea5e9' },
    { name: 'Teal', hex: '#14b8a6' }, { name: 'Green', hex: '#22c55e' }, { name: 'Lime', hex: '#84cc16' },
    { name: 'Yellow', hex: '#eab308' }, { name: 'Orange', hex: '#f97316' }, { name: 'Red', hex: '#ef4444' },
    { name: 'Pink', hex: '#ec4899' }, { name: 'Brown', hex: '#a16207' }, { name: 'Grey', hex: '#64748b' },
  ];
  /** Extra choices for the top bar (darks and lights as well as the palette). */
  M.BAR_PALETTE = [
    { name: 'Black', hex: '#0b0c10' }, { name: 'Charcoal', hex: '#1f2937' }, { name: 'Navy', hex: '#1e2a4a' },
    { name: 'White', hex: '#ffffff' }, { name: 'Cream', hex: '#fbf6ee' },
  ].concat(M.PALETTE);

  M.TOPBAR_STYLES = [
    { id: 'theme', label: 'Match theme' },
    { id: 'glass', label: 'See-through' },
    { id: 'accent', label: 'Accent' },
    { id: 'gradient', label: 'Gradient' },
    { id: 'color', label: 'Colour' },
  ];

  const DEFAULTS = {
    version: 1,
    enabled: true,
    themeId: 'dark',
    lastLight: 'light',
    lastDark: 'dark',
    accent: null,        // null = use the theme's accent
    font: null,          // null = use the theme's font
    radius: null,        // null = use the theme's radius
    recolorBrand: true,  // paint Mathspace's purple/blue with the accent colour
    custom: M.CUSTOM_DEFAULT,
    // siteArt: what happens to the background you picked/bought on Mathspace (the jungle etc.):
    // 'remove' = theme colour/fade instead, 'keep' = untouched, 'tint' = kept with your fade laid over it.
    background: { source: 'none', url: '', dim: 40, keepSiteArt: false, siteArt: 'remove' },
    celebrate: true,       // confetti when Mathspace shows "Correct!" (visual only)
    gradient: { preset: 'none', type: 'linear', angle: 135, from: '#7c6cff', to: '#22c1c3', intensity: 30, cards: false },
    diagrams: 'recolor',   // dark themes: 'recolor' dark lines/labels in diagrams, or 'backing' = light panel behind them
    contrastGuard: true,   // lift any text that ends up below 4.5:1 against what's actually behind it
    topbar: { style: 'theme', color: '#1f2937' },
    builder: { mode: 'dark', color: '#7c6cff', strength: 'soft' },   // "Make your own theme" choices
    characters: [],        // saved characters (character.js); pictures for "own picture" ones live in local storage
    activeCharacter: null, // id of the one showing on Mathspace, or null for Mathspace's own avatar
    character: null,       // derived: the showing character (filled in by mergeSettings)
    advanced: false,       // shows colour codes, import/export, debug ...
    hide: {},
    debug: false,
  };

  /* ------------------------------------------------------------------ */
  /* Colour maths                                                         */
  /* ------------------------------------------------------------------ */

  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  M.clamp = clamp;

  /** Parse #hex, rgb()/rgba() (comma or space syntax), color(srgb ...) and 'transparent'. Returns {r,g,b,a} or null. */
  function parseColor(str) {
    if (typeof str !== 'string') return null;
    const s = str.trim().toLowerCase();
    if (!s) return null;
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    let m = /^#([0-9a-f]{3,8})$/.exec(s);
    if (m) {
      let h = m[1];
      if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
      if (h.length !== 6 && h.length !== 8) return null;
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
      };
    }
    m = /^rgba?\(([^)]*)\)$/.exec(s);
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean);
      if (p.length < 3) return null;
      const ch = (v) => (v.endsWith('%') ? parseFloat(v) * 2.55 : parseFloat(v));
      const a = p[3] === undefined ? 1 : p[3].endsWith('%') ? parseFloat(p[3]) / 100 : parseFloat(p[3]);
      const c = { r: ch(p[0]), g: ch(p[1]), b: ch(p[2]), a };
      return [c.r, c.g, c.b, c.a].some(Number.isNaN) ? null : c;
    }
    m = /^color\(srgb\s+([^)]*)\)$/.exec(s);
    if (m) {
      const p = m[1].split(/[\s/]+/).filter(Boolean).map(parseFloat);
      if (p.length < 3 || p.some(Number.isNaN)) return null;
      return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p[3] === undefined ? 1 : p[3] };
    }
    return null;
  }
  M.parseColor = parseColor;

  const hex2 = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
  function toHex(c) { return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`; }
  M.toHex = toHex;

  function rgba(color, alpha) {
    const c = typeof color === 'string' ? parseColor(color) : color;
    if (!c) return 'transparent';
    return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${alpha})`;
  }
  M.rgba = rgba;

  function luminance(c) {
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  }
  M.luminance = luminance;

  function contrast(a, b) {
    const ca = typeof a === 'string' ? parseColor(a) : a;
    const cb = typeof b === 'string' ? parseColor(b) : b;
    if (!ca || !cb) return 1;
    const la = luminance(ca), lb = luminance(cb);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  M.contrast = contrast;

  /** Mix: t = 0 gives a, t = 1 gives b. */
  function mix(a, b, t) {
    return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: 1 };
  }
  M.mix = mix;

  /** HSL plus raw chroma (max - min, 0..1). h in degrees. */
  M.hsl = function (c) {
    const r = c.r / 255, g = c.g / 255, b = c.b / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    let h = 0, s = 0;
    if (d > 0) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h, s, l, chroma: d };
  };

  const WHITE = { r: 255, g: 255, b: 255, a: 1 };
  const INK = { r: 17, g: 17, b: 24, a: 1 };

  /** Push `fg` toward white or black until it reaches `min` contrast against every colour in `bgs`. */
  function ensureContrast(fg, bgs, min) {
    const f = parseColor(fg);
    const list = bgs.map(parseColor).filter(Boolean);
    if (!f || !list.length) return fg;
    const worst = (c) => Math.min(...list.map((b) => contrast(c, b)));
    if (worst(f) >= min) return toHex(f);
    const target = worst(WHITE) >= worst(INK) ? WHITE : INK;
    for (let t = 0.05; t < 1; t += 0.05) {
      const c = mix(f, target, t);
      if (worst(c) >= min) return toHex(c);
    }
    return toHex(target);
  }
  M.ensureContrast = ensureContrast;

  /** Best readable text colour on top of `bg`. */
  function onColor(bg) {
    const c = parseColor(bg);
    if (!c) return '#ffffff';
    return contrast(WHITE, c) >= contrast(INK, c) ? '#ffffff' : toHex(INK);
  }
  M.onColor = onColor;

  /* ------------------------------------------------------------------ */
  /* Validation                                                           */
  /* ------------------------------------------------------------------ */

  const SAFE_FONT = /^[\p{L}\p{N} ,"'_-]{0,200}$/u;

  function safeShadow(s) {
    if (typeof s !== 'string' || s.length > 240) return false;
    if (!/^[a-z0-9 ,.#()%-]*$/i.test(s)) return false;
    if (/url|var|expression|image|attr/i.test(s)) return false;
    let depth = 0;
    for (const ch of s) {
      if (ch === '(') depth++;
      else if (ch === ')' && --depth < 0) return false;
    }
    return depth === 0;
  }

  function modeFromBg(bg) {
    const c = parseColor(bg);
    return c && luminance(c) < 0.3 ? 'dark' : 'light';
  }

  /**
   * Clean an untrusted theme object (storage, import file, pasted JSON).
   * Unknown keys are dropped; bad values fall back to defaults. If `errors` is an array,
   * human-readable problems are pushed onto it.
   */
  M.sanitizeTheme = function (input, errors) {
    const base = M.CUSTOM_DEFAULT;
    const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const colors = src.colors && typeof src.colors === 'object' ? { ...src, ...src.colors } : src;
    const err = (msg) => { if (Array.isArray(errors)) errors.push(msg); };
    const out = { id: 'custom' };

    const name = typeof src.name === 'string' ? src.name.replace(/[^\p{L}\p{N} _.,!?&+()'-]/gu, '').trim().slice(0, 40) : '';
    out.name = name || 'Custom';

    for (const k of COLOR_KEYS) {
      const c = typeof colors[k] === 'string' ? parseColor(colors[k]) : null;
      if (c) out[k] = toHex(c);
      else {
        out[k] = base[k];
        err(colors[k] === undefined ? `"${k}" is missing, so the default was used` : `"${k}" is not a valid colour, so the default was used`);
      }
    }

    const r = Number(src.radius);
    if (src.radius !== undefined && Number.isFinite(r)) out.radius = clamp(Math.round(r), 0, 32);
    else { out.radius = base.radius; if (src.radius !== undefined) err('"radius" must be a number'); }

    if (typeof src.font === 'string' && SAFE_FONT.test(src.font)) out.font = src.font.trim();
    else { out.font = ''; if (src.font) err('"font" has unsupported characters and was ignored'); }

    if (typeof src.shadow === 'string' && safeShadow(src.shadow.trim())) out.shadow = src.shadow.trim();
    else { out.shadow = base.shadow; if (src.shadow !== undefined) err('"shadow" is not a plain box-shadow value and was ignored'); }

    out.mode = modeFromBg(out.bg);
    return out;
  };

  /** Only https: URLs, plus data:image URLs for uploads. Anything that could escape url("...") is rejected. */
  M.safeImageUrl = function (u, allowData) {
    if (typeof u !== 'string') return '';
    const s = u.trim();
    if (allowData && /^data:image\/(png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(s)) return s;
    if (s.length <= 2000 && /^https:\/\/[^\s"'\\<>()]+$/i.test(s)) return s;
    return '';
  };

  /* ------------------------------------------------------------------ */
  /* Settings                                                             */
  /* ------------------------------------------------------------------ */

  M.defaultSettings = () => JSON.parse(JSON.stringify(DEFAULTS));

  /** Merge stored (possibly old or partial or tampered) settings over the defaults. */
  M.mergeSettings = function (input) {
    const d = M.defaultSettings();
    const stored = input && typeof input === 'object' ? input : {};
    const s = { ...d, ...stored };
    const tb = stored.topbar && typeof stored.topbar === 'object' ? stored.topbar : {};
    s.topbar = {
      style: M.TOPBAR_STYLES.some((x) => x.id === tb.style) ? tb.style : d.topbar.style,
      color: (() => { const c = typeof tb.color === 'string' ? parseColor(tb.color) : null; return c ? toHex(c) : d.topbar.color; })(),
    };
    const bd = stored.builder && typeof stored.builder === 'object' ? stored.builder : {};
    s.builder = {
      mode: bd.mode === 'light' ? 'light' : 'dark',
      color: M.PALETTE.some((x) => x.hex === bd.color) ? bd.color : d.builder.color,
      strength: bd.strength === 'bold' ? 'bold' : 'soft',
    };
    // Characters: a list of saved ones + which one is showing (null = Mathspace's own avatar).
    // Older versions stored a single `character`; that becomes the first saved one, id "legacy".
    if (M.sanitizeCharacters) {
      let list = Array.isArray(stored.characters) ? stored.characters : null;
      let active = stored.activeCharacter;
      if (!list) {
        const old = stored.character && typeof stored.character === 'object' ? stored.character : null;
        list = old ? [{ ...old, id: 'legacy', name: 'My character' }] : [];
        active = old && old.enabled ? 'legacy' : null;
      }
      s.characters = M.sanitizeCharacters(list);
      s.activeCharacter = s.characters.some((c) => c.id === active) ? active : null;
      // Convenience view used by the content script and popup: the showing character (or a placeholder).
      const showing = s.characters.find((c) => c.id === s.activeCharacter);
      s.character = showing ? { ...showing, enabled: true } : { ...(s.characters[0] || M.DEFAULT_CHARACTER), enabled: false };
    } else {
      s.characters = [];
      s.activeCharacter = null;
      s.character = null;
    }
    s.advanced = !!stored.advanced;
    s.custom = M.sanitizeTheme(stored.custom || d.custom);
    const bg = stored.background && typeof stored.background === 'object' ? stored.background : {};
    s.background = { ...d.background, ...bg };
    if (!['none', 'url', 'upload'].includes(s.background.source)) s.background.source = 'none';
    s.background.url = typeof s.background.url === 'string' ? s.background.url.slice(0, 2000) : '';
    s.background.dim = clamp(Number.isFinite(Number(s.background.dim)) ? Number(s.background.dim) : d.background.dim, 0, 90);
    // Older versions only had keepSiteArt (true/false).
    if (!['remove', 'keep', 'tint'].includes(bg.siteArt)) s.background.siteArt = bg.keepSiteArt ? 'keep' : 'remove';
    s.background.keepSiteArt = s.background.siteArt === 'keep';
    s.celebrate = s.celebrate !== false;
    const gr = stored.gradient && typeof stored.gradient === 'object' ? stored.gradient : {};
    const dg = d.gradient;
    const hexOr = (v, fb) => { const c = typeof v === 'string' ? parseColor(v) : null; return c ? toHex(c) : fb; };
    const num = (v, fb, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? clamp(Math.round(Number(v)), lo, hi) : fb);
    s.gradient = {
      preset: M.GRADIENTS.some((g) => g.id === gr.preset) ? gr.preset : dg.preset,
      type: M.GRADIENT_TYPES.some((g) => g.id === gr.type) ? gr.type : dg.type,
      angle: num(gr.angle, dg.angle, 0, 360),
      from: hexOr(gr.from, dg.from),
      to: hexOr(gr.to, dg.to),
      intensity: num(gr.intensity, dg.intensity, 0, 80),
      cards: !!gr.cards,
    };
    s.diagrams = s.diagrams === 'backing' ? 'backing' : 'recolor';
    s.contrastGuard = s.contrastGuard !== false;
    s.hide = {};
    if (stored.hide && typeof stored.hide === 'object') for (const [k, v] of Object.entries(stored.hide)) s.hide[k] = !!v;
    const validId = (id) => id === 'custom' || M.THEMES.some((t) => t.id === id);
    if (!validId(s.themeId)) s.themeId = d.themeId;
    if (!validId(s.lastLight)) s.lastLight = d.lastLight;
    if (!validId(s.lastDark)) s.lastDark = d.lastDark;
    const ac = typeof s.accent === 'string' ? parseColor(s.accent) : null;
    s.accent = ac ? toHex(ac) : null;
    s.radius = typeof s.radius === 'number' && Number.isFinite(s.radius) ? clamp(Math.round(s.radius), 0, 32) : null;
    s.font = typeof s.font === 'string' && SAFE_FONT.test(s.font) ? s.font : null;
    s.enabled = s.enabled !== false;
    s.recolorBrand = s.recolorBrand !== false;
    s.debug = !!s.debug;
    return s;
  };

  M.getTheme = function (id, settings) {
    if (id === 'custom') return M.sanitizeTheme(settings && settings.custom);
    return M.THEMES.find((t) => t.id === id) || M.THEMES[1];
  };

  /** HSL (h deg, s/l 0..1) to {r,g,b}. */
  function hslToRgb(h, s, l) {
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a: 1 };
  }

  /**
   * The gradient for these settings, or null. `t` is the (un-derived) theme, used for the accent preset.
   * Intensity is capped so the blended page colour stays on the same light/dark side as the
   * theme's background; otherwise no text colour could stay readable on it.
   */
  M.resolveGradient = function (settings, t) {
    const g = settings.gradient || {};
    const preset = M.GRADIENTS.find((x) => x.id === g.preset);
    if (!preset || preset.id === 'none' || !(g.intensity > 0)) return null;
    let from, to;
    if (preset.id === 'custom') { from = g.from; to = g.to; }
    else if (preset.id === 'accent') {
      const c = parseColor(t.accent) || WHITE;
      const hs = M.hsl(c);
      from = toHex(c);
      to = toHex(hslToRgb((hs.h + 45) % 360, Math.max(hs.s, 0.5), clamp(hs.l, 0.4, 0.65)));
    } else { from = preset.from; to = preset.to; }
    const bg = parseColor(t.bg);
    const darkBg = luminance(bg) < 0.18;
    let I = clamp(g.intensity, 0, 80) / 100;
    const text = parseColor(t.text) || (darkBg ? WHITE : INK);
    // Keep the blend on the theme's light/dark side AND keep the theme's own text at 7:1 on it.
    const ok = (x) => [from, to].every((col) => {
      const blend = mix(bg, parseColor(col), x);
      return (luminance(blend) < 0.18) === darkBg && contrast(text, blend) >= 7;
    });
    const wanted = I;
    while (I > 0.02 && !ok(I)) I -= 0.01;
    return { from, to, type: g.type === 'radial' ? 'radial' : 'linear', angle: clamp(Number(g.angle) || 0, 0, 360), I, wanted, cards: !!g.cards };
  };

  /** Theme + the popup's global overrides (accent, font, radius, gradient), fully derived. */
  M.resolveTheme = function (settings) {
    const t = { ...M.getTheme(settings.themeId, settings) };
    if (settings.accent) t.accent = settings.accent;
    if (typeof settings.radius === 'number') t.radius = settings.radius;
    if (typeof settings.font === 'string') t.font = settings.font;
    t.grad = M.resolveGradient(settings, t);
    const d = M.deriveTheme(t);
    d.tb = resolveTopbar(settings, d);
    return d;
  };

  /** White or near-black, whichever reads best on every colour in `bgs`. */
  function bestOn(bgs) {
    const list = bgs.map(parseColor).filter(Boolean);
    const worst = (c) => Math.min(...list.map((b) => contrast(c, b)));
    return worst(WHITE) >= worst(INK) ? '#ffffff' : toHex(INK);
  }

  /** Top bar colours for the chosen style. Text always gets readable contrast. */
  function resolveTopbar(settings, t) {
    const style = (settings.topbar && settings.topbar.style) || 'theme';
    const dark = t.mode === 'dark';
    let bg;
    let solids;
    let text = null;
    let filter = 'none';
    let border = 'transparent';
    if (style === 'glass') {
      bg = rgba(t.surface, dark ? 0.55 : 0.62);
      solids = [t.surface, t.pageApprox || t.bg];
      text = t.text;
      filter = 'blur(14px) saturate(1.25)';
      border = rgba(t.border, 0.7);
    } else if (style === 'accent') {
      bg = t.accent;
      solids = [t.accent];
    } else if (style === 'gradient') {
      const g = t.grad || M.resolveGradient({ gradient: { preset: 'accent', intensity: 50 } }, t);
      bg = `linear-gradient(90deg, ${g.from}, ${g.to})`;
      solids = [g.from, g.to];
    } else if (style === 'color') {
      const c = parseColor(settings.topbar.color);
      bg = c ? toHex(c) : '#1f2937';
      solids = [bg];
    } else {
      bg = t.surface;
      solids = [t.surface];
      text = t.text;
      border = t.border;
    }
    if (!text) text = bestOn(solids);
    const solid = solids.length > 1 ? toHex(mix(parseColor(solids[0]), parseColor(solids[1]), 0.5)) : solids[0];
    const muted = ensureContrast(toHex(mix(parseColor(text), parseColor(solid), 0.3)), solids, 4.5);
    return { style, bg, solid, text, muted, filter, border };
  }

  /**
   * "Make your own theme" for people who don't want to pick 7 colours:
   * light or dark + one colour + soft/bold tint. Everything else is worked out.
   */
  M.generateTheme = function ({ mode, color, strength }) {
    const c = parseColor(color) || parseColor('#7c6cff');
    const k = strength === 'bold' ? 2 : 1;
    const tint = (base, amt) => toHex(mix(parseColor(base), c, Math.min(0.9, amt * k)));
    const t = mode === 'light'
      ? {
        bg: tint('#f4f5f9', 0.07), surface: tint('#ffffff', 0.015), surface2: tint('#eef0f5', 0.08),
        text: tint('#1a1c26', 0.06), muted: tint('#565c70', 0.12), border: tint('#dde0ea', 0.16),
        shadow: '0 1px 3px rgba(20,22,40,.08), 0 4px 14px rgba(20,22,40,.06)',
      }
      : {
        bg: tint('#0f1115', 0.06), surface: tint('#191b22', 0.07), surface2: tint('#23262f', 0.09),
        text: tint('#eceef3', 0.04), muted: tint('#a3a8b6', 0.1), border: tint('#30343f', 0.16),
        shadow: '0 1px 2px rgba(0,0,0,.45), 0 8px 24px rgba(0,0,0,.35)',
      };
    return M.sanitizeTheme({ ...t, name: 'My theme', accent: toHex(c), radius: 12, font: '' });
  };

  /** Fill in every derived colour and guarantee readable contrast. */
  M.deriveTheme = function (theme) {
    const t = { ...theme };
    t.mode = t.mode === 'light' || t.mode === 'dark' ? t.mode : modeFromBg(t.bg);
    const dark = t.mode === 'dark';
    const P = parseColor;
    // Most text sits on cards, so cards win. The page background only counts when it's on the same
    // (light or dark) side as the cards; otherwise no single text colour could satisfy both.
    const isDarkColor = (x) => luminance(P(x) || WHITE) < 0.18;
    const sameSide = isDarkColor(t.bg) === isDarkColor(t.surface);
    const surfaces = sameSide ? [t.bg, t.surface, t.surface2] : [t.surface, t.surface2];

    // A gradient changes what the page and cards look like, so text is checked against the blends too.
    const g = t.grad;
    t.pageApprox = t.bg;
    if (g) {
      const bgC = P(t.bg);
      const a = toHex(mix(bgC, P(g.from), g.I));
      const b = toHex(mix(bgC, P(g.to), g.I));
      t.pageApprox = toHex(mix(bgC, mix(P(g.from), P(g.to), 0.5), g.I));
      if (sameSide) surfaces.push(a, b);
      g.cardI = g.cards ? Math.min(g.I * 0.45, 0.16) : 0;
      if (g.cardI) surfaces.push(toHex(mix(P(t.surface), P(g.from), g.cardI)), toHex(mix(P(t.surface), P(g.to), g.cardI)));
    }

    t.text = ensureContrast(t.text, surfaces, 7);
    t.muted = ensureContrast(t.muted, surfaces, 4.5);
    t.link = ensureContrast(t.accent, surfaces, 4.5);
    t.accentText = onColor(t.accent);
    t.accentHover = toHex(mix(P(t.accent), dark ? WHITE : INK, dark ? 0.12 : 0.1));
    t.hover = toHex(mix(P(t.surface2), P(t.text), dark ? 0.08 : 0.05));
    t.inputBg = dark ? toHex(mix(P(t.surface), P(t.bg), 0.5)) : t.surface;
    t.scrollThumb = toHex(mix(P(t.surface2), P(t.text), 0.3));
    t.scrollTrack = t.bg;
    const ring = dark ? `0 0 0 1px ${t.border}` : '';
    const sh = t.shadow && t.shadow !== 'none' ? t.shadow : '';
    t.cardShadow = [ring, sh].filter(Boolean).join(', ') || 'none';
    t.shadowLg = dark
      ? `0 0 0 1px ${t.border}, 0 16px 48px rgba(0,0,0,.55)`
      : '0 0 0 1px rgba(20,22,40,.06), 0 12px 40px rgba(20,22,40,.18)';
    t.radius = clamp(Number(t.radius) || 0, 0, 32);
    return t;
  };

  function gradientLayers(t) {
    const g = t.grad;
    if (!g) return [];
    const a = rgba(g.from, g.I.toFixed(3));
    const b = rgba(g.to, g.I.toFixed(3));
    if (g.type === 'radial') {
      return [
        `radial-gradient(130% 95% at 0% 0%, ${a}, transparent 62%) fixed`,
        `radial-gradient(130% 95% at 100% 100%, ${b}, transparent 62%) fixed`,
      ];
    }
    return [`linear-gradient(${g.angle}deg, ${a}, ${b}) fixed`];
  }

  function pageBackground(t, img, dim) {
    const layers = [...gradientLayers(t)];
    if (img) {
      const ov = rgba(t.bg, clamp(Number(dim) || 0, 0, 90) / 100);
      layers.push(`linear-gradient(${ov}, ${ov}) fixed`, `url("${img}") center / cover no-repeat fixed`);
    }
    layers.push(t.bg);
    return layers.join(', ');
  }

  function cardGradient(t) {
    const g = t.grad;
    if (!g || !g.cardI) return 'none';
    const angle = g.type === 'radial' ? 135 : g.angle;
    return `linear-gradient(${angle}deg, ${rgba(g.from, g.cardI.toFixed(3))}, ${rgba(g.to, g.cardI.toFixed(3))})`;
  }
  M.gradientCss = (t) => gradientLayers(t).map((l) => l.replace(/ fixed$/, '')).join(', ');

  /** The background image chosen in settings (already validated), or ''. */
  M.resolveBackgroundImage = function (settings, uploaded) {
    const b = settings.background || {};
    if (b.source === 'upload') return M.safeImageUrl(uploaded, true);
    if (b.source === 'url') return M.safeImageUrl(b.url, false);
    return '';
  };

  /** CSS custom properties for a derived theme. All values are validated or derived. */
  M.themeVars = function (t, bgImage, dim) {
    const dark = t.mode === 'dark';
    return {
      '--msm-scheme': t.mode,
      '--msm-bg': t.bg,
      '--msm-surface': t.surface,
      '--msm-surface2': t.surface2,
      '--msm-text': t.text,
      '--msm-muted': t.muted,
      '--msm-accent': t.accent,
      '--msm-accent-text': t.accentText,
      '--msm-accent-hover': t.accentHover,
      '--msm-link': t.link,
      '--msm-border': t.border,
      '--msm-hover': t.hover,
      '--msm-input-bg': t.inputBg,
      '--msm-nav-bg': t.surface,
      '--msm-tooltip-bg': t.surface2,
      '--msm-radius': `${t.radius}px`,
      '--msm-radius-sm': `${Math.round(t.radius * 0.6)}px`,
      '--msm-font': t.font || 'inherit',
      '--msm-shadow': t.shadow || 'none',
      '--msm-card-shadow': t.cardShadow,
      '--msm-shadow-lg': t.shadowLg,
      '--msm-glass': rgba(t.surface, dark ? 0.86 : 0.8),
      '--msm-selection': rgba(t.accent, 0.35),
      '--msm-tint-amt': dark ? '24%' : '100%',
      '--msm-fg-tint-amt': dark ? '60%' : '100%',
      '--msm-diagram-bg': '#f5f5f7',
      '--msm-scroll-thumb': t.scrollThumb,
      '--msm-scroll-track': t.scrollTrack,
      '--msm-page-bg': pageBackground(t, bgImage, dim),
      '--msm-card-grad': cardGradient(t),
      // Laid over Mathspace's own background when "keep it with my fade on top" is chosen.
      // (no "fixed" keyword: this goes in background-image, where it isn't allowed)
      '--msm-art-tint': t.grad ? gradientLayers(t).map((l) => l.replace(/ fixed$/, '')).join(', ') : `linear-gradient(${rgba(t.bg, 0.35)}, ${rgba(t.bg, 0.35)})`,
      // Repainted white fade bands over the page: solid normally, see-through when there's a gradient/image behind.
      '--msm-bg-fade': t.grad || bgImage ? rgba(t.bg, 0.6) : t.bg,
      // Full-width bars and side rails: frosted glass over a gradient/image so it runs edge to edge.
      '--msm-bar-bg': t.grad || bgImage ? rgba(t.surface, dark ? 0.6 : 0.66) : t.surface,
      '--msm-bar-filter': t.grad || bgImage ? 'blur(16px) saturate(1.2)' : 'none',
      '--msm-tb-bg': t.tb ? t.tb.bg : t.surface,
      '--msm-tb-text': t.tb ? t.tb.text : t.text,
      '--msm-tb-muted': t.tb ? t.tb.muted : t.muted,
      '--msm-tb-filter': t.tb ? t.tb.filter : 'none',
      '--msm-tb-border': t.tb ? t.tb.border : t.border,
    };
  };

  M.themeToCss = function (t, bgImage, dim) {
    const vars = M.themeVars(t, bgImage, dim);
    return `:root{${Object.entries(vars).map(([k, v]) => `${k}:${v};`).join('')}}`;
  };

  /** Theme object for export (stable, documented format). */
  M.exportTheme = function (theme) {
    const t = M.sanitizeTheme(theme);
    const out = { format: M.THEME_FORMAT, version: 1, name: theme.name || t.name, mode: t.mode };
    for (const k of COLOR_KEYS) out[k] = t[k];
    out.radius = t.radius;
    out.font = t.font;
    out.shadow = t.shadow;
    return out;
  };
})(typeof self !== 'undefined' ? self : globalThis);
