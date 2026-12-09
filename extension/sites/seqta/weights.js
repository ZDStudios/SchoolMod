/*
 * SchoolMod: assessment weightings, for weighted subject averages.
 *
 * SEQTA has no weighting field a student can read. Its printable coversheet
 * for each assessment does say it ("Assessment weight: 15"), so for every
 * marked task SchoolMod asks SEQTA to print that coversheet (the same request
 * as SEQTA's own Print button), reads the PDF's text and picks out the number.
 * The approach follows BetterSEQTA+ (MIT); the PDF reading is SchoolMod's own
 * and needs no PDF library: SEQTA's coversheets are plain cairo PDFs whose
 * text can be read once Chrome's built-in DecompressionStream has inflated it.
 *
 * Weightings are saved on this computer (chrome.storage.local, smWeights), so
 * each coversheet is fetched once. A student can type their own weighting for
 * any task (smWeightOverrides); that always wins.
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const KEY = 'smWeights'; // { [assessmentId]: { w: number|null, at: ms } }
  const OVERRIDES = 'smWeightOverrides'; // { [assessmentId]: number }
  const RETRY_MISSING = 3 * 24 * 3600 * 1000; // look again for "no weighting found" after 3 days

  /* ---------- reading SEQTA's coversheet PDF ---------- */
  const latin = (u8) => {
    let s = '';
    for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return s;
  };

  /** zlib-inflate one stream; tolerates trailing bytes after the compressed data. */
  async function inflate(u8) {
    const ds = new DecompressionStream('deflate');
    const writer = ds.writable.getWriter();
    writer.write(u8).catch(() => {});
    writer.close().catch(() => {});
    const reader = ds.readable.getReader();
    const parts = [];
    let total = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        parts.push(value);
        total += value.length;
      }
    } catch (e) {
      if (!total) throw e;
    }
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  /** The text of a PDF, one line per text block (BT ... ET). */
  async function pdfText(bytes) {
    const raw = latin(bytes);
    const lines = [];
    for (const m of raw.matchAll(/stream\r?\n/g)) {
      const start = m.index + m[0].length;
      let end = raw.indexOf('endstream', start);
      if (end < 0) break;
      while (end > start && (raw[end - 1] === '\n' || raw[end - 1] === '\r')) end--;
      const dict = raw.slice(raw.lastIndexOf('<<', m.index), m.index);
      if (/Length1|FontFile|Subtype\s*\/Image/.test(dict)) continue; // fonts and pictures
      let content;
      try {
        content = /FlateDecode/.test(dict) ? latin(await inflate(bytes.subarray(start, end))) : raw.slice(start, end);
      } catch { continue; }
      if (!/\bBT\b/.test(content)) continue;
      for (const block of content.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)) {
        let line = '';
        for (const op of block[1].matchAll(/\[((?:\\.|[^\]])*)\]\s*TJ|\(((?:\\.|[^\\)])*)\)\s*(?:Tj|'|")|<([0-9a-fA-F\s]*)>\s*Tj|(T\*|Td|TD|Tm)\b/g)) {
          if (op[4]) { line += ' '; continue; }
          if (op[3] != null) { line += op[3].replace(/\s/g, '').replace(/../g, (hx) => String.fromCharCode(parseInt(hx, 16))); continue; }
          const body = op[1] ?? `(${op[2]})`;
          for (const s of body.matchAll(/\(((?:\\.|[^\\)])*)\)|<([0-9a-fA-F\s]*)>/g)) {
            line += s[2] != null
              ? s[2].replace(/\s/g, '').replace(/../g, (hx) => String.fromCharCode(parseInt(hx, 16)))
              : s[1].replace(/\\(\d{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8))).replace(/\\(.)/g, '$1');
          }
        }
        lines.push(line.replace(/\s+/g, ' ').trim());
      }
    }
    return lines.filter(Boolean).join('\n');
  }

  /**
   * "Assessment weight:\n15", "Weighting: 15%", "Weight 20 %", "weighting of 10%".
   * Returns the number, or null. Line breaks count as spaces: SEQTA prints the
   * label and the number in separate text blocks.
   */
  function weightFromText(text) {
    const patterns = [
      /assessment\s+weight(?:ing)?\s*:?\s*(\d+(?:\.\d+)?)\s*%?/i,
      /\bweightings?\s*:\s*(\d+(?:\.\d+)?)\s*%?/i,
      /\bweight\s*:\s*(\d+(?:\.\d+)?)\s*%?/i,
      /\bweight(?:ing)?\s+(?:of\s+)?(\d+(?:\.\d+)?)\s*%/i,
    ];
    for (const p of patterns) {
      const m = p.exec(text);
      const n = m ? Number(m[1]) : NaN;
      if (Number.isFinite(n) && n > 0 && n <= 100) return n;
    }
    return null;
  }

  /* ---------- asking SEQTA for the coversheet ---------- */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function fetchWeight(id, metaclass) {
    const { id: student } = await SM.seqtaApi.me();
    const fileName = `schoolmod-${id}-${Date.now().toString(36)}.pdf`;
    const res = await fetch('/seqta/student/print/assessment', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ id: Number(id), metaclass: Number(metaclass), student, fileName }),
    });
    const file = (await res.json())?.payload?.file;
    if (!file) throw new Error('no coversheet');
    // SEQTA writes the PDF just after answering; give it a moment, then retry once.
    for (const delay of [600, 1500, 3000]) {
      await wait(delay);
      const pdf = await fetch(`/seqta/student/load/file?type=generated_report&file=${encodeURIComponent(file)}`, { credentials: 'same-origin' });
      const bytes = new Uint8Array(await pdf.arrayBuffer());
      if (pdf.ok && latin(bytes.subarray(0, 5)) === '%PDF-') return weightFromText(await pdfText(bytes));
    }
    throw new Error('coversheet not ready');
  }

  /* ---------- saved weightings ---------- */
  const store = chrome.storage.local;
  let saved = null;
  let overrides = null;
  async function load() {
    if (saved && overrides) return;
    const got = await store.get([KEY, OVERRIDES]).catch(() => ({}));
    saved = got[KEY] || {};
    overrides = got[OVERRIDES] || {};
  }
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'local') return;
    if (c[KEY]) saved = c[KEY].newValue || {};
    if (c[OVERRIDES]) overrides = c[OVERRIDES].newValue || {};
  });

  // At most two coversheets at a time: polite to SEQTA, still quick.
  let running = 0;
  const queue = [];
  const inflight = new Map();
  function schedule(fn) {
    return new Promise((resolve, reject) => {
      queue.push({ fn, resolve, reject });
      pump();
    });
  }
  function pump() {
    while (running < 2 && queue.length) {
      const { fn, resolve, reject } = queue.shift();
      running++;
      fn().then(resolve, reject).finally(() => { running--; pump(); });
    }
  }

  /** { weight, source: 'yours'|'coversheet'|null } for one assessment. */
  async function get(id, metaclass) {
    await load();
    const key = String(id);
    if (overrides[key] != null) return { weight: overrides[key], source: 'yours' };
    const hit = saved[key];
    if (hit && (hit.w != null || Date.now() - hit.at < RETRY_MISSING)) return { weight: hit.w, source: hit.w != null ? 'coversheet' : null };
    if (!inflight.has(key)) {
      inflight.set(key, schedule(() => fetchWeight(id, metaclass))
        .then(async (w) => {
          saved = { ...saved, [key]: { w, at: Date.now() } };
          await store.set({ [KEY]: saved }).catch(() => {});
          return w;
        }, () => null) // a failed fetch isn't saved, so it's tried again next time
        .finally(() => inflight.delete(key)));
    }
    const w = await inflight.get(key);
    return { weight: w, source: w != null ? 'coversheet' : null };
  }

  /** Your own weighting for a task (a number), or null to go back to the coversheet's. */
  async function setOverride(id, weight) {
    await load();
    const next = { ...overrides };
    if (weight == null || !(Number(weight) > 0)) delete next[String(id)];
    else next[String(id)] = Math.min(100, Number(weight));
    overrides = next;
    await store.set({ [OVERRIDES]: next }).catch(() => {});
  }

  /**
   * Weighted averages for a subject's marked tasks: items [{ id, mark, classAvg }].
   * Tasks without a weighting are left out of the weighted figure (and
   * counted in `missing`). With no weightings at all, average is null.
   */
  function weighted(items, weights) {
    let sum = 0, total = 0, csum = 0, ctotal = 0, missing = 0;
    for (const it of items) {
      const w = weights.get(String(it.id))?.weight;
      if (!(w > 0)) { missing++; continue; }
      sum += it.mark * w;
      total += w;
      if (it.classAvg != null) { csum += it.classAvg * w; ctotal += w; }
    }
    return {
      average: total ? sum / total : null,
      classAverage: ctotal ? csum / ctotal : null,
      totalWeight: total,
      missing,
    };
  }

  SM.weights = { get, setOverride, weighted, _test: { pdfText, weightFromText } };
})();
