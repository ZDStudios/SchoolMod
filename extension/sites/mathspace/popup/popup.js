(() => {
  'use strict';
  const M = self.MSMOD;
  const $ = (id) => document.getElementById(id);
  const THEME_FONT = '__theme';

  let s = M.mergeSettings(null);
  let avatars = {};           // { characterId: uploaded picture } for "own picture" characters
  const pictureFor = (c) => M.characterImage(c, avatars[c.id]);
  let dirty = false;          // a live preview was sent but not saved yet

  /* ---------- saving ---------- */
  async function commit() {
    dirty = false;
    try {
      await M.store.commit(s);
      $('status').textContent = '';
    } catch (e) {
      $('status').textContent = `Couldn't save: ${e && e.message ? e.message : e}`;
    }
  }
  function previewOnly() { dirty = true; M.store.preview(s); }
  const flushOnClose = () => { if (dirty) commit(); };
  window.addEventListener('pagehide', flushOnClose);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushOnClose(); });

  /* ---------- small builders ---------- */
  function chip(label, background, pressed, onClick, title) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.title = title || label;
    b.style.setProperty('--g', background);
    b.setAttribute('aria-pressed', String(pressed));
    const span = document.createElement('span');
    span.textContent = label;
    b.append(span);
    b.addEventListener('click', onClick);
    return b;
  }

  function dot(hex, name, pressed, onClick, extraClass) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `dot${extraClass ? ` ${extraClass}` : ''}`;
    if (hex) b.style.setProperty('--c', hex);
    b.title = name;
    b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', String(pressed));
    b.addEventListener('click', onClick);
    return b;
  }

  /* ---------- sections ---------- */
  function buildThemes() {
    const box = $('themes');
    box.textContent = '';
    for (const th of [...M.THEMES, M.sanitizeTheme(s.custom)]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.dataset.id = th.id;
      b.title = th.id === 'custom' ? 'My theme (make it in More settings)' : th.name;
      b.setAttribute('aria-pressed', String(s.themeId === th.id));
      const prev = document.createElement('span');
      prev.className = 'sw-prev';
      for (const [k, v] of Object.entries({ '--b': th.bg, '--s': th.surface, '--t': th.text, '--m': th.muted, '--a': th.accent })) prev.style.setProperty(k, v);
      const card = document.createElement('span');
      card.className = 'sw-card';
      for (const c of ['sw-l1', 'sw-l2', 'sw-pill']) { const line = document.createElement('span'); line.className = c; card.append(line); }
      prev.append(card);
      const name = document.createElement('span');
      name.className = 'sw-name';
      name.textContent = th.id === 'custom' ? 'My theme' : th.name;
      b.append(prev, name);
      b.addEventListener('click', () => pickTheme(th.id));
      box.append(b);
    }
  }

  function buildGrads(t) {
    const box = $('grads');
    box.textContent = '';
    for (const p of M.GRADIENTS) {
      if (p.id === 'custom' && s.gradient.preset !== 'custom') continue;   // custom fades are made in More settings
      const g = p.id === 'none' ? null : M.resolveGradient({ gradient: { ...s.gradient, preset: p.id, intensity: 70 } }, t);
      const bg = g ? `linear-gradient(135deg, ${M.rgba(g.from, 0.85)}, ${M.rgba(g.to, 0.85)}), ${t.bg}` : t.bg;
      box.append(chip(p.label, bg, s.gradient.preset === p.id, () => { s.gradient.preset = p.id; refresh(); commit(); }));
    }
    const on = s.gradient.preset !== 'none';
    $('gradRow').hidden = !on;
    $('gradInt').value = String(s.gradient.intensity);
    $('gradNote').textContent = on && t.grad && t.grad.I < t.grad.wanted - 0.03
      ? 'This theme keeps the fade a little softer so writing stays easy to read.'
      : '';
  }

  /** What happens to the background picked on Mathspace (jungle, ones bought with coins). */
  function buildArt() {
    const box = $('siteArt');
    box.textContent = '';
    const opts = [['remove', 'Hide', 'Use my theme / fade instead'], ['keep', 'Show', "Show Mathspace's background as it is"], ['tint', 'Show + fade', "Show Mathspace's background with my fade on top"]];
    for (const [id, label, title] of opts) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.title = title;
      b.setAttribute('aria-pressed', String(s.background.siteArt === id));
      b.addEventListener('click', () => { s.background.siteArt = id; s.background.keepSiteArt = id === 'keep'; refresh(); commit(); });
      box.append(b);
    }
  }

  function buildBars() {
    const box = $('bars');
    box.textContent = '';
    for (const st of M.TOPBAR_STYLES) {
      const preview = M.resolveTheme({ ...s, topbar: { ...s.topbar, style: st.id } }).tb;
      const bg = st.id === 'glass' ? `linear-gradient(${preview.bg}, ${preview.bg}), ${M.gradientCss(M.resolveTheme(s)) || M.resolveTheme(s).bg}` : preview.bg;
      box.append(chip(st.label, bg, s.topbar.style === st.id, () => { s.topbar.style = st.id; refresh(); commit(); }));
    }
    const dots = $('barDots');
    dots.textContent = '';
    dots.hidden = s.topbar.style !== 'color';
    for (const c of M.BAR_PALETTE) {
      dots.append(dot(c.hex, c.name, s.topbar.color === c.hex, () => { s.topbar.style = 'color'; s.topbar.color = c.hex; refresh(); commit(); }));
    }
  }

  function buildAccents(t) {
    const box = $('accents');
    box.textContent = '';
    box.append(dot(null, "Theme's own colour", !s.accent, () => { s.accent = null; refresh(); commit(); }, 'auto'));
    for (const c of M.PALETTE) {
      box.append(dot(c.hex, c.name, s.accent === c.hex, () => { s.accent = c.hex; refresh(); commit(); }));
    }
    // An accent picked in Advanced mode that isn't in the palette still shows as selected.
    if (s.accent && !M.PALETTE.some((c) => c.hex === s.accent)) box.append(dot(s.accent, 'Your colour', true, () => {}));
    return t;
  }

  function buildFonts() {
    const sel = $('font');
    sel.textContent = '';
    sel.append(new Option('Same as theme', THEME_FONT));
    for (const f of M.FONTS) sel.append(new Option(f.label.replace('*', ''), f.value));
  }

  /* ---------- render everything ---------- */
  function refresh() {
    const t = M.store.paint(s);
    document.body.classList.toggle('off', !s.enabled);
    document.body.classList.toggle('advanced', s.advanced);
    $('enabled').checked = s.enabled;

    for (const b of $('themes').children) b.setAttribute('aria-pressed', String(b.dataset.id === s.themeId));
    for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === t.mode));

    buildGrads(t);
    buildArt();
    $('celebrate').checked = s.celebrate;
    buildBars();
    buildAccents(t);

    const fontVal = s.font === null ? THEME_FONT : s.font;
    if (![...$('font').options].some((o) => o.value === fontVal)) $('font').append(new Option('Custom', fontVal));
    $('font').value = fontVal;
    $('radius').value = String(t.radius);

    $('recolorBrand').checked = s.recolorBrand;
    $('debug').checked = s.debug;

    buildChars();
    const showing = s.characters.find((c) => c.id === s.activeCharacter);
    const anyChar = showing || s.characters[0];
    $('charImg').src = anyChar ? pictureFor(anyChar) : M.characterDataUrl(M.DEFAULT_CHARACTER);
    const brand = $('brandImg');
    if (showing) { brand.src = pictureFor(showing); brand.classList.add('char'); }
    else { brand.src = '../../../icons/icon32.png'; brand.classList.remove('char'); }
  }

  /** Quick switch: Mathspace's own avatar, each saved character, and "+" to make one. */
  function buildChars() {
    const box = $('chars');
    box.textContent = '';
    const tile = (label, pressed, onClick, pic, icon) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chr';
      b.title = label;
      if (pressed !== null) b.setAttribute('aria-pressed', String(pressed));
      if (pic) { const img = document.createElement('img'); img.alt = ''; img.src = pic; b.append(img); }
      else { const i = document.createElement('span'); i.className = 'ico'; i.textContent = icon; b.append(i); }
      const n = document.createElement('span');
      n.textContent = label;
      b.append(n);
      b.addEventListener('click', onClick);
      box.append(b);
    };
    tile("Mathspace's own", !s.activeCharacter, () => { s.activeCharacter = null; refresh(); commit(); }, null, 'M');
    for (const c of s.characters) tile(c.name, s.activeCharacter === c.id, () => { s.activeCharacter = c.id; refresh(); commit(); }, pictureFor(c));
    tile(s.characters.length ? 'New / edit' : 'Make one', null, openCharacters, null, '+');
  }

  function openCharacters() {
    chrome.tabs.create({ url: chrome.runtime.getURL('sites/mathspace/options/options.html#character') });
    window.close();
  }

  function pickTheme(id) {
    s.themeId = id;
    if (M.getTheme(id, s).mode === 'dark') s.lastDark = id; else s.lastLight = id;
    refresh();
    commit();
  }

  function bind() {
    $('enabled').addEventListener('change', () => { s.enabled = $('enabled').checked; refresh(); commit(); });
    for (const b of document.querySelectorAll('[data-mode]')) {
      b.addEventListener('click', () => {
        const want = b.dataset.mode;
        let id = want === 'dark' ? s.lastDark : s.lastLight;
        if (M.getTheme(id, s).mode !== want) id = want === 'dark' ? 'dark' : 'light';
        pickTheme(id);
      });
    }
    $('gradInt').addEventListener('input', () => { s.gradient.intensity = Number($('gradInt').value); refresh(); previewOnly(); });
    $('gradInt').addEventListener('change', () => { s.gradient.intensity = Number($('gradInt').value); refresh(); commit(); });
    $('font').addEventListener('change', () => { s.font = $('font').value === THEME_FONT ? null : $('font').value; refresh(); commit(); });
    $('radius').addEventListener('input', () => { s.radius = Number($('radius').value); refresh(); previewOnly(); });
    $('radius').addEventListener('change', () => { s.radius = Number($('radius').value); refresh(); commit(); });
    $('celebrate').addEventListener('change', () => { s.celebrate = $('celebrate').checked; commit(); });
    $('recolorBrand').addEventListener('change', () => { s.recolorBrand = $('recolorBrand').checked; commit(); });
    $('debug').addEventListener('change', () => { s.debug = $('debug').checked; commit(); });
    $('openOptions').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('sites/mathspace/options/options.html') }));
    $('charBtn').addEventListener('click', openCharacters);
  }

  // Changes made elsewhere (the settings page, or the debug panel's close button).
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !changes[M.STORAGE_KEY] || dirty) return;
    const next = M.mergeSettings(changes[M.STORAGE_KEY].newValue);
    const customChanged = JSON.stringify(next.custom) !== JSON.stringify(s.custom);
    s = next;
    if (customChanged) buildThemes();
    refresh();
  });

  /* ---------- boot ---------- */
  buildFonts();
  bind();
  M.store.load().then((data) => {
    s = data.settings;
    avatars = { ...data.avatars };
    buildThemes();
    refresh();
  }).catch((e) => {
    $('status').textContent = `Couldn't load settings: ${e && e.message ? e.message : e}`;
    buildThemes();
    refresh();
  });
})();
