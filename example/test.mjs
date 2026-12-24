// node example/test.mjs - proves "Done when" of SKILL.md and the security rules of the example.
// Everything is local: the real server, real small apps (app.mjs) and fake brains. Free ports, a temporary folder, no key needed.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { startApp } from './app.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SERVER = path.join(HERE, 'server.mjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'core test ')), FILE = path.join(dir, 'data.json');   // a space in the path, on purpose
const word = (name) => name + '-' + crypto.randomBytes(18).toString('base64url');
const ADMIN = word('admin'), CENTER = word('center'), SHOP = word('shopsecret'), HOME = word('homesecret'), KEY_A = word('braina'), KEY_B = word('brainb');
const secrets = { ADMIN, CENTER, SHOP, HOME, KEY_A, KEY_B };   // none of these may ever come out
const running = new Set(), closing = []; let output = '', answers = '', core = '', done = 0;

// ---------- helpers ----------
const OURS = /^(ADMIN_TOKEN|CENTER_SECRET|PORT|HOST|DATA_FILE|ASSISTANT_NAME|TRUST_PROXY|PUBLIC_ORIGIN|CONFIRM_SECONDS|BRAIN_.*|(SHOP|HOME|NOTES)_(URL|SECRET))$/i;
const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !OURS.test(k)));
function run(env) {   // starts the server; ends with its address, or with its exit code and what it said
  const p = spawn(process.execPath, [SERVER], { env: { ...clean, PORT: '0', DATA_FILE: FILE, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }); running.add(p); let said = '';
  return new Promise((resolve, reject) => {
    const late = setTimeout(() => reject(new Error('The server did not start in 10 seconds. It said: ' + said)), 10_000);
    const hear = (c) => { said += c; output += c; const at = /on (http:\/\/localhost:\d+)/.exec(said); if (at) { clearTimeout(late); resolve({ p, url: at[1].replace('localhost', '127.0.0.1'), said: () => said }); } };
    p.stdout.on('data', hear); p.stderr.on('data', hear); p.on('error', reject);
    p.on('close', (code) => { running.delete(p); clearTimeout(late); resolve({ code, said: () => said }); });
  });
}
const end = (p) => new Promise((r) => { if (p.exitCode !== null || p.signalCode) return r(); p.once('close', r); p.kill(); });
async function send(token, method, route, body, headers = {}) {
  const r = await fetch(core + route, { method, headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  const text = await r.text(); answers += text + '\n'; let j = null; try { j = JSON.parse(text); } catch { /* a page */ } return { s: r.status, j, text, h: r.headers };
}
const own = (method, route, body, headers) => send(ADMIN, method, '/admin' + route, body, headers);
const raw = (line) => new Promise((resolve, reject) => {   // a request that fetch would refuse to send
  const s = net.connect(new URL(core).port, '127.0.0.1', () => s.write(`${line} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`)); let got = '';
  s.setTimeout(5000, () => s.destroy(new Error('no answer to ' + line))); s.on('data', (c) => (got += c)); s.on('error', reject); s.on('close', () => resolve(Number((/^HTTP\/1\.1 (\d+)/.exec(got) || [])[1])));
});
async function brain() {   // a fake provider: says what `mode` tells it, and writes down who asked with which key
  const b = { mode: 'ok', asked: [], say: 'fine' };
  const s = http.createServer(async (req, res) => {
    const parts = []; for await (const c of req) parts.push(c); const key = (req.headers.authorization || '').slice(7); b.asked.push({ key, body: JSON.parse(Buffer.concat(parts).toString()) }); if (b.mode === 'hang') return;
    const [status, j] = b.mode === 'ok' ? [200, { choices: [{ message: { content: b.say } }] }] : [b.mode, { error: { message: 'wrong key: ' + key } }];   // a provider that talks too much
    res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(j));
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); b.url = 'http://127.0.0.1:' + s.address().port + '/v1'; closing.push(() => { s.closeAllConnections(); s.close(); }); return b;
}
const check = async (name, f) => { try { await f(); } catch (e) { console.error('FAILED  ' + name); throw e; } done++; console.log('ok  ' + name); };

// ---------- the checks ----------
async function all() {
  await check('a bad setting stops the start with a clear sentence', async () => {
    for (const [env, say] of [[{}, /ADMIN_TOKEN is missing.*16 to 300 characters.*no spaces/], [{ ADMIN_TOKEN: 'short' }, /ADMIN_TOKEN is not usable/], [{ ADMIN_TOKEN: 'a long text with spaces in it' }, /ADMIN_TOKEN is not usable/], [{ ADMIN_TOKEN: ADMIN, SHOP_URL: 'http://127.0.0.1:1' }, /SHOP_SECRET is missing/], [{ ADMIN_TOKEN: ADMIN, BRAIN_GEMINI_URL: 'http://example.com' }, /BRAIN_GEMINI_URL must be/]]) {
      const r = await run(env); assert.equal(r.code, 1); assert.match(r.said(), say);
    }
    assert.equal(fs.existsSync(FILE), false);
  });

  const a = await brain(), b = await brain(), shopApp = await startApp({ name: 'Shop', secret: SHOP }), homeApp = await startApp({ name: 'Home', secret: HOME }); closing.push(shopApp.close, homeApp.close);
  const ENV = { ADMIN_TOKEN: ADMIN, CENTER_SECRET: CENTER, ASSISTANT_NAME: 'Tester', SHOP_URL: shopApp.url, SHOP_SECRET: SHOP, HOME_URL: homeApp.url, HOME_SECRET: HOME, BRAIN_GEMINI_URL: a.url, BRAIN_NVIDIA_URL: b.url };
  let s = await run(ENV); core = s.url; const again = async (env) => { await end(s.p); s = await run({ ...ENV, ...env }); core = s.url; };

  await check('only the owner gets in, the name can be changed', async () => {
    assert.equal((await send('', 'GET', '/admin/')).s, 401); assert.equal((await send('wrong-token-123456', 'GET', '/admin/')).s, 401);
    const r = await own('GET', '/'); assert.equal(r.s, 200); assert.equal(r.j.name, 'Tester'); assert.equal(r.j.now, 'offline');
  });
  await check('malformed requests get 400 and the server lives on', async () => {
    for (const line of ['GET //', 'GET ///x', 'GET /\\', 'GET http://[', 'GET *', 'POST //']) assert.equal(await raw(line), 400, line);
    assert.equal((await own('GET', '/app/%E0%A4%A')).s, 400);
    for (const body of ['{', '[]', 'null', '"x"', '7']) assert.equal((await own('POST', '/valve', body)).s, 400, body);
    assert.equal((await own('POST', '/valve', { x: 'x'.repeat(70_000) })).s, 413);
    const odd = [null, 7, 'x', [], [null], {}, { __proto__: null, shop: null }, '__proto__'];   // the wrong kind of value everywhere: never a 500
    for (const v of odd) for (const [route, fields] of [['/do', ['app', 'key', 'confirm']], ['/combos', ['name', 'steps']], ['/brains', ['mode', 'order', 'on', 'model']], ['/brains/gemini/key', ['key']], ['/access', ['id', 'name', 'apps', 'can', 'criteria']], ['/layout', ['layout']], ['/ask', ['text']]])
      for (const f of fields) { const r = await own('POST', route, { [f]: v }); assert.ok(r.s < 500, `${route} ${f} ${JSON.stringify(v)}: ${r.s}`); }
    for (const route of ['/app/__proto__', '/brains/__proto__/test', '/token/constructor', '/lessons/__proto__', '/combos/x/y']) assert.equal((await own(route.startsWith('/app') ? 'GET' : 'POST', route, route.startsWith('/app') ? undefined : { active: true })).s, 404, route);
    assert.equal([].active, undefined); assert.equal((await fetch(core + '/')).status, 200);
    await end(s.p); fs.rmSync(FILE, { force: true }); s = await run(ENV); core = s.url;   // a fresh start for the rest
  });
  await check('the page: strict policy, nothing from outside, no inline code or style', async () => {
    const page = await send('', 'GET', '/'), policy = page.h.get('content-security-policy'); assert.match(policy, /default-src 'none'.*frame-ancestors 'none'/); assert.doesNotMatch(policy, /unsafe|https?:|\*/); assert.equal(page.h.get('x-content-type-options'), 'nosniff');
    for (const f of ['/', '/page.css', '/page.js', '/blueprint.js']) { const t = (await send('', 'GET', f)).text; assert.doesNotMatch(t.replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\/|\sstyle=|<style|\son\w+="/, f); }
    assert.equal((await send('', 'GET', '/server.mjs')).s, 404); assert.equal((await send('', 'GET', '/..%2fserver.mjs')).s, 404);
  });
  await check('another site cannot use the owner page', async () => {
    for (const h of [{ Origin: 'https://evil.example' }, { Origin: 'null' }, { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' }]) assert.equal((await own('POST', '/valve', { open: false }, h)).s, 403, JSON.stringify(h));
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'text/plain; application/json']) assert.equal((await own('POST', '/valve', { open: false }, { 'Content-Type': type })).s, 415, type);
    assert.equal((await own('GET', '/')).j.valve.open, true); assert.equal((await own('POST', '/valve', { open: true }, { Origin: core, 'Sec-Fetch-Site': 'same-origin' })).s, 200);
  });

  const token = async (app) => { const r = await own('POST', '/token/' + app, {}); secrets['token of ' + app] = r.j.token; answers = answers.replaceAll(r.j.token, ''); return r.j.token; };   // shown once, here
  const shop = await token('shop'), home = await token('home');
  await check('an app\'s token opens its own door and no other', async () => {
    assert.match(shop, /^door_/); assert.deepEqual((await send(shop, 'GET', '/door')).j.apps, ['shop']); assert.equal((await send(shop, 'GET', '/door/knowledge?app=home')).s, 403); assert.equal((await send(shop, 'GET', '/admin/')).s, 401);
    assert.equal((await send(shop, 'POST', '/door/think', { text: 'hello' })).s, 403);   // off until the owner allows it
  });
  await check('with no AI key the assistant answers the common questions, and an app hears only about itself', async () => {
    const r = await own('POST', '/ask', { text: 'What is the status?' }); assert.equal(r.j.brain, 'offline'); assert.match(r.j.say, /Shop: connected\. Home: connected\. Notes: not connected/);
    await own('POST', '/access', { id: 'app:shop', can: { think: true } }); const t = await send(shop, 'POST', '/door/think', { text: 'status' }); assert.equal(t.j.brain, 'offline'); assert.equal(t.j.say, 'Shop: connected');
  });
  await check('a lesson waits for the owner, who approves or rejects it', async () => {
    for (const text of ['First', 'Second', 'Größe 😀']) assert.equal((await send(shop, 'POST', '/door/learn', { text })).j.waits, true);
    assert.deepEqual((await send(shop, 'GET', '/door/knowledge')).j.lessons, []); const l = (await own('GET', '/lessons')).j.lessons; assert.equal(l.length, 3); assert.equal(l[2].text, 'Größe 😀'); assert.equal(l[0].byName, 'Shop');
    assert.equal((await own('DELETE', '/lessons/' + l[0].id)).j.waiting, 2); assert.equal((await own('POST', '/lessons/' + l[1].id, { active: true })).j.waiting, 1); assert.equal((await own('POST', '/lessons/' + l[0].id, { active: true })).s, 404);
    assert.deepEqual((await send(shop, 'GET', '/door/knowledge')).j.lessons, ['Second']); assert.deepEqual((await send(home, 'GET', '/door/knowledge')).j.lessons, []);
  });
  await check('a letter that is cut in two on its way arrives whole', async () => {
    const bytes = Buffer.from(JSON.stringify({ text: 'Zürich' })), at = bytes.indexOf(0xc3) + 1;
    const status = await new Promise((resolve, reject) => { const q = http.request(core + '/door/learn', { method: 'POST', headers: { Authorization: 'Bearer ' + home, 'Content-Type': 'application/json' } }, (r) => { r.resume(); resolve(r.statusCode); }); q.on('error', reject); q.write(bytes.subarray(0, at)); setTimeout(() => q.end(bytes.subarray(at)), 60); });
    assert.equal(status, 200); assert.equal((await own('GET', '/lessons')).j.lessons.at(-1).text, 'Zürich');
  });

  await check('the core shows each app its own secret, and an app takes orders from nobody else', async () => {
    const r = await own('POST', '/do', { app: 'shop', key: 'health' }); assert.equal(r.j.ok, true); assert.match(r.j.text, /app: Shop.*cached: 2/);
    assert.equal((await fetch(shopApp.url + '/cache/clear', { method: 'POST' })).status, 401); assert.equal((await fetch(shopApp.url + '/health', { headers: { Authorization: 'Bearer ' + HOME } })).status, 401);
    const echo = http.createServer((q, w) => { w.writeHead(200, { 'Content-Type': 'application/json' }); w.end(JSON.stringify({ ok: true, header: q.headers.authorization })); }); await new Promise((f) => echo.listen(0, '127.0.0.1', f)); closing.push(() => echo.close());
    await again({ HOME_URL: 'http://127.0.0.1:' + echo.address().port }); assert.match((await own('POST', '/do', { app: 'home', key: 'health' })).j.text, /Bearer \(hidden\)/); await again();   // an app that repeats its secret
  });
  await check('a risky command needs a yes for exactly that command, once', async () => {
    const cached = async () => Number(/cached: (\d+)/.exec((await own('POST', '/do', { app: 'shop', key: 'health' })).j.text)[1]), order = (b) => own('POST', '/do', { app: 'shop', key: 'cache', ...b });
    assert.equal((await own('GET', '/app/shop')).j.commands.find((c) => c.key === 'cache').ask, true);
    const r = await order(); assert.equal(r.s, 409); assert.equal(typeof r.j.confirm, 'string'); assert.equal((await order({ confirm: 'made-up' })).s, 409); assert.equal(await cached(), 2);
    assert.equal((await own('POST', '/do', { app: 'home', key: 'cache', confirm: r.j.confirm })).s, 409); assert.equal((await order({ confirm: r.j.confirm })).s, 409); assert.equal(await cached(), 2);   // for another app: refused, and used up
    const yes = (await order()).j.confirm, d = await order({ confirm: yes }); assert.equal(d.s, 200); assert.equal(d.j.ok, true); assert.equal(await cached(), 0); assert.equal((await order({ confirm: yes })).s, 409);
  });

  await check('the first brain that answers wins, the next one answers when it fails', async () => {
    for (const [id, key] of [['gemini', KEY_A], ['nvidia', KEY_B]]) { const r = await own('POST', `/brains/${id}/key`, { key }); assert.equal(r.j.test.ok, true); assert.equal(r.j.brains.find((x) => x.id === id).key.last4, key.slice(-4)); }
    a.say = 'from A'; b.say = 'from B'; a.asked = []; b.asked = []; const one = await own('POST', '/ask', { text: 'a hard question' }); assert.deepEqual([one.j.say, one.j.brain], ['from A', 'gemini']); assert.equal(a.asked[0].key, KEY_A); assert.equal(b.asked.length, 0);
    a.mode = 500; const two = await own('POST', '/ask', { text: 'the same question' }); assert.deepEqual([two.j.say, two.j.brain], ['from B', 'nvidia']); assert.equal(a.asked.length, 2); assert.equal(b.asked[0].body.messages[1].content, 'the same question');
    const t = await send(shop, 'POST', '/door/think', { text: 'and from an app' }); assert.deepEqual([t.j.say, t.j.brain], ['from B', 'nvidia']); b.mode = 401; assert.equal((await own('POST', '/ask', { text: 'hello' })).j.brain, 'offline');
    const bad = await own('POST', '/brains/nvidia/test', {}); assert.equal(bad.j.test.error, 'NVIDIA: the key was not accepted');
    const other = word('other'); secrets.other = other; const kept = await own('POST', '/brains/nvidia/key', { key: other }); assert.equal(kept.j.test.ok, false); assert.equal(kept.j.brains.find((x) => x.id === 'nvidia').key.last4, KEY_B.slice(-4));   // a key that did not answer replaces nothing
    a.mode = b.mode = 'ok'; assert.equal((await own('POST', '/brains/gemini/test', {})).j.test.ok, true); assert.equal((await own('POST', '/brains/nvidia/test', {})).j.test.ok, true);
  });
  await check('with the valve closed no brain is asked, the assistant answers offline, commands and combinations still run', async () => {
    const steps = [{ app: 'home', key: 'cache' }, { app: 'shop', key: 'health' }]; assert.equal((await own('POST', '/combos', { name: 'Evening round', say: 'good night', steps })).j.combos.length, 1); assert.equal((await own('POST', '/combos', { name: 'evening ROUND', steps })).s, 409);
    a.mode = 'hang'; a.asked = []; b.asked = []; const slow = own('POST', '/ask', { text: 'hello, a slow one' }); while (!a.asked.length) await new Promise((r) => setTimeout(r, 10));
    const t0 = Date.now(); await own('POST', '/valve', { open: false }); assert.equal((await slow).j.brain, 'offline'); assert.ok(Date.now() - t0 < 3000); a.mode = 'ok';   // what is under way ends too
    a.asked = []; b.asked = []; const r = await own('POST', '/ask', { text: 'hello' }); assert.equal(r.j.brain, 'offline'); assert.match(r.j.say, /I am Tester/);
    assert.equal((await own('POST', '/brains/gemini/test', {})).s, 423); assert.equal((await own('POST', '/brains/gemini/key', { key: word('x') })).s, 423); assert.equal((await own('POST', '/brains/openscale/key', { key: KEY_A })).j.test.untested, true);
    const shut = await send(home, 'GET', '/door'); assert.equal(shut.s, 423); assert.equal(shut.j.offline, true);
    const c = (await own('POST', '/ask', { text: 'Good night!' })).j.combo; assert.equal(c.name, 'Evening round'); assert.deepEqual(c.steps.map((x) => x.ask), [true, false]);
    for (const x of c.steps) { let d = await own('POST', '/do', { app: x.app, key: x.key }); if (d.s === 409) d = await own('POST', '/do', { app: x.app, key: x.key, confirm: d.j.confirm }); assert.equal(d.j.ok, true, x.key); }
    assert.equal(a.asked.length + b.asked.length, 0); await own('POST', '/valve', { open: true });
    await own('POST', '/brains', { mode: 'offline' }); assert.equal((await own('POST', '/brains/gemini/test', {})).s, 423); assert.equal((await own('POST', '/ask', { text: 'hello' })).j.brain, 'offline'); assert.equal(a.asked.length + b.asked.length, 0); await own('POST', '/brains', { mode: 'online' });
  });
  await check('with one door closed that app works offline and the others notice nothing', async () => {
    const person = await startApp({ name: 'Shop', secret: SHOP, core, token: shop }); closing.push(person.close); const ask = async () => (await fetch(person.url + '/say?text=Your%20hours')).json();
    a.say = 'from the core'; assert.deepEqual(await ask(), { say: 'from the core', from: 'core' });
    await own('POST', '/access', { id: 'app:shop', active: false }); const r = await send(shop, 'GET', '/door'); assert.equal(r.s, 423); assert.equal(r.j.offline, true);
    assert.deepEqual(await ask(), { say: 'Open from 9 to 18.', from: 'app' }); const d = await own('POST', '/do', { app: 'shop', key: 'health' }); assert.equal(d.j.closed, true); assert.equal((await own('POST', '/do', { app: 'shop', key: 'cache' })).j.closed, true);
    assert.equal((await send(home, 'GET', '/door')).s, 200); assert.equal((await own('POST', '/do', { app: 'home', key: 'selftest' })).j.ok, true); await own('POST', '/access', { id: 'app:shop', active: true });
  });
  await check('a service gets a key once, and loses its door at once', async () => {
    const r = await own('POST', '/access', { name: 'Tool', apps: ['home'] }), key = r.j.key, id = r.j.access.at(-1).id; secrets.service = key; answers = answers.replaceAll(key, ''); assert.match(key, /^door_/);
    assert.equal((await send(key, 'GET', '/door')).s, 200); assert.equal((await own('POST', '/access', { id, name: '' })).s, 400); assert.equal((await own('GET', '/')).j.access.at(-1).name, 'Tool');
    assert.equal((await own('DELETE', '/access/' + id)).s, 200); assert.equal((await send(key, 'GET', '/door')).s, 401);
  });

  await check('a flood of wrong tokens never locks a right one out', async () => {
    const flood = await Promise.all(Array.from({ length: 200 }, (_, i) => send('wrong-token-' + i, 'GET', '/door').then((r) => r.s))); assert.ok(flood.includes(401) && flood.filter((x) => x === 429).length >= 150);
    for (const t of [shop, home]) assert.equal((await send(t, 'GET', '/door')).s, 200); assert.equal((await own('GET', '/')).s, 200);
  });
  await check('guessing the admin token is slowed down per address, and an address cannot be made up', async () => {
    const guess = (i, h) => send('guess-of-the-token-' + i, 'GET', '/admin/', undefined, h).then((r) => r.s); await again();
    for (let i = 0; i < 10; i++) assert.equal(await guess(i, { 'X-Forwarded-For': '10.0.0.' + i }), 401); assert.equal(await guess(11, { 'X-Forwarded-For': '10.0.0.99' }), 429); assert.equal((await own('GET', '/')).s, 429); assert.match(s.said(), /Set TRUST_PROXY/);
    await again({ TRUST_PROXY: '1' }); for (let i = 0; i < 12; i++) await guess(i, { 'X-Forwarded-For': `1.1.1.${i}, 10.0.0.1` }); assert.equal(await guess(13, { 'X-Forwarded-For': '10.0.0.1' }), 429); assert.equal((await own('GET', '/', undefined, { 'X-Forwarded-For': '10.0.0.2' })).s, 200);
  });
  await check('a yes ends after its time', async () => {
    await again({ CONFIRM_SECONDS: '1' }); const id = (await own('POST', '/do', { app: 'shop', key: 'cache' })).j.confirm; await new Promise((r) => setTimeout(r, 1200)); assert.equal((await own('POST', '/do', { app: 'shop', key: 'cache', confirm: id })).s, 409);
  });
  await check('everything is still there after a restart, and the file holds no key', async () => {
    const r = (await own('GET', '/')).j; assert.equal(r.brains.find((x) => x.id === 'gemini').key.last4, KEY_A.slice(-4)); assert.equal((await send(shop, 'GET', '/door')).s, 200);
    const kept = fs.readFileSync(FILE, 'utf8'); for (const [name, v] of Object.entries(secrets)) assert.ok(!kept.includes(v), name + ' is readable in the data file');
  });
  await check('after a new CENTER_SECRET the keys are asked for again, nothing breaks', async () => {
    const fresh = word('newcenter'); secrets.fresh = fresh; await again({ CENTER_SECRET: fresh }); const r = await own('GET', '/'), g = r.j.brains.find((x) => x.id === 'gemini'); assert.equal(r.s, 200); assert.equal(g.key.again, true); assert.equal(g.key.last4, null); assert.equal(r.j.now, 'offline');
    assert.equal((await own('POST', '/ask', { text: 'hello' })).j.brain, 'offline'); assert.equal((await own('POST', '/brains/gemini/test', {})).s, 400); assert.equal((await own('POST', '/brains/gemini/key', { key: KEY_A })).j.now, 'gemini');
  });
  await check('a damaged data file is kept aside and every door starts closed, also after the next restart', async () => {
    for (const broken of ['{"valve":{"open":true},"doors":{"app:sh', '', '[]', '{}', '{"valve":{"open":true},"doors":[]}']) {
      await end(s.p); const before = fs.readdirSync(dir).length; fs.writeFileSync(FILE, broken); s = await run(ENV); core = s.url; assert.match(s.said(), /data file was damaged.*Every door is CLOSED/);
      const aside = fs.readdirSync(dir).filter((f) => f.startsWith('data.json.damaged-')); assert.equal(fs.readdirSync(dir).length, before + 1); assert.ok(aside.some((f) => fs.readFileSync(path.join(dir, f), 'utf8') === broken));
      const closed = async () => { const r = (await own('GET', '/')).j; assert.ok(r.access.length === 3 && r.access.every((d) => !d.active)); assert.match(r.notice, /damaged/); assert.equal((await send(shop, 'GET', '/door')).s, 401); };
      await closed(); if (broken === '') { await again(); await closed(); }
    }
    assert.equal((await own('POST', '/notice', {})).j.notice, null);
  });
  await check('no key, token or secret in any answer or in what the server printed', async () => {
    assert.ok(answers.length > 10_000 && output.length > 100); for (const [name, v] of Object.entries(secrets)) { assert.ok(!answers.includes(v), name + ' came out in an answer'); assert.ok(!output.includes(v), name + ' was printed'); }
    assert.doesNotMatch(output, /\n\s+at /, 'the server printed an unexpected error');
  });
}

// ---------- run, and leave nothing behind ----------
async function tidy() { await Promise.all([...running].map(end)); for (const f of closing) f(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
const t0 = Date.now(), late = setTimeout(async () => { console.error('The test took longer than 90 seconds.'); await tidy(); process.exit(1); }, 90_000);
try { await all(); console.log(`all ${done} checks passed in ${((Date.now() - t0) / 1000).toFixed(1)} s`); }
catch (e) { console.error(e.stack || e); console.error('--- the server said ---\n' + output.slice(-2000)); process.exitCode = 1; }
finally { clearTimeout(late); await tidy(); }
