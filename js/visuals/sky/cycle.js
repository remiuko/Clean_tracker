// Controls live with Sky. The model and shader load together on first use.
window.skyCycle = (() => {
  const key = 'shelf.sky.v1';
  const conditions = {
    clear: 'Clear',
    fair: 'Fair',
    fog: 'Mist',
    rain: 'Rain',
    snow: 'Snow',
    auto: 'Auto',
  };
  const clocks = { fixed: 'Fixed', local: 'Local time', loop: 'Day loop' };
  const select = (source, value, def) =>
    typeof value === 'string' && Object.hasOwn(source, value) ? value : def;
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(key));
  } catch {}
  const settings = {
    enabled: saved?.enabled === true,
    clock: select(clocks, saved?.clock, 'fixed'),
    condition: select(conditions, saved?.condition, 'fair'),
    minute:
      Number.isInteger(saved?.minute) && saved.minute >= 0 && saved.minute < 1440 ? saved.minute : 1060,
  };
  let panel,
    model,
    loading = false,
    failed = false,
    refresh;
  function display(minute, condition) {
    const text = [Math.floor(minute / 60), minute % 60].map((n) => String(n).padStart(2, '0')).join(':');
    const slider = panel.querySelector('input');
    if (slider.valueAsNumber !== minute) slider.value = minute;
    slider.setAttribute('aria-valuetext', text);
    const stamp = panel.querySelector('output');
    const label = (conditions[condition] ?? (condition === 'storm' ? 'Storm' : 'Cloudy')) + ' · ' + text;
    if (stamp.textContent !== label) stamp.textContent = label;
  }
  function change(patch) {
    Object.assign(settings, patch);
    try {
      localStorage.setItem(key, JSON.stringify(settings));
    } catch {}
    refresh();
  }
  function build() {
    const buttons = (name, list) =>
      Object.entries(list)
        .map(([value, title]) => `<button type="button" data-${name}="${value}">${title}</button>`)
        .join('');
    panel = document.createElement('section');
    panel.id = 'sc_cycle';
    panel.setAttribute('aria-label', 'Sky settings');
    panel.innerHTML = `<div class="cycle-head"><button type="button" role="switch" id="cycleToggle"><i></i>Dynamic sky</button><output aria-live="off"></output></div>
     <div class="cycle-settings">
       <div class="cycle-conditions" role="group" aria-label="Sky conditions">${buttons('condition', conditions)}</div>
       <input type="range" min="0" max="1439" aria-label="Time of day">
       <div class="cycle-clock" role="group" aria-label="Time mode">${buttons('clock', clocks)}</div>
     </div><small class="fxn"></small>`;
    document.getElementById('fx_panel').after(panel);
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'cycleToggle') change({ enabled: !settings.enabled });
      if (b.dataset.condition) change({ condition: b.dataset.condition });
      if (b.dataset.clock)
        change({ clock: b.dataset.clock, minute: panel.querySelector('input').valueAsNumber });
    });
    panel
      .querySelector('input')
      .addEventListener('input', (e) => change({ minute: e.target.valueAsNumber, clock: 'fixed' }));
  }
  function sync(sky, animate, fn) {
    refresh = fn;
    if (!sky) {
      if (panel) panel.hidden = true;
      return null;
    }
    if (!panel?.isConnected) build();
    panel.hidden = false;
    const { enabled, clock, minute, condition } = settings;
    panel.querySelector('#cycleToggle').setAttribute('aria-checked', String(enabled));
    panel.querySelector('.cycle-settings').hidden = panel.querySelector('output').hidden = !enabled;
    const note = panel.querySelector('small');
    note.textContent = '';
    if (!enabled) return null;
    panel
      .querySelectorAll('[data-clock],[data-condition]')
      .forEach((b) =>
        b.setAttribute(
          'aria-pressed',
          String(b.dataset.clock === clock || b.dataset.condition === condition),
        ),
      );
    if (!model || failed) {
      display(minute, condition === 'auto' ? 'fair' : condition);
      if (failed) {
        unavailable();
        return null;
      }
      note.textContent = 'Loading sky…';
      if (!loading) {
        loading = true;
        import('./weather.js?v='+VISUALS_VERSION)
          .then(({ createSky }) => {
            model = createSky(display);
          })
          .catch(() => {
            failed = true;
          })
          .finally(() => {
            loading = false;
            refresh();
          });
      }
      return null;
    }
    const tips = [];
    if (!animate) tips.push('Still preview');
    else {
      if (clock === 'loop') tips.push('One day every 2 minutes');
      if (condition === 'auto') tips.push('Simulated weather changes every 30 seconds');
    }
    note.textContent = tips.join(' · ');
    model.configure(settings, animate);
    return model;
  }
  function unavailable() {
    panel.querySelector('.cycle-settings').hidden = panel.querySelector('output').hidden = true;
    failed = true;
    panel.querySelector('small').textContent =
      'Dynamic sky unavailable. Using the original Sky. Try reloading online with WebGL enabled.';
  }
  return { sync, unavailable };
})();
