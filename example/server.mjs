// The smallest complete core: brains, wall, valve, doors. Node 20+, no packages.
// README.md says how to start it and lists every variable. test.mjs proves the rules below.
// It is an example: put these rules behind the project's own sign-in and database.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), env = process.env;
const stop = (sentence) => { fs.writeSync(2, sentence + '\n'); process.exit(1); };
const random = (bytes) => crypto.randomBytes(bytes).toString('base64url');

// ---------- change these for your project ----------
const NAME = (env.ASSISTANT_NAME || 'Babaroka').trim().slice(0, 40);
const APPS = [   // the address and the secret of an app come from SHOP_URL and SHOP_SECRET, and so on
  { id: 'shop', name: 'Shop', color: '#ff8a3d' },
  { id: 'home', name: 'Home', color: '#39d0c8' },
  { id: 'notes', name: 'Notes', color: '#8b7ff0' }
];
const BRAINS = {   // every one of these speaks the OpenAI chat format
  gemini: { name: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', where: 'aistudio.google.com', models: ['gemini-flash-lite-latest', 'gemini-flash-latest'] },
  nvidia: { name: 'NVIDIA', url: 'https://integrate.api.nvidia.com/v1', where: 'build.nvidia.com', models: ['nvidia/nemotron-3.5-lightning-30b-a3b'] },
  openscale: { name: 'OpenScale', url: 'https://api.openscale.so/v1', where: 'openscale.so', models: ['deepseek/deepseek-v4.1-flash'] }
};
// The offline brain: what is said, and the answer. `apps` are the apps the one who asks may hear about, never more.
const OFFLINE = [
  { id: 'status', apps: ['*'], re: /\b(apps?|status|up|down)\b/i, run: (apps) => APPS.filter((a) => apps.includes(a.id)).map((a) => `${a.name}: ${shut(a.id) || (a.url ? 'connected' : 'not connected')}`).join('. ') },
  { id: 'hello', apps: ['*'], re: /\b(hello|hi|hey)\b/i, run: () => `Hello, I am ${NAME}. I answer without any key right now.` }
];
// What the assistant can do in an app, in code. Add your own per app: ACTS.shop = [...]
// `safe: true` runs at once. Everything else is risky: the server refuses it until the owner has said yes to it.
const ACTS = {
  '*': [
    { key: 'health', name: 'Its health', icon: 'pulse', method: 'GET', path: '/health', safe: true },
    { key: 'selftest', name: 'Test itself', icon: 'flask', method: 'POST', path: '/selftest', safe: true },
    { key: 'cache', name: 'Clear the cache', icon: 'broom', method: 'POST', path: '/cache/clear' }
  ]
};
const CAN = {   // what a door may allow
  read: 'let the core read its state', command: 'take commands from the core', knowledge: 'read the lessons', commands: 'read the offline commands',
  match: 'ask the offline brain what a sentence means', learn: 'propose a lesson (it waits for the owner)', think: "ask a brain (the owner's keys)"
};
const START = { read: true, command: true, knowledge: true, commands: true, match: true, learn: true, think: false };
const LIMIT = { window: 600_000, wrongAdmin: 10, wrongDoor: 20, door: 600, thinkHour: 40, waiting: 20, body: 64_000 };

// ---------- the settings, checked before anything starts ----------
const SECRET = /^[\x21-\x7e]{16,300}$/, RULE = 'It needs 16 to 300 characters (letters, digits, signs) and no spaces.';
const HOW = `Make one with: node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`;
const secret = (name) => (SECRET.test(env[name] || '') ? env[name] : stop(`${name} is ${env[name] ? 'not usable' : 'missing'}. ${RULE} ${HOW}`));
const number = (name, or, min, max) => (!env[name] ? or : /^\d{1,6}$/.test(env[name]) && +env[name] >= min && +env[name] <= max ? +env[name] : stop(`${name} must be a number from ${min} to ${max}.`));
const address = (name, value, open) => {
  let u; try { u = new URL(value); } catch { u = {}; }
  if (u.protocol === 'https:' || (u.protocol === 'http:' && (open || ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)))) if (!u.username) return value.replace(/\/+$/, '');
  return stop(`${name} must be a web address that starts with https://${open ? ' or http://' : ' (http:// only for this machine)'}, without a name or password in it.`);
};
const ADMIN = secret('ADMIN_TOKEN'), PORT = number('PORT', 4900, 0, 65_535), HOST = env.HOST || '127.0.0.1';
const PROXIES = number('TRUST_PROXY', 0, 0, 9), CONFIRM = number('CONFIRM_SECONDS', 60, 1, 600), FILE = env.DATA_FILE || path.join(HERE, 'data.json');
const ORIGIN = env.PUBLIC_ORIGIN ? new URL(address('PUBLIC_ORIGIN', env.PUBLIC_ORIGIN, true)).origin : '';
const big = (id) => id.toUpperCase().replace(/[^A-Z0-9]/g, '_');
for (const a of APPS) if (env[big(a.id) + '_URL']) { a.url = address(big(a.id) + '_URL', env[big(a.id) + '_URL'], true); a.secret = secret(big(a.id) + '_SECRET'); }
for (const [id, b] of Object.entries(BRAINS)) { const name = `BRAIN_${big(id)}_URL`; if (env[name]) b.url = address(name, env[name], false); }

// ---------- what is kept ----------
const EMPTY = { valve: { open: true }, mode: 'online', order: Object.keys(BRAINS), on: {}, model: {}, keys: {}, layout: {}, doors: {}, lessons: [], combos: [], next: 1, notice: null };
const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const whole = (j) => plain(j) && plain(j.doors) && plain(j.valve) && typeof j.valve.open === 'boolean'
  && Object.entries(EMPTY).every(([k, v]) => k === 'notice' || j[k] === undefined || (typeof j[k] === typeof v && Array.isArray(j[k]) === Array.isArray(v) && j[k] !== null))
  && [...Object.values(j.doors), ...(j.lessons || []), ...(j.combos || [])].every(plain) && Object.values(j.doors).every((d) => d.kind !== 'key' || Array.isArray(d.apps)) && (j.combos || []).every((c) => Array.isArray(c.steps) && c.steps.every(plain));
let S;
function save() {   // whole or not at all: a crash in the middle leaves the old file
  const next = FILE + '.new', f = fs.openSync(next, 'w', 0o600);
  try { fs.writeSync(f, JSON.stringify(S, null, 1)); fs.fsyncSync(f); } finally { fs.closeSync(f); }
  for (let i = 0; ; i++) {
    try { return fs.renameSync(next, FILE); } catch (e) {   // on Windows a virus scanner may hold the file for a moment
      if (i >= 40 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
}
function load() {
  let raw; try { raw = fs.readFileSync(FILE, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return (S = structuredClone(EMPTY)); stop(`The data file ${FILE} cannot be read (${e.code}). Nothing was changed.`); }
  try { const j = JSON.parse(raw); if (whole(j)) return (S = { ...structuredClone(EMPTY), ...j }); } catch { /* damaged */ }
  // damaged: keep it, and start with every door closed, because nobody knows any more which ones the owner had closed
  const aside = `${FILE}.damaged-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  try { fs.copyFileSync(FILE, aside); } catch (e) { stop(`The data file ${FILE} is damaged and cannot be put aside (${e.code}). Nothing was changed.`); }
  const notice = `The data file was damaged. It is kept as ${path.basename(aside)}. Every door is CLOSED now: open the ones you want, make new tokens and type the AI keys again.`;
  S = { ...structuredClone(EMPTY), doors: Object.fromEntries(APPS.map((a) => ['app:' + a.id, { active: false }])), notice };
  save(); console.error(notice);
}
load();
S.order = [...new Set([...S.order.filter((id) => Object.hasOwn(BRAINS, id)), ...Object.keys(BRAINS)])];

const K = crypto.scryptSync(env.CENTER_SECRET ? secret('CENTER_SECRET') : ADMIN, 'core-keys', 32), sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const enc = (s) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', K, iv), d = Buffer.concat([c.update(s, 'utf8'), c.final()]); return [iv, c.getAuthTag(), d].map((b) => b.toString('base64url')).join('.'); };
const dec = (s) => { const [iv, tag, d] = s.split('.').map((x) => Buffer.from(x, 'base64url')), c = crypto.createDecipheriv('aes-256-gcm', K, iv, { authTagLength: 16 }); c.setAuthTag(tag); return Buffer.concat([c.update(d), c.final()]).toString('utf8'); };
const keyOf = (id) => { try { return Object.hasOwn(S.keys, id) ? dec(S.keys[id]) : null; } catch { return null; } };   // null too when CENTER_SECRET changed: it has to be typed again
const hide = (text) => [ADMIN, ...APPS.map((a) => a.secret), ...Object.keys(S.keys).map(keyOf)].filter(Boolean).reduce((t, k) => t.replaceAll(k, '(hidden)'), String(text));   // for text that comes from an app or a brain
const no = (status, error, more) => { throw Object.assign(new Error(error), { status, more }); };

// ---------- the wall ----------
const appOf = (id) => APPS.find((a) => a.id === id) || no(404, 'No such app.');
function doorOf(id) {   // a copy: nothing changes until it is saved
  const a = APPS.find((x) => 'app:' + x.id === id), d = Object.hasOwn(S.doors, id) ? S.doors[id] : null;
  if (!a) return d && d.kind === 'key' ? { ...d, can: { ...d.can } } : null;
  return { criteria: '', active: true, used: 0, last: null, ...d, id, kind: 'app', name: a.name, apps: [a.id], can: { ...START, ...(d && d.can) } };
}
const doors = () => [...APPS.map((a) => 'app:' + a.id), ...Object.keys(S.doors).filter((id) => S.doors[id].kind === 'key')].map(doorOf);
// The assistant stands behind the valve: a closed valve takes its online brains, a closed door stops it at that app.
function shut(app, method = 'GET') { const d = doorOf('app:' + app); return !d ? 'no such app' : !d.active ? 'its door is closed' : d.can[method === 'GET' ? 'read' : 'command'] ? null : 'its door does not allow that'; }
// The only way from the core to an app. The app checks the secret, so nobody else can give it orders.
async function through(app, method, p, body) {
  const a = appOf(app), why = shut(app, method); if (why) return { closed: true, error: why }; if (!a.url) return { error: 'not connected' };
  const r = await fetch(a.url + p, { method, redirect: 'error', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + a.secret }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  return { status: r.status, data: await r.json().catch(() => null) };
}

// ---------- the brains ----------
const last = {}, rest = {}; let line = new AbortController();
const mayAsk = () => S.valve.open && S.mode === 'online', ready = () => (mayAsk() ? S.order.filter((id) => S.on[id] !== false && keyOf(id)) : []);
const cut = () => { if (!mayAsk()) { line.abort(); line = new AbortController(); } };   // closing the valve also ends what is under way
// The only way from the core to a brain, so this one check is enough: with the valve closed nothing leaves.
async function askBrain(id, messages) {
  const shutNow = () => no(423, S.valve.open ? 'The online brains are switched off, so none is asked.' : 'The valve is closed, so no brain is asked.'); if (!mayAsk()) shutNow();
  const b = BRAINS[id], key = keyOf(id) || no(400, 'Type the key first.'), t0 = Date.now(), mine = line.signal, say = (text) => { throw Object.assign(new Error(text), { told: true }); };
  try {
    const r = await fetch(b.url + '/chat/completions', { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model: S.model[id] || b.models[0], messages, max_tokens: 1500 }), signal: AbortSignal.any([mine, AbortSignal.timeout(25_000)]) });
    const j = await r.json().catch(() => null); if (mine.aborted) shutNow(); if (!r.ok) say(r.status === 401 || r.status === 403 ? 'the key was not accepted' : 'it answered ' + r.status);
    const text = String(j?.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim() || say('an empty answer');
    last[id] = { ok: true, ms: Date.now() - t0, error: null }; delete rest[id]; return hide(text);
  } catch (e) {
    if (mine.aborted) shutNow();
    last[id] = { ok: false, ms: Date.now() - t0, error: `${b.name}: ${e.told ? e.message : e.name === 'TimeoutError' ? 'no answer in time' : 'no connection'}` }; rest[id] = Date.now() + 90_000; throw e;
  }
}
const offline = (apps, text) => OFFLINE.find((c) => (c.apps.includes('*') || c.apps.some((a) => apps.includes(a))) && c.re.test(text));
async function think(apps, system, text) {   // the first brain that answers wins; the last is always the offline brain
  const all = ready(), awake = all.filter((id) => !(rest[id] > Date.now()));
  for (const id of awake.length ? awake : all) { try { return { say: await askBrain(id, [{ role: 'system', content: system }, { role: 'user', content: text }]), brain: id }; } catch { /* the next one */ } }
  const c = offline(apps, text); return { say: c ? c.run(apps) : 'No brain is reachable, and I do not know that one by heart.', brain: 'offline' };
}
const prompt = (criteria, lessons) => `You are ${NAME}. Answer briefly, in the language of the question.\n${criteria ? `Criteria:\n${criteria}\n` : ''}What we know:\n${lessons.map((l) => '- ' + l.text).join('\n')}`;

// ---------- commands and combinations (no brain is asked) ----------
const actsOf = (app) => [...ACTS['*'], ...(Object.hasOwn(ACTS, app) ? ACTS[app] : [])].map((c) => ({ ...c, kind: c.method === 'GET' ? 'read' : 'act', ask: c.safe !== true }));
const findAct = (app, key) => actsOf(app).find((c) => c.key === key), actOf = (app, key) => findAct(appOf(app).id, key) || no(404, 'No such command.');
const stepsOf = (steps) => steps.map((s) => ({ app: s.app, key: s.key, name: s.name, ask: findAct(s.app, s.key)?.ask !== false })), combos = () => S.combos.map((c) => ({ ...c, steps: stepsOf(c.steps) }));
function appView(id) {
  const a = appOf(id), cs = actsOf(id), step = (c) => ({ app: id, key: c.key, name: c.name });
  return { app: id, name: a.name, connected: !!a.url, closed: shut(id, 'GET') || shut(id, 'POST'), commands: cs.map(({ key, name, icon, kind, ask }) => ({ key, name, icon, kind, ask })), combos: combos(),
    inside: OFFLINE.filter((c) => c.apps.includes(id)).map((c) => ({ say: c.id, what: 'offline command', more: 0 })),
    ready: cs.filter((c) => c.kind === 'act' && c.key !== 'selftest').map((c) => ({ name: c.name + ', then test', steps: stepsOf([step(c), step(actOf(id, 'selftest'))]) })) };
}
const asked = new Map();   // confirm id -> the exact command it is for, and until when
function confirmed(a, c, id) {   // a risky command runs only with an id that this server gave out for this very command: once, and not for long
  const what = JSON.stringify([a.id, c.key, c.method, c.path, c.body ?? null]), w = asked.get(id); asked.delete(id);
  if (w && w.what === what && w.until > Date.now()) return;
  const next = random(18); if (asked.size >= 100) asked.delete(asked.keys().next().value); asked.set(next, { what, until: Date.now() + CONFIRM * 1000 });
  no(409, `"${c.name}" in ${a.name} needs your yes.`, { confirm: next, app: a.id, key: c.key, name: c.name, seconds: CONFIRM });
}
async function order(b) {
  const a = appOf(b.app), c = actOf(a.id, b.key), t0 = Date.now(), closed = shut(a.id, c.method); let r;
  if (!closed && a.url && c.ask) confirmed(a, c, b.confirm);
  try { r = await through(a.id, c.method, c.path, c.body); } catch { r = { error: 'it does not answer' }; }
  const said = plain(r.data) ? Object.entries(r.data).filter(([, v]) => v === null || typeof v !== 'object').map(([k, v]) => `${k}: ${v}`).join(', ') : '';
  const text = r.error || ({ 401: 'The app did not accept the secret of the core.', 403: 'The app did not accept the secret of the core.', 404: 'The app has not built this yet.', 501: 'The app has not built this yet.' })[r.status] || hide(said).slice(0, 400);
  const ok = !r.error && r.status < 400 && !(r.data && r.data.ok === false);
  return { app: a.id, key: c.key, name: c.name, ok, ms: Date.now() - t0, ...(r.closed ? { closed: true } : {}), text: text || (ok ? 'Done.' : 'It answered ' + r.status + '.') };
}
const words = (s) => String(s || '').toLowerCase().replace(/[\s.!?]+/g, ' ').trim();
function saveCombo(b) {
  const name = String(b.name || '').trim().slice(0, 60), steps = Array.isArray(b.steps) ? b.steps : []; if (!name || steps.length < 2 || steps.length > 12) no(400, 'A name and 2 to 12 commands, please.');
  if (S.combos.some((c) => words(c.name) === words(name))) no(409, 'That name is taken.');
  S.combos.push({ id: S.next++, name, say: String(b.say || '').trim().slice(0, 120), steps: steps.map((s) => ({ app: String(s?.app), key: String(s?.key), name: actOf(s?.app, s?.key).name })) });
}

// ---------- the owner's side ----------
const byName = (id) => doorOf(id)?.name || 'a door that is gone', lessonsNow = () => S.lessons.map((l) => ({ ...l, byName: byName(l.by) }));
const state = () => ({ name: NAME, notice: S.notice, valve: S.valve, layout: S.layout, mode: S.mode, now: ready()[0] || 'offline', waiting: S.lessons.filter((l) => !l.active).length, can: CAN,
  apps: APPS.map(({ id, name, logo, color }) => ({ id, name, logo, color })),
  brains: S.order.map((id) => { const { name, models, where } = BRAINS[id], key = keyOf(id); return { id, name, models, where, on: S.on[id] !== false, model: S.model[id] || models[0], key: key ? { last4: key.slice(-4), via: 'page' } : Object.hasOwn(S.keys, id) ? { last4: null, via: 'page', again: true } : null, last: last[id] || null }; }),
  access: doors().map(({ hash, ...d }) => ({ ...d, last4: d.last4 || null, connected: d.kind === 'app' && !!appOf(d.apps[0]).url, up: null })) });
async function test(id) { try { await askBrain(id, [{ role: 'user', content: 'Say: ok' }]); } catch (e) { if (e.status) throw e; /* else it is in last */ } return last[id]; }
async function saveKey(id, b) {
  const typed = String(b.key || '').trim(), had = S.keys[id], hadOne = !!keyOf(id); if (!/^[\x21-\x7e]{12,400}$/.test(typed)) no(400, 'That does not look like a key.');
  if (!mayAsk()) { if (hadOne) no(423, 'The new key cannot be tested now, so the old one stays. Open the valve and switch the online brains on first.'); S.keys[id] = enc(typed); delete last[id]; save(); return { test: { ok: true, ms: 0, error: null, untested: true }, ...state() }; }
  S.keys[id] = enc(typed); let t; try { t = await test(id); } catch (e) { t = { ok: false, ms: 0, error: e.message }; }
  if (hadOne && !t.ok) { S.keys[id] = had; delete last[id]; delete rest[id]; t = { ...t, error: t.error + '. The key you had stays.' }; }   // only a key that answered replaces one that works
  save(); return { test: t, ...state() };
}
function saveDoor(b) {
  const old = b.id === undefined ? null : doorOf(String(b.id)) || no(404, 'No such door.'); let key;
  const d = old || { id: 'key:' + crypto.randomBytes(6).toString('hex'), kind: 'key', name: '', apps: [], criteria: '', active: true, used: 0, last: null, can: { ...START, learn: false } };
  if (d.kind === 'key') { if (b.name !== undefined) d.name = String(b.name).trim().slice(0, 60); if (Array.isArray(b.apps)) d.apps = APPS.map((a) => a.id).filter((id) => b.apps.includes(id)); if (!d.name || !d.apps.length) no(400, 'A name and at least one app, please.'); }
  if (plain(b.can)) for (const k of Object.keys(CAN)) if (Object.hasOwn(b.can, k)) d.can[k] = b.can[k] === true;
  if (b.criteria !== undefined) d.criteria = String(b.criteria).slice(0, 2000); if (b.active !== undefined) d.active = b.active === true;
  if (!old) { key = 'door_' + random(32); d.hash = sha(key); d.last4 = key.slice(-4); }
  S.doors[d.id] = d; save(); return { ...(key ? { key } : {}), ...state() };
}
function saveBrains(b) {
  if (b.mode !== undefined) S.mode = b.mode === 'online' ? 'online' : 'offline';
  if (Array.isArray(b.order)) S.order = [...new Set([...b.order.filter((id) => typeof id === 'string' && Object.hasOwn(BRAINS, id)), ...S.order])];
  for (const id of Object.keys(BRAINS)) { if (plain(b.on) && Object.hasOwn(b.on, id)) S.on[id] = b.on[id] === true; if (plain(b.model) && Object.hasOwn(b.model, id)) S.model[id] = String(b.model[id]).trim().slice(0, 100); }
}
async function ask(b) {   // the assistant itself: a combination by its name, else a brain, else the offline brain
  const text = String(b.text || '').trim().slice(0, 4000); if (!text) no(400, 'Say something, please.');
  const c = combos().find((x) => [x.name, x.say].some((n) => words(n) && words(n) === words(text))); if (c) return { say: `That is your combination "${c.name}".`, brain: 'offline', combo: c };
  return think(APPS.map((a) => a.id), prompt('', S.lessons.filter((l) => l.active)), text);
}
async function owner(method, route, b) {
  const [, area, id, act] = route.split('/').map(decodeURIComponent), post = method === 'POST', brain = area === 'brains' && id !== undefined ? (Object.hasOwn(BRAINS, id) ? id : no(404, 'No such brain.')) : null;
  if (method === 'GET' && route === '/') return state();
  if (method === 'GET' && route === '/lessons') return { lessons: lessonsNow() };
  if (method === 'GET' && area === 'app' && !act) return appView(id);
  if (post && route === '/do') return order(b);
  if (post && route === '/ask') return ask(b);
  if (post && route === '/access') return saveDoor(b);
  if (post && brain && act === 'key') return saveKey(brain, b);
  if (post && brain && act === 'test') return { test: await test(brain), ...state() };
  if (post && area === 'token' && !act) { const d = doorOf('app:' + appOf(id).id), token = 'door_' + random(32); S.doors[d.id] = { ...d, hash: sha(token), last4: token.slice(-4) }; save(); return { token, ...state() }; }   // an app's own token, shown once
  if (area === 'lessons' && id && !act) {   // a lesson is found by its number, never by its place: the list may have changed since the page drew it
    const l = S.lessons.find((x) => String(x.id) === id) || no(404, 'No such lesson.'); if (post) l.active = b.active === true; else if (method === 'DELETE') S.lessons = S.lessons.filter((x) => x !== l); else no(404, 'Not here.');
    save(); return { lessons: lessonsNow(), ...state() };
  }
  if (area === 'combos' && !act) { if (post && id === undefined) saveCombo(b); else if (method === 'DELETE' && id) S.combos = S.combos.filter((c) => String(c.id) !== id); else no(404, 'Not here.'); save(); return { combos: combos() }; }
  if (post && route === '/valve') { S.valve = { open: b.open === true }; cut(); }
  else if (post && route === '/brains') { saveBrains(b); cut(); }
  else if (post && route === '/layout') S.layout = plain(b.layout) ? Object.fromEntries(Object.entries(b.layout).filter(([, v]) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)).slice(0, 200)) : {};
  else if (post && route === '/notice') S.notice = null;
  else if (method === 'DELETE' && brain && act === 'key') { delete S.keys[brain]; delete last[brain]; delete rest[brain]; }
  else if (method === 'DELETE' && area === 'access' && !act && doorOf(id)?.kind === 'key') delete S.doors[id];
  else no(404, 'Not here.');
  save(); return state();
}

// ---------- counting ----------
const wrong = new Map(), used = new Map();   // wrong tries per address; requests per door
const count = (map, k, ms) => { const t = Date.now(), h = map.get(k); if (h && h.until > t) return ++h.n; map.delete(k); if (map.size >= 10_000) map.delete(map.keys().next().value); map.set(k, { n: 1, until: t + ms }); return 1; };
const tries = (k) => { const h = wrong.get(k); return h && h.until > Date.now() ? h.n : 0; };
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
let warned = false;
function whoIs(req) {   // the address of the caller; behind TRUST_PROXY proxies it is the one the outermost of them wrote down
  const list = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!PROXIES && list.length && !warned) { warned = true; console.error('A request came through a proxy. Set TRUST_PROXY (README.md), or all callers count as one address.'); }
  return (PROXIES && list.at(-PROXIES)) || req.socket.remoteAddress || '';
}

// ---------- the doors ----------
const DOOR = { knowledge: 'GET', commands: 'GET', match: 'POST', learn: 'POST', think: 'POST' };
function knock(token, ip) {   // a right token is never held up by the wrong tries of someone else: it is looked up first, only failures count
  const h = token && sha(token), d = h && doors().find((x) => x.hash === h); if (d) return d;
  no(...(count(wrong, 'door ' + ip, LIMIT.window) > LIMIT.wrongDoor ? [429, 'Too many wrong tries.'] : [401, 'Unknown or missing key.']));
}
async function outside(d, method, u, b) {
  if (!S.valve.open || !d.active) no(423, S.valve.open ? 'This door is closed.' : 'The valve is closed.', { offline: true });
  if (count(used, d.id, LIMIT.window) > LIMIT.door) no(429, 'Too many requests.'); S.doors[d.id] = { ...d, used: d.used + 1, last: Date.now() }; save();
  const what = u.pathname.slice(6), app = String(u.searchParams.get('app') || b.app || d.apps[0]), text = String(b.text || b.say || '').trim().slice(0, 4000);
  if (!what && method === 'GET') return { name: NAME, you: d.name, apps: d.apps, criteria: d.criteria || null, may: d.can };
  if (!Object.hasOwn(DOOR, what) || DOOR[what] !== method) no(404, 'Not here.'); if (!d.can[what]) no(403, `This door may not ${CAN[what]}.`); if (!d.apps.includes(app)) no(403, 'This door is for: ' + d.apps.join(', '));
  const lessons = S.lessons.filter((l) => l.active && l.area === app);
  if (what === 'knowledge') return { app, criteria: d.criteria || null, lessons: lessons.map((l) => l.text) };
  if (what === 'commands') return { app, commands: OFFLINE.filter((c) => c.apps.includes('*') || c.apps.includes(app)).map((c) => ({ id: c.id, pattern: c.re.source })) };
  if (!text) no(400, 'POST with a text, please.');
  if (what === 'match') { const c = offline([app], text); return { app, matched: !!c, command: c ? c.id : null }; }
  if (what === 'learn') { if (S.lessons.filter((l) => !l.active && l.by === d.id).length >= LIMIT.waiting) no(429, `${LIMIT.waiting} lessons already wait.`); S.lessons.push({ id: S.next++, area: app, text: text.slice(0, 600), by: d.id, active: false }); save(); return { ok: true, waits: true }; }
  if (count(used, 'think ' + d.id, 3_600_000) > LIMIT.thinkHour) no(429, `${LIMIT.thinkHour} questions an hour.`);
  return { app, ...(await think([app], prompt(d.criteria, lessons), text)) };
}

// ---------- the server ----------
const PAGE = { '/': ['index.html', 'text/html'], '/page.css': ['page.css', 'text/css'], '/page.js': ['page.js', 'text/javascript'], '/blueprint.js': ['blueprint.js', 'text/javascript'] };
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };
const read = (req) => new Promise((resolve, reject) => {   // the body as JSON; bytes are joined before they become text, so no letter is torn apart
  const parts = []; let size = 0; const long = () => { parts.length = 0; reject(Object.assign(new Error('Too long.'), { status: 413 })); };
  if (Number(req.headers['content-length']) > LIMIT.body) return long();
  req.on('data', (c) => { size += c.length; if (size > LIMIT.body) long(); else parts.push(c); }).on('error', reject)
    .on('end', () => { try { const b = parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}; if (!plain(b)) throw new Error('not an object'); resolve(b); } catch { reject(Object.assign(new Error('That is not a JSON object.'), { status: 400 })); } });
});
function ownPage(req) {   // the owner's side answers its own page only, never one that another site opened
  const site = req.headers['sec-fetch-site'], from = req.headers.origin; let host = null; try { host = new URL(from).host; } catch { /* none, or "null" */ }
  if ((site && !['same-origin', 'none'].includes(site)) || (from !== undefined && (ORIGIN ? from !== ORIGIN : !host || host !== req.headers.host))) no(403, 'This page may not do that.');
  if (req.method !== 'GET' && !/^application\/json\s*(;|$)/i.test(req.headers['content-type'] || '')) no(415, 'Send it as application/json.');
}
async function handle(req, res) {
  const send = (status, j) => { res.writeHead(status, { ...HEADERS, 'Content-Type': 'application/json', ...(status === 413 ? { Connection: 'close' } : {}) }); res.end(JSON.stringify(j)); };
  try {
    let u; try { if (!/^\/(?![/\\])/.test(req.url)) throw new Error('not a path'); u = new URL(req.url, 'http://core'); } catch { no(400, 'That is not an address.'); }
    const p = u.pathname, token = (/^Bearer\s+(\S{8,300})$/i.exec(req.headers.authorization || '') || [])[1] || '';
    if (req.method === 'GET' && Object.hasOwn(PAGE, p)) { const [file, type] = PAGE[p], body = fs.readFileSync(path.join(HERE, 'public', file)); res.writeHead(200, { ...HEADERS, 'Content-Type': type + '; charset=utf-8' }); return res.end(body); }
    if (p === '/admin' || p.startsWith('/admin/')) {
      ownPage(req); const who = 'admin ' + whoIs(req); if (!token) no(401, 'Only the owner.');
      if (tries(who) >= LIMIT.wrongAdmin) no(429, 'Too many wrong tries. Wait 10 minutes.');   // here the right token waits too: the owner chose it, so guessing must stay slow
      if (!same(token, ADMIN)) { count(wrong, who, LIMIT.window); no(401, 'That is not the admin token.'); }
      return send(200, await owner(req.method, p.slice(6) || '/', await read(req)));
    }
    if (p === '/door' || p.startsWith('/door/')) { const d = knock(token, whoIs(req)), b = await read(req); return send(200, await outside(doorOf(d.id) || no(401, 'Unknown or missing key.'), req.method, u, b)); }
    no(404, 'Not here.');
  } catch (e) {
    const status = e.status || (e instanceof URIError ? 400 : 500); if (req.destroyed && !req.complete) return;   // the caller hung up
    if (status === 500) console.error(e); send(status, { error: e.status ? e.message : status === 400 ? 'That is not an address.' : 'Something went wrong.', ...e.more });
  }
}
const server = http.createServer((req, res) => { handle(req, res).catch((e) => { console.error(e); res.destroy(); }); });
server.requestTimeout = 30_000;
server.on('error', (e) => stop(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Set PORT to another one.` : `The server cannot start: ${e.message}`));
server.listen(PORT, HOST, () => {
  const near = ['127.0.0.1', 'localhost', '::1'].includes(HOST); console.log(`${NAME} on http://${near ? 'localhost' : HOST}:${server.address().port}`);
  if (!near) console.error('Other machines can reach this address. Put HTTPS in front of it (README.md).');
});
