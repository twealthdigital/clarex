// collection: one huge bottle, the rest glide along a curve beside it
(() => {
  const orbit = $('.orbit'), big = orbit.querySelector('.big'), path = orbit.querySelector('.arc path');
  const fadeLine = orbit.querySelector('.arc linearGradient');
  const bubbles = Array.from({ length: 22 }, (_, i) => {
    const el = document.createElement('i'), size = 5 + (i * 7) % 15;
    el.className = 'bubble';
    el.style.width = el.style.height = `${size}px`;
    orbit.querySelector('.bubbles').append(el);
    return el;
  });
  const label = orbit.querySelector('.pick b'), view = orbit.querySelector('.pick button');
  const names = ['CLAR_EX Signature', 'Born in Roma', 'Aurum Noir', 'Sauvage Blue', 'Emerald', 'Mariner'], n = names.length;
  let pos = 0, target = 0, shown = -1, last = 0, hold = 0, frameId = 0, startX = null, swiped = false;
  const wrap = i => ((i % n) + n) % n;

  const thumbs = names.map((name, i) => {
    const b = make('button', ''), img = make('img', '');
    b.type = 'button';
    b.setAttribute('aria-label', name);
    img.alt = '';
    img.src = src(name);
    b.append(img);
    b.onclick = () => {
      if (swiped) return;
      target += wrap(i - target + n / 2) - n / 2; // the shortest way round
      hold = 6;
    };
    orbit.querySelector('.thumbs').append(b);
    return b;
  });

  function draw(time = 0) {
    const W = orbit.clientWidth, H = orbit.clientHeight;
    if (!W) return;
    // a half circle that bulges to the left, running right behind the small bottles
    const cx = W * .74, cy = H * .48, rx = W * .56, ry = H * .36;
    const point = (a, r = 0) => [cx - (rx + r) * Math.cos(a), cy + (ry + r) * Math.sin(a)];
    path.setAttribute('d', `M${point(-1.6)}A${rx} ${ry} 0 0 0 ${point(1.6)}`);
    fadeLine.setAttribute('y1', cy - ry);
    fadeLine.setAttribute('y2', cy + ry);
    // bubbles stream along the band and melt away before either end
    const drift = still.matches ? 0 : time / 14000;
    bubbles.forEach((el, i) => {
      const t = (i / bubbles.length + drift * (1 + (i % 3) * .3)) % 1;
      const [x, y] = point((.5 - t) * 3.1, Math.sin(i * 2.4 + drift * 9) * 56);
      el.style.translate = `${x}px ${y}px`;
      el.style.opacity = Math.sin(t * Math.PI) ** 1.5;
    });
    thumbs.forEach((b, i) => {
      const d = wrap(i - pos + n / 2) - n / 2, near = Math.max(0, 1 - Math.abs(d));
      // they come out of the big bottle at the bottom and go back into it at the top
      const a = Math.max(-1.62, Math.min(1.62, d * .74)), inside = Math.min(1, Math.max(0, (Math.abs(a) - .95) / .65));
      const fade = Math.min(1, Math.max(0, (1.62 - Math.abs(a)) / .25));
      const [x, y] = point(a);
      b.style.translate = `${x}px ${y}px`;
      b.style.scale = (.95 + .5 * near) * (1 - .65 * inside);
      b.style.opacity = fade;
      b.style.visibility = fade ? '' : 'hidden';
      b.toggleAttribute('aria-current', Math.abs(d) < .5);
    });
    const now = wrap(Math.round(pos));
    if (now === shown) return;
    shown = now;
    big.src = src(names[now]);
    big.alt = label.textContent = names[now];
    if (!still.matches) big.animate([{ opacity: 0, translate: '-18% 24%', scale: .55 }, { opacity: 1, translate: '0 0', scale: 1 }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  function tick(time) {
    const dt = Math.min(.05, (time - last) / 1000 || 0);
    last = time;
    hold -= dt;
    if (hold <= 0 && !still.matches) { target = Math.round(target) + 1; hold = 3; }
    pos = still.matches ? target : pos + (target - pos) * (1 - Math.exp(-dt * 4));
    draw(time);
    frameId = requestAnimationFrame(tick);
  }
  // only moves while it is on screen
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frameId);
    last = 0;
    hold = 4;
    if (entry.isIntersecting) frameId = requestAnimationFrame(tick);
  }).observe(orbit);

  // swipe sideways to turn it; up and down still scrolls the page
  orbit.addEventListener('pointerdown', e => { startX = e.clientX; swiped = false; });
  orbit.addEventListener('pointerup', e => {
    if (startX === null || Math.abs(e.clientX - startX) < 40) return;
    swiped = true;
    target = Math.round(target) + (e.clientX < startX ? 1 : -1);
    hold = 6;
  });
  view.onclick = () => openProduct(names[shown], big);
  draw();
})();
