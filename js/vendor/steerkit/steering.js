// Steerkit 0.4.0 (MIT), see LICENSE. Bundle an entry exporting {arrive,keepAway,step} from 'steerkit' with esbuild --bundle --format=esm.
// node_modules/steerkit/dist/vec-DdFWjWtB.js
var set = (out, x, y, z) => {
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
};
var norm = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
var length = (v) => norm(v.x, v.y, v.z);
var distance = (a, b) => norm(a.x - b.x, a.y - b.y, a.z - b.z);
var desire = (agent, dx, dy, dz, speed, out) => {
  const l = norm(dx, dy, dz);
  const k = l === 0 ? 0 : speed / l;
  const v = agent.velocity;
  return set(out, dx * k - v.x, dy * k - v.y, dz * k - v.z);
};

// node_modules/steerkit/dist/index.js
function arrive(agent, target, { slowingDistance }, out) {
  const p = agent.position;
  const d = distance(p, target);
  const ramp = slowingDistance > 0 && d < slowingDistance ? d / slowingDistance : 1;
  return desire(agent, target.x - p.x, target.y - p.y, target.z - p.z, agent.maxSpeed * ramp, out);
}
function keepAway(agent, from, { radius }, out) {
  const p = agent.position;
  const v = agent.velocity;
  const dx = p.x - from.x;
  const dy = p.y - from.y;
  const dz = p.z - from.z;
  const d = norm(dx, dy, dz);
  if (d >= radius || d === 0) return set(out, 0, 0, 0);
  const k = 1 - d / radius;
  const s = agent.maxSpeed / d;
  return set(out, (dx * s - v.x) * k, (dy * s - v.y) * k, (dz * s - v.z) * k);
}
function step(agent, force, dt, options) {
  const { position: p, velocity: v, maxSpeed } = agent;
  const damping = options?.overspeedDamping ?? 0;
  const previous = length(v);
  const limit = damping > 0 && previous > maxSpeed ? maxSpeed + (previous - maxSpeed) * Math.exp(-dt / damping) : maxSpeed;
  const f = length(force);
  const k = (f > agent.maxForce ? agent.maxForce / f : 1) / (agent.mass ?? 1) * dt;
  let vx = v.x + force.x * k;
  let vy = v.y + force.y * k;
  let vz = v.z + force.z * k;
  const speed = norm(vx, vy, vz);
  if (speed > limit) {
    const s = limit / speed;
    vx *= s;
    vy *= s;
    vz *= s;
  }
  set(v, vx, vy, vz);
  set(p, p.x + vx * dt, p.y + vy * dt, p.z + vz * dt);
}
export {
  arrive,
  keepAway,
  step
};
