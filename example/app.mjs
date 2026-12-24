// One app, as small as it gets: what the core may call in it, and how it goes on when its door is closed. Node 20+, no packages.
//   SHOP_SECRET=<the same as the core has> node example/app.mjs shop      -> http://localhost:4911
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const sha = (s) => crypto.createHash('sha256').update(s).digest();

// secret: the core shows it in every order. core + token: where the app asks, and its own token for its door.
export function startApp({ name, port = 0, secret, core = '', token = '' }) {
  if (!secret) throw new Error('An app without a secret would take orders from anybody.');
  const started = Date.now(), cache = new Map([['prices', 1], ['photos', 2]]);

  // what the app knows by itself, without the core
  const OWN = [[/\b(open|hours)\b/i, 'Open from 9 to 18.'], [/\b(hello|hi)\b/i, `Hello, this is ${name}.`]];
  const alone = (text) => (OWN.find(([re]) => re.test(text)) || [0, 'I can answer the simple questions right now.'])[1];

  // A person asks the app. 401, 403, 423, 429, 5xx, no connection, too slow: the app answers by itself and nobody sees an error.
  async function answer(text) {
    if (core && token) {
      try {
        const r = await fetch(core + '/door/think', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(30_000) });
        const j = await r.json(); if (r.ok && j.brain !== 'offline') return { say: j.say, from: 'core' };
      } catch { /* the core is away */ }
    }
    return { say: alone(text), from: 'app' };
  }

  // the orders of the core
  const ORDERS = {
    'GET /health': () => ({ ok: true, app: name, seconds: Math.round((Date.now() - started) / 1000), cached: cache.size }),
    'POST /selftest': () => ({ ok: alone('hours').startsWith('Open'), tests: 1 }),
    'POST /cache/clear': () => { const cleared = cache.size; cache.clear(); return { ok: true, cleared }; }
  };
  const server = http.createServer(async (req, res) => {
    const send = (status, j) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(j)); };
    try {
      const u = new URL('http://app' + req.url), key = `${req.method} ${u.pathname}`;
      if (key === 'GET /say') return send(200, await answer(String(u.searchParams.get('text') || '').slice(0, 500)));   // the side for people
      const shown = (/^Bearer (\S+)$/.exec(req.headers.authorization || '') || [])[1] || '';
      if (!crypto.timingSafeEqual(sha(shown), sha(secret))) return send(401, { ok: false, error: 'Only the core.' });
      return Object.hasOwn(ORDERS, key) ? send(200, ORDERS[key]()) : send(404, { ok: false, error: 'Not built.' });
    } catch { send(400, { ok: false, error: 'Bad request.' }); }
  });
  return new Promise((resolve, reject) => server.on('error', reject).listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {   // started by hand
  const id = (process.argv[2] || 'shop').toLowerCase(), big = id.toUpperCase(), port = { shop: 4911, home: 4912, notes: 4913 }[id] || 4914;
  if (!process.env[big + '_SECRET']) { console.error(`Set ${big}_SECRET to the same text that the core has.`); process.exit(1); }
  const app = await startApp({ name: id[0].toUpperCase() + id.slice(1), port, secret: process.env[big + '_SECRET'], core: process.env.CORE_URL || 'http://127.0.0.1:4900', token: process.env[big + '_TOKEN'] });
  console.log(`${id} on ${app.url}. For the core: ${big}_URL=${app.url}`);
}
