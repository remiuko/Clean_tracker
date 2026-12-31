// Trusted view adapters only. Registering a loader never runs it.
(() => {
  const entries = new Map();
  function register(id, load, services = () => undefined) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || typeof load !== 'function' || entries.has(id))
      throw new Error('Invalid or duplicate plugin: ' + id);
    entries.set(id, {load, services, enabled:true});
  }

  function isEnabled(id) {
    return entries.get(id)?.enabled === true;
  }

  function setEnabled(id, enabled) {
    const entry = entries.get(id);
    if (!entry || typeof enabled !== 'boolean') throw new Error('Invalid plugin setting');
    entry.enabled = enabled;
    if (!enabled) deactivate(id);
  }

  function deactivate(id) {
    const entry = entries.get(id);
    if (!entry?.session) return;
    const session = entry.session;
    entry.session = null;
    entry.context = undefined;
    session.abort();
  }

  async function render(id, host) {
    const entry = entries.get(id);
    if (!entry) throw new Error('Unknown plugin: ' + id);
    if (!entry.enabled) return;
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
      if (session.signal.aborted) return;
      entry.context ??= entry.services(session.signal);
      await view(host, session.signal, entry.context);
    } catch (error) {
      if (session.signal.aborted) return;
      deactivate(id);
      throw error;
    }
  }

  window.CleanTrackerPlugins = Object.freeze({register, render, deactivate, isEnabled, setEnabled});
})();
