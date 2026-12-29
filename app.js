const $ = s => document.querySelector(s);
const loader = $('#loader'), bottle = $('#bottle'), press = $('#press'), logo = $('#logo'),
  video = $('#bg'), bar = $('#bar'), canvas = $('#mist'), ctx = canvas.getContext('2d');
const lines = [...document.querySelectorAll('.outline path')];

let W, H;
function resize() {
  W = loader.clientWidth; H = loader.clientHeight;
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = W * d; canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', resize); resize();

// progress from 0 to 1 between two times (seconds)
const span = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = x => x * x * (3 - 2 * x);
const out = x => 1 - Math.pow(1 - x, 3);
const curve = (a, b, c, x) => (1-x)*(1-x)*a + 2*(1-x)*x*b + x*x*c;

// soft droplet sprites, drawn once
const sprite = color => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, color + 'ff'); r.addColorStop(.35, color + '66'); r.addColorStop(1, color + '00');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
};
const mistSprite = sprite('#8a431a'), dropSprite = sprite('#ffc788');
let parts = [];

// Bottle: the nozzle sits at (36, 24) inside the 110 x 380 drawing
let nozzle = {x: 0, y: 0};
function placeBottle(t) {
  const enter = out(span(t, .3, 1.7)), leave = Math.pow(span(t, 3.5, 4.2), 2);
  const x = curve(-.45*W, .45*W, .78*W, enter) + leave * .6*W;
  const y = curve(1.15*H, .62*H, .72*H, enter) + leave * .5*H;
  const angle = 5 + 50 * enter - 20 * leave;
  const s = bottle.clientHeight / 380;
  bottle.style.visibility = t > .3 && t < 4.2 ? 'visible' : 'hidden';
  bottle.style.transformOrigin = `${36*s}px ${24*s}px`;
  bottle.style.transform = `translate(${x - 36*s}px, ${y - 24*s}px) rotate(${angle}deg)`;
  press.setAttribute('transform', `translate(0 ${11 * (span(t, 1.75, 1.9) - span(t, 3.35, 3.5))})`);
  nozzle = {x, y};
}

function spray(dt) {
  const tx = W * .48 - nozzle.x, ty = H * .38 - nozzle.y;
  const aim = Math.atan2(ty, tx), reach = Math.hypot(tx, ty);
  for (let i = 0; i < dt * 900; i++) {
    const mist = Math.random() < .3;
    const a = aim + (Math.random() - .5) * (mist ? .75 : .55);
    const v = reach * (1.4 + Math.random() * 1.8);
    parts.push({x: nozzle.x, y: nozzle.y, vx: Math.cos(a)*v, vy: Math.sin(a)*v, age: 0,
      life: .9 + Math.random() * .9, size: mist ? 12 + Math.random()*16 : 1.5 + Math.random()*3, mist});
  }
}

function drawSpray(dt, t) {
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const wind = span(t, 3.4, 4.6);
  parts = parts.filter(p => (p.age += dt) < p.life && t < 5.2);
  for (const p of parts) {
    const drag = Math.exp(-2.2 * dt);
    p.vx = p.vx * drag - wind * 500 * dt;
    p.vy = p.vy * drag - (wind * 260 - 8) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const k = p.age / p.life, r = p.size * (1 + k * (p.mist ? 3.5 : .5));
    ctx.globalAlpha = (1 - k) * (p.mist ? .13 : .8) * (1 - span(t, 4.2, 5.2));
    ctx.drawImage(p.mist ? mistSprite : dropSprite, p.x - r, p.y - r, r*2, r*2);
  }
}

let t = 0, last, done = false;
if (matchMedia('(prefers-reduced-motion: reduce)').matches) t = 6;

function frame(now) {
  const dt = Math.min(.05, (now - (last ?? now)) / 1000); last = now; t += dt;
  placeBottle(t);
  if (t > 1.85 && t < 3.35) spray(dt);
  drawSpray(dt, t);

  // outline comes out of the spray
  const draw = smooth(span(t, 2.1, 3.9));
  lines.forEach(p => p.style.strokeDashoffset = 1 - draw);

  // satin video fades in, then the outline fills to solid
  if (t > 4 && video.paused) video.play().catch(() => {});
  video.style.opacity = smooth(span(t, 4.1, 5));
  const fill = smooth(span(t, 4.7, 6.1));
  $('#wipeRect').setAttribute('y', 880 - 600 * fill);
  $('#wipeRect').setAttribute('height', 600 * fill);
  $('.outline').style.opacity = 1 - span(t, 6, 6.5);

  // loading bar rises from the bottom, then loads
  const rise = out(span(t, 5.8, 6.6));
  bar.style.opacity = rise;
  bar.style.transform = `translateY(${(1 - rise) * 130}px)`;
  bar.firstElementChild.style.transform = `scaleX(${smooth(span(t, 6.6, 8.6))})`;

  if (t > 9 && !done) {
    done = true;
    $('#welcome').hidden = false;
    loader.style.opacity = 0;
    setTimeout(() => { loader.hidden = true; video.pause(); }, 900);
    return;
  }
  requestAnimationFrame(frame);
}
$('#welcome').style.zIndex = 2;
requestAnimationFrame(frame);
