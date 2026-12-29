const $ = s => document.querySelector(s);
const loader = $('#loader'), bottle = $('#bottle'), press = $('#press'), logo = $('#logo'),
  video = $('#bg'), bar = $('#bar'), canvas = $('#mist'), ctx = canvas.getContext('2d');
const outlines = [...document.querySelectorAll('.outline use')];
const pens = [...document.querySelectorAll('.pen')];
const guides = [$('#mono'), $('#word')].map(p => ({p, len: p.getTotalLength()}));

let W, H;
function resize() {
  W = loader.clientWidth; H = loader.clientHeight;
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = W * d; canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', resize); resize();

const span = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = x => x * x * (3 - 2 * x);
const out = x => 1 - Math.pow(1 - x, 3);
const curve = (a, b, c, x) => (1-x)*(1-x)*a + 2*(1-x)*x*b + x*x*c;
const rnd = (a, b) => a + Math.random() * (b - a);

// sprites are drawn once: grainy puffs look like atomised liquid, not smooth smoke
function sprite(rgb, grains) {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d'), r = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  r.addColorStop(0, `rgba(${rgb},${grains ? .35 : 1})`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 96, 96);
  g.fillStyle = `rgb(${rgb})`;
  for (let i = 0; i < grains; i++) {
    const a = rnd(0, 7), d = Math.pow(Math.random(), .8) * 44;
    g.globalAlpha = (1 - d / 46) * rnd(.2, .9);
    g.fillRect(48 + Math.cos(a) * d, 48 + Math.sin(a) * d, 1.3, 1.3);
  }
  return c;
}
const puff = sprite('150,78,32', 500), drop = sprite('255,205,150', 0);
let parts = [];

// the nozzle sits at (44, 22) inside the 120 x 430 can drawing
let nozzle = {x: 0, y: 0};
function placeBottle(t) {
  // slides in on a curve from off screen bottom-left to bottom-right, then leaves fast
  const enter = out(span(t, .3, 1.8)), leave = Math.pow(span(t, 3.85, 4.45), 3);
  const x = curve(-.5 * W, .35 * W, .8 * W, enter) + leave * .75 * W;
  const y = curve(1.2 * H, .66 * H, .72 * H, enter) + leave * .45 * H;
  const angle = 20 + 36 * enter + 18 * leave;
  const s = bottle.clientHeight / 430;
  const kick = t > 2 && t < 3.7 ? rnd(-.8, .8) : 0;
  bottle.style.visibility = t > .3 && t < 4.45 ? 'visible' : 'hidden';
  bottle.style.transformOrigin = `${44*s}px ${22*s}px`;
  bottle.style.transform = `translate(${x - 44*s + kick}px, ${y - 22*s}px) rotate(${angle}deg)`;
  press.setAttribute('transform', `translate(0 ${10 * (span(t, 1.85, 2) - span(t, 3.7, 3.82))})`);
  nozzle = {x, y};
}

// a point on the logo outline, in screen pixels
function onLogo(progress) {
  const g = guides[Math.random() < .65 ? 0 : 1];
  const p = g.p.getPointAtLength(g.len * progress);
  const box = loader.getBoundingClientRect(), m = logo.getScreenCTM();
  return {x: p.x * m.a + m.e - box.left, y: p.y * m.d + m.f - box.top};
}

function spray(dt, draw) {
  const aim = Math.atan2(H * .38 - nozzle.y, W * .45 - nozzle.x);
  const reach = Math.hypot(W * .45 - nozzle.x, H * .38 - nozzle.y);
  const add = (kind, spread, v, life, size) => {
    const a = aim + (Math.random() + Math.random() - 1) * spread;
    parts.push({kind, x: nozzle.x, y: nozzle.y, vx: Math.cos(a)*v, vy: Math.sin(a)*v, age: 0, life, size});
  };
  for (let i = 0; i < dt * 1500; i++) add('drop', .42, reach * rnd(1.5, 4), rnd(.4, 1.1), rnd(.7, 2.2));
  for (let i = 0; i < dt * 240; i++) add('puff', .36, reach * rnd(1.2, 3.2), rnd(1.1, 2), rnd(9, 20));
  // droplets that carry the outline: they fly to the spot being drawn
  if (draw > 0 && draw < 1) for (let i = 0; i < dt * 320; i++) {
    const to = onLogo(draw);
    parts.push({kind: 'ink', x0: nozzle.x, y0: nozzle.y, to, age: 0, life: rnd(.25, .45), size: rnd(1.2, 3)});
  }
}

function drawSpray(dt, t) {
  ctx.clearRect(0, 0, W, H);
  const wind = span(t, 3.75, 4.6), fade = 1 - span(t, 4.3, 5.3);
  parts = parts.filter(p => (p.age += dt) < p.life && fade > 0);
  for (const p of parts) {
    const k = p.age / p.life;
    let r = p.size, alpha;
    if (p.kind === 'ink') {
      const e = out(k);
      p.x = curve(p.x0, (p.x0 + p.to.x) / 2, p.to.x, e);
      p.y = curve(p.y0, (p.y0 + p.to.y) / 2 + 40, p.to.y, e);
      alpha = .9;
    } else {
      const drag = Math.exp(-2.6 * dt);
      p.vx = p.vx * drag - wind * 900 * dt;
      p.vy = p.vy * drag + ((p.kind === 'drop' ? 60 : -6) - wind * 500) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      r *= p.kind === 'puff' ? 1 + k * 5 : 1;
      alpha = (1 - k) * (p.kind === 'puff' ? .34 : .7);
    }
    ctx.globalCompositeOperation = p.kind === 'puff' ? 'screen' : 'lighter';
    ctx.globalAlpha = alpha * fade;
    ctx.drawImage(p.kind === 'puff' ? puff : drop, p.x - r, p.y - r, r*2, r*2);
  }
}

let t = 0, last, done = false;
if (matchMedia('(prefers-reduced-motion: reduce)').matches) t = 8;

function frame(now) {
  const dt = Math.min(.05, (now - (last ?? now)) / 1000); last = now; t += dt;
  placeBottle(t);

  // 1. the outline sprays out of the can
  const draw = smooth(span(t, 2.2, 3.9));
  if (t > 2 && t < 3.7) spray(dt, draw);
  drawSpray(dt, t);
  outlines.forEach(u => u.style.strokeDashoffset = 1 - draw);
  $('#glow').style.opacity = smooth(span(t, 2, 2.6)) * (1 - span(t, 3.8, 4.8));

  // 2. satin video takes over the background
  if (t > 4.1 && video.paused && !done) video.play().catch(() => {});
  video.style.opacity = smooth(span(t, 4.2, 5.1));

  // 3. C, E and the L sweep write themselves solid, then the name
  const times = [[4.8, 5.6], [5.45, 5.85], [5.75, 6.05], [5.9, 6.25], [6.15, 6.3], [6.25, 6.85], [6.75, 7]];
  let tip;
  pens.forEach((p, i) => {
    const k = span(t, ...times[i]);
    p.style.strokeDashoffset = 1 - k;
    p.style.visibility = k > 0 ? 'visible' : 'hidden';
    if (k > 0 && k < 1) tip = p.getPointAtLength(p.getTotalLength() * k);
  });
  const nib = $('#nib');
  nib.style.opacity = tip ? 1 : 0;
  if (tip) { nib.setAttribute('cx', tip.x); nib.setAttribute('cy', tip.y); }
  $('#full').style.opacity = span(t, 6.9, 7.2);
  $('#wipeRect').setAttribute('width', 730 * smooth(span(t, 6.8, 7.8)));
  $('.outline').style.opacity = 1 - span(t, 7.6, 8.1);

  // 4. loading bar rises from the bottom, pauses a moment, then loads
  const rise = out(span(t, 7.4, 8.2));
  bar.style.opacity = rise;
  bar.style.transform = `translateY(${(1 - rise) * 130}px)`;
  bar.firstElementChild.style.transform = `scaleX(${smooth(span(t, 8.3, 10.2))})`;

  // 5. next screen
  if (t > 10.5 && !done) {
    done = true;
    $('#welcome').hidden = false;
    loader.style.opacity = 0;
    setTimeout(() => { loader.hidden = true; video.pause(); }, 900);
    return;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
