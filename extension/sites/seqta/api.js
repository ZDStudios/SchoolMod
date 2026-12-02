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
      return (active.length ? active : list.slice(-1)).flatMap((p) =>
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

  /**
   * Average of your marked work, overall and per subject. Each assessment's
   * mark is the mean of its criteria percentages (the same rule the SchoolMod
   * desktop app uses); subjects with nothing marked yet are left out.
   */
  const grades = () =>
    cached('grades', 30 * MIN, async () => {
      const [{ id }, subs, cols] = await Promise.all([me(), subjects(), colours().catch(() => ({}))]);
      const per = await Promise.all(
        subs.map(async (s) => {
          const data = await post('/seqta/student/assessment/list/past', { programme: s.programme, metaclass: s.metaclass, student: id }).catch(() => null);
          const marks = [];
          for (const syl of data?.syllabus || []) {
            for (const a of syl.assessments || []) {
              const crit = (a.criteria || []).map((c) => Number(c.percentage)).filter((n) => Number.isFinite(n));
              if (crit.length) marks.push(crit.reduce((x, y) => x + y, 0) / crit.length);
            }
          }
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

  /** Drop everything cached, e.g. from the home page's refresh button. */
  function clear() {
    try {
      for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX)) sessionStorage.removeItem(k);
    } catch { /* fine */ }
  }

  SM.seqtaApi = { me, photo, colours, lessons, day, subjects, upcoming, grades, notices, clear };
})(typeof globalThis !== 'undefined' ? globalThis : this);
