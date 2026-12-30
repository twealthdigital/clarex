// side panel and "My orders" pages
const drawer = $('#drawer'), orders = $('#orders'), ordersBody = orders.querySelector('.body');
let covered = null;
const savedOrders = () => {
  try { return JSON.parse(localStorage.getItem('clarex-orders') || '[]').reverse(); } catch { return []; }
};
const thumb = name => { const img = make('img', ''); img.alt = ''; if (items[name]) img.src = src(name); return img; };

function renderOrders(id) {
  const all = savedOrders(), o = all.find(x => x.id === id);
  orders.querySelector('h2').textContent = o ? 'Order details' : 'My orders';
  if (!o) {
    ordersBody.replaceChildren(...all.map(x => {
      const b = make('button', ''), text = make('span', '');
      b.type = 'button';
      b.className = 'row';
      text.append(make('strong', x.id), make('small', x.placed), make('small', x.items.map(i => `${i.qty} x ${i.name}`).join(', ')));
      b.append(thumb(x.items[0].name), text, make('b', `$${x.total}.00`));
      b.onclick = () => { history.pushState({ page: 'order', id: x.id }, ''); sync(); };
      return b;
    }));
    if (!all.length) ordersBody.append(make('p', 'You have no orders yet.'));
    return;
  }
  const list = make('dl', '');
  [['Order number', o.id], ['Placed', o.placed], ['Total', `$${o.total}.00`], ['Name', o.name], ['Phone', o.phone], ['Address', o.address], ['Delivery date', o.date]]
    .forEach(([k, v]) => { const row = make('div', ''); row.append(make('dt', k), make('dd', v)); list.append(row); });
  const lines = o.items.map(i => {
    const line = make('div', ''), text = make('span', '');
    line.className = 'row';
    text.append(make('strong', i.name), make('small', `${i.size}, quantity ${i.qty}`));
    line.append(thumb(i.name), text, make('b', `$${i.price * i.qty}.00`));
    return line;
  });
  const save = make('button', 'Download receipt'), send = make('button', 'Send on WhatsApp');
  save.type = send.type = 'button';
  save.className = 'main';
  send.className = 'alt';
  save.onclick = () => saveFile(drawReceipt(o).toDataURL('image/png'), o.id);
  send.onclick = () => sendOrder(o);
  ordersBody.replaceChildren(...lines, list, save, send);
}

// what is open follows the history entry, so the phone's back button works
function sync() {
  const state = history.state || {}, menu = !!state.menu, page = !!state.page;
  if (page) renderOrders(state.id);
  if ((menu || page) && !covered) {
    covered = [$('#home'), store, product, checkout].filter(e => !e.inert);
    covered.forEach(e => e.inert = true);
  } else if (!menu && !page && covered) {
    covered.forEach(e => e.inert = false);
    covered = null;
  }
  orders.classList.toggle('open', page);
  orders.inert = !page || menu;
  drawer.classList.toggle('open', menu);
  drawer.inert = !menu;
  drawer.querySelectorAll('video').forEach(v => menu && !still.matches ? v.play().catch(() => {}) : v.pause());
}
function menuPop() {
  if (!history.state?.menu && !history.state?.page && !covered) return false;
  sync();
  return true;
}
function openOrders() {
  history.replaceState({ page: 'orders' }, '');
  sync();
  orders.scrollTop = 0;
}

document.querySelectorAll('.menu').forEach(b => b.addEventListener('click', () => {
  drawer.querySelector('.who b').textContent = account.name;
  drawer.querySelector('i').textContent = savedOrders().length || '';
  history.pushState({ ...history.state, menu: true }, '');
  sync();
}));
drawer.addEventListener('click', e => {
  if (e.target === drawer) return history.back();
  const to = e.target.closest('[data-to]')?.dataset.to;
  if (!to) return;
  if (to === 'contact') return window.open(`https://wa.me/${SHOP_WHATSAPP}`, '_blank', 'noopener');
  if (to === 'orders') return openOrders();
  history.replaceState({}, '');
  sync();
  if (to === 'bag') return openCart($('#home .bag'));
  // home and shop: close whatever is on top of the home screen
  if (checkout.classList.contains('open')) { stopWait(); closeCheckout(); }
  if (product.classList.contains('open')) closeProduct();
  closeStore();
  if (to === 'shop') openStore('Perfumes');
});
orders.querySelector('.back').addEventListener('click', () => history.back());
addEventListener('keydown', e => { if (e.key === 'Escape' && drawer.classList.contains('open')) history.back(); });

// profile photo, kept on this device
const avatar = drawer.querySelector('.avatar');
function showPhoto(url) {
  avatar.style.backgroundImage = url ? `url(${url})` : '';
  avatar.textContent = url ? '' : account.name[0];
}
try { showPhoto(localStorage.getItem('clarex-photo') || 'assets/profile.jpg'); } catch { showPhoto('assets/profile.jpg'); }
drawer.querySelector('input').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return;
  const canvas = document.createElement('canvas'), side = Math.min(image.width, image.height);
  canvas.width = canvas.height = 200;
  canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 200, 200);
  const url = canvas.toDataURL('image/jpeg', .85);
  showPhoto(url);
  try { localStorage.setItem('clarex-photo', url); } catch {}
});

// bottom tab bar: a brown pill slides to the current tab
const tabbar = $('#tabbar'), home = $('#home'), collections = home.querySelector('.collections');
const names = ['home', 'shop', 'categories', 'collections'];
const slider = tabbar.querySelector('.slider'), cats = home.querySelector('.row-head'), shopSection = home.querySelector('.shop');
let at = 0;
// how far down the home screen an element sits, seen from the top of the screen
const below = el => el.getBoundingClientRect().top - home.getBoundingClientRect().top;
function markTab() {
  const show = !home.hidden && !product.classList.contains('open') && !checkout.classList.contains('open') && $('#order').hidden;
  tabbar.classList.toggle('show', show);
  tabbar.inert = !show || !!covered && !orders.classList.contains('open') || drawer.classList.contains('open') || cart.classList.contains('open');
  const atEnd = home.scrollTop > 0 && home.scrollTop + home.clientHeight >= home.scrollHeight - 4;
  const down = home.scrollTop;
  const name = orders.classList.contains('open') ? null : store.classList.contains('open') ? 'shop'
    : down <= 0 ? 'home'
    : down + home.clientHeight >= home.scrollHeight - 4 || below(collections) < home.clientHeight * .6 ? 'collections'
    : below(shopSection) < 150 ? 'shop'
    : down > (below(cats) + down - 90) * .6 ? 'categories' : 'home';
  tabbar.querySelectorAll('button').forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === name));
  slider.hidden = !name; // My orders has no tab
  const next = names.indexOf(name);
  if (next < 0 || next === at) return;
  at = next;
  tabbar.style.setProperty('--at', at);
  // the pill stretches a little while it travels
  if (!still.matches) slider.animate([{ scale: '1 1' }, { scale: '1.22 .9', offset: .4 }, { scale: '.97 1.02', offset: .8 }, { scale: '1 1' }], { duration: 480, easing: 'ease-out' });
}
const watcher = new MutationObserver(markTab);
[home, store, product, checkout, orders, drawer, cart, $('#order')].forEach(e => watcher.observe(e, { attributes: true, attributeFilter: ['class', 'hidden'] }));
home.addEventListener('scroll', markTab, { passive: true });
tabbar.addEventListener('click', e => {
  const name = e.target.closest('[data-tab]')?.dataset.tab;
  if (!name) return;
  if (orders.classList.contains('open')) { history.replaceState({}, ''); sync(); }
  if (name === 'shop') {
    if (!store.classList.contains('open')) openStore('Perfumes');
    return;
  }
  closeStore();
  const top = name === 'home' ? 0 : home.scrollTop + below(name === 'categories' ? cats : collections) - (name === 'categories' ? 90 : 60);
  home.scrollTo({ top, behavior: still.matches ? 'auto' : 'smooth' });
});
