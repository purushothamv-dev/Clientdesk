const $ = (s) => document.querySelector(s);
let token = '';

async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

const run = (fn) => async (...args) => {
  $('#msg').textContent = '';
  try { await fn(...args); } catch (e) { $('#msg').textContent = e.message; }
};

function item(label, ...controls) {
  const li = document.createElement('li');
  li.append(label + ' ', ...controls);
  return li;
}

function button(label, action) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = run(async () => { await action(); await load(); });
  return b;
}

async function load() {
  const [clients, invoices] = await Promise.all([api('/clients'), api('/invoices')]);
  $('#clients').replaceChildren(...clients.map((c) => {
    const s = document.createElement('select');
    ['lead', 'contacted', 'active', 'closed'].forEach((v) => s.add(new Option(v, v, false, v === c.status)));
    s.onchange = run(() => api(`/clients/${c.id}`, 'PATCH', { status: s.value }));
    return item(c.name, s, button('Delete', async () => {
      if (confirm(`Delete ${c.name} and their invoices?`)) await api(`/clients/${c.id}`, 'DELETE');
    }));
  }));
  $('#invoice select').replaceChildren(...clients.map((c) => new Option(c.name, c.id)));
  const rupees = (p) => (p / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  $('#invoices').replaceChildren(...invoices.map((i) => item(
    `${i.client}: ${i.title}, ${rupees(i.paise)}, due ${i.due}`,
    i.paid ? 'Paid' : button('Mark paid', () => api(`/invoices/${i.id}/pay`, 'POST')))));
  $('#owed').textContent = `${rupees(invoices.filter((i) => !i.paid).reduce((t, i) => t + i.paise, 0))} still to collect`;
}

$('#auth').onsubmit = run(async (e) => {
  e.preventDefault();
  ({ token } = await api('/' + e.submitter.value, 'POST', Object.fromEntries(new FormData(e.target))));
  $('#auth').hidden = true;
  $('main').hidden = false;
  await load();
});

for (const name of ['client', 'invoice'])
  $('#' + name).onsubmit = run(async (e) => {
    e.preventDefault();
    await api(`/${name}s`, 'POST', Object.fromEntries(new FormData(e.target)));
    e.target.reset();
    await load();
  });
