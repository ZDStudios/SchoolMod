/*
 * SchoolMod background service worker.
 *
 * Two jobs:
 *  1. SEQTA sites for other schools. Every school hosts SEQTA Learn on its own
 *     domain, so the extension can't list them all in the manifest without
 *     asking for access to every website. Instead the options page asks for
 *     ONE school's site at a time (chrome.permissions.request) and this worker
 *     registers the SEQTA scripts for just that host.
 *  2. Education Perfect reminders, carried over from BetterEP+ (opt-in).
 */
importScripts('shared/settings.js');

const SEQTA_JS = ["shared/settings.js", "shared/seqta-controls.js", "sites/seqta/schedule.js", "sites/seqta/api.js", "sites/seqta/pages.js", "sites/seqta/home.js", "sites/seqta/games.js", "sites/seqta/games-more.js", "sites/seqta/settings-page.js", "sites/seqta/dock.js", "sites/seqta/notify.js", "sites/seqta/brand.js", "sites/seqta/search.js", "sites/seqta/seqta.js"];
const SEQTA_CSS = ["sites/seqta/seqta.css", "sites/seqta/look.css", "sites/seqta/home.css", "sites/seqta/games.css", "sites/seqta/dock.css", "sites/seqta/skin.css"];
const scriptId = (host) => `seqta:${host}`;

/**
 * Make the registered content scripts match the stored site list, keeping only
 * hosts we still have permission for. Safe to run any number of times.
 */
async function syncSeqtaSites() {
  const sites = await SM.getSites();
  const registered = await chrome.scripting.getRegisteredContentScripts();
  const registeredIds = new Set(registered.map((r) => r.id));
  const byId = new Map(registered.map((r) => [r.id, r]));
  const sameFiles = (r) => String(r.js) === String(SEQTA_JS) && String(r.css) === String(SEQTA_CSS);
  const wantedIds = new Set();

  for (const host of sites) {
    const origin = `https://${host}/*`;
    // The student may have revoked access from chrome://extensions since.
    if (!(await chrome.permissions.contains({ origins: [origin] }))) continue;
    const id = scriptId(host);
    wantedIds.add(id);
    if (registeredIds.has(id)) {
      // An update can add files: bring older registrations up to date.
      if (!sameFiles(byId.get(id))) await chrome.scripting.updateContentScripts([{ id, js: SEQTA_JS, css: SEQTA_CSS }]);
      continue;
    }
    await chrome.scripting.registerContentScripts([
      { id, matches: [origin], js: SEQTA_JS, css: SEQTA_CSS, runAt: 'document_start', persistAcrossSessions: true },
    ]);
  }

  const stale = [...registeredIds].filter((id) => id.startsWith('seqta:') && !wantedIds.has(id));
  if (stale.length) await chrome.scripting.unregisterContentScripts({ ids: stale });
  return [...wantedIds];
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  chrome.alarms?.create('bep-task-reminder', { periodInMinutes: 60 });
  await syncSeqtaSites();
  // First install: open the welcome/settings page, where a student at a school
  // other than the built-in ones can add their SEQTA site.
  if (reason === 'install') chrome.runtime.openOptionsPage();
});

chrome.runtime.onStartup.addListener(syncSeqtaSites);
// Optional chaining on APIs some Chromium builds leave out: a throw at the top
// level here would stop every listener below it from registering.
chrome.permissions?.onRemoved?.addListener(syncSeqtaSites);

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  // The dock's "SchoolMod" button: content scripts can't open the options page themselves.
  if (msg?.type === 'SM_OPEN_OPTIONS') {
    chrome.runtime.openOptionsPage();
    return false;
  }

  if (msg?.type === 'SM_SYNC_SEQTA_SITES') {
    syncSeqtaSites().then((ids) => reply({ ok: true, ids }), (e) => reply({ ok: false, error: String(e) }));
    return true; // async reply
  }

  // From BetterEP+'s focus timer.
  if (msg?.type === 'BEP_NOTIFICATION') {
    chrome.notifications?.create(`bep-${Date.now()}`, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: msg.title || 'SchoolMod',
      message: msg.body || '',
      priority: 2,
    });
  }
  return false;
});

/* ---------- Education Perfect reminders (opt-in, off by default) ---------- */
chrome.alarms?.onAlarm?.addListener(async (alarm) => {
  if (alarm.name !== 'bep-task-reminder') return;
  const { bepSettings } = await chrome.storage.sync.get('bepSettings').catch(() => ({}));
  if (!bepSettings?.taskNotifications) return;
  chrome.notifications?.create(`bep-reminder-${Date.now()}`, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'Education Perfect',
    message: "Don't forget to check your Education Perfect tasks.",
    priority: 1,
  });
});

// Notifications are created with a "bep-" id so a click can be routed. (The
// original BetterEP+ created them without an id, so this check never matched.)
chrome.notifications?.onClicked?.addListener((id) => {
  if (!id.startsWith('bep-')) return;
  chrome.tabs.create({ url: 'https://app.educationperfect.com/' });
  chrome.notifications.clear(id);
});
