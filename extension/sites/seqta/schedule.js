/*
 * SchoolMod: where you are in the school day, worked out from YOUR timetable.
 *
 * Replaces the old fixed bell profiles (which only knew one school's bells). The
 * lessons come straight from SEQTA's timetable, so this works at any school,
 * knows your actual subjects and rooms, and treats any gap between lessons as
 * a break — recess and lunch fall out of that without anyone typing them in.
 *
 * Pure functions: no DOM, no network. seqta.js feeds it lessons and the clock.
 */
(function (root) {
  'use strict';
  const SM = (root.SM = root.SM || {});

  const toSecs = (hhmm) => {
    const [h, m, s] = String(hhmm).split(':').map(Number);
    return h * 3600 + (m || 0) * 60 + (s || 0);
  };
  const pad = (n) => String(n).padStart(2, '0');

  /** "Science Course 2 (Mainstream)" -> "Science". Keeps short names as they are. */
  function shortName(name) {
    const s = String(name || '')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+Course\s+\d+\b/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    return s || String(name || 'Class');
  }

  /**
   * Subject titles from SEQTA's subject list carry a class code and sometimes a
   * year: "8MEA Media Arts", "8 Italian 2026", "8HU2 Humanities (Mainstream)".
   * -> "Media Arts", "Italian", "Humanities".
   */
  function subjectName(title) {
    const s = String(title || '')
      .replace(/^\d+[A-Z]{0,6}\d*\s+/, '') // leading class code ("8MEA ", "8 ")
      .replace(/\s+(19|20)\d\d$/, ''); // trailing year
    return shortName(s);
  }

  /** 754 -> "12:34", 4000 -> "1:06:40". */
  function countdown(totalSecs) {
    const s = Math.max(0, Math.floor(totalSecs));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
  }

  /** "13:15" -> "1:15 pm" */
  function clock(hhmm) {
    const [h, m] = String(hhmm).split(':').map(Number);
    return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'pm' : 'am'}`;
  }

  /** "11:00" + "11:50" -> "11:00 – 11:50 am"; "11:50" + "12:45" -> "11:50 am – 12:45 pm". */
  function range(start, end) {
    const a = clock(start);
    const b = clock(end);
    return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} – ${b}` : `${a} – ${b}`;
  }

  /** "Period 3" -> "P3"; anything else ("PCG", "Homeroom") stays as it is. */
  function periodTag(period) {
    const m = /^period\s*(\d+)$/i.exec(String(period || '').trim());
    return m ? `P${m[1]}` : String(period || '').trim();
  }

  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  /**
   * Normalise SEQTA timetable items into lessons, sorted by start. Two items
   * with the same start, end and subject are one lesson listed twice (SEQTA
   * does this for some shared classes), so they're merged.
   */
  function lessonsFrom(items, colours = {}) {
    const seen = new Set();
    const out = [];
    for (const it of items || []) {
      if (!it || !it.from || !it.until) continue;
      const start = String(it.from).slice(0, 5);
      const end = String(it.until).slice(0, 5);
      const key = `${it.date}|${start}|${end}|${it.description}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        date: it.date || '',
        start,
        end,
        name: it.description || 'Class',
        short: shortName(it.description),
        code: it.code || '',
        room: it.room || '',
        staff: it.staff || '',
        period: String(it.period || '').trim(), // "Period 3", "PCG": the school's own name for the slot
        colour: colours[it.code] || null,
      });
    }
    return out.sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1));
  }

  /**
   * The state of the day at `now`, given every lesson from today onwards
   * (several days are fine: they're used to say when school next starts).
   *
   * phase:
   *   'before'  school hasn't started today      -> counts down to the first lesson
   *   'lesson'  in a lesson                      -> counts down to its end
   *   'break'   between two lessons today        -> counts down to the next one
   *   'after'   today's lessons are done         -> names the next school day
   *   'none'    nothing today or ahead
   */
  function dayState(lessons, now = new Date()) {
    const today = ymd(now);
    const t = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const todays = lessons.filter((l) => l.date === today);
    const ahead = lessons.find((l) => l.date > today) || null;

    if (!todays.length) {
      return { phase: ahead ? 'after' : 'none', current: null, next: ahead, secondsLeft: null, progress: 0, today: [] };
    }

    // A lesson running now. If two overlap, the one that ends soonest is "now".
    const running = todays.filter((l) => t >= toSecs(l.start) && t < toSecs(l.end)).sort((a, b) => toSecs(a.end) - toSecs(b.end));
    const current = running[0] || null;
    const nextToday = todays.find((l) => toSecs(l.start) > t && (!current || toSecs(l.start) >= toSecs(current.end))) || null;

    if (current) {
      const len = toSecs(current.end) - toSecs(current.start);
      return {
        phase: 'lesson',
        current,
        next: nextToday,
        secondsLeft: toSecs(current.end) - t,
        progress: len > 0 ? (t - toSecs(current.start)) / len : 0,
        today: todays,
      };
    }
    if (t < toSecs(todays[0].start)) {
      return { phase: 'before', current: null, next: todays[0], secondsLeft: toSecs(todays[0].start) - t, progress: 0, today: todays };
    }
    if (nextToday) {
      // Progress through the break, measured from the end of the last lesson.
      const prev = [...todays].reverse().find((l) => toSecs(l.end) <= t);
      const gapStart = prev ? toSecs(prev.end) : t;
      const gap = toSecs(nextToday.start) - gapStart;
      return {
        phase: 'break',
        current: null,
        next: nextToday,
        secondsLeft: toSecs(nextToday.start) - t,
        progress: gap > 0 ? (t - gapStart) / gap : 0,
        today: todays,
      };
    }
    return { phase: 'after', current: null, next: ahead, secondsLeft: null, progress: 1, today: todays };
  }

  /** Short label for a weekday relative to `now`: "Tomorrow", "Monday". */
  function dayLabel(dateStr, now = new Date()) {
    const d = new Date(`${dateStr}T00:00:00`);
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (ymd(d) === ymd(tomorrow)) return 'Tomorrow';
    return d.toLocaleDateString(undefined, { weekday: 'long' });
  }

  SM.schedule = { lessonsFrom, dayState, shortName, subjectName, countdown, clock, range, periodTag, dayLabel, ymd, toSecs };
})(typeof globalThis !== 'undefined' ? globalThis : this);
