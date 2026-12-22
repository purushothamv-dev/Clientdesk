import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';

test('users only see their own clients', async (t) => {
  const server = createApp(openDb(':memory:'), 'test').listen(0);
  t.after(() => server.close());
  const call = (path, token, body) => fetch(`http://localhost:${server.address().port}/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  const signUp = async (email) =>
    (await (await call('/register', '', { email, password: 'password123' })).json()).token;

  const a = await signUp('a@x.com');
  const b = await signUp('b@x.com');
  const { id } = await (await call('/clients', a, { name: 'Acme' })).json();

  assert.equal((await (await call('/clients', b)).json()).length, 0);
  const stolen = await call('/invoices', b, { clientId: id, title: 'x', amount: 5, due: '2027-01-01' });
  assert.equal(stolen.status, 404);
  assert.equal((await call('/clients', 'bad')).status, 401);
});
