import express from 'express';
import { hashPassword, checkPassword, createToken, requireAuth } from './auth.js';

const STATUSES = ['lead', 'contacted', 'active', 'closed'];
const text = (v) => (typeof v === 'string' ? v.trim() : '');

export function createApp(db, secret) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));
  app.use(express.static(new URL('../public', import.meta.url).pathname));
  const fail = (res, code, error) => res.status(code).json({ error });

  app.post('/api/register', (req, res) => {
    const email = text(req.body.email).toLowerCase();
    const password = text(req.body.password);
    if (!email.includes('@') || password.length < 8)
      return fail(res, 400, 'Enter a valid email and a password of 8+ characters.');
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email))
      return fail(res, 409, 'That email is already registered.');
    const { lastInsertRowid } = db.prepare('INSERT INTO users (email, password) VALUES (?, ?)')
      .run(email, hashPassword(password));
    res.status(201).json({ token: createToken(lastInsertRowid, secret) });
  });

  app.post('/api/login', (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(text(req.body.email).toLowerCase());
    if (!user || !checkPassword(text(req.body.password), user.password))
      return fail(res, 401, 'Wrong email or password.');
    res.json({ token: createToken(user.id, secret) });
  });

  const api = express.Router();
  api.use(requireAuth(secret));
  const owns = (userId, clientId) =>
    db.prepare('SELECT 1 FROM clients WHERE id = ? AND user_id = ?').get(clientId, userId);

  api.get('/clients', (req, res) =>
    res.json(db.prepare('SELECT * FROM clients WHERE user_id = ? ORDER BY id DESC').all(req.userId)));

  api.post('/clients', (req, res) => {
    const name = text(req.body.name);
    if (!name) return fail(res, 400, 'Client name is required.');
    const r = db.prepare('INSERT INTO clients (user_id, name, email) VALUES (?, ?, ?)')
      .run(req.userId, name, text(req.body.email));
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  });

  api.patch('/clients/:id', (req, res) => {
    if (!STATUSES.includes(req.body.status)) return fail(res, 400, 'Unknown status.');
    const r = db.prepare('UPDATE clients SET status = ? WHERE id = ? AND user_id = ?')
      .run(req.body.status, Number(req.params.id), req.userId);
    r.changes ? res.sendStatus(204) : fail(res, 404, 'Client not found.');
  });

  api.delete('/clients/:id', (req, res) => {
    const r = db.prepare('DELETE FROM clients WHERE id = ? AND user_id = ?')
      .run(Number(req.params.id), req.userId);
    r.changes ? res.sendStatus(204) : fail(res, 404, 'Client not found.');
  });

  api.get('/invoices', (req, res) =>
    res.json(db.prepare(`SELECT i.*, c.name AS client FROM invoices i
      JOIN clients c ON c.id = i.client_id WHERE c.user_id = ? ORDER BY i.due`).all(req.userId)));

  api.post('/invoices', (req, res) => {
    const { clientId, amount, due } = req.body;
    const title = text(req.body.title);
    if (!title || !(Number(amount) > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(due))
      return fail(res, 400, 'Title, amount and due date are required.');
    if (!owns(req.userId, Number(clientId))) return fail(res, 404, 'Client not found.');
    const r = db.prepare('INSERT INTO invoices (client_id, title, paise, due) VALUES (?, ?, ?, ?)')
      .run(Number(clientId), title, Math.round(Number(amount) * 100), due);
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  });

  api.post('/invoices/:id/pay', (req, res) => {
    const r = db.prepare(`UPDATE invoices SET paid = 1 WHERE id = ? AND client_id IN
      (SELECT id FROM clients WHERE user_id = ?)`).run(Number(req.params.id), req.userId);
    r.changes ? res.sendStatus(204) : fail(res, 404, 'Invoice not found.');
  });

  app.use('/api', api);
  return app;
}
