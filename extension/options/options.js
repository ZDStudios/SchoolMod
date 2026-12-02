/* SchoolMod options page. */
(async function () {
  'use strict';
  const SM = globalThis.SM;
  const $ = (id) => document.getElementById(id);

  $('ver').textContent = 'v' + chrome.runtime.getManifest().version;
  await SM.mountSeqtaControls($('seqta'));
  await SM.mountNavControls($('nav'));
  await SM.mountProfileControls($('profile'));
  await SM.mountHomeControls($('home'));
  await SM.mountSidebarControls($('sidebar'));

  $('msSettings').addEventListener('click', () =>
    chrome.tabs.create({ url: chrome.runtime.getURL('sites/mathspace/options/options.html') })
  );

  /* ---------- SEQTA sites ---------- */
  const msg = (text, kind = '') => {
    $('siteMsg').textContent = text;
    $('siteMsg').className = kind || 'muted';
  };

  /**
   * Accepts whatever a student is likely to paste — a full URL with a path and
   * hash, a bare host, or with http:// — and returns just the host. SEQTA is
   * always served over https, so that's what access is requested for.
   */
  function toHost(raw) {
    const text = raw.trim();
    if (!text) return '';
    try {
      const host = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`).hostname.toLowerCase();
      // Needs at least one dot and only hostname characters.
      return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : '';
    } catch {
      return '';
    }
  }

  async function renderSites() {
    const sites = await SM.getSites();
    const box = $('sites');
    box.replaceChildren();
    for (const host of SM.BUILTIN_SEQTA_HOSTS) {
      const chip = document.createElement('span');
      chip.className = 'chip builtin';
      chip.textContent = `${host} · built in`;
      box.append(chip);
    }
    for (const host of sites) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.append(host);
      const rm = document.createElement('button');
      rm.textContent = '×';
      rm.title = `Remove ${host}`;
      rm.setAttribute('aria-label', `Remove ${host}`);
      rm.addEventListener('click', () => removeSite(host));
      chip.append(rm);
      box.append(chip);
    }
  }

  async function addSite(host) {
    if (SM.BUILTIN_SEQTA_HOSTS.includes(host)) return msg(`${host} already works — it's built in.`, 'ok');

    // The prompt only appears while the click is still "live", so this is the
    // FIRST thing awaited — no storage read in front of it. (Asking again for a
    // host we already have resolves true without a prompt, so it's harmless.)
    const granted = await chrome.permissions.request({ origins: [`https://${host}/*`] });
    if (!granted) return msg('No problem. SchoolMod needs that permission to work on your school\'s SEQTA.', 'err');

    const sites = await SM.getSites();
    if (sites.includes(host)) return msg(`${host} is already added.`, 'ok');
    await SM.setSites([...sites, host]);
    const res = await chrome.runtime.sendMessage({ type: 'SM_SYNC_SEQTA_SITES' });
    if (!res?.ok) return msg(`Added, but couldn't switch it on: ${res?.error || 'unknown error'}`, 'err');
    await renderSites();
    msg(`Added ${host}. Any open SEQTA tabs for it reload with SchoolMod.`, 'ok');
  }

  async function removeSite(host) {
    await SM.setSites((await SM.getSites()).filter((h) => h !== host));
    await chrome.permissions.remove({ origins: [`https://${host}/*`] }).catch(() => {});
    await chrome.runtime.sendMessage({ type: 'SM_SYNC_SEQTA_SITES' });
    await renderSites();
    msg(`Removed ${host}.`);
  }

  $('addForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const host = toHost($('siteInput').value);
    if (!host) return msg("That doesn't look like a web address. Try something like learn.myschool.edu.au", 'err');
    $('siteInput').value = '';
    addSite(host);
  });

  await renderSites();

  // Education Perfect is held back in this build (SM.FEATURES).
  if (SM.FEATURES?.educationPerfect) $('epCard').hidden = false;

  // First install opens options.html#school: start the student right there.
  if (location.hash === '#school') {
    $('school').scrollIntoView({ block: 'center' });
    $('siteInput').focus();
  }
})();
