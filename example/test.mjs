// node example/test.mjs - the checks of SKILL.md "Done when", against a fresh copy of the example
import { spawn } from 'node:child_process'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'core-')), port = 4990, A = 'test-admin-token-1', file = path.join(dir, 'd.json'), U = 'http://127.0.0.1:' + port;
const p = spawn(process.execPath, [new URL('./server.mjs', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1')], { env: { ...process.env, ADMIN_TOKEN: A, PORT: port, DATA_FILE: file }, stdio: ['ignore', 'pipe', 'inherit'] });
const call = (t) => async (m, u, b) => { const r = await fetch(U + u, { method: m, headers: { ...(t ? { Authorization: 'Bearer ' + t } : {}), 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json() }; };
try {
  await new Promise((r) => p.stdout.once('data', r)); const own = call(A);
  assert.equal((await call('')('GET', '/admin/')).s, 401); assert.equal((await call('wrong-token')('GET', '/admin/')).s, 401);
  const shop = call((await own('POST', '/admin/token/shop')).j.token), home = call((await own('POST', '/admin/token/home')).j.token);
  assert.deepEqual((await shop('GET', '/door')).j.apps, ['shop']); assert.equal((await shop('GET', '/door/knowledge?app=home')).s, 403); assert.equal((await shop('POST', '/door/think', { text: 'hello' })).s, 403);
  await own('POST', '/admin/access', { id: 'app:shop', can: { think: true } }); assert.equal((await shop('POST', '/door/think', { text: 'hello' })).j.brain, 'offline');
  assert.equal((await shop('POST', '/door/learn', { text: 'A lesson' })).j.waits, true); assert.equal((await shop('GET', '/door/knowledge')).j.lessons.length, 0); await own('POST', '/admin/lessons/0', { active: true }); assert.equal((await shop('GET', '/door/knowledge')).j.lessons.length, 1);
  await own('POST', '/admin/access', { id: 'app:shop', active: false }); const c = await shop('GET', '/door'); assert.equal(c.s, 423); assert.equal(c.j.offline, true); assert.equal((await home('GET', '/door')).s, 200);
  await own('POST', '/admin/valve', { open: false }); assert.equal((await home('GET', '/door')).s, 423); await own('POST', '/admin/valve', { open: true });
  const k = (await own('POST', '/admin/access', { name: 'Tool', apps: ['home'] })).j, id = k.access.at(-1).id; assert.equal((await call(k.key)('GET', '/door')).s, 200); assert.ok(!JSON.stringify((await own('GET', '/admin/')).j).includes(k.key)); assert.ok(!fs.readFileSync(file, 'utf8').includes(k.key));
  await own('DELETE', '/admin/access/' + id); assert.equal((await call(k.key)('GET', '/door')).s, 401); assert.equal((await own('POST', '/admin/access', { id: '__proto__', active: false })).s, 404); assert.equal((await own('GET', '/admin/')).j.now, 'offline');
  await own('POST', '/admin/valve', { open: false }); const v = (await own('GET', '/admin/app/home')).j; assert.ok(v.commands.length >= 3 && v.ready.length); assert.equal((await own('POST', '/admin/do', { app: 'home', key: 'selftest' })).j.text, 'not connected');
  const cb = await own('POST', '/admin/combos', { name: 'Round', steps: [{ app: 'home', key: 'cache' }, { app: 'shop', key: 'health' }] }); assert.equal(cb.j.combos.length, 1); assert.equal((await own('POST', '/admin/combos', { name: 'round', steps: cb.j.combos[0].steps })).s, 409); assert.equal((await own('POST', '/admin/do', { app: 'shop', key: 'selftest' })).j.closed, true); assert.equal((await own('POST', '/admin/do', { app: 'home', key: 'nope' })).s, 404); assert.equal((await own('DELETE', '/admin/combos/1')).j.combos.length, 0);
  console.log('all checks passed');
} finally { p.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
