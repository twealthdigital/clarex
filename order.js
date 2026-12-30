// after "Place order": loading sheet, confirmation box, order details and a printed receipt
const flow = $('#order'), busy = flow.querySelector('.busy'), box = flow.querySelector('.dialog'),
  details = $('#details'), receipt = $('#receipt'), viewer = flow.querySelector('.viewer');
const feed = receipt.querySelector('.feed'), slip = feed.querySelector('img'), actions = receipt.querySelectorAll('.actions button');
let order = null, loading, printed = false, skipPop = false, flat = '';

const show = (el, on) => { el.classList.toggle('open', on); el.inert = !on; };
function showStage(stage) {
  show(box, stage === 'done' && !loading);
  show(details, stage === 'details');
  show(receipt, stage === 'receipt' || stage === 'view');
  show(viewer, stage === 'view');
}
const go = stage => { history.pushState({ order: stage }, ''); showStage(stage); };

function startOrder(data) {
  order = { ...data, id: `CX-${Date.now().toString(36).toUpperCase().slice(-6)}`, placed: new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) };
  try {
    const all = JSON.parse(localStorage.getItem('clarex-orders') || '[]');
    localStorage.setItem('clarex-orders', JSON.stringify([...all, order]));
  } catch {}
  bagItems = [];
  renderCart();
  printed = false;
  slip.removeAttribute('src');
  checkout.inert = true;
  flow.hidden = false;
  flow.offsetWidth; // so the sheet slides up from below
  loading = setTimeout(() => {
    loading = null;
    show(busy, false);
    showStage(history.state?.order);
    box.querySelector('button').focus({ preventScroll: true });
  }, still.matches ? 300 : 2500);
  show(busy, true);
  go('done');
}
function endOrder() {
  clearTimeout(loading);
  loading = null;
  order = null;
  [busy, box, details, receipt, viewer].forEach(e => show(e, false));
  flow.hidden = true;
  closeCheckout();
}
// the phone's back button walks back through the stages, then leaves checkout
function orderPop() {
  if (skipPop) { skipPop = false; return true; }
  if (!order) return false;
  const state = history.state;
  if (state?.order) { showStage(state.order); return true; }
  endOrder();
  if (state?.delivery || state?.checkout) {
    skipPop = true;
    history.go(state.delivery ? -2 : -1);
  }
  return true;
}

const make = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
function fillDetails() {
  details.querySelector('dl').replaceChildren(...[
    ['Order number', order.id], ['Placed', order.placed],
    ...order.items.map(x => [`${x.qty} x ${x.name} (${x.size})`, `$${x.price * x.qty}.00`]),
    ['Total', `$${order.total}.00`], ['Name', order.name], ['Phone', order.phone],
    ['Address', order.address], ['Delivery date', order.date]
  ].map(([k, v]) => { const row = make('div', ''); row.append(make('dt', k), make('dd', v)); return row; }));
}

// the receipt is one picture, used for printing, viewing and downloading
function drawReceipt() {
  const W = 640, P = 40, lines = [];
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  const font = (size, bold) => `${bold ? 'bold ' : ''}${size}px "Courier New", Courier, monospace`;
  const wrap = (text, width, f) => {
    c.font = f;
    const out = [''];
    for (let word of String(text).split(/\s+/)) {
      while (c.measureText(word).width > width) { // very long words are cut
        let n = word.length - 1;
        while (c.measureText(word.slice(0, n)).width > width) n--;
        out.push(word.slice(0, n));
        word = word.slice(n);
      }
      const next = out.at(-1) ? `${out.at(-1)} ${word}` : word;
      if (c.measureText(next).width <= width) out[out.length - 1] = next; else out.push(word);
    }
    return out.filter(Boolean);
  };
  let y = 190;
  const text = (s, { size = 24, bold, align = 'left', x = P, width = W - P * 2 } = {}) => {
    for (const line of wrap(s, width, font(size, bold))) {
      lines.push({ s: line, x: align === 'center' ? W / 2 : x, y, f: font(size, bold), align });
      y += size * 1.45;
    }
  };
  const pair = (left, right, size = 24, bold) => {
    c.font = font(size, true);
    lines.push({ s: right, x: W - P, y, f: font(size, true), align: 'right' });
    text(left, { size, bold, width: W - P * 2 - c.measureText(right).width - 20 });
  };
  const rule = () => { lines.push({ rule: true, y: y - 8 }); y += 30; };

  text('CLAR_EX', { size: 40, bold: true, align: 'center' });
  text('ORDER RECEIPT', { align: 'center' });
  y += 10; rule();
  pair('Order', order.id);
  text(order.placed);
  rule();
  for (const x of order.items) {
    pair(x.name, `$${x.price * x.qty}.00`);
    // quantity, the unit price in bold, then the size
    let at = P;
    for (const [s, bold] of [[`${x.qty} x `], [`$${x.price}.00`, true], [`, ${x.size}`]]) {
      lines.push({ s, x: at, y, f: font(20, bold), align: 'left' });
      c.font = font(20, bold);
      at += c.measureText(s).width;
    }
    y += 29;
    y += 6;
  }
  rule();
  pair('TOTAL', `$${order.total}.00`, 32, true);
  text('Delivery fee: to be confirmed', { size: 20 });
  text('Payment: not yet paid', { size: 20 });
  rule();
  for (const [k, v] of [['Name', order.name], ['Phone', order.phone], ['Address', order.address], ['Deliver on', order.date]]) text(`${k}: ${v}`);
  rule();
  text('Thank you for choosing CLAR_EX', { size: 22, align: 'center' });

  const H = Math.ceil(y + 40);
  canvas.width = W;
  canvas.height = H;
  // white paper with a torn bottom edge
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, H - 16);
  for (let x = W; x > 0; x -= 32) { c.lineTo(x - 16, H); c.lineTo(x - 32, H - 16); }
  c.fill();
  c.fillStyle = c.strokeStyle = '#2a1206';
  c.save();
  c.translate(W / 2 - 65, 30);
  c.scale(130 / 470, 130 / 470);
  c.translate(-370, -285);
  c.fill(new Path2D($('#mono').getAttribute('d')), 'evenodd');
  c.restore();
  for (const l of lines) {
    if (l.rule) {
      c.setLineDash([8, 6]); c.lineWidth = 2;
      c.beginPath(); c.moveTo(P, l.y); c.lineTo(W - P, l.y); c.stroke();
    } else {
      c.font = l.f; c.textAlign = l.align; c.fillText(l.s, l.x, l.y);
    }
  }
  return canvas;
}

function bend(flat) {
  const A = 16, canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  canvas.width = flat.width + A * 2;
  canvas.height = flat.height;
  for (let y = 0; y < flat.height; y++)
    c.drawImage(flat, 0, y, flat.width, 1, A + A * Math.sin(y / flat.height * Math.PI * 1.6), y, flat.width, 1);
  // light and shade where the paper curves
  const shade = c.createLinearGradient(0, 0, 0, flat.height);
  [[0, .1], [.3, 0], [.62, .09], [.82, 0], [1, .1]].forEach(([at, dark]) => shade.addColorStop(at, `rgba(74,37,16,${dark})`));
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = shade;
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

function print() {
  if (printed) return;
  printed = true;
  const paperCanvas = drawReceipt();
  flat = paperCanvas.toDataURL('image/png');
  viewer.querySelector('img').src = flat;
  slip.src = bend(paperCanvas);
  slip.getAnimations().forEach(a => a.cancel());
  slip.alt = `Receipt ${order.id}, total $${order.total}.00`;
  feed.classList.remove('done');
  feed.scrollTop = 0;
  receipt.classList.add('printing');
  actions.forEach(b => b.disabled = true);
  slip.decode().catch(() => {}).then(() => {
    const paper = slip.animate([{ translate: '0 -100%' }, { translate: '0 0' }],
      { duration: still.matches ? 1 : 3400, delay: still.matches ? 0 : 450, easing: still.matches ? 'linear' : 'steps(48, end)', fill: 'backwards' });
    paper.onfinish = () => {
      receipt.classList.remove('printing'); // the light turns yellow
      const drop = slip.animate([
        { translate: '0 0', rotate: '0deg' },
        { translate: '0 46px', rotate: '-2.4deg', offset: .5 },
        { translate: '0 24px', rotate: '.6deg', offset: .76 },
        { translate: '0 32px', rotate: '-1.4deg' }
      ], { duration: still.matches ? 1 : 750, delay: still.matches ? 0 : 280, easing: 'ease-in-out', fill: 'forwards' });
      drop.onfinish = () => {
        feed.classList.add('done');
        actions.forEach(b => b.disabled = false);
      };
    };
  });
}

box.querySelector('.getreceipt').addEventListener('click', () => { go('receipt'); print(); });
box.querySelector('.vieworder').addEventListener('click', () => { fillDetails(); go('details'); });
box.querySelector('.finish').addEventListener('click', () => history.back());
box.querySelector('.send').addEventListener('click', () => {
  const text = ['New CLAR_EX order', `Order: ${order.id}`, ...order.items.map(x => `${x.qty} x ${x.name} (${x.size}): $${x.price * x.qty}`),
    `Total: $${order.total}`, '', `Name: ${order.name}`, `Phone: ${order.phone}`, `Address: ${order.address}`, `Delivery date: ${order.date}`].join('\n');
  window.open(`https://wa.me/${SHOP_WHATSAPP}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
});
receipt.querySelector('.view').addEventListener('click', () => go('view'));
receipt.querySelector('.download').addEventListener('click', () => {
  const link = document.createElement('a');
  link.href = flat;
  link.download = `CLAR_EX-receipt-${order.id}.png`;
  link.click();
});
viewer.querySelector('button').addEventListener('click', () => history.back());
[busy, receipt.querySelector('.printer')].forEach(e => e.querySelector('path').setAttribute('d', $('#mono').getAttribute('d')));
