// Run the production headless weather simulation without a WebGL context.
import assert from 'node:assert/strict';
import { createSky } from '../js/visuals/sky/weather.js';

let stamp, condition;
const sky = createSky((m, c) => {
  stamp = m;
  condition = c;
});
const settings = { minute: 720, condition: 'fair', clock: 'fixed' };
sky.configure(settings, true);
assert.ok(sky.tick(0).sun.y > 0.7);
sky.configure({ ...settings, condition: 'rain' }, true);
const rain = sky.tick(0.5).rain;
assert.ok(rain > 0 && rain < 0.7);
assert.ok(sky.tick(10).rain > 0.75);
sky.configure({ ...settings, minute: 0, condition: 'clear' }, false);
assert.equal(sky.tick(0).night, 1);
assert.equal(sky.tick(0).rain, 0);
sky.configure({ ...settings, clock: 'loop', condition: 'auto' }, true);
sky.tick(29);
assert.equal(condition, 'fair');
sky.tick(1);
assert.equal(condition, 'cloudy');
for (let i = 0; i < 90; i++) sky.tick(1);
assert.equal(stamp, 720);
sky.configure({ ...settings, clock: 'local' }, true);
sky.tick(0);
const now = new Date();
assert.equal(stamp, now.getHours() * 60 + now.getMinutes());
