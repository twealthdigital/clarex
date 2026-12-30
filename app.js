const $ = s => document.querySelector(s);
const loader = $('#loader'), bottle = $('#bottle'), press = $('#press'), logo = $('#logo'),
  video = $('#bg'), canvas = $('#mist'), ctx = canvas.getContext('2d');
const outlines = [...document.querySelectorAll('.outline')];
const pens = [...document.querySelectorAll('.pen')];
// each sprayed piece: its group, its shape, and where it lands while small (share of screen)
const piece = (g, id, x, y, scale) => ({g: $(g), shape: $(id), len: $(id).getTotalLength(), box: $(id).getBBox(), x, y, scale});
const mono = piece('#gMono', '#mono', .5, .27, .46);
const word = piece('#gWord', '#word', .5, .43, .48);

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
const mix = (a, b, x) => a + (b - a) * x;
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
const PRESS = [[.8, 1.4], [1.85, 2.45]]; // first press: logo, second press: name
let nozzle = {x: 0, y: 0}, angle = 0;

function placeBottle(t) {
  // the can leans along the bottom, then lifts and tips over to aim under the logo
  // each angle points the nozzle straight at the piece it sprays
  const facing = (x, y, p) => Math.atan2((y - p.y) * H, (x - p.x) * W) * 180 / Math.PI;
  const first = {x: .8, y: .73, a: facing(.8, .73, mono)}, second = {x: .83, y: .71, a: facing(.83, .71, word)};
  const exit = {x: 1.9, y: 1.2, a: 66}; // leaves by the bottom right
  // opening shot: the bottle rises from the bottom and stands tall before it tips over to spray
  const below = {x: .4, y: 1.15, a: -4}, stand = {x: .4, y: .34, a: 6};
  let from = below, to = stand, k = out(span(t, -1.8, -.6));
  if (t >= -.15) { from = stand; to = first; k = smooth(span(t, -.15, .72)); }
  if (t >= 1.55) { from = first; to = second; k = smooth(span(t, 1.55, 1.75)); }
  if (t >= 2.6) { from = second; to = exit; k = Math.pow(span(t, 2.6, 3.1), 2); }
  nozzle = {x: mix(from.x, to.x, k) * W, y: mix(from.y, to.y, k) * H};
  angle = mix(from.a, to.a, k);
  const s = parseFloat(getComputedStyle(bottle).height) / 430;
  const down = Math.max(...PRESS.map(([a, b]) => span(t, a - .08, a) - span(t, b, b + .08)));
  const kick = PRESS.some(([a, b]) => t > a && t < b) ? rnd(-1, 1) : 0;
  bottle.style.visibility = t > -1.8 && t < 3.1 ? 'visible' : 'hidden';
  bottle.style.transformOrigin = `${44*s}px ${22*s}px`;
  bottle.style.transform = `translate(${nozzle.x - 44*s + kick}px, ${nozzle.y - 22*s}px) rotate(${angle}deg)`;
  press.setAttribute('transform', `translate(0 ${10 * down})`);
  // the spray leaves from the hole itself, which moves down with the button
  const r = angle * Math.PI / 180, dx = -2 * s, dy = 10 * down * s;
  nozzle = {x: nozzle.x + kick + dx * Math.cos(r) - dy * Math.sin(r), y: nozzle.y + dx * Math.sin(r) + dy * Math.cos(r)};
}

// shoot a piece out of the nozzle, hold it small on the right, then grow it into the middle
function placePiece(p, t, start) {
  const m = logo.getScreenCTM(), box = loader.getBoundingClientRect();
  const cx = p.box.x + p.box.width / 2, cy = p.box.y + p.box.height / 2;
  const toSvg = (x, y) => ({x: (x + box.left - m.e) / m.a, y: (y + box.top - m.f) / m.d});
  const a = toSvg(nozzle.x, nozzle.y), b = toSvg(p.x * W, p.y * H);
  const fly = out(span(t, start, start + .35)), home = smooth(span(t, 2.9, 3.45));
  const x = mix(mix(a.x, b.x, fly), cx, home), y = mix(mix(a.y, b.y, fly), cy, home);
  const s = mix(mix(.02, p.scale, fly), 1, home);
  p.g.setAttribute('transform', `translate(${x} ${y}) scale(${s}) translate(${-cx} ${-cy})`);
  p.g.querySelector('.outline').style.opacity = span(t, start, start + .15) * (1 - span(t, 4.4, 4.7));
}

// a random point on a piece's outline, in screen pixels
function onPiece(p) {
  const q = p.shape.getPointAtLength(Math.random() * p.len);
  const box = loader.getBoundingClientRect(), m = p.g.getScreenCTM();
  return {x: q.x * m.a + m.e - box.left, y: q.y * m.d + m.f - box.top};
}

function spray(dt, p, flight) {
  const aim = Math.atan2(p.y * H - nozzle.y, p.x * W - nozzle.x);
  const reach = Math.hypot(p.x * W - nozzle.x, p.y * H - nozzle.y);
  const add = (kind, spread, v, life, size) => {
    const back = dt * Math.random(); // fills the gap between the hole and the first step
    const a = aim + (Math.random() + Math.random() - 1) * spread;
    parts.push({kind, x: nozzle.x - Math.cos(a)*v*back, y: nozzle.y - Math.sin(a)*v*back, vx: Math.cos(a)*v, vy: Math.sin(a)*v, age: 0, life, size});
  };
  for (let i = 0; i < dt * 1600; i++) add('drop', .36, reach * rnd(2.4, 5), rnd(.35, .9), rnd(1, 3));
  for (let i = 0; i < dt * 220; i++) add('puff', .3, reach * rnd(2, 4.2), rnd(.8, 1.5), rnd(14, 30));
  // droplets that carry the shape out of the nozzle
  if (flight < 1) for (let i = 0; i < dt * 300; i++)
    parts.push({kind: 'ink', x0: nozzle.x, y0: nozzle.y, to: onPiece(p), age: 0, life: rnd(.1, .22), size: rnd(1.2, 3)});
}

function drawSpray(dt, t) {
  ctx.clearRect(0, 0, W, H);
  const fade = 1 - span(t, 2.7, 3.4);
  parts = parts.filter(p => (p.age += dt) < p.life && fade > 0);
  for (const p of parts) {
    const k = p.age / p.life;
    let r = p.size, alpha;
    if (p.kind === 'ink') {
      const e = out(k);
      p.x = curve(p.x0, (p.x0 + p.to.x) / 2, p.to.x, e);
      p.y = curve(p.y0, (p.y0 + p.to.y) / 2, p.to.y, e);
      alpha = .9;
    } else {
      const drag = Math.exp(-2.6 * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + (p.kind === 'drop' ? 60 : -6) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      r *= p.kind === 'puff' ? .15 + k * 3.85 : 1;
      alpha = (1 - k) * (p.kind === 'puff' ? .24 : .7);
    }
    ctx.globalCompositeOperation = p.kind === 'puff' ? 'screen' : 'lighter';
    ctx.globalAlpha = alpha * fade;
    ctx.drawImage(p.kind === 'puff' ? puff : drop, p.x - r, p.y - r, r*2, r*2);
  }
}

let t = -1.8, last, done = false;
if (matchMedia('(prefers-reduced-motion: reduce)').matches) t = 4.8;

function frame(now) {
  const dt = Math.min(.05, (now - (last ?? now)) / 1000); last = now; t += dt;
  placeBottle(t);

  // 1. press once for the logo, press again for the name
  placePiece(mono, t, PRESS[0][0]);
  placePiece(word, t, PRESS[1][0]);
  [mono, word].forEach((p, i) => {
    const [a, b] = PRESS[i];
    if (t > a && t < b) spray(dt, p, span(t, a, a + .35));
  });
  drawSpray(dt, t);
  $('#glow').style.opacity = smooth(span(t, .7, 1)) * (1 - span(t, 2.7, 3.4));

  // 2. satin video fades in while the logo grows into the middle
  if (t > 2.9 && video.paused && !done) video.play().catch(() => {});
  video.style.opacity = smooth(span(t, 2.9, 3.7));

  // 3. C, E and the L sweep write themselves solid, then the name
  const at = x => 3.3 + (x - 4.8) * .45;
  const times = [[4.8, 5.6], [5.45, 5.85], [5.75, 6.05], [5.9, 6.25], [6.15, 6.3], [6.25, 6.85], [6.75, 7]].map(r => r.map(at));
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
  $('#full').style.opacity = span(t, at(6.9), at(7.2));
  $('#wipeRect').setAttribute('width', 730 * smooth(span(t, at(6.8), at(7.8))));

  // 4. the sheet rises as the logo comes to the center
  if (t > 3) { $('#sheet').classList.add('up'); $('#sheet').inert = false; }

  // the video and logo stay on screen once the drawing is done
  if (t > 5) { done = true; return; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);


// "Get started" opens the home screen
$('.cutout').onclick = () => {
  $('#home').hidden = false;
  $('#sheet').inert = true;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('.satin').play().catch(() => {});
  setTimeout(() => video.pause(), 600);
};

// banner slideshow: brown, silver, gold
const slides = document.querySelectorAll('.art img');
const dots = document.querySelectorAll('.dots button');
let slide = 0, slideTimer;
function showSlide(next) {
  if (next !== slide) {
    slides.forEach(img => img.classList.remove('out'));
    slides[slide].classList.replace('on', 'out');
    slides[next].classList.add('on');
    dots[slide].removeAttribute('aria-current');
    dots[next].setAttribute('aria-current', 'true');
    slide = next;
  }
  clearTimeout(slideTimer);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    slideTimer = setTimeout(() => showSlide((slide + 1) % slides.length), 3000);
}
dots.forEach((dot, i) => dot.addEventListener('click', () => showSlide(i)));
showSlide(0);

// shop cards: favourite toggle
document.querySelectorAll('.card button[aria-pressed]').forEach(b => b.addEventListener('click', () =>
  b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));

// shop screen: slides in from the right and back out the same way
const store = $('#store');
const tabs = [...store.querySelectorAll('.tabs button')];
const filters = [...store.querySelectorAll('.rail button')];
// placeholder names and ratings until the real product details are in
const items = {
  Chocolate: ['chocolate-gold', 4.8], Gold: ['gold-silver', 4.9],
  Crystal: ['clear-glass-gold', 4.7], Chrome: ['chrome-gold', 4.8],
  // new arrivals have their own picture and no rating yet
  Sauvage: ['', 'New', 'sauvage'], Aurum: ['', 'New', 'aurum'], Ember: ['', 'New', 'ember'], Rouge: ['', 'New', 'rouge'],
  // the collection
  'CLAR_EX Signature': ['', 'New', 'clarex-signature'],
  'Born in Roma': ['', 'New', 'born-in-roma'], 'Aurum Noir': ['', 'New', 'aurum-noir'], 'Sauvage Blue': ['', 'New', 'sauvage-blue'],
  Emerald: ['', 'New', 'emerald'], Mariner: ['', 'New', 'mariner']
};
const categories = {
  'Perfumes': ['Chocolate', 'Gold', 'Crystal', 'Chrome', 'Sauvage', 'Aurum', 'Ember', 'Rouge'],
  'Body Sprays': ['Crystal', 'Chrome'],
  'Gift Sets': ['Gold', 'Chocolate']
};
const src = name => `assets/perfumes/${items[name][2] || `bottle-${items[name][0]}-band`}.webp`;
const rating = name => typeof items[name][1] === 'number' ? `${items[name][1]} <span aria-hidden="true">★★★★★</span>` : items[name][1];
let category = 'Perfumes', filter = 'Popular', opener;

let leaving;
function renderStore() {
  tabs.forEach(t => t.setAttribute('aria-current', t.textContent === category));
  filters.forEach(f => f.setAttribute('aria-pressed', f.textContent === filter));
  let names = categories[filter === 'Gifts' ? 'Gift Sets' : category];
  if (filter === 'Favourites') {
    names = Object.keys(items).filter(n => document.querySelector(`.card button[aria-label="Favourite ${n}"][aria-pressed="true"]`));
  }
  const list = store.querySelector('.products');
  const swap = () => {
  list.innerHTML = names.map(n => `<article data-name="${n}">
    <img src="${src(n)}" alt="">
    <h4>${n}</h4>
    <p>${rating(n)}</p>
    <button type="button">Quick view</button>
  </article>`).join('') || '<p class="empty">Tap a heart on the home screen to save a favourite.</p>';
  store.querySelector('.deals').innerHTML = [...categories[category]].reverse().map(n =>
    `<figure data-name="${n}"><img src="${src(n)}" alt=""><figcaption>${n}</figcaption></figure>`).join('');
  // only one or two products: show them much bigger
  store.querySelector('.deals').classList.toggle('few', categories[category].length <= 2);
  list.scrollLeft = 0;
  };
  leaving?.cancel();
  // first opening: nothing to fade out
  if (!store.classList.contains('open') || still.matches) return swap();
  // old cards fade away, then the new row slides in once and stops
  const fade = leaving = list.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
  fade.onfinish = () => {
    swap();
    fade.cancel();
    glide(list, [{ opacity: 0, translate: '60px 0' }, { opacity: 1, translate: '0 0' }]);
  };
}

function openStore(name) {
  opener = document.activeElement;
  category = name;
  filter = 'Popular';
  renderStore();
  store.scrollTop = 0;
  store.inert = false;
  store.classList.add('open');
  $('#home').inert = true;
  history.pushState({ store: true }, '');
}
function closeStore() {
  if (!store.classList.contains('open')) return;
  store.classList.remove('open');
  store.inert = true;
  $('#home').inert = false;
  opener?.focus({ preventScroll: true });
}
document.querySelectorAll('.cats button').forEach(b => b.addEventListener('click', () => openStore(b.textContent.trim())));
document.querySelectorAll('.row-head button, .banner button').forEach(b => b.addEventListener('click', () => openStore('Perfumes')));
tabs.forEach(t => t.addEventListener('click', () => { category = t.textContent; filter = 'Popular'; renderStore(); }));
filters.forEach(f => f.addEventListener('click', () => { filter = f.textContent; renderStore(); }));
store.querySelector('.back').addEventListener('click', () => history.back());

// product screen: the tapped bottle grows from its card into place
const product = $('#product'), hero = product.querySelector('.hero');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.65,0,.25,1)';
let source, flight;

function glide(el, frames, delay = 0) {
  if (!still.matches) el.animate(frames, { duration: 450, delay, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' });
}
// where the picture itself is drawn inside an object-fit: contain box
function drawn(img) {
  const box = img.getBoundingClientRect(), main = $('main').getBoundingClientRect();
  const scale = Math.min(img.offsetWidth / img.naturalWidth, img.offsetHeight / img.naturalHeight);
  const width = img.naturalWidth * scale, height = img.naturalHeight * scale;
  return { left: box.left - main.left + (box.width - width) / 2, top: box.top - main.top + (box.height - height) / 2, width, height };
}
function fly(from, to) {
  const ghost = document.createElement('img');
  ghost.src = hero.src;
  ghost.className = 'ghost';
  $('main').append(ghost);
  const px = r => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  return ghost.animate([px(from), px(to)], { duration: still.matches ? 0 : 700, easing: ease, fill: 'forwards' })
    .finished.then(() => ghost);
}
async function openProduct(name, img) {
  if (flight) return;
  flight = true;
  source = img;
  hero.src = src(name);
  await hero.decode().catch(() => {});
  product.querySelector('h2').textContent = name;
  product.querySelector('h2').classList.toggle('long', name.length > 12);
  product.querySelector('.rating').innerHTML = rating(name);
  pickSize(product.querySelector('.sizes button'));
  product.scrollTop = 0;
  // wide bottles are sized by height so they show as large as the tall ones
  hero.classList.toggle('wide', hero.naturalWidth / hero.naturalHeight > .65);
  const from = drawn(img), to = drawn(hero);
  img.style.visibility = hero.style.visibility = 'hidden';
  product.inert = false;
  product.classList.add('open');
  $('#home').inert = store.inert = true;
  history.pushState({ product: true }, '');
  const ghost = await fly(from, to);
  hero.style.visibility = '';
  ghost.remove();
  flight = false;
}
async function closeProduct() {
  flight = true;
  product.scrollTop = 0;
  const from = drawn(hero), to = drawn(source);
  hero.style.visibility = 'hidden';
  product.classList.remove('open');
  product.inert = true;
  const inStore = store.classList.contains('open');
  store.inert = !inStore;
  $('#home').inert = inStore;
  const ghost = await fly(from, to);
  source.style.visibility = '';
  ghost.remove();
  flight = false;
}
function pickSize(button) {
  product.querySelectorAll('.sizes button').forEach(b => b.setAttribute('aria-pressed', b === button));
  const price = product.querySelector('.price');
  price.textContent = `$${button.dataset.price}.00`;
  glide(price, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }]);
}
product.querySelectorAll('.sizes button').forEach(b => b.addEventListener('click', () => pickSize(b)));
// the bag: saved on this phone and shared by every screen
const cart = $('#cart');
let bagItems = [], under = [], bagOpener;
try { bagItems = JSON.parse(localStorage.getItem('clarex-bag') || '[]').filter(x => items[x.name]); } catch {}

function renderCart() {
  const count = bagItems.reduce((n, x) => n + x.qty, 0);
  document.querySelectorAll('.bag i').forEach(i => i.textContent = count || '');
  cart.querySelector('ul').innerHTML = bagItems.map((x, i) => `<li>
    <img src="${src(x.name)}" alt="">
    <div><h4>${x.name}</h4><p>${x.size}</p><b>$${x.price * x.qty}.00</b></div>
    <div class="qty">
      <button type="button" data-i="${i}" data-step="-1" aria-label="One less ${x.name}">−</button>
      <span>${x.qty}</span>
      <button type="button" data-i="${i}" data-step="1" aria-label="One more ${x.name}">+</button>
      <button type="button" class="remove" data-i="${i}">Remove</button>
    </div>
  </li>`).join('');
  cart.querySelector('.total').textContent = `$${bagItems.reduce((n, x) => n + x.price * x.qty, 0)}.00`;
  cart.querySelector('ul').hidden = !count;
  cart.querySelector('.empty').hidden = count > 0;
  cart.querySelector('footer').hidden = !count;
  cart.querySelector('.shopon').hidden = count > 0;
  try { localStorage.setItem('clarex-bag', JSON.stringify(bagItems)); } catch {}
}
function openCart(button) {
  bagOpener = button;
  renderCart();
  under = [$('#home'), store, product].filter(e => !e.inert);
  under.forEach(e => e.inert = true);
  cart.inert = false;
  cart.classList.add('open');
  cart.querySelector('.close').focus({ preventScroll: true });
  history.pushState({ cart: true }, '');
}
function closeCart() {
  cart.classList.remove('open');
  cart.inert = true;
  under.forEach(e => e.inert = false);
  bagOpener?.focus({ preventScroll: true });
}
document.querySelectorAll('.bag').forEach(b => b.addEventListener('click', () => openCart(b)));
cart.addEventListener('click', e => {
  if (e.target === cart || e.target.closest('.close, .shopon')) return history.back();
  if (e.target.closest('.checkout')) return openCheckout();
  const b = e.target.closest('[data-i]');
  if (!b) return;
  const i = +b.dataset.i;
  bagItems[i].qty += +b.dataset.step || -bagItems[i].qty;
  if (bagItems[i].qty < 1) bagItems.splice(i, 1);
  renderCart();
});
addEventListener('keydown', e => { if (e.key === 'Escape' && cart.classList.contains('open')) history.back(); });
renderCart();
// add to bag: the bottle leaves to the right, drops from the top into the bag, then the bag dips
let adding = false;
product.querySelector('.add').addEventListener('click', async () => {
  if (adding || flight) return;
  adding = true;
  const bag = product.querySelector('.bag'), badge = bag.querySelector('i');
  const size = product.querySelector('.sizes button[aria-pressed="true"]');
  const item = { name: product.querySelector('h2').textContent, size: size.textContent.trim(), price: +size.dataset.price, qty: 1 };
  if (!still.matches) {
    if (product.scrollTop) {
      product.scrollTo({ top: 0, behavior: 'smooth' });
      await new Promise(done => setTimeout(done, 350));
    }
    const main = $('main').getBoundingClientRect(), from = drawn(hero), to = bag.getBoundingClientRect();
    const ghost = document.createElement('img');
    ghost.src = hero.src;
    ghost.className = 'ghost';
    Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    $('main').append(ghost);
    hero.style.visibility = 'hidden';
    await ghost.animate([{ translate: '0 0' }, { translate: `${main.width - from.left + 30}px 0` }],
      { duration: 420, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).finished;

    const w = 80, h = w * from.height / from.width;
    const x = to.left - main.left + to.width / 2 - w / 2, y = to.top - main.top + to.height / 2 - h / 2;
    ghost.getAnimations().forEach(a => a.cancel());
    ghost.style.zIndex = 20;
    Object.assign(ghost.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    await ghost.animate([
      { translate: `0 ${-y - h}px`, scale: 1, opacity: 1 },
      { translate: `0 ${h * .2}px`, scale: 1, opacity: 1, offset: .2 },
      { translate: `0 ${-h * .55}px`, scale: .8, opacity: 1, offset: .5 },
      { translate: '0 0', scale: .1, opacity: 0 }
    ], { duration: 750, easing: 'ease-in-out', fill: 'forwards' }).finished;
    ghost.remove();

    glide(bag, [{ translate: '0 0' }, { translate: '0 9px', offset: .35 }, { translate: '0 -4px', offset: .7 }, { translate: '0 0' }]);
    if (product.classList.contains('open')) {
      hero.style.visibility = '';
      glide(hero, [{ opacity: 0 }, { opacity: 1 }]);
    }
  }
  const same = bagItems.find(x => x.name === item.name && x.size === item.size);
  if (same) same.qty++; else bagItems.push(item);
  renderCart();
  glide(badge, [{ opacity: 0, translate: '0 -10px' }, { opacity: 1, translate: '0 0' }]);
  adding = false;
});
// tap a card (or Quick view) in the shop, a best deal, or a card on the home screen
store.addEventListener('click', e => {
  const card = e.target.closest('article, figure');
  if (card) openProduct(card.dataset.name, card.querySelector('img'));
});
document.querySelectorAll('.card').forEach(card => card.addEventListener('click', e => {
  if (!e.target.closest('button[aria-pressed]')) openProduct(card.querySelector('h4').textContent, card.querySelector('img'));
}));
product.querySelector('.back').addEventListener('click', () => history.back());
// also covers the phone's back button
addEventListener('popstate', () => menuPop() || orderPop() ? 0 : shown ? closeSheet() : cart.classList.contains('open') ? closeCart() : checkout.classList.contains('open') ? backFromCheckout() : product.classList.contains('open') ? closeProduct() : closeStore());

// swipe the handle or title down to close the bag
const panel = cart.querySelector('.panel');
let dragStart = null, dragged = 0;
panel.addEventListener('pointerdown', e => {
  if (!e.target.closest('.grab, header') || e.target.closest('button')) return;
  dragStart = e.clientY;
  dragged = 0;
  panel.setPointerCapture(e.pointerId);
  panel.style.transition = 'none';
});
panel.addEventListener('pointermove', e => {
  if (dragStart === null) return;
  dragged = Math.max(0, e.clientY - dragStart);
  panel.style.translate = `0 ${dragged}px`;
});
function dragEnd(e) {
  if (dragStart === null) return;
  dragStart = null;
  panel.style.transition = panel.style.translate = '';
  if (e.type === 'pointerup' && dragged > 90) history.back();
}
panel.addEventListener('pointerup', dragEnd);
panel.addEventListener('pointercancel', dragEnd);

// checkout: opens from the bag and sends the order to the shop on WhatsApp
const SHOP_WHATSAPP = ''; // shop number with country code, digits only, e.g. 2348012345678
const checkout = $('#checkout'), form = checkout.querySelector('form');
let behind = [], waiting;
// demo account until real sign up is connected
const account = { name: 'Fortune' };
const wait = $('#wait');
wait.querySelector('path').setAttribute('d', $('#mono').getAttribute('d'));
checkout.querySelector('.account b').textContent = account.name;
// the card shows the address as it is typed
function showAddress() {
  checkout.querySelector('.account span').textContent =
    [form.elements.address.value.trim(), form.elements.city.value.trim()].filter(Boolean).join(', ') || 'Add your delivery address below';
}
form.addEventListener('input', showAddress);
showAddress();
// delivery dates: a sliding row and a drop-down calendar that share one choice
const row = checkout.querySelector('.days .row'), cal = $('#cal'), grid = cal.querySelector('.grid'),
  more = checkout.querySelector('.more');
let dates = [], month;
const part = (d, options) => d.toLocaleDateString('en-GB', options);
const chosen = () => dates.findIndex(d => d.value === form.elements.date.value);
const pill = '<i class="pill" aria-hidden="true"></i>';
function showDays() {
  const picked = form.elements.date?.value;
  dates = Array.from({ length: 90 }, (_, i) => {
    const day = new Date();
    day.setHours(12, 0, 0, 0);
    day.setDate(day.getDate() + i + 1);
    return { day, value: part(day, { weekday: 'short', day: 'numeric', month: 'short' }) };
  });
  row.innerHTML = pill + dates.map(({ day, value }, i) =>
    `<label><input type="radio" name="date" value="${value}"${(dates.some(d => d.value === picked) ? value === picked : !i) ? ' checked' : ''}><span><small>${part(day, { weekday: 'short' })}</small><b>${day.getDate()}</b><small>${part(day, { month: 'short' })}</small></span></label>`).join('');
  month = dates[chosen()].day;
  showMonth();
}
// the brown highlight glides to whatever is chosen
function slidePill(box, target) {
  const p = box.querySelector('.pill');
  p.style.opacity = target ? 1 : 0;
  if (!target) return;
  p.style.width = `${target.offsetWidth}px`;
  p.style.height = `${target.offsetHeight}px`;
  p.style.translate = `${target.offsetLeft}px ${target.offsetTop}px`;
}
function placeRow(smooth) {
  const card = row.querySelector('input:checked')?.parentElement;
  if (!card) return;
  slidePill(row, card);
  row.scrollTo({ left: card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2, behavior: smooth && !still.matches ? 'smooth' : 'auto' });
}
function showMonth() {
  const y = month.getFullYear(), m = month.getMonth();
  const blanks = (new Date(y, m, 1).getDay() + 6) % 7, length = new Date(y, m + 1, 0).getDate();
  cal.querySelector('.month b').textContent = part(month, { month: 'long', year: 'numeric' });
  grid.innerHTML = pill + '<span></span>'.repeat(blanks) + Array.from({ length }, (_, i) => {
    const at = dates.findIndex(d => d.day.getMonth() === m && d.day.getDate() === i + 1);
    return `<button type="button" data-at="${at}"${at < 0 ? ' disabled' : ` aria-pressed="${at === chosen()}"`}>${i + 1}</button>`;
  }).join('');
  const index = x => x.getFullYear() * 12 + x.getMonth();
  cal.querySelector('[data-turn="-1"]').disabled = index(month) <= index(dates[0].day);
  cal.querySelector('[data-turn="1"]').disabled = index(month) >= index(dates.at(-1).day);
  slidePill(grid, grid.querySelector('[aria-pressed="true"]'));
}
row.addEventListener('change', () => {
  // the cards in the highlight's path lift one after another
  const cards = [...row.querySelectorAll('label')], to = chosen();
  const from = cards.findIndex(c => c.offsetLeft === Math.round(parseFloat(row.querySelector('.pill').style.translate)));
  if (from >= 0 && !still.matches) cards.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((c, i, path) =>
    c.animate([{ translate: '0 0' }, { translate: '0 -7px' }, { translate: '0 0' }],
      { duration: 340, delay: (from < to ? i : path.length - 1 - i) * Math.min(45, 360 / path.length), easing: 'ease-in-out' }));
  placeRow(true);
  month = dates[to].day;
  showMonth();
});
grid.addEventListener('click', e => {
  const b = e.target.closest('button[data-at]');
  if (!b) return;
  grid.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b));
  slidePill(grid, b);
  row.querySelectorAll('input')[b.dataset.at].checked = true;
  placeRow(true);
});
cal.querySelector('.month').addEventListener('click', e => {
  const turn = +e.target.dataset.turn;
  if (!turn) return;
  month = new Date(month.getFullYear(), month.getMonth() + turn, 1, 12);
  showMonth();
  if (!still.matches) grid.animate([{ opacity: 0, translate: `${turn * 40}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: 'ease-out' });
});
more.addEventListener('click', () => openSheet(cal));
const total = () => bagItems.reduce((n, x) => n + x.price * x.qty, 0);
function showStep(name) {
  checkout.querySelectorAll('.step').forEach(s => s.hidden = s.dataset.step !== name);
  checkout.querySelector('h2').textContent = name === 'order' ? 'Your order' : 'Delivery';
  checkout.scrollTop = 0;
  if (name === 'delivery') {
    placeRow(false);
    showMonth();
  }
}
function openCheckout() {
  closeCart();
  history.replaceState({ checkout: true }, '');
  checkout.querySelector('ul').innerHTML = bagItems.map(x =>
    `<li><img src="${src(x.name)}" alt=""><span>${x.name}<small>${x.size}, quantity ${x.qty}</small></span><b>$${x.price * x.qty}.00</b></li>`).join('');
  checkout.querySelectorAll('.sum b').forEach(b => b.textContent = `$${total()}.00`);
  showDays();
  showStep('order');
  behind = [$('#home'), store, product].filter(e => !e.inert);
  behind.forEach(e => e.inert = true);
  checkout.inert = false;
  checkout.classList.add('open');
}
function closeCheckout() {
  checkout.classList.remove('open');
  checkout.inert = true;
  behind.forEach(e => e.inert = false);
}
function stopWait() {
  clearTimeout(waiting);
  wait.hidden = true;
}
// back goes from delivery to the order, then out of checkout
function backFromCheckout() {
  stopWait();
  if (history.state?.checkout) {
    if (!form.hidden) return showStep('order');
    if (checkout.dataset.loading) return delete checkout.dataset.loading;
  }
  closeCheckout();
}
checkout.querySelector('.back').addEventListener('click', () => history.back());
checkout.querySelector('.go').addEventListener('click', () => {
  history.pushState({ delivery: true }, '');
  if (still.matches) return showStep('delivery');
  checkout.dataset.loading = '1';
  wait.hidden = false; // the logo draws its outline, then fills
  waiting = setTimeout(() => {
    delete checkout.dataset.loading;
    showStep('delivery');
    stopWait();
  }, 1300);
});
form.addEventListener('submit', e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  const lines = bagItems.map(x => `${x.qty} x ${x.name} (${x.size}): $${x.price * x.qty}`);
  const text = ['New CLAR_EX order', ...lines, `Total: $${total()}`, '',
    `Name: ${account.name}`, `Phone: ${d.phone}`, `Address: ${d.address}, ${d.city}`, `Delivery date: ${d.date}`].join('\n');
  if (e.submitter?.value === 'place') {
    startOrder({ items: bagItems.map(x => ({ ...x })), total: total(), name: account.name, phone: d.phone, address: `${d.address}, ${d.city}`, date: d.date });
    return;
  }
  window.open(`https://wa.me/${SHOP_WHATSAPP}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
});

// bottom sheets: close with the backdrop, a swipe down on the handle, or the phone's back button
let shown = null;
function openSheet(sheet) {
  history.pushState({ sheet: sheet.id }, '');
  shown = sheet;
  checkout.inert = true;
  sheet.inert = false;
  sheet.classList.add('open');
}
function closeSheet() {
  shown.classList.remove('open');
  shown.inert = true;
  shown = null;
  checkout.inert = false;
}
document.querySelectorAll('.bsheet').forEach(sheet => {
  const panel = sheet.querySelector('.panel'), handle = sheet.querySelector('.handle');
  let from = null;
  sheet.addEventListener('click', e => { if (e.target === sheet) history.back(); });
  handle.addEventListener('pointerdown', e => { from = e.clientY; handle.setPointerCapture(e.pointerId); panel.style.transition = 'none'; });
  handle.addEventListener('pointermove', e => { if (from !== null) panel.style.translate = `0 ${Math.max(0, e.clientY - from)}px`; });
  const drop = e => {
    if (from === null) return;
    const far = e.clientY - from > 90;
    from = null;
    panel.style.transition = panel.style.translate = '';
    if (far) history.back();
  };
  handle.addEventListener('pointerup', drop);
  handle.addEventListener('pointercancel', drop);
});
cal.querySelector('.done').addEventListener('click', () => history.back());

// address picker: search, or tap the map to drop the pin (OpenStreetMap data)
const mapView = $('#mapview'), mapSearch = mapView.querySelector('form'),
  mapNote = mapView.querySelector('footer p'), useButton = mapView.querySelector('.use');
let map, marker, place, asked = 0, pause;
const getJSON = async url => {
  const r = await fetch(url, { signal: AbortSignal.timeout?.(8000) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
// two free services, so one being busy doesn't stop the picker
const tidy = a => {
  const city = a.city || a.town || a.village || a.county || a.state || '';
  const street = [...new Set([a.name, [a.house_number || a.housenumber, a.road || a.street].filter(Boolean).join(' '), a.neighbourhood || a.suburb || a.district || a.locality])]
    .filter(x => x && x !== city).join(', ');
  return { address: street || city, city };
};
const NOMINATIM = 'https://nominatim.openstreetmap.org/', PHOTON = 'https://photon.komoot.io/';
const fromPhoton = f => ({ ...tidy(f.properties), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
  label: [...new Set([f.properties.name, f.properties.street, f.properties.city, f.properties.state, f.properties.country])].filter(Boolean).join(', ') });
const fromNominatim = f => ({ ...tidy({ name: f.name, ...f.address }), lat: f.lat, lon: f.lon, label: f.display_name });
async function reverse(lat, lng) {
  try {
    const f = await getJSON(`${NOMINATIM}reverse?lat=${lat}&lon=${lng}&format=jsonv2&addressdetails=1&accept-language=en`);
    if (f.address) return fromNominatim(f);
  } catch {}
  const { features } = await getJSON(`${PHOTON}reverse?lat=${lat}&lon=${lng}&lang=en`);
  return features[0] && fromPhoton(features[0]);
}
// typing uses Photon (the other service doesn't allow search-as-you-type); Enter asks both, best first
async function search(q, typed) {
  const nominatim = async () => (await getJSON(`${NOMINATIM}search?q=${encodeURIComponent(q)}&countrycodes=ng&limit=1&format=jsonv2&addressdetails=1&accept-language=en`)).map(fromNominatim)[0];
  const photon = async () => (await getJSON(`${PHOTON}api/?q=${encodeURIComponent(q)}&limit=1&lang=en&bbox=2.6,4.2,14.7,13.9`)).features.map(fromPhoton)[0];
  let failed;
  for (const ask of typed ? [photon, nominatim] : [nominatim, photon]) {
    try {
      const found = await ask();
      if (found) return found;
    } catch (error) { failed = error; }
  }
  if (failed) throw failed;
}
function choose(found) {
  place = found;
  mapNote.textContent = [...new Set([found.address, found.city])].filter(Boolean).join(', ');
  useButton.disabled = false;
}
function pin(lat, lng) {
  if (!marker) {
    marker = L.marker([lat, lng], { draggable: true, alt: 'Chosen location',
      icon: L.divIcon({ className: 'marker', html: '<i></i>', iconSize: [34, 44], iconAnchor: [17, 42] }) }).addTo(map);
    marker.on('dragend', () => { const p = marker.getLatLng(); point(p.lat, p.lng); });
  } else marker.setLatLng([lat, lng]);
}
// the pin and the button work at once; the street name fills in when it arrives
function point(lat, lng) {
  const id = ++asked;
  clearTimeout(pause);
  clearTimeout(typing);
  searched = '';
  pin(lat, lng);
  const spot = `Pinned location (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  choose({ address: spot, city: '' });
  mapNote.textContent = 'Finding the street name…';
  pause = setTimeout(async () => {
    let found;
    try { found = await reverse(lat, lng); } catch {}
    if (id !== asked) return;
    if (found?.address) choose(found);
    else mapNote.textContent = spot;
  }, 800);
}
// finds the place and pins it: on Enter, or once the typing stops
const searchBox = mapSearch.querySelector('input');
let typing, searched = '';
async function find(typed) {
  clearTimeout(typing);
  const q = searchBox.value.trim();
  if (q.length < (typed ? 3 : 1) || q === searched) return;
  const id = ++asked;
  clearTimeout(pause);
  useButton.disabled = true;
  mapNote.textContent = 'Searching…';
  try {
    const found = await search(q, typed);
    if (id !== asked) return;
    searched = q;
    if (!found) {
      mapNote.textContent = 'Nothing found. Try a nearby street or town, or tap the map.';
      return;
    }
    pin(+found.lat, +found.lon);
    map.setView([found.lat, found.lon], 16);
    choose(found);
  } catch {
    if (id === asked) mapNote.textContent = 'Search failed. Check your connection, or tap the map.';
  }
}
searchBox.addEventListener('input', () => {
  clearTimeout(typing);
  clearTimeout(pause);
  asked++; // drop answers for the older text
  searched = '';
  useButton.disabled = true;
  mapNote.textContent = 'Search, or tap the map to drop the pin.';
  typing = setTimeout(() => find(true), 900);
});
mapSearch.addEventListener('submit', e => {
  e.preventDefault();
  searchBox.blur(); // put the keyboard away so the map and button show
  find(false);
});
checkout.querySelector('.findmap').addEventListener('click', () => {
  openSheet(mapView);
  if (!map) {
    map = L.map('map', { zoomControl: false, attributionControl: false }).setView([9.08, 8.68], 6); // Nigeria
    // OpenFreeMap street map: no key needed
    try {
      L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty' }).addTo(map);
    } catch {
      mapNote.textContent = 'This phone cannot draw the map. Type the address instead.';
    }
    map.setMaxZoom(19);
    // the map's licence needs a credit: it shows briefly, then folds into the small i
    setTimeout(() => { mapView.querySelector('.credit').open = false; }, 5000);
    map.on('click', e => point(e.latlng.lat, e.latlng.lng));
    mapNote.textContent ||= 'Search, or tap the map to drop the pin.';
  }
  setTimeout(() => map.invalidateSize(), 480);
});
useButton.addEventListener('click', () => {
  form.elements.address.value = place.address;
  if (place.city) form.elements.city.value = place.city;
  showAddress();
  history.back();
});

// shop pages
const pager = $('.pager'), shopCards = [...document.querySelectorAll('.shop .card')];
let page = 1;
pager.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const next = Math.min(2, Math.max(1, b.dataset.go ? +b.dataset.go : page + +b.dataset.step));
  if (next === page) return;
  const way = next > page ? 1 : -1;
  page = next;
  shopCards.forEach(card => {
    card.hidden = +(card.dataset.page || 1) !== page;
    if (!card.hidden && !still.matches) card.animate([{ opacity: 0, translate: `${way * 70}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
  pager.querySelectorAll('[data-go]').forEach(n => n.toggleAttribute('aria-current', +n.dataset.go === page));
});
