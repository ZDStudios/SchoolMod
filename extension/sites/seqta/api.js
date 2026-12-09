/*
 * SchoolMod: reading your own data from SEQTA, for the home page and countdown.
 *
 * These are the same JSON requests SEQTA's own pages make, sent from the SEQTA
 * tab with its existing session. Nothing goes anywhere except back to your
 * school's SEQTA server, and nothing is ever written to it.
 *
 * Results are cached in this tab's sessionStorage for a few minutes (gone when
 * the tab closes), so moving between pages doesn't re-download everything.
 */
(function (root) {
  'use strict';
  const SM = (root.SM = root.SM || {});
  const PREFIX = 'schoolmod:cache:';
  const MIN = 60 * 1000;

  async function post(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify(body || {}),
    });
    if (!res.ok) throw new Error(`SEQTA ${path} -> HTTP ${res.status}`);
    const json = await res.json();
    return json.payload;
  }

  // In-flight requests are shared, so the home page's widgets asking for the
  // same thing at once make one request, not five.
  const inflight = new Map();
  async function cached(key, ttl, load) {
    const k = PREFIX + key;
    try {
      const hit = JSON.parse(sessionStorage.getItem(k) || 'null');
      if (hit && Date.now() - hit.t < ttl) return hit.v;
    } catch { /* storage blocked or corrupt: just reload */ }
    if (inflight.has(k)) return inflight.get(k);
    const p = load()
      .then((v) => {
        try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch { /* full: fine */ }
        return v;
      })
      .finally(() => inflight.delete(k));
    inflight.set(k, p);
    return p;
  }

  const ymd = (d) => SM.schedule.ymd(d);
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

  /** { id, uuid, name, firstName } for the signed-in student. */
  const me = () =>
    cached('me2', 6 * 60 * MIN, async () => {
      const p = await post('/seqta/student/login', { mode: 'normal', query: null, redirect_url: location.origin + '/' });
      const name = p?.userDesc || '';
      return { id: p?.id, uuid: p?.personUUID || '', name, firstName: name.split(/\s+/)[0] || '' };
    });

  /**
   * Your SEQTA photo as an object URL (or '' if the school has none). Kept
   * for the life of the tab: it's the same picture SEQTA shows you.
   */
  let photoUrl = null;
  const photo = () =>
    (photoUrl ??= (async () => {
      const { uuid } = await me();
      if (!uuid) return '';
      const res = await fetch(`/seqta/student/photo/get?format=low&uuid=${encodeURIComponent(uuid)}`, { credentials: 'same-origin' });
      const type = res.headers.get('content-type') || '';
      if (!res.ok || !type.startsWith('image/')) return '';
      return URL.createObjectURL(await res.blob());
    })().catch(() => ''));

  /** Lessons on one day ("2026-12-03"), for stepping through days on Home. */
  const day = (date) =>
    cached('day:' + date, 10 * MIN, async () => {
      const [{ id }, cols] = await Promise.all([me(), colours().catch(() => ({}))]);
      const tt = await post('/seqta/student/load/timetable', { from: date, until: date, student: id });
      return SM.schedule.lessonsFrom(tt?.items || [], cols).filter((l) => l.date === date);
    });

  /** Subject code -> the colour you picked in SEQTA's timetable ("timetable.subject.colour.8SCI2"). */
  const colours = () =>
    cached('colours', 60 * MIN, async () => {
      const { id } = await me();
      const prefs = await post('/seqta/student/load/prefs', { request: 'userPrefs', asArray: true, user: id });
      const out = {};
      for (const p of Array.isArray(prefs) ? prefs : []) {
        const m = /^timetable\.subject\.colour\.(.+)$/.exec(p.name || '');
        if (m && /^#[0-9a-f]{3,8}$/i.test(p.value || '')) out[m[1]] = p.value;
      }
      return out;
    });

  /** Lessons from today through the next week (enough to know when school next starts). */
  const lessons = () =>
    cached('lessons:' + ymd(new Date()), 10 * MIN, async () => {
      const [{ id }, cols] = await Promise.all([me(), colours().catch(() => ({}))]);
      const now = new Date();
      const tt = await post('/seqta/student/load/timetable', { from: ymd(now), until: ymd(addDays(now, 8)), student: id });
      return SM.schedule.lessonsFrom(tt?.items || [], cols);
    });

  /** Subjects in the current period ("active" in SEQTA's own terms). */
  const subjects = () =>
    cached('subjects', 60 * MIN, async () => {
      const periods = await post('/seqta/student/load/subjects', {});
      const list = Array.isArray(periods) ? periods : [];
      const active = list.filter((p) => p.active);
      // Between school years SEQTA marks no period active: use the newest one
      // ("2026S2" sorts after "2026S1"), not whichever happens to be listed last.
      const newest = [...list].sort((a, b) => String(b.code || '').localeCompare(String(a.code || ''), undefined, { numeric: true })).slice(0, 1);
      return (active.length ? active : newest).flatMap((p) =>
        (p.subjects || []).map((s) => ({ code: s.code, title: s.title, programme: s.programme, metaclass: s.metaclass }))
      );
    });

  /** Upcoming assessments across this period's subjects, soonest first. */
  const upcoming = () =>
    cached('upcoming', 15 * MIN, async () => {
      const [{ id }, subs, cols] = await Promise.all([me(), subjects(), colours().catch(() => ({}))]);
      const lists = await Promise.all(
        subs.map((s) =>
          post('/seqta/student/assessment/list/upcoming', { student: id, metaclass: s.metaclass, programme: s.programme })
            .then((p) => (Array.isArray(p) ? p : []).map((a) => ({
              id: a.id,
              title: a.title || 'Assessment',
              due: a.due || '',
              subject: s.title,
              code: s.code,
              colour: cols[s.code] || null,
              path: `/assessments/${s.programme}:${s.metaclass}`,
            })))
            .catch(() => [])
        )
      );
      return lists.flat().filter((a) => a.due).sort((a, b) => (a.due < b.due ? -1 : 1));
    });

  /** Past (marked) assessments for one subject, as SEQTA sends them. */
  const pastFor = (programme, metaclass) =>
    cached(`past:${programme}:${metaclass}`, 30 * MIN, async () => {
      const { id } = await me();
      return post('/seqta/student/assessment/list/past', { programme: Number(programme), metaclass: Number(metaclass), student: id });
    });

  /**
   * Every assessment in a past-list payload: { id, title, mark, classAvg }.
   * mark is SEQTA's own overall result for the task (tasks[].results.percentage),
   * the same number SEQTA draws as the task's score bar; classAvg is the
   * class's average on it. Both null when SEQTA gives no percentage.
   *
   * Rubric-only tasks (achievement levels, no number) come back with empty
   * results and every criterion at 0%. Averaging the criteria counted those
   * as zeros and dragged averages down (51% for a student scoring 70-85%), so
   * a task only counts when SEQTA itself gives it a percentage.
   */
  function pastItems(data) {
    const results = new Map((data?.tasks || []).map((t) => [t.id, t.results || {}]));
    const out = [];
    for (const syl of data?.syllabus || []) {
      for (const a of syl.assessments || []) {
        const r = results.get(a.id) || {};
        const own = r.percentage == null || r.percentage === '' ? NaN : Number(r.percentage);
        const cls = r.stats?.avg == null ? NaN : Number(r.stats.avg);
        out.push({
          id: a.id,
          title: a.title || '',
          mark: Number.isFinite(own) ? own : null,
          classAvg: Number.isFinite(own) && Number.isFinite(cls) ? cls : null,
        });
      }
    }
    return out;
  }

  /** One subject's average: { average, classAverage, count, colour }. null averages when nothing's marked. */
  async function subjectMarks(programme, metaclass) {
    const [data, subs, cols] = await Promise.all([pastFor(programme, metaclass), subjects().catch(() => []), colours().catch(() => ({}))]);
    const marked = pastItems(data).filter((i) => i.mark != null);
    const mean = (xs) => (xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : null);
    const s = subs.find((x) => String(x.programme) === String(programme) && String(x.metaclass) === String(metaclass));
    return {
      average: mean(marked.map((i) => i.mark)),
      classAverage: mean(marked.map((i) => i.classAvg).filter((v) => v != null)),
      count: marked.length,
      colour: s ? cols[s.code] || null : null,
      items: marked, // for weighted averages (weights.js)
      metaclass,
    };
  }

  /**
   * Average of your marked work, overall and per subject. Each assessment's
   * mark is SEQTA's own percentage for it (see pastItems); tasks without one
   * and subjects with nothing marked yet are left out.
   */
  const grades = () =>
    cached('grades', 30 * MIN, async () => {
      const [subs, cols] = await Promise.all([subjects(), colours().catch(() => ({}))]);
      const per = await Promise.all(
        subs.map(async (s) => {
          const data = await pastFor(s.programme, s.metaclass).catch(() => null);
          const marks = pastItems(data).map((i) => i.mark).filter((m) => m != null);
          return { subject: s.title, code: s.code, colour: cols[s.code] || null, marks };
        })
      );
      const subjectsWithMarks = per
        .filter((p) => p.marks.length)
        .map((p) => ({ ...p, average: Math.round(p.marks.reduce((a, b) => a + b, 0) / p.marks.length), count: p.marks.length }));
      const all = subjectsWithMarks.flatMap((p) => p.marks);
      return {
        overall: all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : null,
        count: all.length,
        subjects: subjectsWithMarks.map(({ marks, ...rest }) => rest).sort((a, b) => b.average - a.average),
      };
    });

  /**
   * Find an assessment from words in a notification ("New assessment: Algebra
   * Test", "Mathematics"...). Looks through upcoming and marked work in this
   * period's subjects. Returns { path, title } (title null when only the
   * subject matched), or null.
   */
  async function findAssessment(texts) {
    const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const wants = [].concat(texts).map(norm).filter((t) => t.length >= 3);
    if (!wants.length) return null;
    const subs = await subjects().catch(() => []);
    const pathOf = (s) => `/assessments/${s.programme}:${s.metaclass}`;
    const candidates = (await upcoming().catch(() => [])).map((a) => ({ title: a.title, path: a.path, id: a.id }));
    const pasts = await Promise.all(subs.map((s) => pastFor(s.programme, s.metaclass).then((d) => ({ s, d }), () => ({ s, d: null }))));
    for (const { s, d } of pasts) for (const i of pastItems(d)) candidates.push({ title: i.title, path: pathOf(s), id: i.id });
    const score = (title) => {
      const t = norm(title);
      if (t.length < 3) return 0;
      if (wants.includes(t)) return 3;
      if (wants.some((w) => w.includes(t))) return 2;
      if (wants.some((w) => t.includes(w))) return 1;
      return 0;
    };
    const best = candidates.map((c) => ({ ...c, sc: score(c.title) })).filter((c) => c.sc).sort((x, y) => y.sc - x.sc)[0];
    if (best) return { path: best.path, title: best.title, id: best.id ?? null };
    const subj = subs.find((s) => wants.some((w) => w.includes(norm(SM.schedule.subjectName(s.title)))));
    return subj ? { path: pathOf(subj), title: null } : null;
  }

  /** Today's notices, as plain text (SEQTA sends HTML; it's never inserted as HTML). */
  const notices = () =>
    cached('notices:' + ymd(new Date()), 15 * MIN, async () => {
      const list = await post('/seqta/student/load/notices', { date: ymd(new Date()) });
      const text = (html) => {
        const d = new DOMParser().parseFromString(String(html || ''), 'text/html');
        return (d.body.textContent || '').replace(/\s+\n/g, '\n').trim();
      };
      return (Array.isArray(list) ? list : []).map((n) => {
        const body = text(n.contents);
        return {
          title: (n.title || body.split('\n').find((l) => l.trim()) || 'Notice').trim().slice(0, 120),
          label: n.label_title || 'Notice',
          colour: /^#[0-9a-f]{3,8}$/i.test(n.colour || '') ? n.colour : null,
          body,
        };
      });
    });

  /**
   * Everyone you can message: mode "student", "staff" or "tutor". The same list
   * SEQTA's "New message" window loads. Students carry firstname, surname,
   * year, rollgroup, house; staff carry firstname, surname, xx_display.
   */
  const people = (mode) =>
    cached('people:' + mode, 30 * MIN, async () => {
      const list = await post('/seqta/student/load/message/people', { mode });
      return Array.isArray(list) ? list : [];
    });

  /** Drop everything cached, e.g. from the home page's refresh button. */
  function clear() {
    try {
      for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX)) sessionStorage.removeItem(k);
    } catch { /* fine */ }
  }

  SM.seqtaApi = { me, photo, colours, lessons, day, subjectMarks, findAssessment, people, subjects, upcoming, grades, notices, clear };
})(typeof globalThis !== 'undefined' ? globalThis : this);
