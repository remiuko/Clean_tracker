// Time is in seconds, velocity in units per second. Use the same critically
// damped response for interactive movement and compositor-driven transitions.
const shelfMotion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function step(value, velocity, target, frequency, dt) {
    const offset = value - target, rate = velocity + frequency * offset;
    const decay = Math.exp(-frequency * dt);
    return {
      value: target + (offset + rate * dt) * decay,
      velocity: (velocity - frequency * rate * dt) * decay
    };
  }

  // Sample once for WAAPI. The browser interpolates at its own refresh rate.
  const easing = CSS.supports('animation-timing-function', 'linear(0, 1)')
    ? 'linear(' + Array.from({length: 49}, (_, i) =>
        i === 48 ? 1 : step(0, 0, 1, 9, i / 48).value.toFixed(5)).join(',') + ')'
    : 'cubic-bezier(.18,.72,.22,1)';
  const timing = duration => ({duration: reduced.matches ? 0 : duration, easing});

  // Retarget from the current trajectory, even when the next input arrives
  // between two paints. Keep only active animations in the live set.
  const tracks = new WeakMap(), live = new Set();
  function sample(el) {
    const track = tracks.get(el);
    if (!track) return;
    const {animation, duration, from, to, speed} = track;
    const t = animation.currentTime || 0;
    return to.map((goal, i) => t >= duration ? {value:goal, velocity:0} :
      step(from[i], speed[i], goal, 9000 / duration, t / 1000));
  }
  function run(el, from, to, speed, duration, frame, hold = false) {
    tracks.get(el)?.animation.cancel();
    const count = Math.ceil(duration * .12);
    const frames = Array.from({length:count+1}, (_, n) => frame(n === count ? to :
      to.map((goal,i) => step(from[i],speed[i],goal,9000/duration,n*duration/count/1000).value)));
    const animation = el.animate(frames, {duration, fill:hold?'forwards':'none'});
    tracks.set(el, {animation, from, to, speed, duration});
    live.add(animation);
    function clean() {
      live.delete(animation);
      if (tracks.get(el)?.animation === animation) tracks.delete(el);
    }
    animation.addEventListener('cancel', clean, {once:true});
    if (!hold) animation.addEventListener('finish', clean, {once:true});
    return animation;
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) for (const animation of live) animation.cancel();
  });
  function press(el, target) {
    const current = sample(el)?.[0] || {value:1,velocity:0};
    return run(el,[current.value],[target],[current.velocity],target===1?175:105,
      ([scale])=>({scale:String(scale)}),target!==1);
  }
  // Keep a time window of input, independent of pointer event frequency.
  function gesture(windowMs=140, pauseMs=90) {
    const samples=[];
    function add(pos,t) {
      while (samples.length && t-samples[0].t>windowMs) samples.shift();
      samples.push({pos,t});
    }
    function speed(now) {
      const first=samples[0], last=samples[samples.length-1];
      if (!last || now-last.t>=pauseMs || last.t-first.t<=12) return 0;
      return 1000*(last.pos-first.pos)/(last.t-first.t);
    }
    return {add,speed};
  }
  function resist(distance, range) {
    return distance / (1 + Math.abs(distance) / range);
  }
  function snap(value, stop) {
    const delta = value - stop;
    const t = Math.min(1,Math.max(0,(Math.abs(delta)-5)/12));
    return stop + delta*t*t*(3-2*t);
  }
  return {step, timing, reduced, press, sample, run, gesture, resist, snap};
})();


// Measure only after placement so menus near an edge grow from their trigger.
function revealMenu(menu,x,y){
  if(!menu.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const left=parseFloat(menu.style.left),top=parseFloat(menu.style.top);
  const dx=Math.max(0,Math.min(x-left,menu.offsetWidth));
  const dy=Math.max(0,Math.min(y-top,menu.offsetHeight));
  menu.style.transformOrigin=dx+'px '+dy+'px';
  menu.animate([{opacity:0,scale:'.9'},{opacity:1,scale:'1'}],
    shelfMotion.timing(165))
}
