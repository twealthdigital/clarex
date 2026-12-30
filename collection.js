// collection: a port of the Scoopie flavour ring. The big picture sweeps along a circle,
// small bottles ride the outer ring and slide in and out of the top and bottom edges.
(() => {
  const orbit = $('.orbit'), disc = orbit.querySelector('.disc'), center = orbit.querySelector('.center');
  const title = orbit.querySelector('.oname'), price = orbit.querySelector('.oprice');
  const add = orbit.querySelector('.oadd'), count = add.querySelector('i');
  const list = [
    ['CLAR_EX Signature', '#f6e7cd', '#d9ae6c'], ['Born in Roma', '#f0d5da', '#b9808c'], ['Aurum Noir', '#eee0bd', '#b4975a'],
    ['Sauvage Blue', '#dfe8f7', '#8fa6cf'], ['Emerald', '#e0f0d8', '#96bf84'], ['Mariner', '#d8edf2', '#85b8c6'],
  ];
  const n = list.length, RING_STEP = 22, BIG_STEP = 34, STEP_MS = 1700, COST = 190, SIZE = '100 ML';
  const mod = i => ((i % n) + n) % n;
  const offset = (i, at) => { const d = mod(i - at); return d > n / 2 ? d - n : d; };
  const smooth = t => t * t * (3 - 2 * t);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
  let rot = 0, goto = null, pauseUntil = 0, shown = null, last = 0, frameId = 0, offs = [];

  const layers = list.map(([name, from, to]) => {
    const tint = el('div', 'tint'), layer = el('div', 'layer'), img = el('img', '');
    tint.style.background = `linear-gradient(160deg, ${from}, ${to})`;
    disc.append(tint);
    img.src = src(name);
    img.alt = name;
    img.draggable = false;
    img.onclick = () => openProduct(name, img);
    layer.append(img);
    center.append(layer);
    return { layer, img, tint };
  });
  // one circle for each place on the ring, five above and five below the front
  const beads = Array.from({ length: 11 }, () => {
    const b = el('button', 'bead'), img = el('img', '');
    b.type = 'button';
    img.alt = '';
    b.append(img);
    b.onclick = () => { goto = +b.dataset.at; };
    orbit.querySelector('.beads .ring').append(b);
    return b;
  });
  const inBag = name => bagItems.filter(x => x.name === name).reduce((t, x) => t + x.qty, 0);

  function draw() {
    const at = Math.round(rot), front = mod(at), name = list[front][0];
    beads.forEach((b, k) => {
      const place = at + k - 5, i = mod(place), pos = place - rot, near = Math.abs(pos);
      b.dataset.at = place;
      if (b.dataset.i !== String(i)) {
        b.dataset.i = i;
        b.firstChild.src = src(list[i][0]);
        b.setAttribute('aria-label', `Show ${list[i][0]}`);
        b.style.background = `linear-gradient(160deg, ${list[i][1]}, ${list[i][2]})`;
      }
      b.classList.toggle('front', near < .5);
      b.style.setProperty('--a', `${pos * RING_STEP}deg`);
      b.style.setProperty('--s', .88 + .36 * smooth(Math.max(0, 1 - near)));
    });
    count.textContent = inBag(name) || '';
    if (shown === front) return;
    shown = front;
    layers.forEach(({ layer, img, tint }, i) => {
      const off = offset(i, at), jumped = offs.length && Math.abs(off - offs[i]) > 2;
      offs[i] = off;
      // a picture that wraps from one end to the other jumps instead of spinning back
      layer.style.transition = img.style.transition = jumped ? 'none' : '';
      layer.style.setProperty('--a', `${-off * BIG_STEP}deg`);
      layer.style.opacity = off ? 0 : 1;
      layer.classList.toggle('front', !off);
      tint.style.opacity = off ? 0 : 1;
    });
    title.textContent = name;
    price.textContent = `$${COST}`;
    add.setAttribute('aria-label', `Add ${name} for $${COST}`);
    [title, price].forEach(el => { el.style.animation = 'none'; el.offsetWidth; el.style.animation = ''; });
  }
  function tick(now) {
    const dt = Math.min(64, now - (last || now));
    last = now;
    // stand still while a product or the bag is open
    if (!flight && !document.querySelector('#product.open, #cart.open')) {
      if (goto !== null) {
        rot += (goto - rot) * Math.min(1, dt / 140);
        if (Math.abs(goto - rot) < .004) { rot = goto; goto = null; pauseUntil = now + 2500; }
      } else if (!still && now > pauseUntil) rot -= dt / STEP_MS;
    }
    draw();
    frameId = requestAnimationFrame(tick);
  }
  // only moves while it is on screen
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frameId);
    last = 0;
    if (entry.isIntersecting) frameId = requestAnimationFrame(tick);
  }).observe(orbit);

  add.onclick = () => {
    const name = list[shown][0];
    const same = bagItems.find(x => x.name === name && x.size === SIZE);
    if (same) same.qty++; else bagItems.push({ name, size: SIZE, price: COST, qty: 1 });
    renderCart();
    draw();
  };
  draw();
})();
