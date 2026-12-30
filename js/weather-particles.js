// Canvas layer with a single clock. Inputs use CSS pixels, seconds and signed wind.
import { arrive, keepAway, step } from './vendor/steerkit/steering.js?v=179';

const profiles = {
  // particles per megapixel at full density, size, fall speed, wind response
  petals: { count: 145, size: 21, fall: 51, drift: 135 },
  leaves: { count: 108, size: 32, fall: 64, drift: 145 },
  snow: { count: 510, size: 8, fall: 46, drift: 120 },
  rain: { count: 625, size: 26, fall: 575, drift: 260 },
  flies: { count: 168, size: 42, fall: 0, drift: 41 },
};
const vector = () => ({ x: 0, y: 0, z: 0 });
const random = Math.random,
  tau = Math.PI * 2;

// Draw detailed sprites once, including soft falloff for light and snow.
function sprite(mode, colour) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 96;
  const g = sheet.getContext('2d');
  g.translate(48, 48);
  if (mode === 'flies' || mode === 'snow') {
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 47);
    glow.addColorStop(0, 'white');
    glow.addColorStop(mode === 'flies' ? 0.08 : 0.35, colour);
    glow.addColorStop(mode === 'flies' ? 0.26 : 0.65, colour + '59');
    glow.addColorStop(1, colour + '00');
    g.fillStyle = glow;
    g.fillRect(-48, -48, 96, 96);
    return sheet;
  }
  const leaf = mode === 'leaves';
  const outline = new Path2D(
    leaf
      ? 'M-24 19L-43 16L-37 9L-46 -7L-21 -5L-23 -25L-6 -13L4 -42L14 -22L38 -36L31 -7L44 -3L19 10L26 18L6 20L10 37L-11 29L-16 36Z'
      : 'M-28 35C-40 6 -37 -28 15 -39L15 -25L28 -33C43 0 18 31 -28 35Z',
  );
  const shade = g.createLinearGradient(-32, 34, 20, -38);
  shade.addColorStop(0, leaf ? '#9d3219' : '#ed6287');
  shade.addColorStop(0.52, colour);
  shade.addColorStop(1, leaf ? '#ffda7c' : '#fffaf9');
  g.fillStyle = shade;
  g.fill(outline);
  g.save();
  g.clip(outline);
  g.fillStyle = '#79122c32';
  g.fill(new Path2D('M-36 46Q-8 3 38 -36L46 46Z'));
  g.restore();
  g.lineWidth = leaf ? 2 : 1.25;
  g.strokeStyle = '#ffedceaa';
  g.stroke(
    new Path2D(
      leaf
        ? 'M-43 43Q-12 5 34 -32M-17 14L-18 -13M-6 3L25 0M-4 2L4 -28M-18 16L6 29'
        : 'M-28 34Q-15 0 14 -18',
    ),
  );
  return sheet;
}
function sprites(mode, accent) {
  if (mode === 'rain') return [];
  const palette = {
    petals: ['#ffadbf', '#ffd6dc', '#ffe9e4'],
    leaves: ['#ff932b', '#ec4c24', '#ffbc36'],
    flies: ['#ffd674', '#fff696', /^#[\da-f]{6}$/i.test(accent) ? accent : '#cfffa3'],
    snow: ['#e7f4ff'],
  };
  return palette[mode].map((c) => sprite(mode, c));
}

function spawn(width, height) {
  const position = { x: random() * width, y: random() * height, z: 0 };
  const depth = 0.33 + 0.78 * random() ** 1.6;
  return {
    position,
    depth,
    phase: random() * tau,
    rate: 0.7 + random(),
    tint: random(),
    velocity: vector(),
    maxSpeed: 61 * depth,
    maxForce: 245 * depth,
    home: { ...position },
    push: vector(),
  };
}
const approach = { slowingDistance: 21 },
  avoidance = { radius: 125 };
function steerFly(p, time, dt, wind, pointer, force, goal) {
  const phase = time * p.rate * 0.72 + p.phase;
  p.home.x += wind * dt;
  goal.x = p.home.x + Math.cos(phase) * 40 + Math.sin(time * 0.46 + p.phase) * 15;
  goal.y = p.home.y + Math.sin(phase * 1.6) * 27;
  arrive(p, goal, approach, force);
  force.x *= 2.9;
  force.y *= 2.9;
  if (pointer) {
    keepAway(p, pointer, avoidance, p.push);
    force.x += p.push.x * 17;
    force.y += p.push.y * 17;
  }
  step(p, force, dt);
}

export function createWeather(onError) {
  const canvas = document.createElement('canvas');
  canvas.className = 'weather-layer';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  const particles = [],
    goal = vector(),
    force = vector(),
    cursor = vector();
  let config,
    images,
    visible = false,
    frame = 0,
    last = 0,
    elapsed = 0,
    wind = 0,
    dirty = true;
  let width = 0,
    height = 0,
    scale = 1,
    until = 0;
  const events = new AbortController();
  const resize = new ResizeObserver(fit);
  const intersection = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    schedule();
  });
  function fit() {
    const w = config.host.clientWidth,
      h = config.host.clientHeight;
    if (!w || !h) return;
    const ratio = config.scale(w, h);
    if (w === width && h === height && ratio === scale) return;
    for (const p of particles) {
      for (const v of [p.position, p.home]) {
        v.x *= w / width;
        v.y *= h / height;
      }
    }
    width = w;
    height = h;
    scale = ratio;
    canvas.width = Math.ceil(w * ratio);
    canvas.height = Math.ceil(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    dirty = true;
    schedule();
  }
  function pointer(e) {
    if (!visible || !config.animate || !config.interactive || e.target.closest?.('.scsb,dialog')) return;
    const box = canvas.getBoundingClientRect();
    cursor.x = e.clientX - box.left;
    cursor.y = e.clientY - box.top;
    if (cursor.x >= 0 && cursor.x <= width && cursor.y >= 0 && cursor.y <= height)
      until = performance.now() + 720;
  }
  function schedule() {
    if (!visible || !width || events.signal.aborted || config.suspended()) {
      if (frame) cancelAnimationFrame(frame);
      frame = last = 0;
    } else if (!frame && (config.animate || dirty)) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (config.suspended()) {
      last = 0;
      return;
    }
    if (!dirty && now - last < (config.busy() ? 63 : 31)) return schedule();
    const dt = last && config.animate ? Math.min(0.08, (now - last) / 1000) : 0;
    elapsed += dt;
    last = config.animate ? now : 0;
    wind += (config.wind - wind) * (dt ? 1 - Math.exp(-4 * dt) : 1);
    const active = config.interactive && config.animate && now < until;
    try {
      draw(dt, active ? cursor : null);
    } catch {
      onError();
      return;
    }
    dirty = false;
    schedule();
  }
  function draw(dt, pointer) {
    const { mode, density } = config,
      profile = profiles[mode];
    const count = Math.max(
      4,
      Math.round((profile.count * Math.min(1.6, Math.max(0.28, (width * height) / 1e6)) * density) / 100),
    );
    if (particles.length > count) particles.length = count;
    while (particles.length < count) particles.push(spawn(width, height));
    const air = (wind / 100) * profile.drift * config.gust(config.animate ? performance.now() : 0);
    const rain = mode === 'rain',
      flies = mode === 'flies';
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = '#d0eaff';
    ctx.lineCap = 'round';
    for (const p of particles) {
      const { position: v, depth: d, phase, rate } = p;
      const t = elapsed * rate + phase;
      const breeze = air * d * (1 + 0.14 * Math.sin(elapsed * 1.4 + v.y * 0.009));
      let vx = breeze,
        vy = profile.fall * d;
      if (flies) {
        steerFly(p, elapsed, dt, breeze, pointer, force, goal);
      } else {
        if (!rain) {
          vx += Math.cos(t * 1.7) * d * (mode === 'snow' ? 14 : 39);
          vy *= 1 + Math.sin(t * 3.4) * 0.31;
        }
        if (pointer) {
          const dx = v.x - pointer.x,
            dy = v.y - pointer.y;
          const k = Math.max(0, 1 - (dx * dx + dy * dy) / 14400);
          p.push.x += dx * k * 21 * dt;
          p.push.y += dy * k * 16 * dt;
        }
        const decay = Math.exp(-4 * dt);
        p.push.x *= decay;
        p.push.y *= decay;
        vx += p.push.x;
        vy += p.push.y;
        v.x += vx * dt;
        v.y += vy * dt;
      }
      // Wrap beyond the sprite's edge and carry its moving attractor with it.
      const dx = v.x < -24 ? width + 48 : v.x > width + 24 ? -width - 48 : 0;
      const dy = v.y < -24 ? height + 48 : v.y > height + 24 ? -height - 48 : 0;
      v.x += dx;
      v.y += dy;
      if (flies) {
        p.home.x += dx;
        p.home.y += dy;
      } else if (dy) v.x = random() * width;
      const size = profile.size * d;
      if (rain) {
        ctx.globalAlpha = 0.12 + 0.36 * d;
        ctx.lineWidth = 0.5 + d;
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.x - vx * 0.042, v.y - vy * 0.042);
        ctx.stroke();
        continue;
      }
      const img = images[Math.floor(p.tint * images.length)];
      if (flies || mode === 'snow') {
        ctx.globalAlpha = flies ? (0.62 + 0.34 * Math.sin(t * 2.3)) * (0.48 + 0.45 * d) : 0.24 + 0.6 * d;
        ctx.drawImage(img, v.x - size / 2, v.y - size / 2, size, size);
      } else {
        ctx.globalAlpha = 0.22 + 0.68 * d;
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(phase + t * 0.83 + Math.sin(t * 1.6) * 0.87);
        ctx.scale(1, Math.cos(t * 2.2) * 0.81 + 0.19);
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }
  }
  function update(next) {
    const prev = config;
    config = next;
    if (!prev || !next.animate) wind = next.wind;
    if (prev?.mode !== next.mode || (prev?.accent !== next.accent && next.mode === 'flies')) {
      images = sprites(next.mode, next.accent);
      if (prev?.mode !== next.mode) particles.length = 0;
    }
    if (prev?.host !== next.host) {
      resize.disconnect();
      intersection.disconnect();
      next.host.append(canvas);
      visible = false;
      until = 0;
      resize.observe(next.host);
      intersection.observe(next.host);
    }
    dirty = true;
    fit();
    schedule();
  }
  function destroy() {
    events.abort();
    cancelAnimationFrame(frame);
    resize.disconnect();
    intersection.disconnect();
    canvas.remove();
    canvas.width = canvas.height = 0;
  }
  for (const type of ['pointerdown', 'pointermove'])
    document.addEventListener(type, pointer, { passive: true, capture: true, signal: events.signal });
  window.addEventListener('shelf-motion-activity', schedule, { signal: events.signal });
  function fade(value) {
    const next = value.toFixed(2);
    if (canvas.style.getPropertyValue('--fall') !== next) canvas.style.setProperty('--fall', next);
  }
  return { update, destroy, fade };
}
