import { randomBytes } from 'node:crypto';
import { openDb } from './db.js';
import { createApp } from './app.js';

const secret = process.env.SECRET || randomBytes(32).toString('hex');
const port = process.env.PORT || 3000;
createApp(openDb(), secret).listen(port, () => console.log(`http://localhost:${port}`));
