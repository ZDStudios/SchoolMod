/*
 * SchoolMod popup.
 *
 * Opened on a Mathspace or Education Perfect tab, it goes straight to that
 * site's own panel (each has a "‹ SchoolMod" link back here). Anywhere else
 * it shows the SEQTA controls and links to the other sites.
 */
(async function () {
  'use strict';
  const SM = globalThis.SM;

  const PANELS = {
    mathspace: '../sites/mathspace/popup/popup.html',
    educationperfect: '../sites/educationperfect/popup.html',
  };

  const EP_ON = !!SM.FEATURES?.educationPerfect;

  // `activeTab` lets us read the URL and title of the tab the popup was opened on.
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  const url = (() => { try { return new URL(tab?.url || ''); } catch { return null; } })();
  const host = url?.hostname || '';

  // ?hub skips the redirect so the back links can land here.
  if (!location.search.includes('hub')) {
    if (/(^|\.)mathspace\.co$/.test(host)) return location.replace(PANELS.mathspace);
    if (EP_ON && /(^|\.)educationperfect\.com$/.test(host)) return location.replace(PANELS.educationperfect);
  }

  // On a school's SEQTA that SchoolMod isn't switched on for yet: offer to.
  const looksLikeSeqta = url?.protocol === 'https:' && (/seqta/i.test(tab?.title || '') || /seqta/i.test(host));
  if (looksLikeSeqta && !SM.BUILTIN_SEQTA_HOSTS.includes(host) && !(await SM.getSites()).includes(host)) {
    document.getElementById('here').hidden = false;
    document.getElementById('hereText').textContent =
      `This looks like your school's SEQTA (${host}). Chrome will ask you to let SchoolMod work on this one site.`;
    document.getElementById('hereBtn').addEventListener('click', async () => {
      // The background worker saves the site and reloads the tab once it's
      // allowed (chrome.permissions.onAdded), even if this popup closes.
      const ok = await chrome.permissions.request({ origins: [`https://${host}/*`] }).catch(() => false);
      document.getElementById('hereText').textContent = ok
        ? 'Done! SEQTA is reloading with SchoolMod.'
        : "No problem. SchoolMod needs that permission to work on your school's SEQTA.";
      if (ok) setTimeout(() => window.close(), 900);
    });
  }

  if (EP_ON) {
    document.getElementById('openEP').hidden = false;
    document.getElementById('tagline').textContent = 'SEQTA · Mathspace · Education Perfect';
  }

  document.getElementById('ver').textContent = chrome.runtime.getManifest().version;
  await SM.mountSeqtaControls(document.getElementById('seqta'), { compact: true });

  document.getElementById('openMathspace').addEventListener('click', () => location.assign(PANELS.mathspace));
  if (EP_ON) document.getElementById('openEP').addEventListener('click', () => location.assign(PANELS.educationperfect));
  document.getElementById('openOptions').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
})();
