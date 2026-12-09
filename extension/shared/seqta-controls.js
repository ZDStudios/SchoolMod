/*
 * SEQTA settings controls, shared by the popup and the options page.
 * Every change saves straight away; the open SEQTA tab updates live through
 * chrome.storage.onChanged, so nothing needs reloading.
 *
 *   SM.mountSeqtaControls(el, { compact })  theme, accent, main switches (+ look in options)
 *   SM.mountHomeControls(el)                Home page widgets and shortcuts (options)
 *   SM.mountSidebarControls(el)             hide SEQTA menu items (options)
 */
(function (root) {
  'use strict';
  const SM = root.SM;

  const TOGGLES = [
    ['enabled', 'SchoolMod on SEQTA', 'Turn off to see SEQTA exactly as normal'],
    ['bellPill', 'Class countdown', 'Time left in your lesson, from your own timetable'],
    ['extrasEverywhere', 'Countdown and bell on every page', 'Off: the countdown shows on Home only and the bell sits in the dock'],
    ['assessAverage', 'Averages on Assessments', "Your subject's average at the top of its assessments, and your overall average on Upcoming"],
    ['weightedAverages', 'Weighted averages', "Weight each task by its weighting, read from the task's printable coversheet (like SEQTA's Print button). Click a task's weight to set your own"],
    ['search', 'Quick search', 'Press Ctrl+K or / on SEQTA to jump anywhere'],
    ['skin', "Restyle SEQTA's pages", 'Messages, Courses, Assessments, Documents, Notices and Reports redesigned, not just recoloured'],
    ['notifications', 'SchoolMod notifications', "A new bell and panel in place of SEQTA's"],
    ['brand', 'SchoolMod logo', 'In the browser tab, the sidebar and next to the page title'],
    ['animations', 'Animations', 'Slow-moving background and page fades'],
    ['compactMenu', 'Compact menu', 'Tighter sidebar, more fits on screen'],
    ['roundedCards', 'Rounded cards', 'Softer corners on dashboard cards (Classic look)'],
    ['hideMessageOfTheDay', 'Hide message of the day', ''],
    ['hideSentenceGenerator', 'Hide sentence generator', ''],
  ];

  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'style') n.style.cssText = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
    return n;
  };
  SM.el = el;

  /**
   * Shared plumbing: load settings, re-render on change, and skip the echo of
   * our own saves (re-rendering for those would throw away keyboard focus).
   */
  async function bind(container, draw) {
    let s = await SM.getSeqta();
    const save = async (patch) => {
      s = await SM.setSeqta(patch);
      paint();
    };
    let painting = 0;
    let painted = false;
    async function paint() {
      const n = ++painting;
      if (location.protocol === 'chrome-extension:') document.documentElement.style.setProperty('--accent', s.accent);
      const out = await draw(s, save);
      if (n === painting) container.replaceChildren(...[].concat(out).filter(Boolean)); // a newer paint wins
      painted = true;
    }
    paint();
    const stop = SM.onSeqtaChange((next) => {
      // Inside SEQTA these controls live on a page that comes and goes: once
      // it's gone, stop listening.
      if (!container.isConnected && painted) return stop();
      if (JSON.stringify(next) === JSON.stringify(s)) return;
      s = next;
      paint();
    });
  }

  const toggleRow = (s, save, key, label, hint) =>
    el('div', { class: 'row' },
      el('div', { class: 'label' }, label, hint ? el('small', {}, hint) : null),
      el('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!s[key]), 'aria-label': label, onclick: () => save({ [key]: !s[key] }) }));

  /* ---------- theme, accent, look, switches ---------- */
  SM.mountSeqtaControls = (container, opts = {}) =>
    bind(container, (s, save) => {
      const themes = el('div', { class: 'themes', role: 'group', 'aria-label': 'Theme' },
        SM.THEMES.map((t) =>
          el('button', { class: 'theme', 'aria-pressed': String(s.theme === t.id), title: t.name, onclick: () => save({ theme: t.id }) },
            el('i', { style: `background: linear-gradient(135deg, ${t.swatch[0]} 55%, ${t.swatch[1]} 55%)` }),
            el('span', {}, t.name.replace('SEQTA default', 'Default')))));

      const accents = el('div', { class: 'accents', role: 'group', 'aria-label': 'Accent colour' },
        SM.ACCENTS.map((c) =>
          el('button', { class: 'accent', title: c, 'aria-pressed': String(s.accent === c), style: `background:${c};color:${c}`, onclick: () => save({ accent: c }) })));

      const parts = [themes, accents];

      if (!opts.compact) {
        parts.push(
          el('div', { class: 'row' },
            el('div', { class: 'label' }, 'Look', el('small', {}, 'Glass puts see-through cards and the dock over a background. Classic just recolours.')),
            el('div', { class: 'seg', role: 'group', 'aria-label': 'Look' },
              [['glass', 'Glass'], ['classic', 'Classic']].map(([id, name]) =>
                el('button', { 'aria-pressed': String(s.look === id), onclick: () => save({ look: id }) }, name)))),
          wallpaperPicker(s, save));
      }

      const keys = opts.compact ? TOGGLES.slice(0, 2) : TOGGLES;
      parts.push(el('div', {}, keys.map(([k, label, hint]) => toggleRow(s, save, k, label, hint))));
      return parts;
    });

  function wallpaperPicker(s, save) {
    const disabled = s.look !== 'glass';
    const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const url = await shrink(f);
        await chrome.storage.local.set({ [SM.KEYS.wallpaperImage]: url });
        save({ wallpaper: 'image' });
      } catch {
        alert("Couldn't use that picture. Try a JPG or PNG.");
      }
    } });
    return el('div', { class: 'row' + (disabled ? ' muted-row' : '') },
      el('div', { class: 'label' }, 'Background', el('small', {}, disabled ? 'Switch to the Glass look to use a background' : 'Behind the sidebar and cards')),
      el('div', { class: 'walls' },
        SM.WALLPAPERS.map((w) =>
          el('button', {
            class: `wall wall-${w.id}`,
            'aria-pressed': String(s.wallpaper === w.id),
            disabled,
            title: w.name,
            onclick: () => (w.id === 'image' ? file.click() : save({ wallpaper: w.id })),
          }, w.name)),
        file));
  }

  /**
   * Resize a picture to at most `max` px as a JPEG data URL, so it stays small
   * in storage. `square` centre-crops it first (profile pictures).
   */
  function shrink(fileObj, max = 1920, square = false) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = square ? (img.width - side) / 2 : 0;
        const sy = square ? (img.height - side) / 2 : 0;
        const sw = square ? side : img.width;
        const sh = square ? side : img.height;
        const scale = Math.min(1, max / sw);
        const c = document.createElement('canvas');
        c.width = Math.round(sw * scale);
        c.height = Math.round(sh * scale);
        c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(fileObj);
    });
  }

  /* ---------- Home page ---------- */
  SM.mountHomeControls = (container) =>
    bind(container, (s, save) => {
      const order = s.homeWidgets.filter((id) => SM.HOME_WIDGETS.some((w) => w.id === id));
      const all = [...order, ...SM.HOME_WIDGETS.map((w) => w.id).filter((id) => !order.includes(id))];
      const move = (id, d) => {
        const o = [...order];
        const i = o.indexOf(id);
        const j = i + d;
        if (i < 0 || j < 0 || j >= o.length) return;
        [o[i], o[j]] = [o[j], o[i]];
        save({ homeWidgets: o });
      };

      const widgets = el('ul', { class: 'widgets' }, all.map((id) => {
        const w = SM.HOME_WIDGETS.find((x) => x.id === id);
        const on = order.includes(id);
        const i = order.indexOf(id);
        return el('li', { class: on ? '' : 'off' },
          el('button', { class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': `Show ${w.name}`,
            onclick: () => save({ homeWidgets: on ? order.filter((x) => x !== id) : [...order, id] }) }),
          el('div', { class: 'label' }, w.name, el('small', {}, w.hint)),
          el('div', { class: 'updown' },
            el('button', { class: 'btn icon', 'aria-label': `Move ${w.name} up`, disabled: !on || i === 0, onclick: () => move(id, -1) }, '↑'),
            el('button', { class: 'btn icon', 'aria-label': `Move ${w.name} down`, disabled: !on || i === order.length - 1, onclick: () => move(id, 1) }, '↓')));
      }));

      const shortcuts = el('div', { class: 'shortcuts' },
        s.shortcuts.map((sc, i) =>
          el('div', { class: 'sc-row' },
            el('input', { class: 'input', value: sc.name, placeholder: 'Name', 'aria-label': 'Shortcut name',
              onchange: (e) => save({ shortcuts: s.shortcuts.map((x, j) => (j === i ? { ...x, name: e.target.value.trim() } : x)) }) }),
            el('input', { class: 'input', value: sc.url, placeholder: 'https://…', 'aria-label': 'Shortcut address',
              onchange: (e) => {
                const url = e.target.value.trim();
                // https only: these open from inside SEQTA, so no javascript: or data: links.
                if (url && !/^https:\/\/[^\s]+$/i.test(url)) { e.target.setCustomValidity('Use an https:// address'); e.target.reportValidity(); return; }
                e.target.setCustomValidity('');
                save({ shortcuts: s.shortcuts.map((x, j) => (j === i ? { ...x, url } : x)) });
              } }),
            el('button', { class: 'btn icon', 'aria-label': `Remove ${sc.name || 'shortcut'}`, onclick: () => save({ shortcuts: s.shortcuts.filter((_, j) => j !== i) }) }, '×'))),
        s.shortcuts.length < 12
          ? el('button', { class: 'btn', onclick: () => save({ shortcuts: [...s.shortcuts, { name: '', url: '' }] }) }, '+ Add shortcut')
          : null);

      return [
        toggleRow(s, save, 'home', 'SchoolMod Home', 'Adds a Home page to the top of the SEQTA menu'),
        toggleRow(s, save, 'homeAsStart', 'Open Home first', 'Show Home instead of Welcome when SEQTA opens'),
        el('h3', { class: 'sub-h' }, 'Widgets'),
        el('p', { class: 'muted' }, 'Turn widgets on or off and change their order. You can also do this on the Home page itself with "Customise".'),
        widgets,
        el('h3', { class: 'sub-h' }, 'Shortcuts'),
        shortcuts,
      ];
    });

  /* ---------- navigation: dock or sidebar, and everything in the dock ----------
   * Built from THIS school's SEQTA menu (SM.getMenu), so a school without
   * Direqt Messages never sees it, and pages a school adds show up here. */
  SM.mountNavControls = (container) =>
    bind(container, async (s, save) => {
      const menu = await SM.getMenu();
      const cat = SM.dockCatalogue(menu, s);
      const order = SM.dockOrder(menu, s);
      const rest = cat.filter((i) => !order.includes(i.key));
      const label = (i) => (s.dockLabels || {})[i.key] || i.label;
      const setOrder = (o) => save({ dock: o });

      // Drag to reorder. Rows carry their key; dropping onto a row puts the
      // dragged item before it (or after it, in the lower half).
      let dragKey = null;
      const row = (i, inDock) => {
        const at = order.indexOf(i.key);
        const li = el('li', {
          class: 'dock-row' + (inDock ? '' : ' off'),
          draggable: inDock ? 'true' : null,
          'data-key': i.key,
          ondragstart: (e) => { dragKey = i.key; e.dataTransfer.effectAllowed = 'move'; li.classList.add('dragging'); },
          ondragend: () => { dragKey = null; li.classList.remove('dragging'); },
          ondragover: (e) => { if (dragKey && inDock) { e.preventDefault(); li.classList.add('drop'); } },
          ondragleave: () => li.classList.remove('drop'),
          ondrop: (e) => {
            e.preventDefault();
            li.classList.remove('drop');
            if (!dragKey || dragKey === i.key) return;
            const o = order.filter((k) => k !== dragKey);
            const r = li.getBoundingClientRect();
            const after = e.clientY > r.top + r.height / 2;
            o.splice(o.indexOf(i.key) + (after ? 1 : 0), 0, dragKey);
            setOrder(o);
          },
        },
        el('span', { class: 'grip', 'aria-hidden': 'true' }, inDock ? '⠿' : ''),
        el('button', { class: 'switch', role: 'switch', 'aria-checked': String(inDock), 'aria-label': `Show ${label(i)} in the dock`,
          onclick: () => setOrder(inDock ? order.filter((k) => k !== i.key) : [...order, i.key]) }),
        el('div', { class: 'label' },
          el('input', { class: 'input name', value: label(i), placeholder: i.label, 'aria-label': `Name for ${i.label}`,
            onchange: (e) => {
              const v = e.target.value.trim();
              const labels = { ...(s.dockLabels || {}) };
              if (!v || v === i.label) delete labels[i.key]; else labels[i.key] = v.slice(0, 24);
              save({ dockLabels: labels });
            } }),
          el('small', {}, i.kind === 'link' ? i.url : i.kind === 'schoolmod' ? 'SchoolMod page' : `SEQTA page${label(i) !== i.label ? ` (was "${i.label}")` : ''}`)),
        el('div', { class: 'updown' },
          inDock ? el('button', { class: 'btn icon', 'aria-label': `Move ${label(i)} earlier`, disabled: at === 0, onclick: () => { const o = [...order]; [o[at - 1], o[at]] = [o[at], o[at - 1]]; setOrder(o); } }, '←') : null,
          inDock ? el('button', { class: 'btn icon', 'aria-label': `Move ${label(i)} later`, disabled: at === order.length - 1, onclick: () => { const o = [...order]; [o[at + 1], o[at]] = [o[at], o[at + 1]]; setOrder(o); } }, '→') : null,
          i.kind === 'link'
            ? el('button', { class: 'btn icon', 'aria-label': `Delete ${label(i)}`, onclick: () => save({
                dockLinks: s.dockLinks.filter((l) => 'link:' + l.id !== i.key),
                dock: order.filter((k) => k !== i.key),
              }) }, '×')
            : null));
        return li;
      };

      const newName = el('input', { class: 'input', placeholder: 'Name, e.g. Clickview', 'aria-label': 'New link name' });
      const newUrl = el('input', { class: 'input', placeholder: 'https://…', 'aria-label': 'New link address' });
      const addLink = () => {
        const url = newUrl.value.trim();
        if (!/^https:\/\/\S+$/i.test(url)) { newUrl.setCustomValidity('Use an https:// address'); newUrl.reportValidity(); return; }
        const id = Date.now().toString(36);
        save({
          dockLinks: [...(s.dockLinks || []), { id, name: newName.value.trim().slice(0, 24) || new URL(url).hostname, url }],
          dock: [...order, 'link:' + id],
        });
      };

      return [
        el('div', { class: 'row' },
          el('div', { class: 'label' }, 'Layout', el('small', {}, "Dock puts SEQTA's menu in a bar along the bottom of the screen. Sidebar keeps it on the left.")),
          el('div', { class: 'seg', role: 'group', 'aria-label': 'Navigation layout' },
            [['dock', 'Dock'], ['side', 'Sidebar']].map(([id, name]) =>
              el('button', { 'aria-pressed': String(s.nav === id), onclick: () => save({ nav: id }) }, name)))),
        toggleRow(s, save, 'games', 'Games', 'An arcade page with 14 quick games'),
        toggleRow(s, save, 'people', 'People', 'Everyone in your year, every student and the staff: the people you can message'),
        el('h3', { class: 'sub-h' }, 'In the dock'),
        el('p', { class: 'muted' }, 'Drag to reorder, or use the arrows. Click a name to rename it. Switched-off pages are one click away under "More".'),
        el('ul', { class: 'dock-list' }, order.map((k) => cat.find((i) => i.key === k)).filter(Boolean).map((i) => row(i, true))),
        rest.length ? el('h3', { class: 'sub-h' }, 'Not in the dock') : null,
        rest.length ? el('ul', { class: 'dock-list' }, rest.map((i) => row(i, false))) : null,
        el('h3', { class: 'sub-h' }, 'Add your own link'),
        el('div', { class: 'sc-row' }, newName, newUrl, el('button', { class: 'btn primary', onclick: addLink }, 'Add')),
        el('div', { class: 'row' },
          el('div', { class: 'label' }, 'Start again', el('small', {}, "Put the dock back to SchoolMod's choice for your school")),
          el('button', { class: 'btn', onclick: () => save({ dock: null, dockLabels: {} }) }, 'Reset dock')),
      ];
    });

  /* ---------- hide pages (applies to the dock and the sidebar) ---------- */
  SM.mountSidebarControls = (container) =>
    bind(container, async (s, save) => {
      const menu = await SM.getMenu();
      return [
        el('p', { class: 'muted', style: 'margin-top:0' }, "Hide SEQTA pages you never use. They're only hidden, not removed: turn them back on any time."),
        el('div', { class: 'checks' }, menu.map(({ key, label }) => {
          const hidden = s.hiddenMenu.includes(key);
          return el('label', { class: 'check' },
            el('input', { type: 'checkbox', checked: !hidden,
              onchange: () => save({ hiddenMenu: hidden ? s.hiddenMenu.filter((k) => k !== key) : [...s.hiddenMenu, key] }) }),
            label);
        })),
      ];
    });

  /* ---------- profile picture ---------- */
  SM.mountProfileControls = (container) =>
    bind(container, async (s, save) => {
      const local = await chrome.storage.local.get(SM.KEYS.avatarImage).catch(() => ({}));
      const custom = local[SM.KEYS.avatarImage] || '';
      const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          await chrome.storage.local.set({ [SM.KEYS.avatarImage]: await shrink(f, 256, true) });
          save({ avatar: 'custom' });
        } catch {
          alert("Couldn't use that picture. Try a JPG or PNG.");
        }
      } });
      return [
        el('p', { class: 'muted', style: 'margin-top:0' }, 'Shown in the dock. Your picture stays on this computer.'),
        el('div', { class: 'avatars' },
          SM.AVATARS.map((a) =>
            el('button', { class: 'avatar-choice', 'aria-pressed': String(s.avatar === a.id),
              onclick: () => (a.id === 'custom' && !custom ? file.click() : save({ avatar: a.id })) },
              el('span', { class: `avatar-preview av-${a.id}`, style: a.id === 'custom' && custom ? `background-image:url("${custom}")` : null },
                a.id === 'initials' ? 'AB' : a.id === 'photo' ? '📷' : custom ? '' : '+'),
              el('span', {}, a.name)))),
        el('button', { class: 'btn', onclick: () => file.click() }, custom ? 'Choose a different picture' : 'Upload a picture'),
        file,
      ];
    });
})(globalThis);
