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
    wallpaperImage: 'smSeqtaWallpaperImage', // your own background picture (local only: too big for sync)
  };

  // Schools whose SEQTA host is built into the manifest. Anything else is added
  // from the options page and only gets access once the student approves it.
  SM.BUILTIN_SEQTA_HOSTS = ['students.trinity.wa.edu.au'];

  /** Home page widgets, in their default order. */
  SM.HOME_WIDGETS = [
    { id: 'now', name: 'Now & next', hint: 'Your current lesson with a live countdown' },
    { id: 'today', name: "Today's lessons", hint: 'Your timetable for today, in your subject colours' },
    { id: 'due', name: 'Due soon', hint: 'Upcoming assessments across your subjects' },
    { id: 'grades', name: 'Grade average', hint: 'Average of your marked work, by subject' },
    { id: 'notices', name: 'Notices', hint: "Today's school notices" },
    { id: 'shortcuts', name: 'Shortcuts', hint: 'Your own links' },
  ];

  /** SEQTA's own sidebar items (their data-key), for "hide menu items". */
  SM.SEQTA_MENU = [
    ['welcome', 'Welcome'],
    ['assessments', 'Assessments'],
    ['courses', 'Courses'],
    ['dashboard', 'Dashboard'],
    ['messages', 'Direqt Messages'],
    ['documents', 'Documents'],
    ['notices', 'Notices'],
    ['portals', 'Portal'],
    ['reports', 'Reports'],
    ['settings', 'Settings'],
    ['timetable', 'Timetable'],
  ];

  /** Everything that can sit in the dock: SEQTA's pages plus SchoolMod's own. */
  SM.DOCK_ITEMS = [
    ['schoolmod-home', 'Home (SchoolMod)'],
    ...SM.SEQTA_MENU,
    ['schoolmod-games', 'Games (SchoolMod)'],
  ];

  SM.WALLPAPERS = [
    { id: 'none', name: 'None' },
    { id: 'aurora', name: 'Aurora' },
    { id: 'dusk', name: 'Dusk' },
    { id: 'lagoon', name: 'Lagoon' },
    { id: 'image', name: 'My picture' },
  ];

  SM.SEQTA_DEFAULTS = {
    enabled: true,
    theme: 'mocha', // native | mocha | latte | amoled | ocean
    accent: '#89b4fa',
    look: 'glass', // glass: floating sidebar + soft cards | classic: just the colours
    wallpaper: 'aurora', // see SM.WALLPAPERS
    animations: true,
    compactMenu: true,
    roundedCards: true,
    bellPill: true, // live countdown, worked out from your own timetable
    home: true, // SchoolMod Home page
    homeAsStart: true, // open Home instead of SEQTA's Welcome page
    homeWidgets: SM.HOME_WIDGETS.map((w) => w.id), // shown, in this order
    shortcuts: [
      { name: 'Mathspace', url: 'https://mathspace.co/' },
      { name: 'Education Perfect', url: 'https://app.educationperfect.com/' },
      { name: 'OneNote', url: 'https://www.onenote.com/notebooks' },
      { name: 'Outlook', url: 'https://outlook.office.com/mail/' },
      { name: 'Teams', url: 'https://teams.microsoft.com/' },
    ],
    search: true, // Ctrl+K / "/" quick search
    nav: 'dock', // dock: navigation in a bar along the bottom | side: SEQTA's sidebar
    // Shown in the dock, in this order. Anything else goes under "More".
    dock: ['schoolmod-home', 'timetable', 'assessments', 'courses', 'messages', 'notices', 'dashboard', 'reports', 'schoolmod-games', 'settings'],
    games: true, // the Games page (arcade)
    hiddenMenu: [], // SEQTA sidebar data-keys to hide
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
