/*
 * SchoolMod: bell times + live period countdown for SEQTA.
 *
 * Schedules are Trinity College WA's, taken from the SchoolMod bell page
 * (docs/Schools/Trinity College/bell.html) via the desktop app's bells.ts,
 * where they were checked line-for-line against that page.
 *
 * To add a school: give it a profile below with the SEQTA host(s) it uses.
 * Schools without a profile simply don't get the countdown pill.
 */
(function (root) {
  'use strict';
  const SM = (root.SM = root.SM || {});

  const TRINITY_STANDARD = [
    { name: 'Pastoral Care (PCG)', start: '08:30', end: '08:40' },
    { name: 'Period 1', start: '08:40', end: '09:35' },
    { name: 'Period 2', start: '09:35', end: '10:30' },
    { name: 'Recess', start: '10:30', end: '10:55' },
    { name: 'Travel to Class', start: '10:55', end: '11:00' },
    { name: 'Period 3', start: '11:00', end: '11:50' },
    { name: 'Period 4', start: '11:50', end: '12:45' },
    { name: 'Lunch', start: '12:45', end: '13:10' },
    { name: 'Travel to Class', start: '13:10', end: '13:15' },
    { name: 'Period 5', start: '13:15', end: '14:10' },
    { name: 'Period 6', start: '14:10', end: '15:05' }
  ]

  const TRINITY_TUESDAY = [
    { name: 'Pastoral Care (PCG)', start: '08:30', end: '09:20' },
    { name: 'Period 1', start: '09:20', end: '10:10' },
    { name: 'Period 2', start: '10:10', end: '11:00' },
    { name: 'Recess', start: '11:00', end: '11:25' },
    { name: 'Travel to Class', start: '11:25', end: '11:30' },
    { name: 'Period 3', start: '11:30', end: '12:20' },
    { name: 'Period 4', start: '12:20', end: '13:05' },
    { name: 'Lunch', start: '13:05', end: '13:30' },
    { name: 'Travel to Class', start: '13:30', end: '13:35' },
    { name: 'Period 5', start: '13:35', end: '14:20' },
    { name: 'Period 6', start: '14:20', end: '15:05' }
  ]

  const TRINITY_FRIDAY = [
    { name: 'Pastoral Care (PCG)', start: '08:30', end: '08:40' },
    { name: 'Period 1', start: '08:40', end: '09:24' },
    { name: 'Period 2', start: '09:24', end: '10:08' },
    { name: 'Period 3', start: '10:08', end: '10:52' },
    { name: 'Recess', start: '10:52', end: '11:17' },
    { name: 'Travel to Class', start: '11:17', end: '11:22' },
    { name: 'Period 4', start: '11:22', end: '12:06' },
    { name: 'Period 5', start: '12:06', end: '12:50' },
    { name: 'Lunch', start: '12:50', end: '13:15' },
    { name: 'Travel to Class', start: '13:15', end: '13:20' },
    { name: 'Period 6 (Sport 1)', start: '13:20', end: '14:10' },
    { name: 'Period 7 (Sport 2)', start: '14:10', end: '15:05' }
  ]

  const SCHOOLS = [
    {
      id: 'trinity',
      name: 'Trinity College WA',
      hosts: ['students.trinity.wa.edu.au'],
      // 0 = Sunday ... 6 = Saturday. A missing day means no school.
      week: { 1: TRINITY_STANDARD, 2: TRINITY_TUESDAY, 3: TRINITY_STANDARD, 4: TRINITY_STANDARD, 5: TRINITY_FRIDAY },
    },
  ];

  const toMin = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };

  /** "08:40" -> "8:40 am" */
  function formatTime(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`;
  }

  /** Seconds -> "MM:SS". Minutes aren't clamped, so a 55-minute period reads "54:12". */
  function mmss(totalSecs) {
    const s = Math.max(0, Math.floor(totalSecs));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  /** The bell profile for a SEQTA host, or null if we don't know that school's bells. */
  function schoolForHost(host) {
    return SCHOOLS.find((s) => s.hosts.includes(host)) || null;
  }

  /**
   * Where we are in the school day. Same behaviour as the bell page, except:
   *  - no 2-second clock offset (the page runs its countdown 2s behind), and
   *  - a gap between periods reports 'between' instead of falling through to
   *    "School Ended" (Trinity's day is contiguous, so this only matters for
   *    schools added later).
   */
  function bellState(school, now = new Date()) {
    const schedule = school.week[now.getDay()];
    if (!schedule || !schedule.length) {
      return { phase: 'weekend', current: null, next: null, secondsLeft: null, progress: 0,
               status: "School's out", rangeLabel: 'Enjoy the weekend', nextLabel: 'Monday' };
    }
    const secsNow = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const mins = secsNow / 60;
    let current = null;
    let next = null;
    for (const p of schedule) {
      if (mins >= toMin(p.start) && mins < toMin(p.end)) current = p;
      if (mins < toMin(p.start) && !next) next = p;
    }
    const target = current ? current.end : next ? next.start : null;
    const secondsLeft = target ? Math.max(0, toMin(target) * 60 - secsNow) : null;
    const progress = current ? (mins - toMin(current.start)) / (toMin(current.end) - toMin(current.start)) : 0;
    const phase = current ? 'during' : !next ? 'after' : mins < toMin(schedule[0].start) ? 'before' : 'between';

    let status, rangeLabel;
    if (phase === 'during') {
      status = current.name;
      rangeLabel = `${formatTime(current.start)} – ${formatTime(current.end)}`;
    } else if (phase === 'before') {
      status = 'Before school';
      rangeLabel = `First bell ${formatTime(schedule[0].start)}`;
    } else if (phase === 'between') {
      status = 'Between classes';
      rangeLabel = `Next bell ${formatTime(next.start)}`;
    } else {
      status = 'School ended';
      rangeLabel = 'See you tomorrow';
    }
    const nextLabel = next ? `${next.name} · ${formatTime(next.start)}` : phase === 'during' ? 'End of day' : '';
    return { phase, current, next, secondsLeft, progress, status, rangeLabel, nextLabel };
  }

  SM.bells = { SCHOOLS, schoolForHost, bellState, formatTime, mmss };
})(typeof globalThis !== 'undefined' ? globalThis : this);
