/*
 * SchoolMod on SEQTA's Assessments pages:
 *
 *  - An average card at the top of the list: the subject's average on a
 *    subject's page (#?page=/assessments/<programme>:<metaclass>), your overall
 *    average on Upcoming. Same rule as Home's "Grade average": each marked task
 *    is SEQTA's own percentage for it; tasks SEQTA gives no percentage
 *    (rubric-only) are left out.
 *
 *  - open(): go to one particular assessment. SEQTA keeps the selected
 *    assessment out of the address (it's always the subject's page), so this
 *    opens the subject's page, then selects the matching item in the list.
 *    Used by the notification bell.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const { h } = SM.dom;
  const html = document.documentElement;
  const api = () => SM.seqtaApi;

  let on = false;
  let pendingTitle = null; // an assessment to select once its list appears
  let pendingUntil = 0;

  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const routeNow = () => SM.pages.routeNow() || '';
  /** "/assessments/1234:56789" or "/assessments/2026S1/1234:56789" -> { programme, metaclass } */
  function subjectFromRoute(route) {
    const m = /^\/assessments\/(?:[^/]+\/)?(\d+):(\d+)$/.exec(route);
    return m ? { programme: m[1], metaclass: m[2] } : null;
  }

  /* ---------- the average card ---------- */
  const cache = new Map(); // key -> Promise<{ average, count, label, colour }>
  function dataFor(route) {
    const subj = subjectFromRoute(route);
    const key = subj ? `${subj.programme}:${subj.metaclass}` : route === '/assessments/upcoming' ? 'overall' : null;
    if (!key) return null;
    if (!cache.has(key)) {
      cache.set(key, (subj
        ? api().subjectMarks(subj.programme, subj.metaclass).then((r) => ({ ...r, label: 'Your subject average' }))
        : api().grades().then((g) => ({ average: g.overall, classAverage: null, count: g.count, label: 'Your overall average', colour: null }))
      ).catch(() => null));
      setTimeout(() => cache.delete(key), 10 * 60 * 1000);
    }
    return cache.get(key);
  }

  let painting = '';
  async function ensureCard() {
    const route = routeNow();
    const list = document.querySelector('#main [class*="AssessmentList__AssessmentList___"]');
    const existing = list?.querySelector(':scope > .sm-avg');
    if (!on || !list) return;
    if (existing && existing.dataset.route === route) return;
    if (painting === route) return;
    const data = dataFor(route);
    if (!data) return existing?.remove();
    painting = route;
    const d = await data;
    painting = '';
    if (routeNow() !== route) return;
    const target = document.querySelector('#main [class*="AssessmentList__AssessmentList___"]');
    if (!target) return;
    target.querySelector(':scope > .sm-avg')?.remove();
    const has = d && d.average != null;
    const pct = has ? Math.round(d.average) : 0;
    const card = h('div', { class: 'sm-avg', 'data-route': route, style: { '--sm-avg': `${pct}%`, '--sm-avg-colour': d?.colour || 'var(--sm-accent)' } },
      h('div', { class: 'sm-avg-ring', role: 'img', 'aria-label': has ? `${pct} percent` : 'No marks yet' }, h('span', {}, has ? `${pct}%` : '—')),
      h('div', { class: 'sm-avg-text' },
        h('b', {}, d?.label || 'Average'),
        h('small', {}, has ? `Across ${d.count} marked task${d.count === 1 ? '' : 's'}` : 'Nothing marked yet'),
        has && d.classAverage != null
          ? h('small', { class: 'sm-avg-class' }, `Class average ${Math.round(d.classAverage)}%`,
              h('span', { class: d.average >= d.classAverage ? 'up' : 'down' }, d.average >= d.classAverage ? ` · ${Math.round(d.average - d.classAverage)} above` : ` · ${Math.round(d.classAverage - d.average)} below`))
          : null));
    target.prepend(card);
  }

  /* ---------- open one assessment ---------- */
  /**
   * @param {object} hint { path?, title?, subject? }: whatever is known.
   * Resolves where to go (asking SEQTA's assessment lists if needed), goes
   * there, and selects the assessment once SEQTA has drawn its list.
   */
  async function open(hint = {}) {
    let path = hint.path && /^\/assessments\//.test(hint.path) ? hint.path : null;
    let title = hint.title || null;
    let id = hint.id || null;
    if (!path || !subjectFromRoute(path)) {
      const found = await api().findAssessment([hint.title, hint.subject].filter(Boolean)).catch(() => null);
      if (found) { path = found.path; title = found.title; id = found.id; }
    }
    // On a subject's page SEQTA opens an assessment itself from "&item=<id>".
    // Selecting by title is the backup for when the id isn't known.
    pendingTitle = title;
    pendingUntil = Date.now() + 10000;
    location.hash = '#?page=' + (path || '/assessments/upcoming') + (path && id ? `&item=${id}` : '');
    trySelect();
  }

  function trySelect() {
    if (!pendingTitle || Date.now() > pendingUntil) { pendingTitle = null; return; }
    const want = norm(pendingTitle);
    const items = [...document.querySelectorAll('#main [class*="AssessmentItem__AssessmentItem___"]')];
    const hit = items.find((el) => {
      const t = norm(el.querySelector('[class*="AssessmentItem__title___"]')?.textContent);
      return t && (t === want || t.includes(want) || want.includes(t));
    });
    if (hit) {
      pendingTitle = null;
      hit.scrollIntoView({ block: 'center' });
      hit.click();
    }
  }

  /* ---------- keep up with SEQTA ---------- */
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!routeNow().startsWith('/assessments')) return;
      if (on) ensureCard();
      if (pendingTitle) trySelect();
    });
  }).observe(html, { childList: true, subtree: true });

  SM.assess = {
    open,
    apply(s) {
      on = !!(s.enabled && s.assessAverage);
      if (!on) document.querySelectorAll('.sm-avg').forEach((e) => e.remove());
      else ensureCard();
    },
  };
})();
