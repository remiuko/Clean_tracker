// Tracker adapter. Only the controls load until someone chooses a layer.
window.showcaseWeather = (() => {
  const key = 'shelf.weather.v1';
  const modes = {
    off: ['Off', 'M4 4l16 16M7 7a8 8 0 0 0 10 10M11 4a8 8 0 0 1 9 9'],
    petals: ['Petals', 'M5 19C0 7 10 3 17 3l-1 5 5-1C20 18 12 22 5 19ZM3 21l10-10'],
    flies: [
      'Fireflies',
      'M12 6c1 6 2 7 8 8-6 1-7 2-8 8-1-6-2-7-8-8 6-1 7-2 8-8ZM5 3v5M2.5 5.5h5M19 3v4M17 5h4',
    ],
    leaves: ['Leaves', 'M3 21l12-12M6 18C0 7 15 6 21 3c-1 9-4 19-15 15ZM10 14h5M10 14v-4'],
    snow: [
      'Snow',
      'M12 2v20M3 7l18 10M3 17L21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3-1-1-3M18 18l-1-3 3-1M4 14l3 1-1 3M18 6l-1 3 3 1',
    ],
    rain: [
      'Showers',
      'M5 13a4 4 0 0 1 1-8 6 6 0 0 1 11 2 3.5 3.5 0 1 1 2 7M10 12l-3 7M15 12l-4 9M18 17l-1 3',
    ],
  };
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(key));
  } catch {}
  const bounded = (v, lo, fallback) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(100, Math.round(v))) : fallback;
  const state = {
    mode: Object.hasOwn(modes, saved?.mode) ? saved.mode : 'off',
    wind: bounded(saved?.wind, -100, 35),
    density: bounded(saved?.density, 5, 45),
    interactive: saved?.interactive !== false,
  };
  // A manual particle selection always takes precedence over the sky.
  let automatic = 'off',
    opacity = 0;
  const mode = () => (state.mode === 'off' ? automatic : state.mode);
  const options = () => ({ ...config, ...state, mode: mode() });
  function precipitation(rain, snow) {
    // Fade through zero when changing between rain and snow.
    const amount = Math.abs(rain - snow);
    const next = amount < 0.02 ? 'off' : rain > snow ? 'rain' : 'snow';
    const changed = next !== automatic;
    automatic = next;
    opacity = Math.min(1, amount * 1.3);
    if (state.mode !== 'off') return;
    if (changed) apply();
    layer?.fade(opacity);
  }
  let panel,
    config,
    layer,
    loading,
    failed = false;
  function build(anchor) {
    panel = document.createElement('details');
    panel.id = 'sc_weather';
    panel.innerHTML = `<summary><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3"/></svg>Weather<span></span></summary>
      <div class="weather-modes" role="group" aria-label="Weather layer">
        ${Object.entries(modes)
          .map(
            ([id, [name, path]]) =>
              `<button type="button" data-weather="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${name}</button>`,
          )
          .join('')}
      </div>
      <div class="weather-options">
        <label class="fxr"><span>Wind<em id="windValue"></em></span><input type="range" name="wind" min="-100" max="100" step="1" aria-label="Wind from leftward to rightward"></label>
        <label class="fxr"><span>Density<em id="densityValue"></em></span><input type="range" name="density" min="5" max="100" aria-label="Particle density"></label>
        <label class="weather-touch"><input type="checkbox" name="interactive">React to touch or cursor</label>
      </div><small role="status" class="fxn"></small>`;
    (document.getElementById('sc_cycle') || anchor).after(panel);
    for (const el of panel.querySelectorAll('input')) {
      if (el.type === 'checkbox') el.checked = state.interactive;
      else el.value = state[el.name];
    }
    panel.addEventListener('click', (e) => {
      const button = e.target.closest('[data-weather]');
      if (button) change('mode', button.dataset.weather);
    });
    panel.addEventListener('input', ({ target }) => {
      change(target.name, target.type === 'checkbox' ? target.checked : target.valueAsNumber);
    });
  }
  const windLabel = () =>
    state.wind ? Math.abs(state.wind) + '% ' + (state.wind < 0 ? 'left' : 'right') : 'Calm';
  function label() {
    const on = state.mode !== 'off' || config.dynamic;
    const auto = config.dynamic && state.mode === 'off';
    panel.querySelector('[data-weather=off]').lastChild.textContent = config.dynamic ? 'Sky' : 'Off';
    panel.querySelector('summary span').textContent =
      (auto ? (automatic === 'off' ? 'Follow sky' : modes[automatic][0]) : modes[state.mode][0]) +
      (on ? ' · ' + windLabel() : '');
    for (const button of panel.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String(button.dataset.weather === state.mode));
    panel.querySelector('.weather-options').hidden = !on;
    panel.querySelector('#windValue').textContent = windLabel();
    panel.querySelector('[name=wind]').setAttribute('aria-valuetext', windLabel());
    panel.querySelector('#densityValue').textContent = state.density + '%';
    panel.querySelector('small').textContent = !on
      ? ''
      : failed
        ? 'Weather unavailable. Reconnect and reload to try again.'
        : !config.animate
          ? 'Still preview · Animation is off.'
          : '';
  }
  function change(name, value) {
    state[name] = value;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
    failed = false;
    apply();
  }
  function fail() {
    layer?.destroy();
    layer = null;
    failed = true;
    label();
  }
  function apply() {
    label();
    if (mode() === 'off' || !config.host) {
      layer?.destroy();
      layer = null;
    } else if (layer) {
      layer.update(options());
      layer.fade(state.mode === 'off' ? opacity : 1);
    } else if (!loading && !failed) {
      loading = import('./weather-particles.js?v=223')
        .then(({ createWeather }) => {
          if (mode() === 'off' || !config.host) return;
          layer = createWeather(fail);
          layer.update(options());
          layer.fade(state.mode === 'off' ? opacity : 1);
        })
        .catch(fail)
        .finally(() => {
          loading = null;
        });
    }
  }
  function sync(next) {
    const anchor = document.getElementById('fx_panel');
    if (!anchor) return;
    if (!panel?.isConnected) build(anchor);
    if (!next.dynamic) {
      automatic = 'off';
      opacity = 0;
    }
    config = next;
    try {
      apply();
    } catch {
      fail();
    }
  }
  return {
    sync,
    precipitation,
    get drift() {
      return (!config?.dynamic && state.mode === 'off') || failed ? 1 : state.wind / 35;
    },
  };
})();
