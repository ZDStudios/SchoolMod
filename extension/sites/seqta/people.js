/*
 * SchoolMod People: everyone SEQTA lets you write a message to, at
 * #?page=/schoolmod-people. Your year first, then every student and the staff.
 *
 * The list is the one SEQTA's own "New message" window loads
 * (/seqta/student/load/message/people): names, year, roll group and house for
 * students, names and titles for staff. It's read in this tab, shown here, and
 * never stored beyond the tab or sent anywhere. The list carries no photos, so
 * everyone is shown with their initials.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const { h, svg } = SM.dom;
  const ROUTE = '/schoolmod-people';
  const SHOW = 120; // cards drawn at once; "Show more" adds the rest

  const ICON = {
    page: '<svg width="24" height="24" viewBox="0 0 24 24"><g style="fill: currentcolor;"><path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-3.3 0-7 1.7-7 4v2h14v-2c0-2.3-3.7-4-7-4zm7.5-2a3.5 3.5 0 1 0-1.2-6.8 5.9 5.9 0 0 1 0 6.6c.4.1.8.2 1.2.2zm1.4 2.1c1.3.8 2.1 1.9 2.1 3.4V19h3v-2c0-1.9-2.4-3.4-5.1-3.9z"/></g></svg>',
    search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  };

  const clean = (s) => String(s ?? '').trim();
  /** Shared inboxes ("Communications - <school>") sit in the staff list with a surname starting "-". */
  const isGroup = (p) => /^\s*-/.test(clean(p.surname));
  /** The name SEQTA shows (staff: with their title, "Mr Sam Lee"), else first + last. */
  const fullName = (p) => (isGroup(p) ? clean(p.firstname) : clean(p.xx_display)) || [clean(p.firstname), clean(p.surname)].filter(Boolean).join(' ') || 'Unknown';
  const TITLES = /^(mr|mrs|ms|miss|mx|dr|fr|sr|br|prof|rev)\.?$/i;
  function initials(p) {
    const words = fullName(p).split(/\s+/).filter((w) => /[a-z]/i.test(w) && !TITLES.test(w));
    const letter = (w) => (w.match(/[a-z]/i) || [''])[0];
    return ((letter(words[0] || '') + (words.length > 1 ? letter(words[words.length - 1]) : '')).toUpperCase()) || '?';
  }
  /** A steady colour per house (or name), so the same house always looks the same. */
  const HUES = ['#89b4fa', '#a6e3a1', '#f9e2af', '#f38ba8', '#cba6f7', '#94e2d5', '#fab387', '#74c7ec'];
  const tint = (key) => HUES[[...String(key)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];
  /** "Y08" or "8" -> "Year 8". */
  const yearLabel = (y) => { const m = /^Y?0*(\d+)$/i.exec(clean(y)); return m ? `Year ${m[1]}` : clean(y); };

  function render(container) {
    let alive = true;
    const state = { tab: 'year', q: '', year: '', house: '', roll: '', shown: SHOW };
    let students = [];
    let staff = [];
    let mine = null; // your own entry in the student list, if found

    const root = h('div', { id: 'sm-people' });
    container.append(root);
    root.append(h('p', { class: 'sm-people-loading' }, 'Loading people…'));

    Promise.all([
      SM.seqtaApi.people('student').catch(() => []),
      SM.seqtaApi.people('staff').catch(() => []),
      SM.seqtaApi.me().catch(() => ({})),
    ]).then(([st, sf, me]) => {
      if (!alive) return;
      students = st;
      staff = sf;
      mine = students.find((p) => String(p.id) === String(me.id))
        || students.find((p) => fullName(p).toLowerCase() === clean(me.name).toLowerCase()) || null;
      if (!mine) state.tab = 'students';
      draw();
    }, () => root.replaceChildren(h('p', { class: 'sm-people-loading' }, "Couldn't load people right now.")));

    function filtered() {
      const q = state.q.toLowerCase();
      const list = state.tab === 'staff' ? staff : state.tab === 'year' && mine ? students.filter((p) => p.year === mine.year) : students;
      return list
        .filter((p) => state.tab === 'staff' || ((!state.year || p.year === state.year) && (!state.house || p.house === state.house) && (!state.roll || p.rollgroup === state.roll)))
        .filter((p) => !q || [fullName(p), p.xx_display, p.rollgroup, p.house, yearLabel(p.year)].some((v) => clean(v).toLowerCase().includes(q)))
        .sort((a, b) => (isGroup(a) - isGroup(b)) || clean(a.surname).localeCompare(clean(b.surname)) || clean(a.firstname).localeCompare(clean(b.firstname)));
    }

    const options = (list, key, label) => {
      const vals = [...new Set(list.map((p) => clean(p[key])).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      return [h('option', { value: '' }, label), ...vals.map((v) => h('option', { value: v }, key === 'year' ? yearLabel(v) : v))];
    };
    const select = (key, label, base) => {
      const el = h('select', { class: 'sm-people-select', 'aria-label': label, onchange: (e) => { state[key === 'rollgroup' ? 'roll' : key] = e.target.value; state.shown = SHOW; drawList(); } }, options(base, key, label));
      el.value = state[key === 'rollgroup' ? 'roll' : key];
      return el;
    };

    let listBox = null;
    let countEl = null;
    function card(p) {
      const isStaff = state.tab === 'staff';
      const you = mine && p === mine;
      const facts = isStaff
        ? [isGroup(p) ? 'Shared inbox' : 'Staff']
        : [yearLabel(p.year), clean(p.rollgroup) && `Roll group ${clean(p.rollgroup)}`, clean(p.house) && `${clean(p.house)} house`, clean(p.campus), clean(p['sub-school'])].filter(Boolean);
      const colour = clean(p.house_colour) || tint(isStaff ? fullName(p) : p.house || fullName(p));
      return h('li', { class: 'sm-person' + (you ? ' you' : ''), style: { '--sm-person': colour } },
        h('span', { class: 'sm-person-avatar', 'aria-hidden': 'true' }, initials(p)),
        h('div', { class: 'sm-person-text' },
          h('b', {}, fullName(p), you ? h('span', { class: 'sm-person-you' }, 'You') : null),
          h('div', { class: 'sm-person-facts' }, facts.map((f) => h('span', {}, f)))));
    }

    function drawList() {
      if (!listBox) return;
      const list = filtered();
      const what = state.tab === 'staff' ? 'staff' : list.length === 1 ? 'student' : 'students';
      countEl.textContent = `${list.length} ${what}${state.tab === 'year' && mine ? ` in ${yearLabel(mine.year)}` : ''}`;
      listBox.replaceChildren(
        list.length ? h('ul', { class: 'sm-people-grid' }, list.slice(0, state.shown).map(card)) : h('p', { class: 'sm-people-empty' }, 'Nobody matches that.'),
        list.length > state.shown ? h('button', { class: 'sm-btn sm-people-more', onclick: () => { state.shown += SHOW * 2; drawList(); } }, `Show more (${list.length - state.shown} left)`) : null);
    }

    function draw() {
      const tabs = [
        mine ? ['year', `My year (${yearLabel(mine.year)})`] : null,
        ['students', `All students · ${students.length}`],
        ['staff', `Staff · ${staff.length}`],
      ].filter(Boolean);
      const search = h('input', { class: 'sm-people-search', type: 'search', placeholder: state.tab === 'staff' ? 'Search staff by name or title' : 'Search by name, roll group or house', value: state.q, 'aria-label': 'Search people',
        oninput: (e) => { state.q = e.target.value; state.shown = SHOW; drawList(); } });
      countEl = h('span', { class: 'sm-people-count' });
      listBox = h('div', {});
      root.replaceChildren(
        h('header', { class: 'sm-people-head' },
          h('div', {},
            h('h1', {}, 'People'),
            h('p', {}, 'Everyone you can message in SEQTA. This list comes from SEQTA and only stays in this tab.')),
          countEl),
        h('div', { class: 'sm-people-tabs', role: 'tablist' }, tabs.map(([id, label]) =>
          h('button', { role: 'tab', 'aria-selected': String(state.tab === id), onclick: () => { state.tab = id; state.year = state.house = state.roll = ''; state.shown = SHOW; draw(); } }, label))),
        h('div', { class: 'sm-people-bar' },
          h('label', { class: 'sm-people-searchwrap' }, svg(ICON.search), search),
          state.tab === 'students' ? select('year', 'Any year', students) : null,
          state.tab !== 'staff' ? select('house', 'Any house', state.tab === 'year' && mine ? students.filter((p) => p.year === mine.year) : students) : null,
          state.tab !== 'staff' ? select('rollgroup', 'Any roll group', state.tab === 'year' && mine ? students.filter((p) => p.year === mine.year) : students) : null),
        listBox);
      drawList();
      search.focus({ preventScroll: true });
    }

    return () => { alive = false; };
  }

  SM.pages.register(ROUTE, {
    id: 'people',
    title: 'People',
    icon: ICON.page,
    enabled: (s) => !!s.people,
    remountOnSettings: false, // keep your search when a setting changes
    render,
  });
})();
