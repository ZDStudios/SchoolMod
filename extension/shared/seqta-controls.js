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
    ['search', 'Quick search', 'Press Ctrl+K or / on SEQTA to jump anywhere'],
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
    function paint() {
      document.documentElement.style.setProperty('--accent', s.accent);
      container.replaceChildren(...[].concat(draw(s, save)));
    }
    paint();
    SM.onSeqtaChange((next) => {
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

  /** Resize a photo to at most 1920px wide as a JPEG data URL, so it stays small in storage. */
  function shrink(fileObj) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1920 / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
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

  /* ---------- navigation: dock or sidebar, and what's in the dock ---------- */
  SM.mountNavControls = (container) =>
    bind(container, (s, save) => {
      const order = s.dock.filter((k) => SM.DOCK_ITEMS.some(([key]) => key === k));
      const all = [...order, ...SM.DOCK_ITEMS.map(([k]) => k).filter((k) => !order.includes(k))];
      const name = (k) => SM.DOCK_ITEMS.find(([key]) => key === k)?.[1] || k;
      const move = (k, d) => {
        const o = [...order];
        const i = o.indexOf(k);
        if (i + d < 0 || i + d >= o.length) return;
        [o[i], o[i + d]] = [o[i + d], o[i]];
        save({ dock: o });
      };
      const dockList = el('ul', { class: 'widgets' + (s.nav === 'dock' ? '' : ' muted-row') }, all.map((k) => {
        const on = order.includes(k);
        const i = order.indexOf(k);
        return el('li', { class: on ? '' : 'off' },
          el('button', { class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': `Show ${name(k)} in the dock`,
            onclick: () => save({ dock: on ? order.filter((x) => x !== k) : [...order, k] }) }),
          el('div', { class: 'label' }, name(k), el('small', {}, on ? `Dock position ${i + 1}` : 'Under "More"')),
          el('div', { class: 'updown' },
            el('button', { class: 'btn icon', 'aria-label': `Move ${name(k)} earlier`, disabled: !on || i === 0, onclick: () => move(k, -1) }, '←'),
            el('button', { class: 'btn icon', 'aria-label': `Move ${name(k)} later`, disabled: !on || i === order.length - 1, onclick: () => move(k, 1) }, '→')));
      }));
      return [
        el('div', { class: 'row' },
          el('div', { class: 'label' }, 'Layout', el('small', {}, "Dock puts SEQTA's menu in a bar along the bottom of the screen. Sidebar keeps it on the left.")),
          el('div', { class: 'seg', role: 'group', 'aria-label': 'Navigation layout' },
            [['dock', 'Dock'], ['side', 'Sidebar']].map(([id, label]) =>
              el('button', { 'aria-pressed': String(s.nav === id), onclick: () => save({ nav: id }) }, label)))),
        toggleRow(s, save, 'games', 'Games', 'An arcade page with six quick games'),
        el('h3', { class: 'sub-h' }, 'In the dock'),
        el('p', { class: 'muted' }, s.nav === 'dock'
          ? 'Choose what sits in the dock and in what order. Everything else is one click away under "More".'
          : 'Switch the layout to Dock to use these.'),
        dockList,
      ];
    });

  /* ---------- sidebar ---------- */
  SM.mountSidebarControls = (container) =>
    bind(container, (s, save) => [
      el('p', { class: 'muted', style: 'margin-top:0' }, "Hide SEQTA pages you never use, from the dock and the sidebar. They're only hidden, not removed: turn them back on any time."),
      el('div', { class: 'checks' }, SM.SEQTA_MENU.map(([key, name]) => {
        const hidden = s.hiddenMenu.includes(key);
        return el('label', { class: 'check' },
          el('input', { type: 'checkbox', checked: !hidden,
            onchange: () => save({ hiddenMenu: hidden ? s.hiddenMenu.filter((k) => k !== key) : [...s.hiddenMenu, key] }) }),
          name);
      })),
    ]);
})(globalThis);
