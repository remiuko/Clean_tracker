// Trusted view adapters only. Registering a loader never runs it.
(() => {
  const entries = new Map();
  function register(id, load) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || typeof load !== 'function' || entries.has(id))
      throw new Error('Invalid or duplicate plugin: ' + id);
    entries.set(id, {load});
  }

  function deactivate(id) {
    const entry = entries.get(id);
    if (!entry?.session) return;
    const session = entry.session;
    entry.session = null;
    session.abort();
  }

  async function render(id, host) {
    const entry = entries.get(id);
    if (!entry) throw new Error('Unknown plugin: ' + id);
    const session = entry.session ??= new AbortController();
    try {
      entry.pending ??= Promise.resolve().then(entry.load).then(view => {
        if (typeof view !== 'function') throw new TypeError('Missing view for ' + id);
        return view;
      }).catch(error => {
        entry.pending = null;
        throw error;
      });
      const view = await entry.pending;
      if (!session.signal.aborted) await view(host, session.signal);
    } catch (error) {
      if (session.signal.aborted) return;
      deactivate(id);
      throw error;
    }
  }

  window.CleanTrackerPlugins = Object.freeze({register, render, deactivate});
})();
