/*
 * DEV ONLY: a tiny chrome.storage stub so the content script can run on dev/mock-dashboard.html
 * without installing the extension. Backed by localStorage; fires onChanged like the real thing.
 * Not loaded by the extension.
 */
(function () {
  const listeners = [];
  function area(name) {
    const key = `msmod-dev-${name}`;
    const read = () => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (_) { return {}; } };
    const write = (all) => localStorage.setItem(key, JSON.stringify(all));
    const fire = (changes) => setTimeout(() => listeners.forEach((fn) => fn(changes, name)), 0);
    return {
      async get(keys) {
        const all = read();
        if (keys == null) return all;
        const list = Array.isArray(keys) ? keys : typeof keys === 'string' ? [keys] : Object.keys(keys);
        const out = {};
        for (const k of list) if (k in all) out[k] = all[k];
        return out;
      },
      async set(obj) {
        const all = read();
        const changes = {};
        for (const [k, v] of Object.entries(obj)) { changes[k] = { oldValue: all[k], newValue: v }; all[k] = v; }
        write(all);
        fire(changes);
      },
      async remove(keys) {
        const all = read();
        const changes = {};
        for (const k of [].concat(keys)) if (k in all) { changes[k] = { oldValue: all[k] }; delete all[k]; }
        write(all);
        if (Object.keys(changes).length) fire(changes);
      },
    };
  }
  window.chrome = {
    storage: { sync: area('sync'), local: area('local'), onChanged: { addListener: (fn) => listeners.push(fn) } },
    runtime: { getURL: (p) => `../${p}` },
  };
})();
