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

  /* Weightings for the open subject: assessment id -> { weight, source }.
     Filled in as each coversheet is read (weights.js). */
  let weighOn = true;
  let weighFor = '';
  let weights = new Map();
  let weighTotal = 0;
  let current = null; // { route, d } of the card on screen

  let painting = '';
  async function ensureCard() {
    const route = routeNow();
    const list = document.querySelector('#main [class*="AssessmentList__AssessmentList___"]');
    const existing = list?.querySelector(':scope > .sm-avg');
    if (!on || !list) return;
    if (existing && existing.dataset.route === route) return decorateItems();
    if (painting === route) return;
    const data = dataFor(route);
    if (!data) return existing?.remove();
    painting = route;
    const d = await data;
    painting = '';
    if (routeNow() !== route) return;
    current = { route, d };
    drawCard();
    if (weighOn && d?.items?.length && subjectFromRoute(route)) loadWeights(route, d);
  }

  /** Read every marked task's weighting, redrawing as each arrives. */
  function loadWeights(route, d) {
    if (weighFor === route) return;
    weighFor = route;
    weights = new Map();
    weighTotal = d.items.length;
    for (const it of d.items) {
      SM.weights.get(it.id, d.metaclass).then((res) => {
        if (weighFor !== route) return;
        weights.set(String(it.id), res);
        drawCard();
        decorateItems();
      });
    }
  }

  const fmt = (n) => (Math.round(n * 10) / 10).toString();

  function drawCard() {
    if (!current) return;
    const { route, d } = current;
    const target = document.querySelector('#main [class*="AssessmentList__AssessmentList___"]');
    if (!target || routeNow() !== route) return;
    target.querySelector(':scope > .sm-avg')?.remove();
    const subj = !!subjectFromRoute(route);
    const loading = subj && weighOn && weighFor === route && weights.size < weighTotal;
    const w = subj && weighOn && weighFor === route && !loading ? SM.weights.weighted(d.items, weights) : null;
    const useW = w && w.average != null;
    const avg = useW ? w.average : d?.average;
    const cls = useW ? w.classAverage : d?.classAverage;
    const has = avg != null;
    const pct = has ? Math.round(avg) : 0;
    let note;
    if (!has) note = 'Nothing marked yet';
    else if (loading) note = `Finding weightings… ${weights.size} of ${weighTotal}`;
    else if (useW) note = `Weighted across ${d.count - w.missing} task${d.count - w.missing === 1 ? '' : 's'} (${fmt(w.totalWeight)}% of the grade)` + (w.missing ? ` · ${w.missing} without a weighting` : '');
    else if (subj && weighOn) note = `Across ${d.count} marked task${d.count === 1 ? '' : 's'} · no weightings found`;
    else note = `Across ${d.count} marked task${d.count === 1 ? '' : 's'}`;
    const card = h('div', { class: 'sm-avg', 'data-route': route, style: { '--sm-avg': `${pct}%`, '--sm-avg-colour': d?.colour || 'var(--sm-accent)' } },
      h('div', { class: 'sm-avg-ring', role: 'img', 'aria-label': has ? `${fmt(avg)} percent` : 'No marks yet' }, h('span', {}, has ? `${useW ? fmt(avg) : pct}%` : '—')),
      h('div', { class: 'sm-avg-text' },
        h('b', {}, d?.label || 'Average', useW ? h('span', { class: 'sm-avg-tag' }, 'Weighted') : null),
        h('small', {}, note),
        has && cls != null
          ? h('small', { class: 'sm-avg-class' }, `Class average ${fmt(cls)}%`,
              h('span', { class: avg >= cls ? 'up' : 'down' }, avg >= cls ? ` · ${fmt(avg - cls)} above` : ` · ${fmt(cls - avg)} below`))
          : null));
    target.prepend(card);
  }

  /* Each marked task gets a weighting tag; click it to type your own. */
  function decorateItems() {
    if (!current || !weighOn || weighFor !== current.route) return;
    const byTitle = new Map();
    for (const it of current.d.items) byTitle.set(norm(it.title), byTitle.has(norm(it.title)) ? null : it); // ambiguous titles: skip
    for (const el of document.querySelectorAll('#main [class*="AssessmentItem__AssessmentItem___"]')) {
      const it = byTitle.get(norm(el.querySelector('[class*="AssessmentItem__title___"]')?.textContent));
      if (!it) continue;
      const res = weights.get(String(it.id));
      const label = res === undefined ? 'Weight …' : res.weight != null ? `Weight ${fmt(res.weight)}%${res.source === 'yours' ? ' (yours)' : ''}` : 'Set weight';
      let chip = el.querySelector(':scope .sm-weight');
      if (chip?.dataset.label === label || chip?.querySelector('input')) continue;
      chip?.remove();
      chip = h('button', { class: 'sm-weight' + (res && res.weight == null ? ' missing' : ''), type: 'button', 'data-label': label, title: 'Click to set your own weighting' }, label);
      chip.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); editWeight(chip, it, res); });
      el.append(chip);
    }
  }

  function editWeight(chip, it, res) {
    const input = h('input', { class: 'sm-weight-input', type: 'number', min: '0', max: '100', step: 'any', placeholder: 'e.g. 15', value: res?.source === 'yours' ? res.weight : '' , 'aria-label': `Weighting for ${it.title}` });
    chip.replaceChildren('Weight ', input, '%');
    for (const ev of ['click', 'mousedown', 'keydown']) input.addEventListener(ev, (e) => e.stopPropagation());
    let done = false;
    const save = async () => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      await SM.weights.setOverride(it.id, v === '' ? null : Number(v));
      weights.set(String(it.id), await SM.weights.get(it.id, current.d.metaclass));
      chip.remove();
      drawCard();
      decorateItems();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { done = true; chip.remove(); decorateItems(); } });
    input.addEventListener('blur', save);
    input.focus();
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
      const w = s.weightedAverages !== false;
      if (w !== weighOn) { weighOn = w; weighFor = ''; current = null; document.querySelectorAll('.sm-avg, .sm-weight').forEach((e) => e.remove()); }
      if (!on) document.querySelectorAll('.sm-avg, .sm-weight').forEach((e) => e.remove());
      else ensureCard();
    },
  };
})();
