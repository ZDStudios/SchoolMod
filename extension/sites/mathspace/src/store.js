/*
 * MathspaceMod: store.js (popup + options only)
 * ---------------------------------------------------------------------------
 * Settings live in chrome.storage.sync. Sync has a write quota (about 2 writes a
 * second), and dragging a colour picker fires dozens of events. So:
 *   preview(settings): written to chrome.storage.local, throttled. The open
 *                      Mathspace tab updates live.
 *   commit(settings):  one write to chrome.storage.sync when the control is
 *                      released, then the preview is cleared.
 * Uploaded pictures (background, character pictures) are too big for sync and
 * stay in chrome.storage.local.
 */
(function (root) {
  'use strict';
  const M = root.MSMOD;
  const store = (M.store = {});
  let pending = null;
  let timer = 0;

  /** Settings as saved: the derived `character` view isn't stored. */
  const forSync = (settings) => {
    const copy = { ...settings };
    delete copy.character;
    return copy;
  };

  store.load = async function () {
    const [sync, local] = await Promise.all([
      chrome.storage.sync.get(M.STORAGE_KEY),
      chrome.storage.local.get([M.BG_UPLOAD_KEY, M.PREVIEW_KEY, M.AVATAR_LIB_KEY, M.AVATAR_KEY, M.AVATAR_SRC_KEY]),
    ]);
    // A preview left behind by a popup that closed mid-drag is stale: drop it.
    if (local[M.PREVIEW_KEY]) chrome.storage.local.remove(M.PREVIEW_KEY);
    const lib = { ...(local[M.AVATAR_LIB_KEY] || {}) };
    // Older versions kept one uploaded picture: move it into the library as the "legacy" character's.
    if (local[M.AVATAR_KEY] && !lib.legacy) {
      lib.legacy = local[M.AVATAR_KEY];
      const srcLib = (await chrome.storage.local.get(M.AVATAR_SRC_LIB_KEY))[M.AVATAR_SRC_LIB_KEY] || {};
      if (local[M.AVATAR_SRC_KEY]) srcLib.legacy = local[M.AVATAR_SRC_KEY];
      await chrome.storage.local.set({ [M.AVATAR_LIB_KEY]: lib, [M.AVATAR_SRC_LIB_KEY]: srcLib });
      await chrome.storage.local.remove([M.AVATAR_KEY, M.AVATAR_SRC_KEY]);
    }
    return { settings: M.mergeSettings(sync[M.STORAGE_KEY]), upload: local[M.BG_UPLOAD_KEY] || '', avatars: lib };
  };

  store.preview = function (settings) {
    pending = settings;
    if (timer) return;
    timer = setTimeout(() => {
      timer = 0;
      if (pending) chrome.storage.local.set({ [M.PREVIEW_KEY]: { ts: Date.now(), settings: forSync(pending) } });
    }, 60);
  };

  store.commit = async function (settings) {
    clearTimeout(timer);
    timer = 0;
    pending = null;
    await chrome.storage.sync.set({ [M.STORAGE_KEY]: forSync(settings) });
    await chrome.storage.local.remove(M.PREVIEW_KEY);
  };

  store.setUpload = (dataUrl) => (dataUrl
    ? chrome.storage.local.set({ [M.BG_UPLOAD_KEY]: dataUrl })
    : chrome.storage.local.remove(M.BG_UPLOAD_KEY));

  /* ---- character pictures, one per saved character ---- */
  async function updateLib(key, id, value) {
    const lib = (await chrome.storage.local.get(key))[key] || {};
    if (value) lib[id] = value; else delete lib[id];
    await chrome.storage.local.set({ [key]: lib });
    return lib;
  }
  store.setAvatarFor = (id, dataUrl) => updateLib(M.AVATAR_LIB_KEY, id, dataUrl);
  store.setAvatarSourceFor = (id, dataUrl) => updateLib(M.AVATAR_SRC_LIB_KEY, id, dataUrl);
  store.getAvatarSourceFor = async (id) => ((await chrome.storage.local.get(M.AVATAR_SRC_LIB_KEY))[M.AVATAR_SRC_LIB_KEY] || {})[id] || '';
  store.removeAvatarFor = async (id) => {
    await updateLib(M.AVATAR_LIB_KEY, id, '');
    await updateLib(M.AVATAR_SRC_LIB_KEY, id, '');
  };
  store.clearAvatars = () => chrome.storage.local.remove([M.AVATAR_LIB_KEY, M.AVATAR_SRC_LIB_KEY, M.AVATAR_KEY, M.AVATAR_SRC_KEY]);

  /** Paint an extension page with the resolved theme's variables. */
  store.paint = function (settings, el = document.documentElement) {
    const t = M.resolveTheme(settings);
    const vars = M.themeVars(t, '', 0);
    for (const [k, v] of Object.entries(vars)) if (k !== '--msm-page-bg') el.style.setProperty(k, v);
    // Extension pages show the gradient too (without 'fixed', which misbehaves in small boxes).
    const grad = M.gradientCss(t);
    el.style.setProperty('--ui-page-bg', grad ? `${grad}, ${t.bg}` : t.bg);
    el.dataset.mode = t.mode;
    if (t.font) el.style.setProperty('--ui-font', t.font);
    else el.style.removeProperty('--ui-font');
    return t;
  };
})(typeof self !== 'undefined' ? self : globalThis);
