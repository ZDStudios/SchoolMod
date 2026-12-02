/*
 * SchoolMod Home: a start page for SEQTA with your day at a glance.
 *
 * Lives at its own route, #?page=/schoolmod, so it never takes over a page
 * SEQTA itself might use. SEQTA renders unknown routes as an empty page, and
 * Home fills that page. Widgets can be hidden and reordered in place
 * ("Customise"), and the choice is saved with the rest of the SEQTA settings.
 *
 * Remote text (lesson names, notices, assessment titles) only ever goes in via
 * textContent: nothing from SEQTA is inserted as HTML.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const api = () => SM.seqtaApi;
  const sch = () => SM.schedule;

  const ROUTE = '/schoolmod';
  const { h, svg } = SM.dom;
  const go = (path) => SM.pages.go(path);

  const ICONS = {
    refresh: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 15 6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>',
    hide: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
  };

  const relDays = (iso) => {
    const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const n = Math.round((d - today) / 86400000);
    if (n < 0) return { text: n === -1 ? 'Yesterday' : `${-n} days ago`, tone: 'late' };
    if (n === 0) return { text: 'Today', tone: 'soon' };
    if (n === 1) return { text: 'Tomorrow', tone: 'soon' };
    if (n < 7) return { text: d.toLocaleDateString(undefined, { weekday: 'long' }), tone: n <= 3 ? 'soon' : '' };
    return { text: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), tone: '' };
  };

  const greeting = () => {
    const hr = new Date().getHours();
    return hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  };

  /* ---------- widgets ---------- */
  // Each returns { el, tick? }. Loading and error states live inside the card,
  // so one failed request never blanks the whole page.
  function card(id, title, body, extra) {
    return h('section', { class: `sm-card sm-w-${id}`, 'data-widget': id },
      h('header', { class: 'sm-card-head' }, h('h2', {}, title), extra || null),
      body);
  }
  const loading = () => h('div', { class: 'sm-skeleton' }, h('i'), h('i'), h('i'));
  const failed = (what) => h('p', { class: 'sm-empty' }, `Couldn't load ${what} right now.`);
  async function fill(body, what, build) {
    body.replaceChildren(loading());
    try {
      body.replaceChildren(...[].concat(await build()));
    } catch (e) {
      console.warn('[SchoolMod]', what, e);
      body.replaceChildren(failed(what));
    }
  }

  const widgets = {
    now() {
      const body = h('div', { class: 'sm-now' }, loading());
      let lessons = null;
      let reloadAt = 0;
      const reload = () => {
        reloadAt = Date.now() + 5 * 60 * 1000;
        api().lessons().then((l) => { lessons = l; tick(); }, () => { if (!lessons) body.replaceChildren(failed('your timetable')); });
      };
      reload();
      function tick() {
        if (Date.now() > reloadAt) reload(); // cached by day, so this is cheap and picks up tomorrow at midnight
        if (!lessons) return;
        const S = sch();
        const st = S.dayState(lessons);
        const accent = (l) => ({ '--sm-subject': l?.colour || 'var(--sm-accent)' });
        if (st.phase === 'lesson') {
          const c = st.current;
          body.replaceChildren(
            h('div', { class: 'sm-now-main', style: accent(c) },
              h('span', { class: 'sm-now-kicker' }, ['Now', c.period].filter(Boolean).join(' · ')),
              h('strong', { class: 'sm-now-title' }, c.short),
              h('span', { class: 'sm-now-meta' }, [S.range(c.start, c.end), c.room].filter(Boolean).join(' · '))),
            h('div', { class: 'sm-now-clock' },
              h('span', { class: 'sm-now-count' }, S.countdown(st.secondsLeft)),
              h('span', { class: 'sm-now-count-label' }, `left · ends ${S.clock(c.end)}`)),
            h('div', { class: 'sm-now-bar', style: accent(c) }, h('i', { style: { width: `${Math.min(100, st.progress * 100)}%` } })),
            st.next
              ? h('p', { class: 'sm-now-next' }, 'Next: ', h('b', {}, st.next.short), ` ${S.range(st.next.start, st.next.end)}`, st.next.room ? ` in ${st.next.room}` : '')
              : h('p', { class: 'sm-now-next' }, `Last class of the day. School's out at ${S.clock(c.end)}.`));
        } else if (st.phase === 'before' || st.phase === 'break') {
          const n = st.next;
          body.replaceChildren(
            h('div', { class: 'sm-now-main', style: accent(n) },
              h('span', { class: 'sm-now-kicker' }, [st.phase === 'break' ? 'Break' : 'Before school', n.period ? `${n.period} next` : ''].filter(Boolean).join(' · ')),
              h('strong', { class: 'sm-now-title' }, n.short),
              h('span', { class: 'sm-now-meta' }, [S.range(n.start, n.end), n.room].filter(Boolean).join(' · '))),
            h('div', { class: 'sm-now-clock' },
              h('span', { class: 'sm-now-count' }, S.countdown(st.secondsLeft)),
              h('span', { class: 'sm-now-count-label' }, `until ${S.clock(n.start)}`)),
            h('div', { class: 'sm-now-bar', style: accent(n) }, h('i', { style: { width: `${Math.min(100, st.progress * 100)}%` } })));
        } else {
          const n = st.next;
          body.replaceChildren(
            h('div', { class: 'sm-now-main' },
              h('span', { class: 'sm-now-kicker' }, st.phase === 'after' ? 'Done for today' : 'No classes today'),
              h('strong', { class: 'sm-now-title' }, n ? `${S.dayLabel(n.date)}, ${S.clock(n.start)}` : st.phase === 'after' ? 'See you next time' : 'Nothing on your timetable'),
              h('span', { class: 'sm-now-meta' }, n ? `First up: ${n.short}` : 'No more classes on your timetable this week')));
        }
      }
      return { el: card('now', 'Now & next', body), tick };
    },

    // Today's lessons, with arrows to step to yesterday, tomorrow and beyond.
    today() {
      const body = h('div', { class: 'sm-today-body' });
      let offset = 0; // days from today
      let rows = []; // [li, lesson]
      let seq = 0; // the newest load wins if you click quickly

      const prev = h('button', { class: 'sm-day-btn', type: 'button', title: 'Previous day', 'aria-label': 'Previous day', onclick: () => step(-1) }, svg(ICONS.prev));
      const next = h('button', { class: 'sm-day-btn', type: 'button', title: 'Next day', 'aria-label': 'Next day', onclick: () => step(1) }, svg(ICONS.next));
      const back = h('button', { class: 'sm-day-today', type: 'button', hidden: true, onclick: () => { offset = 0; load(); } }, 'Today');
      const el = card('today', "Today's lessons", body,
        h('div', { class: 'sm-day-nav' }, back, prev, next,
          h('a', { class: 'sm-card-link', href: '#?page=/timetable', title: 'Open the timetable' }, svg(ICONS.link))));
      const title = el.querySelector('.sm-card-head h2');
      // Left/right arrow keys step days while the card has focus.
      el.addEventListener('keydown', (e) => {
        if (e.target.closest('input, textarea')) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      });

      const dateAt = (o) => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() + o); };
      function label(o) {
        const d = dateAt(o);
        const short = d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
        if (o === 0) return "Today's lessons";
        if (o === 1) return `Tomorrow · ${short}`;
        if (o === -1) return `Yesterday · ${short}`;
        return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
      }
      function step(by) { offset += by; load(); }

      async function load() {
        const n = ++seq;
        const S = sch();
        const d = dateAt(offset);
        title.textContent = label(offset);
        back.hidden = offset === 0;
        el.dataset.day = offset < 0 ? 'past' : offset > 0 ? 'future' : 'today';
        body.replaceChildren(loading());
        try {
          const list = offset === 0 ? S.dayState(await api().lessons()).today : await api().day(S.ymd(d));
          if (n !== seq) return;
          if (!list.length) {
            rows = [];
            const weekday = d.toLocaleDateString(undefined, { weekday: 'long' });
            return body.replaceChildren(h('p', { class: 'sm-empty' }, offset === 0 ? 'No lessons today.' : `No lessons on ${weekday}.`));
          }
          rows = list.map((l) => [
            h('li', { style: { '--sm-subject': l.colour || 'var(--sm-accent)' } },
              h('span', { class: 'sm-today-time' },
                h('b', {}, S.clock(l.start)),
                h('small', {}, `– ${S.clock(l.end)}`)),
              h('span', { class: 'sm-today-name' },
                l.short,
                l.period ? h('small', {}, S.periodTag(l.period)) : null),
              h('span', { class: 'sm-today-room' }, l.room || '')),
            l,
          ]);
          mark();
          body.replaceChildren(h('ol', { class: 'sm-today' }, rows.map(([li]) => li)));
        } catch (e) {
          console.warn('[SchoolMod] timetable', e);
          if (n === seq) body.replaceChildren(failed('your timetable'));
        }
      }
      // Today only: past lessons fade and the current one lights up as the day goes on.
      function mark() {
        const S = sch();
        const n = new Date();
        const t = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds();
        for (const [li, l] of rows) {
          li.classList.toggle('past', offset === 0 && S.toSecs(l.end) <= t);
          li.classList.toggle('now', offset === 0 && S.toSecs(l.start) <= t && t < S.toSecs(l.end));
        }
      }
      load();
      let last = 0;
      const tick = () => { if (Date.now() - last > 15000) { last = Date.now(); mark(); } };
      return { el, tick };
    },

    due() {
      const body = h('div', {});
      fill(body, 'assessments', async () => {
        // SEQTA's "upcoming" list also carries past-due work from months ago;
        // only show what's due today or later.
        const today = sch().ymd(new Date());
        const list = (await api().upcoming()).filter((a) => String(a.due).slice(0, 10) >= today).slice(0, 6);
        if (!list.length) return h('p', { class: 'sm-empty' }, 'Nothing due. Nice.');
        return h('ul', { class: 'sm-due' }, list.map((a) => {
          const r = relDays(a.due);
          return h('li', { style: { '--sm-subject': a.colour || 'var(--sm-accent)' }, onclick: () => go(a.path), title: 'Open in SEQTA' },
            h('span', { class: 'sm-due-text' }, h('b', {}, a.title), h('small', {}, sch().subjectName(a.subject))),
            h('span', { class: `sm-chip ${r.tone}` }, r.text));
        }));
      });
      return { el: card('due', 'Due soon', body, h('a', { class: 'sm-card-link', href: '#?page=/assessments/upcoming' }, 'All', svg(ICONS.link))) };
    },

    grades() {
      const body = h('div', {});
      fill(body, 'grades', async () => {
        const g = await api().grades();
        if (g.overall == null) return h('p', { class: 'sm-empty' }, 'No marked work yet this term.');
        const R = 46;
        const C = 2 * Math.PI * R;
        const ring = svg(`<svg class="sm-ring" viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="Average ${g.overall}%">
            <circle cx="60" cy="60" r="${R}" class="track"/>
            <circle cx="60" cy="60" r="${R}" class="fill" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - g.overall / 100)}"/>
          </svg>`);
        return h('div', { class: 'sm-grades' },
          h('div', { class: 'sm-grades-ring' }, ring,
            h('div', { class: 'sm-grades-value' }, h('b', {}, `${g.overall}%`), h('small', {}, `${g.count} marked`))),
          h('ul', { class: 'sm-grades-list' }, g.subjects.slice(0, 7).map((s) =>
            h('li', { style: { '--sm-subject': s.colour || 'var(--sm-accent)' } },
              h('span', { class: 'sm-grades-name', title: s.subject }, sch().subjectName(s.subject)),
              h('span', { class: 'sm-grades-bar' }, h('i', { style: { width: `${s.average}%` } })),
              h('span', { class: 'sm-grades-pct' }, `${s.average}%`)))));
      });
      return { el: card('grades', 'Grade average', body) };
    },

    notices() {
      const body = h('div', {});
      fill(body, 'notices', async () => {
        const list = await api().notices();
        if (!list.length) return h('p', { class: 'sm-empty' }, 'No notices today.');
        return h('ul', { class: 'sm-notices' }, list.slice(0, 8).map((n) =>
          h('li', { style: { '--sm-label': n.colour || 'var(--sm-accent)' } },
            h('details', {},
              h('summary', {}, h('span', { class: 'sm-notice-label' }, n.label), h('span', { class: 'sm-notice-title' }, n.title)),
              h('p', {}, n.body)))));
      });
      return { el: card('notices', 'Notices', body, h('a', { class: 'sm-card-link', href: '#?page=/notices' }, 'All', svg(ICONS.link))) };
    },

    shortcuts(settings) {
      const list = (settings.shortcuts || []).filter((s) => /^https:\/\//i.test(s.url || ''));
      const body = list.length
        ? h('div', { class: 'sm-shortcuts' }, list.map((s, i) =>
            h('a', { class: 'sm-shortcut', href: s.url, target: '_blank', rel: 'noopener noreferrer', style: { '--i': i } },
              h('span', { class: 'sm-shortcut-icon' }, (s.name || '?').trim().charAt(0).toUpperCase()),
              h('span', {}, s.name || s.url))))
        : h('p', { class: 'sm-empty' }, 'Add shortcuts in SchoolMod settings.');
      return { el: card('shortcuts', 'Shortcuts', body) };
    },
  };

  /* ---------- page ---------- */
  let settings = null;
  let editing = false;

  /** Draw Home into `container`. Returns a cleanup that stops the clock. */
  function draw(container) {
    let timer = 0;
    const order = settings.homeWidgets.filter((id) => widgets[id]);
    const built = order.map((id) => ({ id, ...widgets[id](settings) }));
    const redraw = () => { clearInterval(timer); container.replaceChildren(); stop = draw(container); };

    const head = h('header', { class: 'sm-home-head' },
      h('div', {},
        h('h1', { class: 'sm-hello' }, greeting(), h('span', { class: 'sm-hello-name' }, '')),
        h('p', { class: 'sm-date' }, new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))),
      h('div', { class: 'sm-home-actions' },
        h('button', { class: 'sm-btn sm-icon-btn', title: 'Refresh', 'aria-label': 'Refresh', onclick: () => { api().clear(); redraw(); } }, svg(ICONS.refresh)),
        h('button', { class: 'sm-btn', 'aria-pressed': String(editing), onclick: () => { editing = !editing; redraw(); } }, editing ? 'Done' : 'Customise')));

    api().me().then((m) => {
      if (m.firstName) head.querySelector('.sm-hello-name').textContent = `, ${m.firstName}`;
    }, () => {});

    const save = async (homeWidgets) => {
      settings = await SM.setSeqta({ homeWidgets });
      redraw();
    };
    const editBar = (id, i, n) => {
      const move = (d) => {
        const o = [...order];
        [o[i], o[i + d]] = [o[i + d], o[i]];
        save(o);
      };
      return h('div', { class: 'sm-edit-bar' },
        h('button', { class: 'sm-icon-btn', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0, onclick: () => move(-1) }, svg(ICONS.up)),
        h('button', { class: 'sm-icon-btn', title: 'Move down', 'aria-label': 'Move down', disabled: i === n - 1, onclick: () => move(1) }, svg(ICONS.down)),
        h('button', { class: 'sm-icon-btn', title: 'Hide', 'aria-label': 'Hide', onclick: () => save(order.filter((w) => w !== id)) }, svg(ICONS.hide)));
    };

    const grid = h('div', { class: 'sm-home-grid' }, built.map(({ id, el }, i) => {
      if (editing) el.prepend(editBar(id, i, order.length));
      return el;
    }));
    const hidden = SM.HOME_WIDGETS.filter((w) => !order.includes(w.id));
    const tray = editing && hidden.length
      ? h('div', { class: 'sm-tray' }, h('span', {}, 'Hidden:'), hidden.map((w) =>
          h('button', { class: 'sm-btn', onclick: () => save([...order, w.id]) }, `+ ${w.name}`)))
      : null;

    container.append(h('div', { id: 'sm-home', class: `sm-home${editing ? ' editing' : ''}` }, head, tray, grid));
    const ticks = built.map((b) => b.tick).filter(Boolean);
    if (ticks.length) timer = setInterval(() => ticks.forEach((t) => t()), 1000);
    let stop = () => clearInterval(timer);
    return () => stop();
  }

  SM.pages.register(ROUTE, {
    id: 'home',
    title: 'Home',
    menuFirst: true,
    icon: '<svg width="24" height="24" viewBox="0 0 24 24"><g style="fill: currentcolor;"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></g></svg>',
    enabled: (s) => !!s.home,
    render(container, s) {
      settings = s;
      return draw(container);
    },
  });

  // Open Home instead of Welcome, but only for the page SEQTA lands on by
  // itself after loading: clicking Welcome later still works.
  let redirected = false;
  SM.home = {
    ROUTE,
    apply(s) {
      settings = s;
      if (redirected || !s.enabled || !s.home || !s.homeAsStart) return;
      redirected = true;
      const landing = () => {
        const page = SM.pages.routeNow();
        return !page || page === '/welcome' || page === '/home';
      };
      if (landing()) go(ROUTE);
      const until = Date.now() + 4000;
      addEventListener('hashchange', function once() {
        if (Date.now() > until) return removeEventListener('hashchange', once);
        if (landing()) go(ROUTE);
      });
    },
  };
})();
