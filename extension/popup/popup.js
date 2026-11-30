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

  // `activeTab` lets us read the URL of the tab the popup was opened on.
  // ?hub skips the redirect so the back links can land here.
  if (!location.search.includes('hub')) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
    const host = (() => { try { return new URL(tab?.url || '').hostname; } catch { return ''; } })();
    if (/(^|\.)mathspace\.co$/.test(host)) return location.replace(PANELS.mathspace);
    if (/(^|\.)educationperfect\.com$/.test(host)) return location.replace(PANELS.educationperfect);
  }

  document.getElementById('ver').textContent = chrome.runtime.getManifest().version;
  await SM.mountSeqtaControls(document.getElementById('seqta'), { compact: true });

  document.getElementById('openMathspace').addEventListener('click', () => location.assign(PANELS.mathspace));
  document.getElementById('openEP').addEventListener('click', () => location.assign(PANELS.educationperfect));
  document.getElementById('openOptions').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
})();
