/*
 * MathspaceMod: character.js
 * ---------------------------------------------------------------------------
 * "Make your own character": a small avatar built from parts and drawn as SVG.
 * The content script shows it in place of your Mathspace avatar (visual only, on this computer).
 *
 * Every value is picked from the fixed lists below and checked by sanitizeCharacter(), so
 * nothing user-typed ever ends up inside the SVG.
 */
(function (root) {
  'use strict';
  const M = (root.MSMOD = root.MSMOD || {});

  const SKIN = ['#f9d7b5', '#eab48a', '#c98a5e', '#8d5a3b', '#5c3a24', '#7bd389', '#7cc6fe', '#c3a6ff', '#ff9ecb', '#ffb26b'];
  const HAIR = ['#2b2118', '#5a3825', '#a0652e', '#e2b04a', '#d94f2b', '#f2f2f2', '#3a6df0', '#e84393', '#22c55e', '#8b5cf6'];
  const CLOTHES = ['#7c6cff', '#3b82f6', '#0ea5e9', '#14b8a6', '#22c55e', '#eab308', '#f97316', '#ef4444', '#ec4899', '#64748b', '#1f2937', '#f8fafc'];

  M.CHARACTER = {
    colors: { skin: SKIN, hairColor: HAIR, shirt: CLOTHES, bg: CLOTHES },
    parts: {
      shape: [['round', 'Round'], ['oval', 'Oval'], ['square', 'Square']],
      eyes: [['shine', 'Sparkly'], ['dots', 'Dots'], ['big', 'Big'], ['happy', 'Happy'], ['sleepy', 'Sleepy'], ['wink', 'Wink']],
      mouth: [['smile', 'Smile'], ['grin', 'Grin'], ['open', 'Wow'], ['tongue', 'Cheeky'], ['cat', 'Cat'], ['flat', 'Calm']],
      hair: [['none', 'None'], ['short', 'Short'], ['spiky', 'Spiky'], ['curly', 'Curly'], ['long', 'Long'], ['bun', 'Bun'],
        ['cap', 'Cap'], ['beanie', 'Beanie'], ['crown', 'Crown'], ['cat', 'Cat ears'], ['antenna', 'Antenna']],
      extra: [['none', 'None'], ['glasses', 'Glasses'], ['shades', 'Shades'], ['blush', 'Blush'], ['freckles', 'Freckles'], ['headphones', 'Headphones']],
    },
  };

  M.DEFAULT_CHARACTER = {
    enabled: false, source: 'built', shape: 'round', skin: SKIN[0], eyes: 'shine', mouth: 'smile',
    hair: 'short', hairColor: HAIR[0], extra: 'none', shirt: CLOTHES[0], bg: CLOTHES[3],
  };

  M.sanitizeCharacter = function (input) {
    const src = input && typeof input === 'object' ? input : {};
    const d = M.DEFAULT_CHARACTER;
    const z = Number(src.zoom);
    const out = {
      enabled: !!src.enabled,
      source: src.source === 'upload' ? 'upload' : 'built',
      zoom: Number.isFinite(z) ? Math.min(250, Math.max(100, Math.round(z))) : 100,   // uploaded picture zoom, %
    };
    for (const [part, options] of Object.entries(M.CHARACTER.parts)) {
      out[part] = options.some(([id]) => id === src[part]) ? src[part] : d[part];
    }
    for (const [key, list] of Object.entries(M.CHARACTER.colors)) {
      out[key] = list.includes(src[key]) ? src[key] : d[key];
    }
    return out;
  };

  /* ---- several saved characters ---- */
  M.MAX_CHARACTERS = 12;
  const SAFE_ID = /^[a-z0-9-]{1,24}$/;

  M.cleanCharacterName = (name, fallback) => {
    const n = typeof name === 'string' ? name.replace(/[^\p{L}\p{N} _.'!&+-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24) : '';
    return n || fallback || 'My character';
  };

  /** One saved character: its look plus an id and a name. */
  M.sanitizeSavedCharacter = function (input, index) {
    const c = M.sanitizeCharacter(input);
    delete c.enabled;
    const src = input && typeof input === 'object' ? input : {};
    c.id = typeof src.id === 'string' && SAFE_ID.test(src.id) ? src.id : `c${Date.now().toString(36)}${index || 0}`;
    c.name = M.cleanCharacterName(src.name, `Character ${(index || 0) + 1}`);
    return c;
  };

  M.sanitizeCharacters = function (list) {
    const out = [];
    const seen = new Set();
    (Array.isArray(list) ? list : []).slice(0, M.MAX_CHARACTERS).forEach((item, i) => {
      const c = M.sanitizeSavedCharacter(item, i);
      if (seen.has(c.id)) c.id = `${c.id.slice(0, 18)}-${i}`;
      seen.add(c.id);
      out.push(c);
    });
    return out;
  };

  M.newCharacterId = () => `c${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

  M.randomCharacter = function (keepEnabled) {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const c = { enabled: !!keepEnabled };
    for (const [part, options] of Object.entries(M.CHARACTER.parts)) c[part] = pick(options)[0];
    for (const [key, list] of Object.entries(M.CHARACTER.colors)) c[key] = pick(list);
    if (c.bg === c.shirt) c.bg = pick(M.CHARACTER.colors.bg.filter((x) => x !== c.shirt));
    return c;
  };

  /* ---- tiny colour helpers (hex in, hex out) ---- */
  const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toH = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
  const toward = (h, target, t) => { const a = hx(h); return toH(a.map((v, i) => v + (target[i] - v) * t)); };
  const darker = (h, t) => toward(h, [0, 0, 0], t);
  const lighter = (h, t) => toward(h, [255, 255, 255], t);

  const INK = '#1d1d27';
  const stroke = (w = 2.6) => `fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

  function eye(x, kind) {
    switch (kind) {
      case 'dots': return `<circle cx="${x}" cy="46" r="3.4" fill="${INK}"/>`;
      case 'big': return `<circle cx="${x}" cy="46" r="6.2" fill="#fff" stroke="${INK}" stroke-width="1.3"/><circle cx="${x + 0.8}" cy="46.8" r="3.1" fill="${INK}"/><circle cx="${x + 2}" cy="45.4" r="1" fill="#fff"/>`;
      case 'happy': return `<path d="M${x - 4.5} 47.5 Q${x} 41.5 ${x + 4.5} 47.5" ${stroke()}/>`;
      case 'sleepy': return `<path d="M${x - 4.5} 46 Q${x} 50 ${x + 4.5} 46" ${stroke()}/>`;
      default: return `<circle cx="${x}" cy="46" r="3.8" fill="${INK}"/><circle cx="${x + 1.3}" cy="44.7" r="1.3" fill="#fff"/>`;
    }
  }

  function mouth(kind) {
    switch (kind) {
      case 'grin': return `<path d="M41 55.5 Q50 69 59 55.5 Z" fill="${INK}"/><path d="M43.6 56.3 L56.4 56.3 L55.5 58.6 L44.5 58.6 Z" fill="#fff"/>`;
      case 'open': return `<ellipse cx="50" cy="59" rx="4.2" ry="5" fill="${INK}"/>`;
      case 'tongue': return `<path d="M41 55.5 Q50 69 59 55.5 Z" fill="${INK}"/><path d="M45.5 61.5 Q50 57.5 54.5 61.5 Q50 66 45.5 61.5Z" fill="#ff6b8b"/>`;
      case 'cat': return `<path d="M42 56.5 Q46 60.5 50 56.5 Q54 60.5 58 56.5" ${stroke(2.4)}/>`;
      case 'flat': return `<path d="M44 59 L56 59" ${stroke()}/>`;
      default: return `<path d="M42.5 56.5 Q50 63.5 57.5 56.5" ${stroke()}/>`;
    }
  }

  /** Full character as an SVG string (100 x 100). */
  M.renderCharacter = function (cfg) {
    const c = M.sanitizeCharacter(cfg);
    const skin = c.skin;
    const hc = c.hairColor;
    const p = [];
    p.push(`<rect width="100" height="100" fill="${c.bg}"/>`);
    p.push(`<circle cx="18" cy="20" r="26" fill="${lighter(c.bg, 0.12)}"/>`);

    // Things behind the head
    if (c.hair === 'long') p.push(`<path d="M24 48 Q21 17 50 17 Q79 17 76 48 L79 84 L64 84 L64 52 L36 52 L36 84 L21 84 Z" fill="${hc}"/>`);
    if (c.hair === 'antenna') p.push(`<path d="M50 24 L50 9" ${stroke(2.2)}/><circle cx="50" cy="8" r="4.6" fill="${hc}"/>`);
    if (c.hair === 'cat') {
      p.push(`<path d="M28 37 L29 12 L46 26 Z" fill="${skin}"/><path d="M72 37 L71 12 L54 26 Z" fill="${skin}"/>`);
      p.push(`<path d="M31.5 31 L32 18.5 L41 26 Z" fill="#ff9ecb"/><path d="M68.5 31 L68 18.5 L59 26 Z" fill="#ff9ecb"/>`);
    }

    // Body
    p.push(`<path d="M15 100 Q17 76 50 73 Q83 76 85 100 Z" fill="${c.shirt}"/>`);
    p.push(`<path d="M40 74.5 Q50 82 60 74.5" fill="none" stroke="${darker(c.shirt, 0.18)}" stroke-width="2.2" stroke-linecap="round"/>`);
    p.push(`<rect x="44" y="63" width="12" height="13" rx="4" fill="${darker(skin, 0.12)}"/>`);
    if (c.hair !== 'cat') p.push(`<circle cx="26.5" cy="49" r="5" fill="${skin}"/><circle cx="73.5" cy="49" r="5" fill="${skin}"/>`);

    // Head
    if (c.shape === 'oval') p.push(`<ellipse cx="50" cy="47" rx="21.5" ry="26" fill="${skin}"/>`);
    else if (c.shape === 'square') p.push(`<rect x="27" y="23" width="46" height="48" rx="15" fill="${skin}"/>`);
    else p.push(`<circle cx="50" cy="47" r="24" fill="${skin}"/>`);

    // Hair / hats in front
    switch (c.hair) {
      case 'short':
        p.push(`<path d="M25.5 46 Q24 21 50 20 Q76 21 74.5 46 Q71 33 60 30 Q50 34 38 30 Q29 33 25.5 46Z" fill="${hc}"/>`); break;
      case 'spiky':
        p.push(`<path d="M25 44 L27 27 L34 31 L36 17 L44 26 L50 13 L56 26 L64 17 L66 31 L73 27 L75 44 Q68 31 50 31 Q32 31 25 44Z" fill="${hc}"/>`); break;
      case 'curly':
        for (const [x, y, r] of [[30, 36, 8], [35, 27, 9], [45, 21, 9.5], [55, 21, 9.5], [65, 27, 9], [70, 36, 8]]) p.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${hc}"/>`);
        break;
      case 'long':
        p.push(`<path d="M26 44 Q27 20 50 20 Q73 20 74 44 Q66 30 50 31 Q36 31 26 44Z" fill="${hc}"/>`); break;
      case 'bun':
        p.push(`<circle cx="50" cy="16" r="8.5" fill="${hc}"/><path d="M25.5 46 Q24 21 50 20 Q76 21 74.5 46 Q71 33 60 30 Q50 34 38 30 Q29 33 25.5 46Z" fill="${hc}"/>`); break;
      case 'cap':
        p.push(`<path d="M25 41 Q25 17 50 17 Q75 17 75 41 Z" fill="${hc}"/><path d="M48 38 L87 40.5 Q88 46 76 46 L48 43.5Z" fill="${darker(hc, 0.22)}"/><circle cx="50" cy="17.5" r="2.6" fill="${darker(hc, 0.22)}"/>`); break;
      case 'beanie':
        p.push(`<path d="M25 41 Q25 13 50 13 Q75 13 75 41Z" fill="${hc}"/><rect x="23" y="35" width="54" height="9" rx="4.5" fill="${darker(hc, 0.2)}"/><circle cx="50" cy="11" r="5.5" fill="${lighter(hc, 0.35)}"/>`); break;
      case 'crown':
        p.push(`<path d="M31 31 L33 13 L42 22 L50 9 L58 22 L67 13 L69 31 Z" fill="#f5c542" stroke="#d99a1b" stroke-width="1.5" stroke-linejoin="round"/>`);
        p.push(`<circle cx="50" cy="22" r="2.6" fill="#ef4444"/><circle cx="39" cy="26" r="2" fill="#3b82f6"/><circle cx="61" cy="26" r="2" fill="#22c55e"/>`); break;
      default: break;
    }

    // Face
    if (c.extra === 'blush' || c.extra === 'freckles') {
      if (c.extra === 'blush') p.push(`<circle cx="35.5" cy="55" r="4" fill="#ff7b9c" opacity=".55"/><circle cx="64.5" cy="55" r="4" fill="#ff7b9c" opacity=".55"/>`);
      else for (const [x, y] of [[34, 53], [37.5, 55.5], [33, 57], [66, 53], [62.5, 55.5], [67, 57]]) p.push(`<circle cx="${x}" cy="${y}" r="0.95" fill="${darker(skin, 0.38)}"/>`);
    }
    p.push(eye(41, c.eyes === 'wink' ? 'shine' : c.eyes));
    p.push(eye(59, c.eyes === 'wink' ? 'happy' : c.eyes));
    p.push(mouth(c.mouth));

    // Accessories
    if (c.extra === 'glasses') p.push(`<circle cx="41" cy="46" r="7.2" fill="#ffffff" fill-opacity=".18" stroke="${INK}" stroke-width="2"/><circle cx="59" cy="46" r="7.2" fill="#ffffff" fill-opacity=".18" stroke="${INK}" stroke-width="2"/><path d="M48.2 45.5 L51.8 45.5" ${stroke(2)}/>`);
    if (c.extra === 'shades') p.push(`<rect x="32" y="41" width="16" height="10.5" rx="4.5" fill="${INK}"/><rect x="52" y="41" width="16" height="10.5" rx="4.5" fill="${INK}"/><path d="M48 44.5 L52 44.5" ${stroke(2)}/><path d="M35 43.5 L39 43.5" stroke="#fff" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/>`);
    if (c.extra === 'headphones') p.push(`<path d="M24 49 Q24 15 50 15 Q76 15 76 49" fill="none" stroke="#334155" stroke-width="4.5" stroke-linecap="round"/><rect x="19" y="41" width="10" height="17" rx="4.5" fill="#334155"/><rect x="71" y="41" width="10" height="17" rx="4.5" fill="#334155"/><rect x="21.5" y="44" width="5" height="11" rx="2.5" fill="${c.shirt}"/><rect x="73.5" y="44" width="5" height="11" rx="2.5" fill="${c.shirt}"/>`);

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${p.join('')}</svg>`;
  };

  M.characterDataUrl = (cfg) => `data:image/svg+xml;base64,${btoa(M.renderCharacter(cfg))}`;

  /**
   * The picture to show for a character: its uploaded picture when that's chosen (and valid),
   * otherwise the built character. `uploaded` is that character's data URL from chrome.storage.local.
   */
  M.characterImage = function (cfg, uploaded) {
    const c = M.sanitizeCharacter(cfg);
    if (c.source === 'upload' && M.safeImageUrl) {
      const safe = M.safeImageUrl(uploaded, true);
      if (safe) return safe;
    }
    return M.characterDataUrl(c);
  };
})(typeof self !== 'undefined' ? self : globalThis);
