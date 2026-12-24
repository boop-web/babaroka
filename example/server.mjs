// The smallest complete core: brains, wall, valve, doors. Node 20+, no packages.
//   ADMIN_TOKEN=<long text> node example/server.mjs      -> http://localhost:4900
// It is an example: put these rules behind the project's own sign-in and database.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), PORT = Number(process.env.PORT || 4900), ADMIN = process.env.ADMIN_TOKEN || '';
if (ADMIN.length < 12) { console.error('Set ADMIN_TOKEN (12 characters or more).'); process.exit(1); }
const FILE = process.env.DATA_FILE || path.join(HERE, 'data.json');

// ---------- change these three for your project ----------
const NAME = 'Babaroka';
const APPS = [{ id: 'shop', name: 'Shop', color: '#ff8a3d', url: process.env.SHOP_URL }, { id: 'home', name: 'Home', color: '#39d0c8', url: process.env.HOME_URL }, { id: 'notes', name: 'Notes', color: '#8b7ff0', url: process.env.NOTES_URL }];
const OFFLINE = [   // the offline brain: what is said, what it means, the answer
  { id: 'apps', apps: ['*'], re: /\b(apps?|status|up|down)\b/i, run: () => APPS.map((a) => `${a.name}: ${shut(a.id) || 'connected'}`).join('. ') },
  { id: 'hello', apps: ['*'], re: /\b(hello|hi|hey)\b/i, run: () => `Hello, I am ${NAME}. I answer without any key right now.` }
];
const BRAINS = {   // every one of these speaks the OpenAI chat format
  gemini: { name: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-flash-lite-latest', models: ['gemini-flash-lite-latest', 'gemini-flash-latest'], where: 'aistudio.google.com' },
  nvidia: { name: 'NVIDIA', url: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/nemotron-3.5-lightning-30b-a3b', models: ['nvidia/nemotron-3.5-lightning-30b-a3b'], where: 'build.nvidia.com' },
  openscale: { name: 'OpenScale', url: 'https://api.openscale.so/v1', model: 'deepseek/deepseek-v4.1-flash', models: ['deepseek/deepseek-v4.1-flash'], where: 'openscale.so' },
  opencode: { name: 'OpenCode Go', url: 'https://opencode.ai/inference/go/openai/v1', model: 'deepseek-v4.1-flash', models: ['deepseek-v4.1-flash', 'glm-5.3-flash'], where: 'opencode.ai/console/go', head: () => ({ 'x-opencode-session': crypto.randomUUID() }) }
};
// what the assistant can do in an app, in code: [key, name, icon, method, path, body]. Add your own per app, e.g. ACTS.shop = [...]
const ACTS = { '*': [['health', 'Its health', 'heartbeat', 'GET', '/health'], ['selftest', 'Test itself', 'test-tube', 'POST', '/selftest'], ['cache', 'Clear the cache', 'broom', 'POST', '/cache/clear']] };
const actsOf = (app) => [...ACTS['*'], ...(ACTS[app] || [])].map(([key, name, icon, method, path, body]) => ({ key, name, icon, method, path, body, kind: method === 'GET' ? 'read' : 'act' }));
const CAN = { read: 'let the core read its state', command: 'take commands from the core', knowledge: 'read the lessons', commands: 'read the offline commands', match: 'ask the offline brain what a sentence means', learn: 'propose a lesson (it waits for the owner)', think: "ask a brain (the owner's keys)" };
const START = { read: true, command: true, knowledge: true, commands: true, match: true, learn: true, think: false };

// ---------- what is kept ----------
let S = { valve: { open: true }, layout: {}, mode: 'online', order: Object.keys(BRAINS), on: {}, model: {}, keys: {}, doors: {}, lessons: [], combos: [], next: 1 };
try { S = { ...S, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch { /* the first start */ }
const save = () => { fs.writeFileSync(FILE + '.new', JSON.stringify(S, null, 1), { mode: 0o600 }); fs.renameSync(FILE + '.new', FILE); };
const K = crypto.scryptSync(process.env.CENTER_SECRET || ADMIN, 'core-keys', 32), sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const enc = (s) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', K, iv), d = Buffer.concat([c.update(s, 'utf8'), c.final()]); return [iv, c.getAuthTag(), d].map((b) => b.toString('base64url')).join('.'); };
const dec = (s) => { const [iv, tag, d] = s.split('.').map((x) => Buffer.from(x, 'base64url')), c = crypto.createDecipheriv('aes-256-gcm', K, iv); c.setAuthTag(tag); return Buffer.concat([c.update(d), c.final()]).toString('utf8'); };
const no = (status, error, more) => { throw Object.assign(new Error(error), { status, more }); };

// ---------- the wall ----------
const doorOf = (id) => { const a = APPS.find((x) => 'app:' + x.id === id), d = Object.hasOwn(S.doors, id) ? S.doors[id] : null; return a ? { id, kind: 'app', name: a.name, apps: [a.id], criteria: '', active: true, used: 0, last: null, ...d, can: { ...START, ...(d || {}).can } } : d; };
const doors = () => [...APPS.map((a) => doorOf('app:' + a.id)), ...Object.values(S.doors).filter((d) => d.kind === 'key')];
// the assistant stands behind the valve: a closed valve takes her online brains, a closed door stops her at that app
export function shut(app, method = 'GET') { const d = doorOf('app:' + app); if (!d) return 'no such app'; if (!d.active) return 'its door is closed'; return d.can[method === 'GET' ? 'read' : 'command'] ? null : 'its door does not allow that'; }
// the assistant reaches an app only here
export async function through(app, method, p, body) { const why = shut(app, method); if (why) return { closed: true, error: why }; const a = APPS.find((x) => x.id === app); if (!a.url) return { error: 'not connected' }; const r = await fetch(a.url + p, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(8000) }); return { status: r.status, data: await r.json().catch(() => null) }; }

// ---------- the brains ----------
const last = {}, rest = {}, ready = () => (S.mode === 'offline' || !S.valve.open ? [] : S.order.filter((i) => S.on[i] !== false && S.keys[i]));
async function one(id, messages) {
  const b = BRAINS[id], t0 = Date.now();
  try {
    const r = await fetch(b.url + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + dec(S.keys[id]), ...(b.head ? b.head() : {}) }, body: JSON.stringify({ model: S.model[id] || b.model, messages, max_tokens: 1500 }), signal: AbortSignal.timeout(25_000) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'the key was not accepted' : 'it answered ' + r.status);
    const say = String(j.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim(); if (!say) throw new Error('an empty answer');
    last[id] = { ok: true, ms: Date.now() - t0, error: null }; delete rest[id]; return say;
  } catch (e) { last[id] = { ok: false, ms: Date.now() - t0, error: b.name + ': ' + (e.name === 'TimeoutError' ? 'no answer in time' : e.message) }; rest[id] = Date.now() + 90_000; throw e; }
}
const offline = (app, say) => OFFLINE.find((c) => (c.apps.includes('*') || c.apps.includes(app)) && c.re.test(say));
async function think(app, system, text) {
  const all = ready(), awake = all.filter((i) => !(rest[i] > Date.now()));
  for (const id of awake.length ? awake : all) { try { return { say: await one(id, [{ role: 'system', content: system }, { role: 'user', content: text }]), brain: id }; } catch { /* the next one */ } }
  const c = offline(app, text); return { say: c ? c.run() : 'No brain is reachable, and I do not know that one by heart.', brain: 'offline' };
}

// ---------- commands and combinations (no brain is asked) ----------
const one1 = (app, key) => (APPS.some((a) => a.id === app) && actsOf(app).find((c) => c.key === key)) || no(404, 'No such command.');
function appView(id) {
  const a = APPS.find((x) => x.id === id) || no(404, 'No such app.'), cs = actsOf(id), step = (c) => ({ app: id, key: c.key, name: c.name });
  return { app: id, name: a.name, connected: !!a.url, closed: shut(id, 'GET') || shut(id, 'POST'), commands: cs.map(({ key, name, icon, kind }) => ({ key, name, icon, kind })), combos: S.combos, inside: OFFLINE.filter((c) => c.apps.includes(id)).map((c) => ({ say: c.id, what: 'offline command', more: 0 })),
    ready: cs.filter((c) => c.kind === 'act' && c.key !== 'selftest').map((c) => ({ name: c.name + ', then test', steps: [step(c), step(one1(id, 'selftest'))] })) };
}
async function order(app, key) { const c = one1(app, key), t0 = Date.now(); let r; try { r = await through(app, c.method, c.path, c.body); } catch { r = { error: 'it does not answer' }; } const ok = !r.error && r.status < 400 && !(r.data && r.data.ok === false); return { app, key, name: c.name, ok, ms: Date.now() - t0, ...(r.closed ? { closed: true } : {}), text: r.error || (r.status === 404 || r.status === 501 ? 'The app has not built this yet.' : Object.entries(r.data || {}).filter(([, v]) => typeof v !== 'object').map(([k, v]) => `${k}: ${v}`).join(', ').slice(0, 400) || 'Done.') }; }
function saveCombo(b) { const name = String(b.name || '').trim().slice(0, 60), steps = Array.isArray(b.steps) ? b.steps : []; if (!name || steps.length < 2 || steps.length > 12) no(400, 'A name and 2 to 12 commands, please.'); if (S.combos.some((c) => c.name.toLowerCase() === name.toLowerCase())) no(409, 'That name is taken.'); S.combos.push({ id: S.next++, name, say: String(b.say || '').trim().slice(0, 120), steps: steps.map((s) => ({ app: s.app, key: s.key, name: one1(s.app, s.key).name })) }); }

// ---------- the owner's side ----------
const state = () => ({ valve: S.valve, layout: S.layout, mode: S.mode, now: ready()[0] || 'offline', waiting: S.lessons.filter((l) => !l.active).length, apps: APPS.map(({ id, name, logo, color }) => ({ id, name, logo, color })), can: CAN,
  brains: S.order.map((id) => { const { name, models, where, model } = BRAINS[id]; return { id, name, models, where, on: S.on[id] !== false, model: S.model[id] || model, key: S.keys[id] ? { last4: dec(S.keys[id]).slice(-4), via: 'Deck' } : null, last: last[id] || null }; }),
  access: doors().map(({ hash, ...d }) => ({ ...d, connected: d.kind === 'app' && !!APPS.find((a) => a.id === d.apps[0]).url, up: null })) });
async function test(id) { if (!S.keys[id]) no(400, 'Add a key first.'); try { await one(id, [{ role: 'user', content: 'Say: ok' }]); } catch { /* it is in last */ } return last[id]; }
async function owner(m, p, b) {
  const [, area, id, act] = p.split('/').map(decodeURIComponent), brain = area === 'brains' && id ? (Object.hasOwn(BRAINS, id) ? id : no(404, 'No such brain.')) : null;
  if (m === 'GET' && p === '/') return state();
  if (m === 'GET' && area === 'app') return appView(id);
  if (m === 'POST' && p === '/do') return order(String(b.app), String(b.key));
  if (area === 'combos') { if (m === 'POST') saveCombo(b); else if (m === 'DELETE') S.combos = S.combos.filter((c) => c.id !== Number(id)); else no(404, 'Not here.'); save(); return { combos: S.combos }; }
  if (m === 'POST' && p === '/valve') S.valve = { open: b.open === true };
  else if (m === 'POST' && p === '/layout') S.layout = b.layout ? Object.fromEntries(Object.entries(b.layout).filter(([, v]) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)).slice(0, 200)) : {};
  else if (m === 'POST' && p === '/brains') { if (b.mode) S.mode = b.mode === 'offline' ? 'offline' : 'online'; if (Array.isArray(b.order)) S.order = [...new Set([...b.order.filter((x) => Object.hasOwn(BRAINS, x)), ...S.order])]; for (const f of ['on', 'model']) for (const [k, v] of Object.entries(b[f] || {})) if (Object.hasOwn(BRAINS, k)) S[f][k] = f === 'on' ? v === true : String(v).slice(0, 100); }
  else if (brain && act === 'key' && m === 'POST') { if (!/^[\x21-\x7e]{12,400}$/.test(String(b.key || '').trim())) no(400, 'That does not look like a key.'); const had = S.keys[brain]; S.keys[brain] = enc(b.key.trim()); let t = await test(brain);
    if (had && !(t && t.ok)) { S.keys[brain] = had; delete last[brain]; t = { ...t, error: ((t && t.error) || 'No answer') + '. The key you had stays.' }; }   // only a key that answered replaces one that is there
    save(); return { test: t, ...state() }; }
  else if (brain && act === 'key' && m === 'DELETE') { delete S.keys[brain]; delete last[brain]; }
  else if (brain && act === 'test' && m === 'POST') return { test: await test(brain), ...state() };
  else if (m === 'POST' && p === '/access') {
    const cur = b.id ? doorOf(b.id) || no(404, 'No such door.') : null, d = cur || { id: 'key:' + crypto.randomBytes(6).toString('hex'), kind: 'key', name: '', apps: [], criteria: '', active: true, used: 0, last: null, can: { ...START, learn: false } }; let key;
    if (d.kind === 'key') { if (b.name !== undefined) d.name = String(b.name).trim().slice(0, 60); if (Array.isArray(b.apps)) d.apps = b.apps.filter((x) => APPS.some((a) => a.id === x)); if (!d.name || !d.apps.length) no(400, 'A name and at least one app, please.'); }
    if (b.can) d.can = Object.fromEntries(Object.keys(CAN).map((k) => [k, k in b.can ? b.can[k] === true : d.can[k]])); if (b.criteria !== undefined) d.criteria = String(b.criteria).slice(0, 2000); if (b.active !== undefined) d.active = b.active === true;
    if (!cur) { key = 'bbk_' + crypto.randomBytes(32).toString('base64url'); d.hash = sha(key); d.last4 = key.slice(-4); } S.doors[d.id] = d; save(); return { ...(key ? { key } : {}), ...state() };
  } else if (m === 'POST' && area === 'token' && APPS.some((a) => a.id === id)) { const d = doorOf('app:' + id), token = 'app_' + crypto.randomBytes(32).toString('base64url'); S.doors[d.id] = { ...d, hash: sha(token) }; save(); return { token }; }   // an app's own token, shown once
  else if (m === 'DELETE' && area === 'access' && S.doors[id]?.kind === 'key') delete S.doors[id];
  else if (m === 'GET' && p === '/lessons') return { lessons: S.lessons };
  else if (m === 'POST' && area === 'lessons' && S.lessons[id]) S.lessons[id].active = b.active === true;
  else no(404, 'Not here.');
  save(); return state();
}

// ---------- the doors ----------
const hits = new Map(), over = (k, max, ms) => { const t = Date.now(), h = hits.get(k); if (hits.size > 5000) for (const [i, x] of hits) if (x.until < t) hits.delete(i); if (!h || h.until < t) { hits.set(k, { n: 1, until: t + ms }); return false; } return ++h.n > max; };
async function outside(m, u, b, token, ip) {
  if ((hits.get('ip:' + ip)?.until > Date.now()) && hits.get('ip:' + ip).n > 30) no(429, 'Too many tries.');
  const h = token && sha(token), d = h && doors().find((x) => x.hash === h); if (!d) { over('ip:' + ip, 30, 600_000); no(401, 'Unknown or missing key.'); }
  if (!S.valve.open || !d.active) no(423, S.valve.open ? 'This door is closed.' : 'The valve is closed.', { offline: true });
  if (over(d.id, 300, 600_000)) no(429, 'Too many requests.'); S.doors[d.id] = { ...d, used: d.used + 1, last: Date.now() }; save();
  const what = u.pathname.slice(6), app = String(u.searchParams.get('app') || b.app || d.apps[0]), text = String(b.text || b.say || '').trim().slice(0, 4000);
  if (!what && m === 'GET') return { name: NAME, you: d.name, apps: d.apps, criteria: d.criteria || null, may: d.can };
  if (!Object.hasOwn(CAN, what)) no(404, 'Not here.'); if (!d.can[what]) no(403, 'This door may not ' + CAN[what] + '.'); if (!d.apps.includes(app)) no(403, 'This door is for: ' + d.apps.join(', '));
  const lessons = S.lessons.filter((l) => l.active && [app, 'general'].includes(l.area)).map((l) => l.text);
  if (m === 'GET' && what === 'knowledge') return { app, criteria: d.criteria || null, lessons };
  if (m === 'GET' && what === 'commands') return { app, commands: OFFLINE.filter((c) => c.apps.includes('*') || c.apps.includes(app)).map((c) => ({ id: c.id, pattern: c.re.source })) };
  if (m !== 'POST' || !text) no(400, 'POST with a text, please.');
  if (what === 'match') { const c = offline(app, text); return { app, matched: !!c, command: c ? c.id : null }; }
  if (what === 'learn') { if (S.lessons.filter((l) => !l.active && l.by === d.id).length >= 30) no(429, '30 lessons already wait.'); S.lessons.push({ area: app, text: text.slice(0, 600), by: d.id, active: false }); save(); return { ok: true, waits: true }; }
  if (what === 'think') { if (over('think:' + d.id, 60, 3600_000)) no(429, '60 questions an hour.'); return { app, ...(await think(app, `You are ${NAME}. Answer briefly, in the language of the question.\n${d.criteria ? 'Criteria:\n' + d.criteria + '\n' : ''}What we know:\n${lessons.map((l) => '- ' + l).join('\n')}`, text)) }; }
  no(404, 'Not here.');
}

const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), send = (c, j) => { res.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(j)); };
  try {
    if (req.method === 'GET' && ['/', '/blueprint.js'].includes(u.pathname)) { res.writeHead(200, { 'Content-Type': u.pathname === '/' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8' }); return res.end(fs.readFileSync(path.join(HERE, 'public', u.pathname === '/' ? 'index.html' : 'blueprint.js'))); }
    let raw = ''; for await (const c of req) { raw += c; if (raw.length > 64_000) no(413, 'Too long.'); } let b; try { b = raw ? JSON.parse(raw) : {}; } catch { no(400, 'Not JSON.'); } if (!b || typeof b !== 'object') no(400, 'Not JSON.');
    const token = (/^Bearer\s+(\S{8,300})$/i.exec(req.headers.authorization || '') || [])[1] || '';
    if (u.pathname.startsWith('/admin')) { if (!token || !same(token, ADMIN)) no(401, 'Only the owner.'); return send(200, await owner(req.method, u.pathname.slice(6) || '/', b)); }
    if (u.pathname === '/door' || u.pathname.startsWith('/door/')) return send(200, await outside(req.method, u, b, token, req.socket.remoteAddress));
    no(404, 'Not here.');
  } catch (e) { if (!e.status) console.error(e); send(e.status || 500, { error: e.status ? e.message : 'Something went wrong.', ...e.more }); }
}).listen(PORT, process.env.HOST || '127.0.0.1', () => console.log(`${NAME} on http://localhost:${PORT}`));
