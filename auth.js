import { randomBytes, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';

const DAY = 86_400_000;
const sign = (data, secret) => createHmac('sha256', secret).update(data).digest('base64url');
const equal = (a, b) => a.length === b.length && timingSafeEqual(a, b);

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return equal(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

export function createToken(userId, secret) {
  const data = `${userId}.${Date.now() + DAY}`;
  return `${data}.${sign(data, secret)}`;
}

export const requireAuth = (secret) => (req, res, next) => {
  const [id, expires, mac = ''] = (req.headers.authorization || '').replace('Bearer ', '').split('.');
  const valid = equal(Buffer.from(mac), Buffer.from(sign(`${id}.${expires}`, secret)));
  if (!valid || Date.now() > Number(expires)) return res.status(401).json({ error: 'Sign in again.' });
  req.userId = Number(id);
  next();
};
