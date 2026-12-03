'use strict';

const cart = new Map();
let menu = [];
const rupees = (paise) => `Rs ${(paise / 100).toFixed(2)}`;

function render() {
  const list = document.getElementById('cart');
  list.replaceChildren();
  let total = 0;
  for (const [id, qty] of cart) {
    const item = menu.find((m) => m.id === id);
    total += item.pricePaise * qty;
    const li = document.createElement('li');
    li.textContent = `${qty} x ${item.name} - ${rupees(item.pricePaise * qty)}`;
    list.appendChild(li);
  }
  if (!cart.size) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Nothing yet.';
    list.appendChild(li);
  }
  document.getElementById('total').textContent = `Total: ${rupees(total)}`;
  document.getElementById('checkout').disabled = !cart.size;
}

async function load() {
  menu = (await (await fetch('/api/menu')).json()).menu;
  const list = document.getElementById('menu');
  for (const item of menu) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Add';
    button.addEventListener('click', () => {
      cart.set(item.id, (cart.get(item.id) || 0) + 1);
      render();
    });
    li.append(`${item.name} (${rupees(item.pricePaise)}) `, button);
    list.appendChild(li);
  }
}

document.getElementById('checkout').addEventListener('click', async () => {
  const lines = [...cart].map(([id, qty]) => ({ id, qty }));
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ lines, card: 'visa' }),
  });
  const body = await res.json();
  document.getElementById('result').textContent = res.ok
    ? `Order ${body.status}: ${rupees(body.totalPaise)}, ${body.payment}.`
    : `Could not place the order: ${body.error}`;
  if (res.ok) {
    cart.clear();
    render();
  }
});

load();
