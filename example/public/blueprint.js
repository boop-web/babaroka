/* The blueprint: core - wall - tunnel with a valve - one door per service (references/contract.md).
   mountBlueprint(el, { api(method, path, body) -> the centre's state, toast(text, kind), confirm(text), links, self }) draws it and keeps it
   true: every drag, switch and rule is a call to the centre, and what comes back is what is shown. No framework, no build. */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const W = 236, H = 80, RED = 'color:#ff9a96', CAN_ICON = { read: 'eye', command: 'paper-plane-tilt', knowledge: 'book-open', commands: 'list-bullets', match: 'lightning', learn: 'graduation-cap', think: 'brain' };
const CSS = `
.bp { position: relative; height: max(520px, calc(100dvh - 176px)); overflow: hidden; border: 1px solid var(--edge2); border-radius: 22px 0 22px 0; corner-shape: bevel; background: #0b090e; color: #f3eef7; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; font: 400 13px/1.35 var(--font); }
.bp.pan { cursor: grabbing; } .bp svg.w, .bp .n { position: absolute; left: 0; top: 0; } .bp .world { position: absolute; left: 0; top: 0; transform-origin: 0 0; } .bp svg.w { overflow: visible; pointer-events: none; }
.bp .grid0 { position: absolute; inset: 0; pointer-events: none; }
.bp .n { width: ${W}px; min-height: ${H}px; box-sizing: border-box; border: 1px solid #3b3145; border-radius: 12px 0 12px 0; corner-shape: bevel; background: linear-gradient(118deg, #1f1927 0 42%, #17131d 42.4%); cursor: pointer; text-align: left; color: inherit; padding: 0; font: inherit; touch-action: none; }
.bp .n:hover, .bp .n.sel { border-color: var(--accent); } .bp .n:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; } .bp .n.drag { z-index: 5; cursor: grabbing; opacity: .92; }
.bp .n .h { display: flex; align-items: center; gap: 8px; padding: 8px 12px 7px; font: 600 16px/1.2 var(--font); background: linear-gradient(90deg, rgb(var(--c) / .42), rgb(var(--c) / .06)); border-radius: 11px 0 0 0; corner-shape: bevel; } .bp .n .h span { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .bp .n .h i { font-size: 19px; }
.bp .n .b { display: flex; align-items: center; gap: 9px; padding: 8px 12px 9px; color: #c4bacf; font-size: 15px; white-space: nowrap; } .bp .n .b em { font-style: normal; overflow: hidden; text-overflow: ellipsis; } .bp .n .b i { font-size: 18px; } .bp .n .b i.no { opacity: .22; } .bp .n .b .r { margin-left: auto; }
.bp .dot { width: 9px; height: 9px; flex: none; transform: rotate(45deg); background: #6d6377; } .bp .dot.ok { background: #37c481; } .bp .dot.bad { background: #ff4a45; } .bp .dot.warn { background: #ffb03a; }
.bp .n.off { filter: saturate(.25); } .bp .n.off .h { background: #1d1922; color: #a197ac; }
.bp .gem { flex: none; display: block; } .bp .n.app { display: grid; grid-template-columns: 62px 1fr; gap: 0 10px; align-items: center; padding: 8px 12px 8px 8px; background: linear-gradient(118deg, rgb(var(--c) / .2), #17131d 46%); } .bp .n.app .nm { display: flex; align-items: center; gap: 8px; min-width: 0; font: 600 16px/1.2 var(--font); } .bp .n.app .nm span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .bp .n.app .b { padding: 7px 0 0; gap: 6px; font-size: 14px; } .bp .n.app .b i { font-size: 15px; } .bp .n.app > div { min-width: 0; }
.bp .in .top { display: flex; align-items: center; gap: 12px; margin-right: 40px; } .bp .in .top h3 { margin: 0; } .bp .in .top p { margin: 2px 0 0; } .bp .in .tabs { display: flex; gap: 4px; margin: 14px 0 12px; } .bp .in .tabs button { flex: 1; min-height: 40px; border: 0; border-bottom: 2px solid #352c3e; background: none; color: #b9afc4; font: 600 14px var(--font); cursor: pointer; } .bp .in .tabs button.on { color: #f3eef7; border-color: var(--accent); }
.bp .cmd { display: flex; align-items: stretch; border-top: 1px solid #2a2331; } .bp .cmd button { min-height: 44px; border: 0; background: none; color: inherit; font: 500 14px/1.3 var(--font); cursor: pointer; } .bp .cmd .go1 { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 7px 2px; text-align: left; } .bp .cmd .go1 i { font-size: 19px; color: rgb(var(--c, 201 192 210)); } .bp .cmd .go1 small { display: block; color: #978ba3; font-size: 12px; overflow-wrap: anywhere; } .bp .cmd .add { width: 44px; font-size: 18px; color: #b9afc4; } .bp .cmd button:hover { background: rgba(255,255,255,.05); } .bp .cmd button:disabled { opacity: .45; cursor: default; }
.bp .in .find { margin: 0 0 8px; } .bp .chain { margin: 0 0 12px; padding: 10px 12px; border: 1px solid var(--accent); border-radius: 10px 0 10px 0; corner-shape: bevel; background: #1b1621; } .bp .chain ol { margin: 0; padding: 0; list-style: none; } .bp .chain li { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 6px 0; } .bp .chain li + li { border-top: 1px solid #2f2738; } .bp .chain li span { flex: 1; min-width: 0; overflow-wrap: anywhere; } .bp .chain li small { display: block; color: #978ba3; font-size: 12px; } .bp .chain li button { width: 34px; height: 34px; border: 0; background: none; color: #b9afc4; cursor: pointer; font-size: 16px; } .bp .chain input { margin-top: 8px; }
.bp .n.core { width: 250px; } .bp .n.in0 { width: 200px; } .bp .n.core .h { font-size: 19px; padding: 14px 16px 10px; } .bp .n.core .b { padding: 2px 16px 14px; white-space: normal; font-size: 15px; } .bp .stage { position: absolute; left: 0; top: 0; width: 210px; height: 260px; } .bp .stage .bbk { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: auto; }
.bp .n.valve { width: 118px; min-height: 118px; border: 0; background: none; } .bp .n.valve svg { width: 118px; height: 118px; display: block; overflow: visible; } .bp .n.valve .wh { transition: transform .6s cubic-bezier(.3,.8,.3,1); transform-origin: 59px 59px; }
.bp .n.lock { cursor: pointer; } .bp .wall { fill: #15111a; stroke: #352c3e; } .bp .stone { fill: #1b1621; stroke: #2a2331; } .bp .zone { fill: rgba(255,255,255,.018); stroke: #4a4055; stroke-dasharray: 8 8; } .bp .zone.over { stroke: #ffb03a; fill: rgba(255,176,58,.07); }
.bp text { font: 600 16px var(--font); fill: #978ba3; } .bp path.l { fill: none; stroke-width: 2.5; stroke: rgb(var(--c, 120 108 134)); opacity: .55; } .bp path.l.no { stroke: #4a4055; stroke-dasharray: 3 9; opacity: .8; } .bp path.f { fill: none; stroke: rgb(var(--c)); stroke-width: 3; stroke-dasharray: 5 60; stroke-linecap: round; animation: bpf 2.6s linear infinite; } @keyframes bpf { to { stroke-dashoffset: -65; } }
.bp .tb { position: absolute; left: 12px; bottom: 12px; display: flex; gap: 6px; } .bp .tb button, .bp .in .x { height: 40px; min-width: 40px; padding: 0 11px; border: 1px solid #3b3145; border-radius: 9px 0 9px 0; corner-shape: bevel; background: #1b1621; color: #f3eef7; font: 500 13px var(--font); cursor: pointer; } .bp .tb button:hover { border-color: var(--accent); }
.bp .in { position: absolute; right: 12px; top: 12px; bottom: 12px; width: 348px; max-width: calc(100% - 24px); overflow: auto; padding: 16px 18px 20px; box-sizing: border-box; border: 1px solid #4a4055; border-radius: 18px 0 18px 0; corner-shape: bevel; background: #141119; cursor: default; touch-action: pan-y; user-select: text; -webkit-user-select: text; box-shadow: 0 18px 44px rgba(0,0,0,.5); } .bp .in[hidden] { display: none; }
.bp .in h3 { margin: 0 44px 2px 0; font: 600 19px/1.25 var(--font); } .bp .in h4 { margin: 18px 0 6px; font: 600 14px var(--font); } .bp .in p { margin: 0 0 8px; color: #b9afc4; } .bp .in .x { position: absolute; right: 10px; top: 10px; background: none; border: 0; font-size: 18px; }
.bp .in label.t { display: flex; align-items: center; gap: 10px; min-height: 40px; border-top: 1px solid #2a2331; cursor: pointer; } .bp .in label.t span { flex: 1; } .bp .in label.t input { width: 20px; height: 20px; accent-color: var(--accent); flex: none; } .bp .in textarea, .bp .in input:not([type=checkbox]), .bp .in select { width: 100%; box-sizing: border-box; } .bp .in .rw { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
.bp .in pre { margin: 8px 0 0; padding: 10px; overflow: auto; background: #0b090e; border-radius: 8px; font: 12px/1.5 ui-monospace, Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; } .bp .in .key { padding: 10px; border: 1px solid #37c481; border-radius: 8px; overflow-wrap: anywhere; font: 13px/1.5 ui-monospace, Consolas, monospace; }
@media (max-width: 760px) { .bp { height: calc(100dvh - 300px); min-height: 420px; } .bp .in { left: 8px; right: 8px; bottom: 8px; top: auto; width: auto; max-width: none; max-height: 72%; } }
@media (prefers-reduced-motion: reduce) { .bp path.f { animation: none; } .bp .n.valve .wh { transition: none; } }`;

// an app as a cut stone in its own colour, its logo on the table facet
const RIM = [[30, 2], [70, 2], [98, 30], [98, 70], [70, 98], [30, 98], [2, 70], [2, 30]], TABLE = [[37, 19], [63, 19], [81, 37], [81, 63], [63, 81], [37, 81], [19, 63], [19, 37]], LIGHT = [.62, .34, .1, -.18, -.42, -.3, .04, .42];
const gem = (a, size) => { const c = /^#[0-9a-f]{6}$/i.test(a && a.color || '') ? a.color : '#8d7f9c', pt = (p) => p.join(' ');
  return `<svg class="gem" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${RIM.map((p, i) => { const j = (i + 1) % 8, l = LIGHT[i], q = [p, RIM[j], TABLE[j], TABLE[i]].map(pt).join(' '); return `<polygon points="${q}" fill="${c}"/><polygon points="${q}" fill="${l > 0 ? '#fff' : '#000'}" fill-opacity="${Math.abs(l)}"/>`; }).join('')}<polygon points="${TABLE.map(pt).join(' ')}" fill="#120e17"/>${a && a.logo ? `<image href="${esc(a.logo)}" x="27" y="27" width="46" height="46" preserveAspectRatio="xMidYMid meet"/>` : `<text x="50" y="62" text-anchor="middle" style="font-size:34px;fill:#f3eef7">${esc(String(a && a.name || '?').charAt(0))}</text>`}<path d="M37 19H63L81 37" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.6"/></svg>`; };

// Runs commands one after the other and stops at the first that fails; send({app, key, wait, hold}) -> {ok, text, running, busy, started}.
// A chain never leaves an app in maintenance: when it stops before its own "Maintenance off", that one is still sent.
export async function runSteps(steps, send, on = () => {}, { limit = 12 * 60_000, rest = 5000 } = {}) {
  const list = steps.map((s) => ({ ...s })), held = new Set(), nap = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0, started = 0, bad = null;
  // every order says which apps the chain holds in maintenance: the server ends that itself when it hears nothing more
  const one = async (s, hold) => {
    const t0 = Date.now(), ask = async (wait) => { try { return await send({ app: s.app, key: s.key, wait, hold }); } catch (e) { return { ok: false, text: e.message, lost: !e.status || e.status >= 500, out: e.status === 401 }; } };
    let r = await ask(false), going = !!r.running, miss = 0;
    while (Date.now() - t0 < limit && (r.running || (going && r.lost && ++miss <= 24))) { if (r.lost) await nap(rest); r = await ask(true); if (!r.lost) miss = 0; }   // it is at work: a lost question about it is not its end
    return r.running ? { ...r, ok: false, text: 'Not finished yet. Look at it in the app.' } : r;
  };
  for (let i = 0; i < list.length; i++) {
    const s = list[i], back = list.slice(i + 1).some((x) => x.app === s.app && x.key === 'resume') && (held.has(s.app) || s.key === 'pause'); on(i, null); const r = await one(s, [...new Set([...held, ...(back ? [s.app] : [])])]); on(i, r);
    if (s.key === 'pause' && back && (r.ok || r.lost || r.running || r.unsure)) held.add(s.app); if (s.key === 'resume' && r.ok) held.delete(s.app);
    if (!r.ok) { bad = r; break; } n++; if (r.started) started++;
  }
  const stuck = [], freed = [];
  for (const app of held) { let r = bad || {}; for (let k = 0; k < 24 && !r.out; k++) { r = await one({ app, key: 'resume' }, [...held]); if (!r.busy && !r.lost && !r.unsure) break; await nap(rest); } (r.ok ? freed : stuck).push(app); }   // signed out: no more questions, the server ends it
  return { n, of: list.length, started, bad, freed, stuck };
}

export function mountBlueprint(el, { api, toast = () => {}, confirm: sure = async () => true, links = [], self = null, card = null, core = 'Core', title = 'Babaroka' }) {
  if (!document.getElementById('bp-css')) document.head.insertAdjacentHTML('beforeend', `<style id="bp-css">${CSS}</style>`);
  el.innerHTML = '<div class="bp" role="application" aria-label="Blueprint"><canvas class="grid0"></canvas><div class="world"><svg class="w" width="1" height="1"></svg><div class="ns"></div><div class="stage"></div></div><div class="tb"><button data-z="1" aria-label="Closer">+</button><button data-z="-1" aria-label="Further">−</button><button data-z="0">Fit</button><button data-z="r">Tidy up</button><button data-z="k">+ Service</button></div><section class="in" hidden aria-live="polite"></section></div>';
  const bp = el.firstChild, world = bp.querySelector('.world'), svg = bp.querySelector('svg.w'), ns = bp.querySelector('.ns'), box = bp.querySelector('.in'), stage = bp.querySelector('.stage'), grid = bp.querySelector('canvas');
  let shown = '', d = null, pos = {}, cam = { x: 0, y: 0, k: .8 }, sel = null, zone = null, fresh = null, moved = false;
  let was = null, tab = 'cmd', deeds = null, find = '', cname = '', csay = '', chain = [], results = {}, busy = false;   // the chosen app's commands, and the chain being made

  const call = async (method, path, body, ok) => { try { const r = await api(method, path, body); if (r && r.brains) { d = r; draw(); } if (ok) toast(ok, 'ok'); return r; } catch (e) { toast(e.message, 'bad'); draw(); return null; } };
  // ---------- where every block stands ----------
  function place() {
    const L = d.layout || {}, apps = d.access.filter((a) => a.active), shut = d.access.filter((a) => !a.active); pos = {};
    pos.core = L.core || [0, -40]; pos.valve = [250, -59]; pos.self = L.self || [430, -52];
    d.brains.forEach((b, i) => (pos['brain:' + b.id] = [-296, (i - d.brains.length / 2) * 96 - 14])); pos['brain:offline'] = [-296, (d.brains.length / 2) * 96 - 14];
    const cols = 3, rows = Math.ceil(apps.length / cols), at = (i) => [770 + Math.floor(i / Math.max(rows, 1)) * 248, (i % Math.max(rows, 1) - rows / 2) * 92 + 8];
    apps.forEach((a, i) => (pos[a.id] = L[a.id] || at(i)));
    const base = Math.max(250, ...apps.map((a) => pos[a.id][1] + H)) + 70, zr = Math.max(1, Math.ceil(shut.length / cols));
    zone = { x: 746, y: base, w: 3 * 248 + 36, h: zr * 92 + 62 }; shut.forEach((a, i) => (pos[a.id] = [770 + (i % cols) * 248, base + 46 + Math.floor(i / cols) * 92]));
  }
  const C = { brain: '94 160 255', core: '255 77 189', app: '55 196 129', key: '255 176 58' };
  const kindOf = (a) => (a.kind === 'key' ? 'key' : 'app');
  const node = (id, cls, c, head, body, label) => `<button type="button" class="n ${cls}${sel === id ? ' sel' : ''}" data-id="${esc(id)}" style="--c:${c};transform:translate(${pos[id][0]}px,${pos[id][1]}px)" aria-label="${esc(label)}"><div class="h">${head}</div><div class="b">${body}</div></button>`;
  const curve = (a, b) => { const m = Math.max(50, Math.abs(b[0] - a[0]) / 2); return `M${a} C${a[0] + m},${a[1]} ${b[0] - m},${b[1]} ${b}`; };
  function wires() {
    const o = d.valve.open, core = pos.core, me = pos.self, ci = [core[0], core[1] + 40], co = [core[0] + 200, core[1] + 40], v = [250, 0], on = d.mode === 'online'; let s = '';
    const top = Math.min(-420, ...Object.values(pos).map((p) => p[1] - 80)), bot = zone.y + zone.h + 40; s += `<rect class="wall" x="276" y="${top}" width="66" height="${bot - top}"/>`;
    for (let y = top, i = 0; y + 24 <= bot; y += 24, i++) for (const [x, w] of i % 2 ? [[276, 44], [320, 22]] : [[276, 22], [298, 44]]) s += `<rect class="stone" x="${x}" y="${y}" width="${w}" height="24"/>`;
    s += `<rect x="272" y="-40" width="74" height="80" fill="#0b090e" stroke="#4a4055"/><text x="309" y="${top - 14}" text-anchor="middle">The wall</text>`;
    s += `<rect class="zone" x="${zone.x}" y="${zone.y}" width="${zone.w}" height="${zone.h}" rx="4"/><text x="${zone.x + 18}" y="${zone.y + 28}">Offline: these apps work alone. Drop one here to close its door.</text>`;
    const wire = (a, b, c, live) => `<path class="l ${live ? '' : 'no'}" style="--c:${c}" d="${curve(a, b)}"/>` + (live ? `<path class="f" style="--c:${c}" d="${curve(a, b)}"/>` : '');
    for (const b of d.brains) { const p = pos['brain:' + b.id]; s += wire([p[0] + W, p[1] + 37], ci, C.brain, on && b.on && !!b.key); }
    { const p = pos['brain:offline']; s += wire([p[0] + W, p[1] + 37], ci, '154 142 164', d.now === 'offline'); }
    s += wire(co, v, C.brain, true) + wire([368, 0], [me[0], me[1] + 52], C.core, o);
    for (const a of d.access) if (a.active) { const p = pos[a.id]; s += wire([me[0] + 250, me[1] + 52], [p[0], p[1] + 37], C[kindOf(a)], true); }
    svg.innerHTML = s; stage.style.transform = `translate(${me[0] + 20}px,${me[1] - 258}px)`;
  }
  function draw() {
    place(); const o = d.valve.open, nowB = d.brains.find((b) => b.id === d.now); let h = '';
    d.brains.forEach((b, i) => { const st = !b.key ? ['', 'no key'] : !b.on ? ['', 'off'] : b.last && !b.last.ok ? ['bad', 'does not answer'] : b.last ? ['ok', (b.last.ms / 1000).toFixed(1) + ' s'] : ['ok', 'ready'];
      h += node('brain:' + b.id, !b.on || !b.key || d.mode !== 'online' ? 'off' : '', C.brain, `<i class="ph ph-brain"></i><span>${i + 1}. ${esc(b.name)}</span>${b.hears ? '<i class="ph ph-microphone" title="can hear"></i>' : ''}`, `<b class="dot ${st[0]}"></b><em>${esc(st[1])}</em>`, `${b.name}, brain ${i + 1}, ${st[1]}`); });
    h += node('brain:offline', d.now === 'offline' ? '' : 'off', '154 142 164', '<i class="ph ph-lightning"></i><span>Offline brain</span>', `<b class="dot ok"></b><em>${d.now === 'offline' ? 'answers now' : 'always in reserve'}</em>`, 'Offline brain');
    h += node('core', 'in0', C.brain, `<i class="ph ph-cpu"></i><span>${esc(core)}</span>`, `<b class="dot ${o ? 'ok' : 'warn'}"></b><em>${o ? 'the core' : 'shut in'}</em>`, core + ', the core');
    h += node('self', 'core', C.core, `<i class="ph ph-sparkle"></i><span>${esc(title)}</span>`, `<b class="dot ${d.now === 'offline' ? 'warn' : 'ok'}"></b><em>Thinks with ${esc(nowB ? nowB.name : 'the offline brain')}</em>`, title);
    h += `<button type="button" class="n valve${sel === 'valve' ? ' sel' : ''}" data-id="valve" style="transform:translate(250px,-59px)" aria-label="The valve, ${o ? 'open' : 'closed'}"><svg viewBox="0 0 118 118"><path d="M20 4H98L114 20V98L98 114H20L4 98V20Z" fill="#17131d" stroke="${o ? '#37c481' : '#ff4a45'}" stroke-width="2"/><g class="wh" style="transform:rotate(${o ? 0 : 90}deg)" stroke="${o ? '#37c481' : '#ff4a45'}" fill="none" stroke-width="7"><circle cx="59" cy="59" r="32"/><path d="M14 59H104" stroke-width="10"/><circle cx="59" cy="59" r="7" fill="#17131d"/></g><text x="59" y="138" text-anchor="middle" style="fill:${o ? '#7fe0b0' : '#ff9a96'}">${o ? 'open' : 'closed'}</text></svg></button>`;
    for (const a of d.access) { const live = a.active, st = a.kind === 'key' ? (a.last ? 'ok' : '') : a.up === false ? 'bad' : a.connected ? 'ok' : '';
      const ic = Object.keys(d.can).filter((k) => a.kind === 'app' || !['read', 'command'].includes(k)).map((k) => `<i class="ph ph-${CAN_ICON[k]}${a.can[k] && (o || a.kind === 'app' && ['read', 'command'].includes(k)) ? '' : ' no'}" title="${esc(k)}"></i>`).join('');
      const x = a.kind === 'app' && d.apps.find((y) => 'app:' + y.id === a.id); if (x) { h += `<button type="button" class="n app ${live ? '' : 'off'}${sel === a.id ? ' sel' : ''}" data-id="${esc(a.id)}" style="--c:${C.app};transform:translate(${pos[a.id][0]}px,${pos[a.id][1]}px)" aria-label="${esc(a.name)}, door ${live ? 'open' : 'closed'}">${gem({ ...x, name: a.name }, 62)}<div><div class="nm"><span>${esc(a.name.replace(/^UCA /, ''))}</span><b class="dot ${st}"></b></div><div class="b">${live ? ic : '<em>offline, works alone</em>'}</div></div></button>`; continue; }
      h += node(a.id, live ? '' : 'off', C[kindOf(a)], `<i class="ph ph-${a.active ? 'door-open' : 'door'}"></i><span>${esc(a.name)}</span><b class="dot ${st}"></b>`, a.active ? ic + (a.criteria ? '<i class="ph ph-note r" title="has its own criteria"></i>' : '') : '<em>offline, works alone</em>', `${a.name}, door ${a.active ? 'open' : 'closed'}`); }
    const f = document.activeElement && ns.contains(document.activeElement) ? document.activeElement.dataset.id : null; ns.innerHTML = h; wires(); inspect(); if (f) { const n = [...ns.children].find((x) => x.dataset.id === f); if (n) n.focus({ preventScroll: true }); }
  }

  // ---------- the camera ----------
  function view() {
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.k})`; const w = bp.clientWidth, h = bp.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (grid.width !== Math.round(w * r) || grid.height !== Math.round(h * r)) { grid.width = Math.round(w * r); grid.height = Math.round(h * r); grid.style.width = w + 'px'; grid.style.height = h + 'px'; }
    const g = grid.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); for (const [s, c] of [[24, '#141019'], [120, '#211a29']]) { const q = s * cam.k; if (q < 9) continue; g.strokeStyle = c; g.beginPath(); for (let x = cam.x % q; x < w; x += q) { g.moveTo(Math.round(x) + .5, 0); g.lineTo(Math.round(x) + .5, h); } for (let y = cam.y % q; y < h; y += q) { g.moveTo(0, Math.round(y) + .5); g.lineTo(w, Math.round(y) + .5); } g.stroke(); }
  }
  const zoom = (f, x = bp.clientWidth / 2, y = bp.clientHeight / 2) => { const k = Math.min(1.6, Math.max(.22, cam.k * f)), q = k / cam.k; cam = { k, x: x - (x - cam.x) * q, y: y - (y - cam.y) * q }; view(); };
  function fit() {
    const w = bp.clientWidth, h = bp.clientHeight; if (w < 700) { cam.k = .62; cam.x = w / 2 - 555 * cam.k; cam.y = h * .5; return view(); }   // a phone starts at her; the rest is a swipe away
    const p = Object.values(pos), x0 = Math.min(...p.map((q) => q[0])) - 40, x1 = zone.x + zone.w + 40, y0 = Math.min(...p.map((q) => q[1])) - 110, y1 = zone.y + zone.h + 60;
    cam.k = Math.min(1, w / (x1 - x0), h / (y1 - y0)); cam.x = (w - (x1 + x0) * cam.k) / 2; cam.y = (h - (y1 + y0) * cam.k) / 2; view();
  }
  const pts = new Map(); let drag = null, pinch = 0;
  bp.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.in, .tb, .stage')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const was2 = drag; drag = null; if (was2 && was2.can && moved) draw(); const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
    const n = e.target.closest('.n'), id = n && n.dataset.id; moved = false; drag = { id, n, x: e.clientX, y: e.clientY, from: id && pos[id] ? [...pos[id]] : null, cam: { ...cam }, can: !!id && id !== 'valve' && id !== 'brain:offline' }; bp.setPointerCapture(e.pointerId);
  });
  bp.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]), r = bp.getBoundingClientRect(); zoom(q / (pinch || q), (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = q; moved = true; return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!moved && Math.hypot(dx, dy) < 6) return; moved = true;
    if (drag.can) { pos[drag.id] = [drag.from[0] + dx / cam.k, drag.from[1] + dy / cam.k]; drag.n.classList.add('drag'); drag.n.style.transform = `translate(${pos[drag.id][0]}px,${pos[drag.id][1]}px)`; wires(); if (inZone(drag.id)) svg.querySelector('.zone').classList.add('over'); }
    else { bp.classList.add('pan'); cam.x = drag.cam.x + dx; cam.y = drag.cam.y + dy; view(); }
  });
  bp.addEventListener('touchstart', (e) => { if (!e.target.closest('.in, .tb, .stage')) e.preventDefault(); }, { passive: false });   // else the tap also lands on what opens under the finger
  const inZone = (id) => { const a = d.access.some((x) => x.id === id), p = pos[id]; return a && p[0] + W / 2 > zone.x && p[0] + W / 2 < zone.x + zone.w && p[1] + H / 2 > zone.y; };
  const keep = () => api('POST', '/layout', { layout: d.layout }).catch((e) => toast(e.message, 'bad'));
  async function drop(e) {
    pts.delete(e.pointerId); bp.classList.remove('pan'); const g = drag; drag = null; if (!g || e.type === 'pointercancel') { if (g && g.can) draw(); return; }
    if (!moved) { if (g.id) { sel = g.id; fresh = null; draw(); } else if (sel) { sel = null; draw(); } return; }
    if (!g.can) return;
    if (g.id.startsWith('brain:')) { const order = d.brains.map((b) => b.id).sort((a, b) => pos['brain:' + a][1] - pos['brain:' + b][1]); return void call('POST', '/brains', { order }, 'New order'); }
    const a = d.access.find((x) => x.id === g.id), z = inZone(g.id), p = pos[g.id].map((v) => Math.round(v / 12) * 12);
    if (!z) { d.layout = { ...d.layout, [g.id]: p }; keep(); }
    if (a && a.active === z) { deeds = null; await call('POST', '/access', { id: a.id, active: !z }, z ? a.name + ' works offline now' : a.name + ' is connected'); } else draw();
  }
  bp.addEventListener('pointerup', drop); bp.addEventListener('pointercancel', drop);
  bp.addEventListener('click', (e) => { const n = e.target.closest('.n'); if (n && e.detail === 0) { sel = n.dataset.id; fresh = null; draw(); const x = box.querySelector('.x'); if (x) x.focus(); } });   // the keyboard
  bp.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel) { e.stopPropagation(); const id = sel; sel = null; draw(); const n = [...ns.children].find((x) => x.dataset.id === id); if (n) n.focus(); } });
  bp.addEventListener('wheel', (e) => { if (e.target.closest('.in')) return; e.preventDefault(); const r = bp.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0012), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  bp.querySelector('.tb').onclick = (e) => { const z = e.target.dataset.z; if (z === '1' || z === '-1') zoom(z === '1' ? 1.25 : .8); else if (z === '0') fit(); else if (z === 'r') { d.layout = {}; api('POST', '/layout', { layout: null }).catch((x) => toast(x.message, 'bad')); draw(); fit(); } else if (z === 'k') { sel = 'new'; fresh = null; draw(); } };

  // ---------- the commands of one app, alone or in a chain ----------
  const appOf = (id) => ({ ...(d.apps.find((x) => x.id === id) || { id, name: id }), name: (d.access.find((x) => x.id === 'app:' + id) || {}).name || id });
  async function openApp(id) { const mine = deeds = { app: id, wait: true }; let r; try { r = await api('GET', '/app/' + id); } catch (e) { r = { app: id, error: e.message }; } if (deeds !== mine) return; deeds = r; if (sel === 'app:' + id && tab !== 'rule') { shown = ''; inspect(); } }   // the rules are never redrawn under his fingers
  const again = () => { if (!sel || !sel.startsWith('app:') || tab === 'rule') return; shown = shown || sel; inspect(); };   // only the commands show how a chain goes
  async function runAll(steps, name) {
    if (busy) return; steps = [...steps]; const changes = steps.filter((s) => s.ask); if (changes.length && !await sure(`Run ${name || steps.length + ' commands'}? It changes: ${[...new Set(changes.map((s) => s.name))].join(', ')}.`)) return;
    if (busy) return; busy = true; for (const s of steps) delete results[s.app + ' ' + s.key];
    const r = await runSteps(steps, (b) => api('POST', '/do', b), (i, x) => { const s = steps[i], m = x && x.ok && deeds && deeds.app === s.app && deeds.commands && /^(set:.+:)(on|off)$/.exec(s.key); results[s.app + ' ' + s.key] = x || { wait: true }; if (m) for (const c of deeds.commands) if (c.key === m[1] + 'on' || c.key === m[1] + 'off') c.now = c.key === s.key; again(); }), one = steps.length === 1, who = (l) => l.map((a) => appOf(a).name).join(', ');
    busy = false; again();
    toast((r.bad ? (one ? r.bad.text : `Stopped after ${r.n} of ${r.of}: ${r.bad.text}`) : one ? `${steps[0].name}: ${r.started ? 'started' : 'done'}` : r.started ? `${r.n - r.started} done, ${r.started} started` : `All ${r.n} done`) + (r.freed.length ? ` Maintenance ended in ${who(r.freed)}.` : '') + (r.stuck.length ? ` ${who(r.stuck)} is STILL in maintenance, the server keeps trying to end it.` : ''), r.bad || r.stuck.length ? 'bad' : 'ok');
  }
  const line = (s) => { const r = results[s.app + ' ' + s.key]; return r ? `<small style="${r.wait || r.ok ? '' : RED}">${r.wait ? 'Working…' : esc(r.text)}</small>` : ''; };
  const names = (steps) => steps.map((s) => (deeds && s.app === deeds.app ? '' : appOf(s.app).name + ': ') + s.name).join(' → ');
  function commandsHtml(id) {
    if (!deeds || deeds.app !== id || deeds.wait) return '<p>Reading its commands…</p>'; if (deeds.error) return `<p style="${RED}">${esc(deeds.error)}</p>`;
    const f = find.trim().toLowerCase(), hit = (t) => !f || t.toLowerCase().includes(f), G = [['act', 'It does'], ['read', 'It tells'], ['card', 'With your passkey']];
    const chainHtml = chain.length ? `<div class="chain"><ol>${chain.map((s, i) => `<li>${gem(appOf(s.app), 28)}<span>${esc(s.name)}<small>${esc(appOf(s.app).name)}</small>${line(s)}</span><button data-up="${i}" aria-label="Earlier" ${i && !busy ? '' : 'disabled'}><i class="ph ph-arrow-up"></i></button><button data-out="${i}" aria-label="Take out" ${busy ? 'disabled' : ''}><i class="ph ph-x"></i></button></li>`).join('')}</ol>${chain.length > 1 ? `<input name="cname" maxlength="60" value="${esc(cname)}" placeholder="Name, to save it" aria-label="Name"><input name="csay" maxlength="120" value="${esc(csay)}" placeholder="What you say for it (optional)" aria-label="What you say">` : ''}<div class="rw"><button class="btn go" data-run ${busy ? 'disabled' : ''}>Run</button>${chain.length > 1 ? `<button class="btn" data-keep ${busy ? 'disabled' : ''}>Save</button>` : ''}<button class="btn" data-clear ${busy ? 'disabled' : ''}>Clear</button></div></div>` : '';
    const row = (go, add, icon, name, sub, more = '') => `<div class="cmd"><button class="go1" ${go}><i class="ph ph-${icon}"></i><span>${esc(name)}${sub}</span></button>${add}${more}</div>`;
    if (tab === 'cmb') { const mine = deeds.combos.filter((c) => c.steps.some((s) => s.app === id)), other = deeds.combos.filter((c) => !mine.includes(c)), rows = (l, at) => l.map((c, i) => row(`data-c="${at}:${c.id || i}" ${busy ? 'disabled' : ''}`, `<button class="add" data-l="${at}:${c.id || i}" aria-label="Put it in the chain"><i class="ph ph-plus"></i></button>`, 'path', c.name, `<small>${esc(names(c.steps))}${c.say ? ' · "' + esc(c.say) + '"' : ''}</small>`, c.id ? `<button class="add" data-d="${c.id}" aria-label="Delete"><i class="ph ph-trash"></i></button>` : '')).join('');
      const one = deeds.commands.filter((c) => c.kind !== 'card' && !c.absent).length;
      return `${chainHtml}<p>${chain.length ? 'Add more from Commands, or from another app.' : `Press + beside any of its ${one} commands, in any order, also from other apps: that is a combination.`}</p>${mine.length ? '<h4>Yours</h4>' + rows(mine, 'm') : ''}${other.length ? '<h4>Yours, in other apps</h4>' + rows(other, 'm') : ''}${deeds.ready.length ? '<h4>Ready-made</h4>' + rows(deeds.ready, 'r') : ''}`; }
    const cs = deeds.commands.filter((c) => hit(c.name)), ins = deeds.inside.filter((c) => hit(c.say + ' ' + c.what));
    return `${chainHtml}${deeds.closed ? `<p style="${RED}">${esc(deeds.closed)}</p>` : ''}${deeds.commands.length + deeds.inside.length > 12 ? `<input class="find" name="find" type="search" value="${esc(find)}" placeholder="Find a command" aria-label="Find a command">` : ''}
      ${G.map(([k, t]) => { const l = cs.filter((c) => c.kind === k); return l.length ? `<h4>${t}</h4>` + l.map((c) => row(`data-r="${esc(c.key)}" ${busy || c.absent ? 'disabled' : ''}`, k === 'card' ? '' : `<button class="add" data-p="${esc(c.key)}" aria-label="Put ${esc(c.name)} in the chain" ${c.absent ? 'disabled' : ''}><i class="ph ph-plus"></i></button>`, c.icon, c.name, c.absent ? '<small>The app has not built this yet</small>' : line({ app: id, key: c.key }) || (c.now ? '<small>That is how it is now</small>' : ''))).join('') : ''; }).join('')}
      ${ins.length ? `<h4>Said inside the app</h4><p>These work in the app itself, without a brain.</p>${ins.map((c) => `<div class="cmd"><div class="go1"><i class="ph ph-chat-text"></i><span>${esc(c.say)}<small>${esc(c.what)}${c.more ? `, ${c.more} more ways to say it` : ''}</small></span></div></div>`).join('')}` : ''}${cs.length + ins.length ? '' : '<p>Nothing by that name.</p>'}`;
  }
  function wireCommands(id) {
    const on = (a, f) => box.querySelectorAll(`[data-${a}]`).forEach((b) => (b.onclick = () => f(b.dataset[a], b))), step1 = (c) => ({ app: id, key: c.key, name: c.name, ask: c.ask }), put = (l) => { if (busy) return toast('Wait until these are done', 'bad'); if (chain.length + l.length > 12) return toast('A combination has at most 12 commands', 'bad'); chain.push(...l); shown = ''; inspect(); };
    const full = (steps) => steps.map((s) => ({ ...s, ask: s.app === id ? !!(deeds.commands.find((c) => c.key === s.key) || {}).ask : /^(set:|pause$)/.test(s.key) })), pick = (v) => { const [k, i] = v.split(':'); return k === 'm' ? deeds.combos.find((c) => c.id === Number(i)) : deeds.ready[Number(i)]; };
    on('r', (k) => { const c = deeds.commands.find((x) => x.key === k); if (c.kind === 'card') return card ? card(c, id) : toast('Do this one in the server control', 'bad'); runAll([step1(c)], c.name); });
    on('p', (k) => put([step1(deeds.commands.find((x) => x.key === k))])); on('c', (v) => { if (busy) return; const c = pick(v); chain = full(c.steps); runAll(chain, c.name); }); on('l', (v) => put(full(pick(v).steps)));
    on('up', (i) => { i = Number(i); [chain[i - 1], chain[i]] = [chain[i], chain[i - 1]]; again(); }); on('out', (i) => { chain.splice(Number(i), 1); again(); }); on('clear', () => { chain = []; cname = csay = ''; again(); });
    const cn = box.querySelector('[name=cname]'), cs = box.querySelector('[name=csay]'); if (cn) { cn.oninput = () => { cname = cn.value; }; cs.oninput = () => { csay = cs.value; }; } on('run', () => runAll(chain));
    on('d', async (i) => { const c = deeds.combos.find((x) => x.id === Number(i)); if (!await sure(`Delete the combination "${c.name}"?`)) return; try { deeds.combos = (await api('DELETE', '/combos/' + i)).combos; again(); } catch (e) { toast(e.message, 'bad'); } });
    on('keep', async (_, b) => { const n = box.querySelector('[name=cname]'); if (!n.value.trim()) { n.focus(); return toast('Give it a name', 'bad'); } b.focus(); try { deeds.combos = (await api('POST', '/combos', { name: n.value, say: box.querySelector('[name=csay]').value, steps: chain })).combos; chain = []; cname = csay = ''; tab = 'cmb'; shown = ''; inspect(); toast('Saved. Say its name and she runs it', 'ok'); } catch (e) { toast(e.message, 'bad'); } });
    const i = box.querySelector('[name=find]'); if (i) i.oninput = () => { find = i.value; const at = i.selectionStart; const t = document.createElement('div'); t.innerHTML = commandsHtml(id); const body = box.querySelector('[data-body]'), y = box.scrollTop; body.innerHTML = t.innerHTML; wireCommands(id); const j = body.querySelector('[name=find]'); if (j) { j.focus(); j.setSelectionRange(at, at); } box.scrollTop = y; };
  }

  // ---------- the rules of one block ----------
  const tick = (name, on, text) => `<label class="t"><span>${esc(text)}</span><input type="checkbox" name="${esc(name)}" ${on ? 'checked' : ''}></label>`;
  const rules = (a) => Object.entries(d.can).filter(([k]) => a.kind !== 'key' || !['read', 'command'].includes(k)).map(([k, t]) => tick('can.' + k, a.can[k], t[0].toUpperCase() + t.slice(1))).join('');
  const base = location.origin + '/door';
  function inspect() {
    if (!sel) { box.hidden = true; shown = ''; was = deeds = null; return; }
    const el = document.activeElement, typing = shown === sel && box.contains(el) && /^(TEXTAREA|INPUT)$/.test(el.tagName) && el.type !== 'checkbox'; if (typing && !(sel.startsWith('app:') && tab !== 'rule')) return;   // never under someone's fingers
    const at = typing ? [el.name, el.selectionStart, el.selectionEnd] : null;   // the commands do move on: what he typed, and where, stays
    let h = '', wire = () => {}; const q = (s) => box.querySelector(s), top = box.scrollTop;
    if (sel === 'valve') { const o = d.valve.open; h = `<h3>The valve</h3><p>${o ? 'Open. The brains and the knowledge of the core reach the assistant and every open door.' : 'Closed. The core is shut in. The assistant goes on with the offline brain, the apps with their own offline services.'}</p><div class="rw"><button class="btn ${o ? '' : 'go'}" data-a>${o ? 'Close the valve' : 'Open the valve'}</button></div>`;
      wire = () => { q('[data-a]').onclick = async () => { if (o && !await sure('Close the valve? The assistant and the apps will work offline until you open it.')) return; call('POST', '/valve', { open: !o }, o ? 'The valve is closed' : 'The valve is open'); }; }; }
    else if (sel === 'core') { h = `<h3>${esc(core)}</h3><p>Inside the wall: the brains and everything known. It leaves only through the valve.</p>${tick('mode', d.mode === 'online', 'Use the online brains')}<p style="margin-top:8px">Switched off, or when no brain answers, the offline brain does.</p>${d.waiting ? `<h4>Waiting for you</h4><p>${d.waiting} lesson${d.waiting > 1 ? 's' : ''} from the doors.</p>` : ''}<h4>Inside the core</h4>${links.map(([href, t]) => `<p><a href="${esc(href)}">${esc(t)}</a></p>`).join('')}`;
      wire = () => { q('[name=mode]').onchange = (e) => call('POST', '/brains', { mode: e.target.checked ? 'online' : 'offline' }, e.target.checked ? 'Online' : 'Offline brain'); }; }
    else if (sel === 'self') { h = `<h3>${esc(title)}</h3><p>She stands behind the valve, before every door: she hears, reads and commands each app as its door allows.</p><p>${d.valve.open ? 'The valve is open: she thinks with the brains of the core.' : 'The valve is closed: she goes on with the offline brain.'}</p>${self ? self.html() : ''}`; wire = () => { if (self) self.wire(box); }; }
    else if (sel === 'brain:offline') { h = '<h3>Offline brain</h3><p>Answers in code, without any key: the common questions and orders.</p><p>Each app has its own offline commands too.</p>'; }
    else if (sel.startsWith('brain:')) { const b = d.brains.find((x) => 'brain:' + x.id === sel);
      h = `<h3>${esc(b.name)}</h3><p>${b.key ? `Key ending in ${esc(b.key.last4)}, ${b.key.via === 'Deck' ? 'typed here' : 'from ' + ( b.key.via === 'server' ? 'the server settings' : 'another place')}.` : 'No key yet. Get one at ' + esc(b.where) + '.'}</p>${b.last && !b.last.ok ? `<p style="color:#ff9a96">${esc(b.last.error)}</p>` : ''}${tick('on', b.on, 'Use this brain')}
        <h4>Model</h4><input name="model" list="bpm" value="${esc(b.model)}" placeholder="the newest that answers" aria-label="Model"><datalist id="bpm">${b.models.map((m) => `<option value="${esc(m)}">`).join('')}</datalist>
        <h4>${b.key ? 'Replace the key' : 'Add the key'}</h4><form><input name="key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste the key" aria-label="API key"><div class="rw"><button class="btn go">Save and test</button>${b.key ? '<button type="button" class="btn" data-t>Test</button>' : ''}${b.key && b.key.via === 'Deck' ? '<button type="button" class="btn" data-rm>Remove</button>' : ''}</div></form>${b.hears ? '<p style="margin-top:12px">The only brain that hears your voice. Without it, type.</p>' : ''}`;
      const res = (r) => r && r.test && toast(r.test.ok ? `${b.name} answers in ${(r.test.ms / 1000).toFixed(1)} s` : r.test.error, r.test.ok ? 'ok' : 'bad');
      wire = () => { q('[name=on]').onchange = (e) => call('POST', '/brains', { on: { [b.id]: e.target.checked } }); q('[name=model]').onchange = (e) => call('POST', '/brains', { model: { [b.id]: e.target.value } }, 'Model saved');
        q('form').onsubmit = async (e) => { e.preventDefault(); const i = q('[name=key]'), key = i.value.trim(); if (!key) return; i.value = ''; i.blur(); toast('Testing…'); res(await call('POST', `/brains/${b.id}/key`, { key })); };
        const t = q('[data-t]'), rm = q('[data-rm]'); if (t) t.onclick = async () => { t.disabled = true; toast('Testing…'); res(await call('POST', `/brains/${b.id}/test`, {})); }; if (rm) rm.onclick = async () => { if (await sure(`Remove the ${b.name} key?`)) call('DELETE', `/brains/${b.id}/key`, null, 'Removed'); }; }; }
    else { const a = sel === 'new' ? { id: null, kind: 'key', name: '', apps: [], can: { knowledge: true, commands: true, match: true, learn: false, think: false }, criteria: '', active: true } : d.access.find((x) => x.id === sel); if (!a) { sel = null; return inspect(); }
      const key = a.kind === 'key', used = a.used ? `Used ${a.used} times, last ${new Date(a.last).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.` : 'Its app has not used the door yet.';
      if (!key && (!deeds || deeds.app !== a.apps[0])) { if (was !== sel) { find = ''; tab = 'cmd'; } openApp(a.apps[0]); }
      const head = key ? '' : `<div class="top">${gem(appOf(a.apps[0]), 76)}<div><h3>${esc(a.name)}</h3><p>${a.active ? 'The door is open' : 'Works offline'}</p></div></div><div class="tabs" role="tablist">${[['cmd', 'Commands'], ['cmb', 'Combinations'], ['rule', 'Rules']].map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
      const tabs = () => box.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; shown = ''; inspect(); }));
      if (!key && tab !== 'rule') { h = head + `<div data-body>${commandsHtml(a.apps[0])}</div>`; wire = () => { tabs(); if (deeds && !deeds.wait && !deeds.error) wireCommands(a.apps[0]); }; }
      else { h = `${key ? `<h3>${a.id ? esc(a.name) : 'New service'}</h3>` : head}<p>${!a.id ? 'Anything that is not in your list of apps: it gets its own door and its own key.' : key ? `Key ending in ${esc(a.last4)}. ${a.used ? used : 'Not used yet.'}` : (a.connected ? '' : 'Not connected yet. ') + used}</p>
        ${fresh ? `<h4>Its key, shown only now</h4><div class="key">${esc(fresh)}</div><div class="rw"><button class="btn go" data-copy>Copy</button></div>` : ''}
        ${a.id ? tick('active', a.active, 'The door is open') : ''}${key ? `<h4>Name</h4><input name="name" maxlength="60" value="${esc(a.name)}" aria-label="Name"><h4>For which apps</h4>${d.apps.map((x) => tick('app.' + x.id, a.apps.includes(x.id), x.name)).join('')}` : ''}
        <h4>What may pass</h4>${rules(a)}<h4>Its own criteria</h4><textarea name="criteria" rows="4" maxlength="2000" placeholder="For example: only short answers, never talk about prices." aria-label="Criteria">${esc(a.criteria)}</textarea>
        <div class="rw"><button class="btn go" data-s>${a.id ? 'Save' : 'Make the door'}</button>${key && a.id ? '<button class="btn" data-del>Delete</button>' : ''}</div>
        ${a.id ? `<details style="margin-top:16px"><summary style="cursor:pointer">As a file</summary><pre>${esc(JSON.stringify({ service: a.name, apps: a.apps, door: a.active ? 'open' : 'closed', may: a.can, criteria: a.criteria || null, address: base, key: key ? 'bbk_…' + a.last4 : 'its own token', whenClosed: 'its own offline services' }, null, 2))}</pre></details>` : ''}`;
      const read = () => ({ ...(a.id ? { id: a.id } : {}), can: Object.fromEntries([...box.querySelectorAll('[name^="can."]')].map((i) => [i.name.slice(4), i.checked])), criteria: q('[name=criteria]').value, ...(key ? { name: q('[name=name]').value, apps: [...box.querySelectorAll('[name^="app."]:checked')].map((i) => i.name.slice(4)) } : {}) });
      wire = () => { const act = q('[name=active]'); if (act) act.onchange = async () => {   // the switch takes along what is typed; if that is refused, the door alone
          deeds = null; const on = act.checked, said = on ? 'The door is open' : a.name + ' works offline now'; let r; try { r = await api('POST', '/access', { ...read(), active: on }); } catch { return call('POST', '/access', { id: a.id, active: on }, said); } d = r; draw(); toast(said, 'ok'); }; const cp = q('[data-copy]'); tabs(); if (cp) cp.onclick = () => navigator.clipboard.writeText(fresh).then(() => toast('Copied', 'ok'), () => toast('Select it and copy', 'bad'));
        q('[data-s]').onclick = async (e) => { const bt = e.currentTarget; if (bt.disabled) return; bt.disabled = true; const before = new Set(d.access.map((x) => x.id)); let r; try { r = await api('POST', '/access', read()); } catch (x) { toast(x.message, 'bad'); bt.disabled = false; return; }   // refused: what he typed stays
          d = r; deeds = null; if (r.key) { fresh = r.key; sel = (r.access.find((x) => !before.has(x.id)) || {}).id || null; } shown = ''; if (document.activeElement && box.contains(document.activeElement)) document.activeElement.blur(); draw(); toast('Saved', 'ok'); };
        const del = q('[data-del]'); if (del) del.onclick = async () => { if (await sure(`Delete the door of ${a.name}? Its key stops working at once.`)) { sel = null; call('DELETE', '/access/' + encodeURIComponent(a.id), null, 'Deleted'); } }; }; } }
    box.innerHTML = '<button class="x" aria-label="Close"><i class="ph ph-x"></i></button>' + h; box.hidden = false; q('.x').onclick = () => { sel = null; draw(); }; wire(); box.scrollTop = shown === sel ? top : 0; if (at) { const j = q(`[name="${at[0]}"]`); if (j) { j.focus({ preventScroll: true }); j.setSelectionRange(at[1], at[2]); } } if (shown !== sel && was !== sel) seen(); shown = was = sel;
  }
  function seen() {   // the chosen block stays beside its rules, never under them
    const p = pos[sel]; if (!p) return; const w = bp.clientWidth, h = bp.clientHeight, wide = w >= 700, x = cam.x + p[0] * cam.k, y = cam.y + p[1] * cam.k, r = wide ? w - 380 : w - 12, b = wide ? h - 12 : h - box.offsetHeight - 20;
    if (x + W * cam.k > r) cam.x -= x + W * cam.k - r; else if (x < 12) cam.x += 12 - x; if (y + H * cam.k > b) cam.y -= y + H * cam.k - b; else if (y < 12) cam.y += 12 - y; view();
  }
  const ro = new ResizeObserver(() => { if (d) view(); }); ro.observe(bp);
  return { load: async () => { d = await api('GET', '/'); draw(); fit(); dispatchEvent(new Event('babaroka-stage')); return d; }, state: () => d, select: (id) => { sel = id; draw(); } };
}
