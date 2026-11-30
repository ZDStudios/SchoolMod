/*
 * SchoolMod: shared settings for the SEQTA module, the popup and the options page.
 *
 * Mathspace and Education Perfect keep their own stores (`msmod*`, `bepSettings`)
 * exactly as they had them as standalone extensions, so upgrading never loses
 * anyone's themes or characters. Only SchoolMod-wide and SEQTA settings live here.
 *
 * chrome.storage.sync is preferred so settings follow you between computers.
 * It falls back to local where sync doesn't exist (some Chromium builds, and the
 * Electron test harness).
 */
(function (root) {
  'use strict';
  const SM = (root.SM = root.SM || {});

  SM.KEYS = {
    seqta: 'smSeqta',
    sites: 'smSeqtaSites', // extra SEQTA hosts the student added, e.g. ["learn.myschool.edu.au"]
  };

  // Schools whose SEQTA host is built into the manifest. Anything else is added
  // from the options page and only gets access once the student approves it.
  SM.BUILTIN_SEQTA_HOSTS = ['students.trinity.wa.edu.au'];

  SM.SEQTA_DEFAULTS = {
    enabled: true,
    theme: 'mocha', // native | mocha | latte | amoled | ocean
    accent: '#89b4fa',
    compactMenu: true,
    roundedCards: true,
    bellPill: true, // live period countdown (schools with a bell profile only)
    hideSentenceGenerator: false,
    hideMessageOfTheDay: false,
  };

  SM.THEMES = [
    { id: 'native', name: 'SEQTA default', swatch: ['#ffffff', '#2b3547'] },
    { id: 'mocha', name: 'Mocha', swatch: ['#1e1e2e', '#89b4fa'] },
    { id: 'latte', name: 'Latte', swatch: ['#eff1f5', '#1e66f5'] },
    { id: 'amoled', name: 'AMOLED', swatch: ['#000000', '#cba6f7'] },
    { id: 'ocean', name: 'Ocean', swatch: ['#0f1b2d', '#74c7ec'] },
  ];

  SM.ACCENTS = ['#89b4fa', '#b4befe', '#cba6f7', '#f5c2e7', '#f38ba8', '#fab387', '#f9e2af', '#a6e3a1', '#94e2d5', '#74c7ec'];

  // Resolved once. `chrome.storage.sync` can exist and still throw on use
  // ("sync is not available in this instance of Chrome") — managed/locked-down
  // Chromium builds do this — so presence alone isn't enough: actually try it.
  let areaPromise = null;
  const area = () =>
    (areaPromise ??= (async () => {
      try {
        await chrome.storage.sync.get(SM.KEYS.seqta);
        return chrome.storage.sync;
      } catch {
        return chrome.storage.local;
      }
    })());

  SM.getSeqta = async function () {
    const got = await (await area()).get(SM.KEYS.seqta);
    return { ...SM.SEQTA_DEFAULTS, ...(got[SM.KEYS.seqta] || {}) };
  };

  SM.setSeqta = async function (patch) {
    const next = { ...(await SM.getSeqta()), ...patch };
    await (await area()).set({ [SM.KEYS.seqta]: next });
    return next;
  };

  SM.onSeqtaChange = function (cb) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes[SM.KEYS.seqta]) cb({ ...SM.SEQTA_DEFAULTS, ...(changes[SM.KEYS.seqta].newValue || {}) });
    });
  };

  // Extra SEQTA sites always live in local storage: they pair with a host
  // permission granted on THIS browser, which doesn't sync.
  SM.getSites = async function () {
    return (await chrome.storage.local.get(SM.KEYS.sites))[SM.KEYS.sites] || [];
  };
  SM.setSites = (sites) => chrome.storage.local.set({ [SM.KEYS.sites]: sites });
})(typeof globalThis !== 'undefined' ? globalThis : this);
