/*
 * SEQTA settings controls, shared by the popup and the options page.
 * Every change saves straight away; the open SEQTA tab updates live through
 * chrome.storage.onChanged, so nothing needs reloading.
 */
(function (root) {
  'use strict';
  const SM = root.SM;

  const TOGGLES = [
    ['enabled', 'SchoolMod on SEQTA', 'Turn off to see SEQTA exactly as normal'],
    ['bellPill', 'Bell countdown', 'Live time left in the current period'],
    ['compactMenu', 'Compact menu', 'Tighter sidebar, more fits on screen'],
    ['roundedCards', 'Rounded cards', 'Softer corners on dashboard cards'],
    ['hideMessageOfTheDay', 'Hide message of the day', ''],
    ['hideSentenceGenerator', 'Hide sentence generator', ''],
  ];

  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style') n.style.cssText = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const k of kids) if (k != null) n.append(k);
    return n;
  };

  /** Render the controls into `container`. `opts.compact` shows fewer toggles (popup). */
  SM.mountSeqtaControls = async function (container, opts = {}) {
    let s = await SM.getSeqta();
    const save = async (patch) => {
      s = await SM.setSeqta(patch);
      render();
    };

    function render() {
      document.documentElement.style.setProperty('--accent', s.accent);
      container.replaceChildren();

      const themes = el('div', { class: 'themes', role: 'group', 'aria-label': 'Theme' });
      for (const t of SM.THEMES) {
        themes.append(
          el('button', { class: 'theme', 'aria-pressed': String(s.theme === t.id), title: t.name, onclick: () => save({ theme: t.id }) },
            el('i', { style: `background: linear-gradient(135deg, ${t.swatch[0]} 55%, ${t.swatch[1]} 55%)` }),
            el('span', {}, t.name.replace('SEQTA default', 'Default')))
        );
      }

      const accents = el('div', { class: 'accents', role: 'group', 'aria-label': 'Accent colour' });
      for (const c of SM.ACCENTS) {
        accents.append(el('button', { class: 'accent', title: c, 'aria-pressed': String(s.accent === c), style: `background:${c};color:${c}`, onclick: () => save({ accent: c }) }));
      }

      const rows = el('div', {});
      const toggles = opts.compact ? TOGGLES.slice(0, 2) : TOGGLES;
      for (const [key, label, hint] of toggles) {
        const sw = el('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!s[key]), 'aria-label': label, onclick: () => save({ [key]: !s[key] }) });
        rows.append(el('div', { class: 'row' }, el('div', { class: 'label' }, label, hint ? el('small', {}, hint) : null), sw));
      }

      container.append(themes, accents, rows);
    }

    render();
    // Keep in sync if the other page (popup vs options) changes something.
    SM.onSeqtaChange((next) => {
      // Our own saves echo back here too; re-rendering for those would throw
      // away keyboard focus on every toggle.
      if (JSON.stringify(next) === JSON.stringify(s)) return;
      s = next;
      render();
    });
  };
})(globalThis);
