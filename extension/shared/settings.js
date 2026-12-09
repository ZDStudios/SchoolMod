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
    avatarImage: 'smAvatarImage', // your own profile picture (local only)
    menu: 'smSeqtaMenu', // this school's SEQTA menu, as last seen: [{ key, label }]
  };

  // No school is built in: every student switches SchoolMod on for their own
  // school's SEQTA (popup button or options page), and Chrome asks them to
  // allow that one site.
  SM.BUILTIN_SEQTA_HOSTS = [];

  /**
   * Parts that are in the code but switched off in the published build.
   * educationPerfect: the BetterEP+ module (sites/educationperfect/) is held back
   * until it's ready. To turn it back on: set this to true, add its content
   * script entry back to manifest.json (see sites/educationperfect/README.md),
   * re-add the "alarms" and "notifications" permissions, and stop pack.py and
   * CI leaving the folder out of the zip.
   */
  SM.FEATURES = { educationPerfect: false };

  /** Home page widgets, in their default order. */
  SM.HOME_WIDGETS = [
    { id: 'now', name: 'Now & next', hint: 'Your current lesson with a live countdown' },
    { id: 'today', name: "Today's lessons", hint: 'Your timetable for today, in your subject colours' },
    { id: 'due', name: 'Due soon', hint: 'Upcoming assessments across your subjects' },
    { id: 'grades', name: 'Grade average', hint: 'Average of your marked work, by subject' },
    { id: 'notices', name: 'Notices', hint: "Today's school notices" },
    { id: 'shortcuts', name: 'Shortcuts', hint: 'Your own links' },
  ];

  /**
   * A typical SEQTA menu, used only until SchoolMod has seen this school's
   * real one (schools differ: some have no Direqt Messages, some add pages).
   * Once a SEQTA page has loaded, the real list is saved under KEYS.menu and
   * everything that lists pages uses that instead.
   */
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

  /** SchoolMod's own pages, which can sit in the dock like any SEQTA page. */
  SM.OWN_PAGES = [
    { key: 'schoolmod-home', label: 'Home', route: '/schoolmod' },
    { key: 'schoolmod-games', label: 'Games', route: '/schoolmod-games' },
    { key: 'schoolmod-people', label: 'People', route: '/schoolmod-people' },
  ];
  /** The setting that switches each SchoolMod page on. */
  const PAGE_SETTING = { 'schoolmod-home': 'home', 'schoolmod-games': 'games', 'schoolmod-people': 'people' };

  /** This school's SEQTA menu: the real one once seen, else the typical one. */
  SM.getMenu = async function () {
    try {
      const got = (await chrome.storage.local.get(SM.KEYS.menu))[SM.KEYS.menu];
      if (Array.isArray(got) && got.length) return got;
    } catch { /* fall through */ }
    return SM.SEQTA_MENU.map(([key, label]) => ({ key, label }));
  };

  /**
   * Everything that can go in the dock, in a stable order: SchoolMod's pages,
   * this school's SEQTA pages, then the student's own links.
   */
  SM.dockCatalogue = function (menu, s) {
    return [
      ...SM.OWN_PAGES.filter((p) => s[PAGE_SETTING[p.key]]).map((p) => ({ key: p.key, label: p.label, kind: 'schoolmod' })),
      ...menu.map((m) => ({ key: m.key, label: m.label, kind: 'seqta' })),
      ...(s.dockLinks || []).map((l) => ({ key: 'link:' + l.id, label: l.name || l.url, kind: 'link', url: l.url })),
    ];
  };

  /**
   * The dock's items in order. `dock: null` (the default) means "pick for me":
   * Home, the first pages of this school's own menu, then Games, so a fresh
   * install looks right at any school without setting anything.
   */
  SM.dockOrder = function (menu, s) {
    const all = SM.dockCatalogue(menu, s).map((i) => i.key);
    if (Array.isArray(s.dock)) return s.dock.filter((k) => all.includes(k));
    const seqta = menu.map((m) => m.key).filter((k) => k !== 'welcome').slice(0, 8);
    return [...(s.home ? ['schoolmod-home'] : []), ...seqta, ...(s.games ? ['schoolmod-games'] : []), ...(s.people ? ['schoolmod-people'] : [])];
  };

  SM.AVATARS = [
    { id: 'initials', name: 'Initials' },
    { id: 'photo', name: 'My SEQTA photo' },
    { id: 'custom', name: 'My own picture' },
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
    skin: true, // restyle SEQTA's own pages (Documents, Messages, Courses...), not just recolour them
    notifications: true, // SchoolMod's notification bell instead of SEQTA's
    brand: true, // SchoolMod logo and name in the browser tab and sidebar
    extrasEverywhere: false, // countdown pill + bell on every page (off: countdown on Home only, bell in the dock)
    assessAverage: true, // average card at the top of SEQTA's Assessments lists
    weightedAverages: true, // weight subject averages by each task's weighting (read from its printed coversheet)
    nav: 'dock', // dock: navigation in a bar along the bottom | side: SEQTA's sidebar
    dock: null, // keys shown in the dock, in order; null = chosen automatically (SM.dockOrder)
    dockLabels: {}, // key -> your own name for it
    dockLinks: [], // your own dock items: [{ id, name, url }]
    avatar: 'photo', // see SM.AVATARS: your own SEQTA photo unless you pick otherwise (initials if there's none)
    games: true, // the Games page (arcade)
    people: true, // the People page: everyone you can message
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

  /** Calls cb with the new settings on every change. Returns a function that stops it. */
  SM.onSeqtaChange = function (cb) {
    const fn = (changes) => {
      if (changes[SM.KEYS.seqta]) cb({ ...SM.SEQTA_DEFAULTS, ...(changes[SM.KEYS.seqta].newValue || {}) });
    };
    chrome.storage.onChanged.addListener(fn);
    return () => chrome.storage.onChanged.removeListener(fn);
  };

  // Extra SEQTA sites always live in local storage: they pair with a host
  // permission granted on THIS browser, which doesn't sync.
  SM.getSites = async function () {
    return (await chrome.storage.local.get(SM.KEYS.sites))[SM.KEYS.sites] || [];
  };
  SM.setSites = (sites) => chrome.storage.local.set({ [SM.KEYS.sites]: sites });
})(typeof globalThis !== 'undefined' ? globalThis : this);
