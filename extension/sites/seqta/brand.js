/*
 * SchoolMod branding and embedded content.
 *
 *  - Brand: SchoolMod's logo as the tab icon, "<page> · SchoolMod" as the tab
 *    title, and the logo in SEQTA's sidebar (or beside the page title in the
 *    dock layout). SEQTA resets its icon and title as it navigates, so both are
 *    re-applied whenever they change.
 *
 *  - Frames: notices and messages are teacher-written HTML shown in same-origin
 *    iframes, which the page's stylesheets can't reach. With the skin on, a small
 *    stylesheet is put inside each one so its text follows the theme (dark text
 *    on a dark theme was unreadable).
 */
(function () {
  'use strict';
  const SM = globalThis.SM;
  const html = document.documentElement;

  /* ---------- brand ---------- */
  let brandOn = false;
  let iconData = '';
  let headObserver = null;

  async function iconUrl() {
    if (iconData) return iconData;
    // A data: URL works as a page favicon everywhere; a chrome-extension:// one may not.
    const blob = await (await fetch(chrome.runtime.getURL('icons/icon48.png'))).blob();
    iconData = await new Promise((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.readAsDataURL(blob);
    });
    return iconData;
  }

  // SEQTA's own script keeps a reference to its <link rel="shortcut icon"> and
  // writes to it; removing the element crashes SEQTA. So the links stay and
  // only their image changes (the original is kept to put back).
  function setIcon() {
    if (!brandOn || !iconData || !document.head) return;
    const links = [...document.head.querySelectorAll('link[rel~="icon"]')];
    if (!links.length) {
      const l = document.createElement('link');
      l.rel = 'icon';
      l.dataset.smAdded = '1';
      document.head.append(l);
      links.push(l);
    }
    for (const l of links) {
      if (l.getAttribute('href') === iconData) continue;
      if (!l.dataset.smAdded) l.dataset.smOrig = l.getAttribute('href') || '';
      l.setAttribute('href', iconData);
      l.removeAttribute('type');
    }
  }

  function setTitle() {
    if (!brandOn) return;
    const page = (document.querySelector('h1#title')?.textContent || '').trim();
    const want = page ? `${page} · SchoolMod` : 'SchoolMod';
    if (document.title !== want) document.title = want;
  }

  const brandSync = () => { setIcon(); setTitle(); };

  async function brandStart() {
    html.toggleAttribute('data-sm-brand', true);
    await iconUrl().catch(() => '');
    if (!brandOn) return;
    html.style.setProperty('--sm-logo-img', `url("${iconData}")`);
    brandSync();
    if (!headObserver) {
      let queued = false;
      headObserver = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; if (brandOn) brandSync(); });
      });
      headObserver.observe(document.head || html, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href'] });
      // The page title lives in h1#title, which SEQTA rewrites on navigation.
      new MutationObserver(() => brandOn && setTitle()).observe(html, { childList: true, subtree: true, characterData: true });
    }
  }

  function brandStop() {
    html.removeAttribute('data-sm-brand');
    html.style.removeProperty('--sm-logo-img');
    for (const l of document.querySelectorAll('link[data-sm-added]')) l.remove();
    for (const l of document.querySelectorAll('link[data-sm-orig]')) {
      l.setAttribute('href', l.dataset.smOrig);
      delete l.dataset.smOrig;
    }
    if (/· SchoolMod$/.test(document.title)) document.title = 'SEQTA Learn';
  }

  /* ---------- frames ---------- */
  let framesOn = false;
  let frameObserver = null;
  const FRAME_STYLE_ID = 'sm-frame-skin';

  /** The theme's colours as plain values: iframes don't inherit the page's CSS variables. */
  function frameCss() {
    const cs = getComputedStyle(html);
    const v = (name, fb) => cs.getPropertyValue(name).trim() || fb;
    const text = `rgb(${v('--sm-text', '30, 30, 46')})`;
    const sub = `rgb(${v('--sm-sub', '108, 111, 133')})`;
    const line = `rgba(${v('--sm-text', '30, 30, 46')}, 0.14)`;
    const accent = v('--sm-accent', '#89b4fa');
    const scheme = cs.colorScheme && cs.colorScheme !== 'normal' ? cs.colorScheme : 'light';
    return `
      /* Colours only: SEQTA sizes each frame to its content once, so changing
         fonts or spacing here could clip the bottom of a notice. */
      /* Chrome paints an opaque white backdrop behind a frame whose colour scheme
         differs from the page's, so match it. */
      :root { color-scheme: ${scheme}; }
      html, body { background: transparent !important; color: ${text} !important; }
      body :is(p, span, div, li, td, th, font, b, strong, em, i, u, h1, h2, h3, h4, h5, h6, blockquote, label) {
        color: ${text} !important; }
      body :is(table, tr, td, th, div, p, span) { background-color: transparent !important; border-color: ${line} !important; }
      a, a * { color: ${accent} !important; }
      hr { border: 0; border-top: 1px solid ${line}; }
      blockquote { border-left: 3px solid ${line}; margin-left: 0; padding-left: 12px; color: ${sub} !important; }
      img { max-width: 100%; height: auto; border-radius: 8px; }`;
  }

  function skinFrame(f) {
    let doc;
    try { doc = f.contentDocument; } catch { return; } // cross-origin (portals): leave alone
    if (!doc || !doc.documentElement) return;
    let st = doc.getElementById(FRAME_STYLE_ID);
    if (!framesOn) return st?.remove();
    if (!st) {
      st = doc.createElement('style');
      st.id = FRAME_STYLE_ID;
      (doc.head || doc.documentElement).append(st);
    }
    const css = frameCss();
    if (st.textContent !== css) st.textContent = css;
  }

  function skinAllFrames() {
    for (const f of document.querySelectorAll('iframe.userHTML')) {
      skinFrame(f);
      if (!f.dataset.smHooked) {
        f.dataset.smHooked = '1';
        // SEQTA writes the content after inserting the frame: style it on every load.
        f.addEventListener('load', () => skinFrame(f));
      }
    }
  }

  function framesStart() {
    skinAllFrames();
    if (frameObserver) return;
    let queued = false;
    frameObserver = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      setTimeout(() => { queued = false; if (framesOn) skinAllFrames(); }, 120);
    });
    frameObserver.observe(html, { childList: true, subtree: true });
  }

  SM.brand = {
    apply(s) {
      const wantBrand = !!(s.enabled && s.brand);
      if (wantBrand !== brandOn) {
        brandOn = wantBrand;
        if (brandOn) brandStart();
        else brandStop();
      }
      const wantFrames = !!(s.enabled && s.skin && s.theme !== 'native');
      framesOn = wantFrames;
      if (framesOn) framesStart();
      // Restyle (or un-style) frames already on the page for a theme change.
      requestAnimationFrame(skinAllFrames);
    },
  };
})();
