(() => {
  'use strict';
  const M = self.MSMOD;
  const $ = (id) => document.getElementById(id);

  let s = M.mergeSettings(null);
  let upload = '';
  let avatars = {};         // { characterId: uploaded picture } for "use my own picture" characters
  let dirty = false;
  const pictureFor = (c) => M.characterImage(c, avatars[c.id]);
  const showingChar = () => s.characters.find((c) => c.id === s.activeCharacter) || null;

  /* ================= saving ================= */
  async function commit() {
    dirty = false;
    try { await M.store.commit(s); }
    catch (e) { flash($('gMsg'), `Couldn't save: ${e && e.message ? e.message : e}`, 'err'); }
  }
  function previewOnly() { dirty = true; M.store.preview(s); }
  window.addEventListener('pagehide', () => { if (dirty) commit(); });

  function flash(node, text, kind) {
    node.textContent = text;
    node.className = `msg${kind ? ` ${kind}` : ''}`;
  }

  /* ================= little UI builders ================= */
  function button(cls, pressed, onClick, title) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    if (title) { b.title = title; b.setAttribute('aria-label', title); }
    if (pressed !== null) b.setAttribute('aria-pressed', String(!!pressed));
    b.addEventListener('click', onClick);
    return b;
  }
  function pill(label, pressed, onClick) {
    const b = button('pill', pressed, onClick);
    b.textContent = label;
    return b;
  }
  function dot(hex, name, pressed, onClick) {
    const b = button('dot', pressed, onClick, name);
    b.style.setProperty('--c', hex);
    return b;
  }
  function chip(label, background, pressed, onClick) {
    const b = button('chip', pressed, onClick, label);
    b.style.setProperty('--g', background);
    const span = document.createElement('span');
    span.textContent = label;
    b.append(span);
    return b;
  }
  function fill(box, nodes) { box.textContent = ''; box.append(...nodes); }

  /* ================= header / painting ================= */
  function paint() {
    const active = M.store.paint(s);
    M.store.paint({ ...s, themeId: 'custom' }, $('preview'));
    document.body.classList.toggle('advanced', s.advanced);
    $('enabled').checked = s.enabled;
    $('advanced').checked = s.advanced;

    const note = $('activeNote');
    note.textContent = '';
    const b = document.createElement('b');
    b.textContent = s.themeId === 'custom' ? 'My theme' : M.getTheme(s.themeId, s).name;
    note.append('Now using: ', b);
    if (s.gradient.preset !== 'none') note.append(` with the ${M.GRADIENTS.find((g) => g.id === s.gradient.preset).label} fade`);
    if (!s.enabled) note.append(' · MathspaceMod is switched OFF (use the switch at the top right)');

    const brand = $('brandImg');
    if (showingChar()) { brand.src = pictureFor(showingChar()); brand.classList.add('char'); }
    else { brand.src = '../../../icons/icon48.png'; brand.classList.remove('char'); }
    return active;
  }

  /* ================= look ================= */
  function fillThemes() {
    const nodes = [...M.THEMES, M.sanitizeTheme(s.custom)].map((th) => {
      const b = button('swatch', s.themeId === th.id, () => pickTheme(th.id));
      const prev = document.createElement('span');
      prev.className = 'sw-prev';
      for (const [k, v] of Object.entries({ '--b': th.bg, '--s': th.surface, '--t': th.text, '--m': th.muted, '--a': th.accent })) prev.style.setProperty(k, v);
      const card = document.createElement('span');
      card.className = 'sw-card';
      for (const c of ['sw-l1', 'sw-l2', 'sw-pill']) { const l = document.createElement('span'); l.className = c; card.append(l); }
      prev.append(card);
      const name = document.createElement('span');
      name.className = 'sw-name';
      name.textContent = th.id === 'custom' ? 'My theme' : th.name;
      b.append(prev, name);
      return b;
    });
    fill($('themes'), nodes);
  }

  function pickTheme(id) {
    s.themeId = id;
    if (M.getTheme(id, s).mode === 'dark') s.lastDark = id; else s.lastLight = id;
    refresh();
    commit();
  }

  function activateCustom() {
    s.custom = M.sanitizeTheme(s.custom);
    s.themeId = 'custom';
    if (s.custom.mode === 'dark') s.lastDark = 'custom'; else s.lastLight = 'custom';
  }

  /* ================= my theme (simple builder) ================= */
  function buildFromBuilder() {
    s.custom = M.generateTheme(s.builder);
    activateCustom();
    refresh();
    commit();
  }

  function fillBuilder() {
    fill($('bMode'), [
      pill('☀ Light', s.builder.mode === 'light', () => { s.builder.mode = 'light'; buildFromBuilder(); }),
      pill('☾ Dark', s.builder.mode === 'dark', () => { s.builder.mode = 'dark'; buildFromBuilder(); }),
    ]);
    fill($('bColor'), M.PALETTE.map((c) => dot(c.hex, c.name, s.builder.color === c.hex, () => { s.builder.color = c.hex; buildFromBuilder(); })));
    fill($('bStrength'), [
      pill('A little', s.builder.strength === 'soft', () => { s.builder.strength = 'soft'; buildFromBuilder(); }),
      pill('Lots', s.builder.strength === 'bold', () => { s.builder.strength = 'bold'; buildFromBuilder(); }),
    ]);
    const use = $('useCustom');
    const inUse = s.themeId === 'custom';
    use.disabled = inUse;
    use.textContent = inUse ? '✓ Using my theme' : 'Use my theme';
  }

  /* ================= fine-tune (advanced) ================= */
  const colorInputs = {};
  function buildFineTune() {
    const rows = $('colorRows');
    for (const k of M.COLOR_KEYS) {
      const row = document.createElement('div');
      row.className = 'color-row';
      const picker = document.createElement('input');
      picker.type = 'color';
      picker.id = `c_${k}`;
      const hex = document.createElement('input');
      hex.type = 'text';
      hex.maxLength = 9;
      hex.spellcheck = false;
      hex.setAttribute('aria-label', `${M.COLOR_LABELS[k]} colour code`);
      const label = document.createElement('label');
      label.htmlFor = picker.id;
      label.textContent = M.COLOR_LABELS[k];
      row.append(picker, hex, label);
      rows.append(row);
      colorInputs[k] = { picker, hex };
      picker.addEventListener('input', () => editCustom(() => { s.custom[k] = picker.value; }, false));
      picker.addEventListener('change', () => editCustom(() => { s.custom[k] = picker.value; }, true));
      hex.addEventListener('input', () => {
        const c = M.parseColor(hex.value);
        hex.setAttribute('aria-invalid', String(!c));
        if (c) editCustom(() => { s.custom[k] = M.toHex(c); }, false, hex);
      });
      hex.addEventListener('change', () => {
        const c = M.parseColor(hex.value);
        if (c) editCustom(() => { s.custom[k] = M.toHex(c); }, true);
        else { hex.value = s.custom[k]; hex.setAttribute('aria-invalid', 'false'); }
      });
    }
    for (const f of M.FONTS) $('cFont').append(new Option(f.label, f.value));
    $('cName').addEventListener('input', () => editCustom(() => { s.custom.name = $('cName').value; }, false, $('cName')));
    $('cName').addEventListener('change', () => editCustom(() => { s.custom.name = $('cName').value; }, true, $('cName')));
    $('cRadius').addEventListener('input', () => editCustom(() => { s.custom.radius = Number($('cRadius').value); }, false));
    $('cRadius').addEventListener('change', () => editCustom(() => { s.custom.radius = Number($('cRadius').value); }, true));
    $('cFont').addEventListener('change', () => editCustom(() => { s.custom.font = $('cFont').value; }, true));
    $('cShadow').addEventListener('change', () => {
      const v = $('cShadow').value;
      if (v !== '__keep') editCustom(() => { s.custom.shadow = M.SHADOWS[v]; }, true);
    });
    $('useCustom').addEventListener('click', () => { activateCustom(); refresh(); commit(); });
  }

  function editCustom(mutate, final, keepFocus) {
    mutate();
    const keepName = s.custom.name;
    activateCustom();
    if (keepFocus === $('cName')) s.custom.name = keepName.slice(0, 40);
    refresh(keepFocus);
    if (final) commit(); else previewOnly();
  }

  function fillFineTune(skip) {
    const c = M.sanitizeTheme(s.custom);
    for (const k of M.COLOR_KEYS) {
      colorInputs[k].picker.value = c[k];
      if (colorInputs[k].hex !== skip) { colorInputs[k].hex.value = c[k]; colorInputs[k].hex.setAttribute('aria-invalid', 'false'); }
    }
    if ($('cName') !== skip) $('cName').value = s.custom.name;
    $('cRadius').value = String(c.radius);
    $('cRadiusOut').textContent = `${c.radius}px`;
    if (![...$('cFont').options].some((o) => o.value === c.font)) $('cFont').append(new Option(c.font, c.font));
    $('cFont').value = c.font;
    const shadowKey = Object.keys(M.SHADOWS).find((k) => M.SHADOWS[k] === c.shadow);
    $('cShadow').value = shadowKey || '__keep';
    $('cShadow').querySelector('[value="__keep"]').hidden = !!shadowKey;

    const d = M.deriveTheme(c);
    const checks = [
      ['Text on cards', c.text, c.surface, 7, d.text !== c.text],
      ['Text on page', c.text, c.bg, 7, d.text !== c.text],
      ['Muted text on cards', c.muted, c.surface, 4.5, d.muted !== c.muted],
      ['Links on cards', c.accent, c.surface, 4.5, d.link !== c.accent],
      ['Text on accent buttons', d.accentText, c.accent, 4.5, false],
    ];
    const box = $('contrast');
    box.textContent = '';
    for (const [label, fg, bg, min, adjusted] of checks) {
      const ratio = M.contrast(fg, bg);
      const row = document.createElement('div');
      row.className = ratio >= min ? 'pass' : 'warn';
      const l = document.createElement('span');
      l.textContent = label;
      const v = document.createElement('b');
      v.textContent = `${ratio.toFixed(1)}:1 ${ratio >= min ? '✓' : adjusted ? '→ auto-fixed' : '(low)'}`;
      row.append(l, v);
      box.append(row);
    }
  }

  /* ================= gradient ================= */
  function fillGradient(active) {
    const g = s.gradient;
    fill($('gChips'), M.GRADIENTS.map((p) => {
      const r = p.id === 'none' ? null : M.resolveGradient({ gradient: { ...g, preset: p.id, intensity: 70 } }, active);
      const bg = r ? `linear-gradient(135deg, ${M.rgba(r.from, 0.85)}, ${M.rgba(r.to, 0.85)}), ${active.bg}` : active.bg;
      return chip(p.id === 'custom' ? 'My fade' : p.label, bg, g.preset === p.id, () => { g.preset = p.id; refresh(); commit(); });
    }));
    fill($('gType'), M.GRADIENT_TYPES.map((t) => pill(t.label, g.type === t.id, () => {
      g.type = t.id; if (g.preset === 'none') g.preset = 'accent'; refresh(); commit();
    })));
    $('gAngleRow').hidden = g.type === 'radial';
    $('gAngle').value = String(g.angle);
    $('gArrow').style.transform = `rotate(${g.angle - 90}deg)`;

    const setEnd = (key, hex) => {
      if (g.preset !== 'custom') {
        const cur = M.resolveGradient({ gradient: { ...g, preset: g.preset === 'none' ? 'accent' : g.preset, intensity: 50 } }, active);
        if (cur) { g.from = cur.from; g.to = cur.to; }
        g.preset = 'custom';
      }
      g[key] = hex;
      refresh();
      commit();
    };
    fill($('gFromDots'), M.PALETTE.map((c) => dot(c.hex, c.name, g.preset === 'custom' && g.from === c.hex, () => setEnd('from', c.hex))));
    fill($('gToDots'), M.PALETTE.map((c) => dot(c.hex, c.name, g.preset === 'custom' && g.to === c.hex, () => setEnd('to', c.hex))));

    const shown = active.grad || M.resolveGradient({ gradient: { ...g, preset: g.preset === 'none' ? 'accent' : g.preset, intensity: 30 } }, active);
    if (document.activeElement !== $('gFrom')) $('gFrom').value = shown ? shown.from : g.from;
    if (document.activeElement !== $('gTo')) $('gTo').value = shown ? shown.to : g.to;
    $('gInt').value = String(g.intensity);
    $('gCards').checked = g.cards;

    const css = M.gradientCss(active);
    $('gPreview').style.setProperty('--gp-bg', css ? `${css}, ${active.bg}` : active.bg);
    $('gPreview').style.setProperty('--gp-card', active.grad && active.grad.cardI ? getComputedStyle(document.documentElement).getPropertyValue('--msm-card-grad') : 'none');
    flash($('gMsg'), g.preset === 'none' ? 'No fade at the moment. Pick one above.'
      : active.grad && active.grad.I < active.grad.wanted - 0.03 ?'This theme keeps the fade a little softer so writing stays easy to read.' : '');
  }

  function bindGradient() {
    const g = () => s.gradient;
    const on = () => { if (g().preset === 'none') g().preset = 'accent'; };
    $('gAngle').addEventListener('input', () => { g().angle = Number($('gAngle').value); on(); refresh(); previewOnly(); });
    $('gAngle').addEventListener('change', () => { g().angle = Number($('gAngle').value); refresh(); commit(); });
    $('gInt').addEventListener('input', () => { g().intensity = Number($('gInt').value); on(); refresh(); previewOnly(); });
    $('gInt').addEventListener('change', () => { g().intensity = Number($('gInt').value); refresh(); commit(); });
    $('gCards').addEventListener('change', () => { g().cards = $('gCards').checked; on(); refresh(); commit(); });
    for (const [id, key] of [['gFrom', 'from'], ['gTo', 'to']]) {
      const apply = (final) => {
        if (g().preset !== 'custom') {
          const cur = M.resolveTheme(s).grad;
          if (cur) { g().from = cur.from; g().to = cur.to; }
          g().preset = 'custom';
        }
        g()[key] = $(id).value;
        refresh();
        if (final) commit(); else previewOnly();
      };
      $(id).addEventListener('input', () => apply(false));
      $(id).addEventListener('change', () => apply(true));
    }
  }

  /* ================= top bar ================= */
  function fillTopbar(active) {
    fill($('tbChips'), M.TOPBAR_STYLES.map((st) => {
      const tb = M.resolveTheme({ ...s, topbar: { ...s.topbar, style: st.id } }).tb;
      const under = M.gradientCss(active);
      const bg = st.id === 'glass' ? `linear-gradient(${tb.bg}, ${tb.bg}), ${under ? `${under}, ` : ''}${active.bg}` : tb.bg;
      return chip(st.label, bg, s.topbar.style === st.id, () => { s.topbar.style = st.id; refresh(); commit(); });
    }));
    fill($('tbDots'), M.BAR_PALETTE.map((c) => dot(c.hex, c.name, s.topbar.style === 'color' && s.topbar.color === c.hex, () => {
      s.topbar.style = 'color'; s.topbar.color = c.hex; refresh(); commit();
    })));
    const p = $('tbPreview');
    // Bar colour layered over the page background, so "See-through" previews correctly too.
    const pageLayers = [M.gradientCss(active), active.bg].filter(Boolean).join(', ');
    const barLayer = active.tb.bg.includes('gradient(') ? active.tb.bg : `linear-gradient(${active.tb.bg}, ${active.tb.bg})`;
    p.style.setProperty('--tb-bg', `${barLayer}, ${pageLayers}`);
    p.style.setProperty('--tb-text', active.tb.text);
    p.style.setProperty('--tb-muted', active.tb.muted);
    p.style.backdropFilter = active.tb.filter;
    $('tbMe').src = showingChar() ? pictureFor(showingChar()) : '../../../icons/icon48.png';
  }

  /* ================= characters ================= */
  const CHAR_ROWS = [
    ['color', 'skin', 'Skin'],
    ['part', 'shape', 'Face shape'],
    ['part', 'eyes', 'Eyes'],
    ['part', 'mouth', 'Mouth'],
    ['part', 'hair', 'Hair & hats'],
    ['color', 'hairColor', 'Hair & hat colour'],
    ['part', 'extra', 'Extras'],
    ['color', 'shirt', 'Clothes'],
    ['color', 'bg', 'Background'],
  ];

  let editingId = null;       // the saved character shown in the editor
  let editingSrc = '';        // its uncropped uploaded picture (for zoom), loaded when needed
  let editingSrcFor = null;

  function ensureEditing() {
    const c = s.characters.find((x) => x.id === editingId) || s.characters.find((x) => x.id === s.activeCharacter) || s.characters[0] || null;
    editingId = c ? c.id : null;
    if (c && editingSrcFor !== c.id) {
      editingSrcFor = c.id;
      editingSrc = '';
      M.store.getAvatarSourceFor(c.id).then((src) => {
        if (editingSrcFor !== c.id) return;
        editingSrc = src;
        $('chZoom').disabled = !src;
      });
    }
    return c;
  }

  /** Change the character being edited. Editing one also shows it: you want to see what you build. */
  function editChar(mutate, final = true) {
    const c = ensureEditing();
    if (!c) return;
    mutate(c);
    s.activeCharacter = c.id;
    refresh();
    if (final) commit(); else previewOnly();
  }

  function newCharacter() {
    if (s.characters.length >= M.MAX_CHARACTERS) {
      flash($('chMsg'), `You can keep up to ${M.MAX_CHARACTERS} characters. Delete one to make room.`, 'err');
      return;
    }
    const c = M.sanitizeSavedCharacter({ ...M.randomCharacter(), id: M.newCharacterId(), name: `Character ${s.characters.length + 1}` });
    s.characters.push(c);
    s.activeCharacter = c.id;
    editingId = c.id;
    refresh();
    commit();
    flash($('chMsg'), `Made "${c.name}". Give it a name and change anything you like.`, 'ok');
  }

  function badge(text) {
    const b = document.createElement('span');
    b.className = 'ch-badge';
    b.textContent = text;
    return b;
  }

  function fillCharacterList() {
    const cards = [];
    const ms = button('ch-card', null, () => { s.activeCharacter = null; refresh(); commit(); }, 'Show my normal Mathspace avatar');
    const msIcon = document.createElement('span');
    msIcon.className = 'ch-ms';
    msIcon.textContent = 'M';
    const msName = document.createElement('span');
    msName.className = 'ch-n';
    msName.textContent = "Mathspace's own";
    ms.append(msIcon, msName);
    if (!s.activeCharacter) ms.append(badge('Showing'));
    cards.push(ms);
    for (const c of s.characters) {
      const b = button('ch-card', null, () => { editingId = c.id; refresh(); }, `Edit ${c.name}`);
      b.setAttribute('aria-current', String(c.id === editingId));
      const img = document.createElement('img');
      img.alt = '';
      img.src = pictureFor(c);
      const n = document.createElement('span');
      n.className = 'ch-n';
      n.textContent = c.name;
      b.append(img, n);
      if (c.id === s.activeCharacter) b.append(badge('Showing'));
      cards.push(b);
    }
    if (s.characters.length < M.MAX_CHARACTERS) {
      const add = button('ch-card', null, newCharacter, 'Make a new character');
      const plus = document.createElement('span');
      plus.className = 'ch-plus';
      plus.textContent = '+';
      const n = document.createElement('span');
      n.className = 'ch-n';
      n.textContent = 'New character';
      add.append(plus, n);
      cards.push(add);
    }
    fill($('chList'), cards);
  }

  function fillCharacter() {
    fillCharacterList();
    const c = ensureEditing();
    $('chEditor').hidden = !c;
    $('chEmpty').hidden = !!c;
    if (!c) return;
    if (document.activeElement !== $('chName')) $('chName').value = c.name;
    const showing = s.activeCharacter === c.id;
    $('chUse').textContent = showing ? '✓ Showing on Mathspace' : 'Show this one';
    $('chUse').disabled = showing;
    $('chCopy').disabled = s.characters.length >= M.MAX_CHARACTERS;
    $('chImg').src = pictureFor(c);

    const own = c.source === 'upload';
    fill($('chSource'), [
      pill('🎨 Build a character', !own, () => editChar((x) => { x.source = 'built'; })),
      pill('📷 Use my own picture', own, () => {
        editChar((x) => { x.source = 'upload'; });
        if (!avatars[c.id]) flash($('chMsg'), 'Choose a picture to use.');
      }),
    ]);
    $('chParts').hidden = own;
    $('chRandom').hidden = own;
    $('chUploadBox').hidden = !own;
    $('chFileClear').disabled = !avatars[c.id];
    $('chZoom').disabled = !editingSrc;
    if (document.activeElement !== $('chZoom')) $('chZoom').value = String(c.zoom);
    if (own) return;

    const box = $('chParts');
    box.textContent = '';
    for (const [kind, key, label] of CHAR_ROWS) {
      const field = document.createElement('div');
      field.className = 'field';
      const title = document.createElement('span');
      title.className = 'label';
      title.textContent = label;
      const row = document.createElement('div');
      if (kind === 'color') {
        row.className = 'dots';
        for (const hex of M.CHARACTER.colors[key]) row.append(dot(hex, `${label} colour`, c[key] === hex, () => editChar((x) => { x[key] = hex; })));
      } else {
        row.className = 'opts';
        for (const [id, name] of M.CHARACTER.parts[key]) {
          const b = button('opt', c[key] === id, () => editChar((x) => { x[key] = id; }), name);
          const img = document.createElement('img');
          img.alt = '';
          img.src = M.characterDataUrl({ ...c, [key]: id });
          const cap = document.createElement('span');
          cap.textContent = name;
          b.append(img, cap);
          row.append(b);
        }
      }
      field.append(title, row);
      box.append(field);
    }
  }

  /* --- "use my own picture" --- */
  async function loadImage(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }

  /** Shrink a picture so its longest side is at most `max` px (keeps the original for zooming later). */
  function shrink(img, max) {
    const nw = img.naturalWidth || max;
    const nh = img.naturalHeight || max;
    const k = Math.min(1, max / Math.max(nw, nh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(nw * k));
    canvas.height = Math.max(1, Math.round(nh * k));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.88);
  }

  /** Square crop from the middle, zoomed in by `zoom` %, as a small 256 px picture. */
  function cropSquare(img, zoom) {
    const nw = img.naturalWidth || 256;
    const nh = img.naturalHeight || 256;
    const side = Math.min(nw, nh) / (zoom / 100);
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    canvas.getContext('2d').drawImage(img, (nw - side) / 2, (nh - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL('image/webp', 0.9);
  }

  let zoomTimer = 0;
  async function recrop(final) {
    const c = ensureEditing();
    if (!c || !editingSrc) return;
    const img = await loadImage(editingSrc);
    const pic = cropSquare(img, c.zoom);
    avatars[c.id] = pic;
    $('chImg').src = pictureFor(c);
    clearTimeout(zoomTimer);
    // Local storage writes are cheap, but there's no need to save on every slider tick.
    zoomTimer = setTimeout(() => M.store.setAvatarFor(c.id, pic), final ? 0 : 150);
    if (final) { refresh(); commit(); }
  }

  function bindCharacter() {
    $('chName').addEventListener('input', () => {
      const c = ensureEditing();
      if (!c) return;
      c.name = M.cleanCharacterName($('chName').value, c.name);
      fillCharacterList();
      previewOnly();
    });
    $('chName').addEventListener('change', () => {
      const c = ensureEditing();
      if (!c) return;
      c.name = M.cleanCharacterName($('chName').value, c.name);
      refresh();
      commit();
    });
    $('chUse').addEventListener('click', () => {
      const c = ensureEditing();
      if (c) { s.activeCharacter = c.id; refresh(); commit(); }
    });
    $('chCopy').addEventListener('click', async () => {
      const c = ensureEditing();
      if (!c || s.characters.length >= M.MAX_CHARACTERS) return;
      const copy = M.sanitizeSavedCharacter({ ...c, id: M.newCharacterId(), name: `${c.name} copy`.slice(0, 24) });
      s.characters.splice(s.characters.indexOf(c) + 1, 0, copy);
      if (avatars[c.id]) {
        avatars[copy.id] = avatars[c.id];
        await M.store.setAvatarFor(copy.id, avatars[c.id]);
        const src = await M.store.getAvatarSourceFor(c.id);
        if (src) await M.store.setAvatarSourceFor(copy.id, src);
      }
      editingId = copy.id;
      refresh();
      commit();
      flash($('chMsg'), `Made a copy called "${copy.name}".`, 'ok');
    });
    $('chDelete').addEventListener('click', async () => {
      const c = ensureEditing();
      // eslint-disable-next-line no-alert
      if (!c || !confirm(`Delete "${c.name}"? This can't be undone.`)) return;
      const i = s.characters.indexOf(c);
      s.characters.splice(i, 1);
      if (s.activeCharacter === c.id) s.activeCharacter = null;
      delete avatars[c.id];
      await M.store.removeAvatarFor(c.id);
      editingId = (s.characters[i] || s.characters[i - 1] || {}).id || null;
      refresh();
      commit();
      flash($('chMsg'), `Deleted "${c.name}".`);
    });
    $('chRandom').addEventListener('click', () => editChar((x) => {
      const keep = { id: x.id, name: x.name, source: x.source, zoom: x.zoom };
      Object.assign(x, M.randomCharacter(), keep);
      delete x.enabled;
    }));
    $('chFile').addEventListener('change', async () => {
      const c = ensureEditing();
      const file = $('chFile').files && $('chFile').files[0];
      if (!c || !file) return;
      if (!file.type.startsWith('image/')) { flash($('chMsg'), 'That file is not a picture.', 'err'); return; }
      if (file.size > 30 * 1024 * 1024) { flash($('chMsg'), 'That picture is too big (over 30 MB).', 'err'); return; }
      flash($('chMsg'), 'Getting your picture ready…');
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImage(url);
        editingSrc = shrink(img, 640);
        editingSrcFor = c.id;
        await M.store.setAvatarSourceFor(c.id, editingSrc);
        c.zoom = 100;
        c.source = 'upload';
        s.activeCharacter = c.id;
        await recrop(false);
        await M.store.setAvatarFor(c.id, avatars[c.id]);
        flash($('chMsg'), 'Done! Use "Zoom in" if you want it closer.', 'ok');
        refresh();
        commit();
      } catch (_) {
        flash($('chMsg'), "Sorry, that picture couldn't be opened. Try a different one (PNG or JPG works best).", 'err');
      } finally {
        URL.revokeObjectURL(url);
        $('chFile').value = '';
      }
    });
    $('chZoom').addEventListener('input', () => { const c = ensureEditing(); if (c) { c.zoom = Number($('chZoom').value); recrop(false); } });
    $('chZoom').addEventListener('change', () => { const c = ensureEditing(); if (c) { c.zoom = Number($('chZoom').value); recrop(true); } });
    $('chFileClear').addEventListener('click', async () => {
      const c = ensureEditing();
      if (!c) return;
      delete avatars[c.id];
      editingSrc = '';
      await M.store.removeAvatarFor(c.id);
      c.source = 'built';
      flash($('chMsg'), 'Picture removed. This character is a built one again.');
      refresh();
      commit();
    });
  }

  /* ================= background picture ================= */
  async function compressImage(file) {
    if (!file.type.startsWith('image/')) throw new Error('That file is not a picture.');
    if (file.size > 30 * 1024 * 1024) throw new Error('That picture is too big (over 30 MB).');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const nw = img.naturalWidth || 1920;
      const nh = img.naturalHeight || 1080;
      const scale = Math.min(1, 2560 / Math.max(nw, nh));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(nw * scale));
      canvas.height = Math.max(1, Math.round(nh * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      let q = 0.86;
      let out = canvas.toDataURL('image/webp', q);
      while (out.length > 2500000 && q > 0.4) { q -= 0.12; out = canvas.toDataURL('image/webp', q); }
      if (out.length > 4500000) throw new Error('That picture is still too big after shrinking it. Try a smaller one.');
      return out;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function bindBackground() {
    $('bgFile').addEventListener('change', async () => {
      const file = $('bgFile').files && $('bgFile').files[0];
      if (!file) return;
      flash($('bgMsg'), 'Getting your picture ready…');
      try {
        upload = await compressImage(file);
        await M.store.setUpload(upload);
        s.background.source = 'upload';
        flash($('bgMsg'), 'Done! Your picture is now behind Mathspace.', 'ok');
        refresh();
        commit();
      } catch (e) {
        flash($('bgMsg'), e && e.message ? e.message : String(e), 'err');
      } finally {
        $('bgFile').value = '';
      }
    });
    $('bgClear').addEventListener('click', async () => {
      upload = '';
      await M.store.setUpload('');
      s.background.source = 'none';
      flash($('bgMsg'), 'Picture removed.');
      refresh();
      commit();
    });
    $('bgDim').addEventListener('input', () => { s.background.dim = Number($('bgDim').value); refresh(); previewOnly(); });
    $('bgDim').addEventListener('change', () => { s.background.dim = Number($('bgDim').value); refresh(); commit(); });
    for (const r of document.querySelectorAll('input[name="bgSource"]')) {
      r.addEventListener('change', () => {
        if (!r.checked) return;
        if (r.value === 'url' && !M.safeImageUrl(s.background.url, false)) flash($('bgMsg'), 'Paste an https:// picture link first, then press "Use link".', 'err');
        if (r.value === 'upload' && !upload) flash($('bgMsg'), 'Choose a picture first.', 'err');
        s.background.source = r.value;
        refresh();
        commit();
      });
    }
    $('bgUrlApply').addEventListener('click', () => {
      const u = $('bgUrl').value.trim();
      if (!M.safeImageUrl(u, false)) {
        flash($('bgMsg'), 'That link was not accepted. Use a direct https:// link to a picture, with no spaces, quotes or brackets.', 'err');
        return;
      }
      s.background.url = u;
      s.background.source = 'url';
      flash($('bgMsg'), 'Set! If it doesn\'t show on Mathspace, that site may block pictures from other websites. Upload it instead.', 'ok');
      refresh();
      commit();
    });
  }

  function fillBackground(active) {
    const b = s.background;
    for (const r of document.querySelectorAll('input[name="bgSource"]')) r.checked = r.value === b.source;
    if (document.activeElement !== $('bgUrl')) $('bgUrl').value = b.url || '';
    $('bgDim').value = String(b.dim);
    const setArt = (v) => { s.background.siteArt = v; s.background.keepSiteArt = v === 'keep'; refresh(); commit(); };
    fill($('siteArt'), [
      pill('Hide it (use my theme / fade)', b.siteArt === 'remove', () => setArt('remove')),
      pill('Show it', b.siteArt === 'keep', () => setArt('keep')),
      pill('Show it with my fade on top', b.siteArt === 'tint', () => setArt('tint')),
    ]);
    $('bgClear').disabled = b.source === 'none' && !upload;
    const img = M.resolveBackgroundImage(s, upload);
    const thumb = $('bgThumb');
    thumb.classList.toggle('has', !!img);
    thumb.style.backgroundImage = img ? `url("${img}")` : 'none';
    thumb.style.setProperty('--thumb-dim', img ? M.rgba(active.bg, b.dim / 100) : 'transparent');
  }

  /* ================= declutter ================= */
  function buildDeclutter() {
    const box = $('hideList');
    for (const h of M.selectors.hideables) {
      const label = document.createElement('label');
      label.className = 'check';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.hide = h.id;
      cb.addEventListener('change', () => { s.hide[h.id] = cb.checked; commit(); });
      label.append(cb, ` Hide the ${h.label}`);
      box.append(label);
    }
  }

  /* ================= import / export (advanced) ================= */
  function fillExport() {
    const sel = $('exportWhich');
    const prev = sel.value;
    sel.textContent = '';
    sel.append(new Option(`My theme: ${s.custom.name}`, 'custom'));
    for (const t of M.THEMES) sel.append(new Option(t.name, t.id));
    sel.value = prev || (s.themeId === 'custom' ? 'custom' : s.themeId);
    if (!sel.value) sel.value = 'custom';
  }

  function exportJson() {
    const id = $('exportWhich').value;
    const theme = id === 'custom' ? s.custom : M.getTheme(id, s);
    return { name: theme.name, json: JSON.stringify(M.exportTheme(theme), null, 2) };
  }

  function bindTransfer() {
    $('exportDownload').addEventListener('click', () => {
      const { name, json } = exportJson();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = `mathspacemod-${(name || 'theme').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme'}.json`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      flash($('transferMsg'), `Saved ${a.download}.`, 'ok');
    });
    $('exportCopy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(exportJson().json); flash($('transferMsg'), 'Theme JSON copied.', 'ok'); }
      catch (_) { flash($('transferMsg'), 'Copy failed. Use Download instead.', 'err'); }
    });
    $('importFile').addEventListener('change', async () => {
      const file = $('importFile').files && $('importFile').files[0];
      if (!file) return;
      if (file.size > 100 * 1024) { flash($('transferMsg'), 'That file is too big to be a theme (max 100 KB).', 'err'); return; }
      importText(await file.text());
      $('importFile').value = '';
    });
    $('importPaste').addEventListener('click', () => importText($('importText').value));
  }

  function importText(text) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { flash($('transferMsg'), `Not valid JSON: ${e.message}`, 'err'); return; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { flash($('transferMsg'), 'Expected a JSON object.', 'err'); return; }
    const src = obj.colors && typeof obj.colors === 'object' ? { ...obj, ...obj.colors } : obj;
    const valid = M.COLOR_KEYS.filter((k) => typeof src[k] === 'string' && M.parseColor(src[k])).length;
    if (valid < 3) { flash($('transferMsg'), 'This doesn\'t look like a MathspaceMod theme (fewer than 3 valid colours).', 'err'); return; }
    const errors = [];
    if (obj.format && obj.format !== M.THEME_FORMAT) errors.push(`Unknown format "${String(obj.format).slice(0, 40)}". Imported anyway.`);
    s.custom = M.sanitizeTheme(obj, errors);
    activateCustom();
    refresh();
    commit();
    $('importText').value = '';
    flash($('transferMsg'), `Imported “${s.custom.name}” as My theme.${errors.length ? `\nNotes:\n• ${errors.join('\n• ')}` : ''}`, errors.length ? '' : 'ok');
  }

  /* ================= expert + advanced switch ================= */
  function bindExpert() {
    $('enabled').addEventListener('change', () => { s.enabled = $('enabled').checked; refresh(); commit(); });
    $('advanced').addEventListener('change', () => { s.advanced = $('advanced').checked; refresh(); commit(); });
    $('contrastGuard').addEventListener('change', () => { s.contrastGuard = $('contrastGuard').checked; commit(); });
    $('celebrate').addEventListener('change', () => { s.celebrate = $('celebrate').checked; commit(); });
    $('recolorBrand').addEventListener('change', () => { s.recolorBrand = $('recolorBrand').checked; commit(); });
    $('debug').addEventListener('change', () => { s.debug = $('debug').checked; commit(); });
    $('diagrams').addEventListener('change', () => { s.diagrams = $('diagrams').value; commit(); });
    $('resetAll').addEventListener('click', async () => {
      // eslint-disable-next-line no-alert
      if (!confirm('Start over? Every MathspaceMod setting goes back to how it started, and your picture is removed.')) return;
      s = M.mergeSettings(null);
      upload = '';
      avatars = {};
      editingId = null;
      await M.store.setUpload('');
      await M.store.clearAvatars();
      refresh();
      commit();
    });
  }

  function fillExpert() {
    $('contrastGuard').checked = s.contrastGuard;
    $('celebrate').checked = s.celebrate;
    $('recolorBrand').checked = s.recolorBrand;
    $('debug').checked = s.debug;
    $('diagrams').value = s.diagrams;
    for (const cb of document.querySelectorAll('[data-hide]')) cb.checked = !!s.hide[cb.dataset.hide];
  }

  /* ================= refresh ================= */
  function refresh(skip) {
    const active = paint();
    fillThemes();
    fillBuilder();
    fillFineTune(skip);
    fillGradient(active);
    fillTopbar(active);
    fillCharacter();
    fillBackground(active);
    fillExport();
    fillExpert();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (dirty) return;
    if (area === 'sync' && changes[M.STORAGE_KEY]) {
      const next = M.mergeSettings(changes[M.STORAGE_KEY].newValue);
      if (JSON.stringify(next) === JSON.stringify(s)) return;
      s = next;
      refresh(document.activeElement);
    }
    if (area === 'local' && changes[M.BG_UPLOAD_KEY]) { upload = changes[M.BG_UPLOAD_KEY].newValue || ''; refresh(document.activeElement); }
    if (area === 'local' && changes[M.AVATAR_LIB_KEY] && document.activeElement !== $('chZoom')) { avatars = { ...(changes[M.AVATAR_LIB_KEY].newValue || {}) }; refresh(document.activeElement); }
  });

  /* ================= boot ================= */
  $('version').textContent = `v${M.VERSION}`;
  buildFineTune();
  buildDeclutter();
  bindGradient();
  bindCharacter();
  bindBackground();
  bindTransfer();
  bindExpert();
  M.store.load().then(async (data) => {
    s = data.settings;
    upload = data.upload;
    avatars = { ...data.avatars };
    refresh();
    if (location.hash) requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: 'instant' }));
  }).catch((e) => {
    refresh();
    flash($('gMsg'), `Couldn't load settings: ${e && e.message ? e.message : e}`, 'err');
  });
})();
