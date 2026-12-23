/* The blueprint: core - wall - tunnel with a valve - one door per service (references/contract.md).
   mountBlueprint(el, { api(method, path, body) -> the centre's state, toast(text, kind), confirm(text), links, self }) draws it and keeps it
   true: every drag, switch and rule is a call to the centre, and what comes back is what is shown. No framework, no build. */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const W = 236, H = 80, CAN_ICON = { read: 'eye', command: 'paper-plane-tilt', knowledge: 'book-open', commands: 'list-bullets', match: 'lightning', learn: 'graduation-cap', think: 'brain' };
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
.bp .n.core { width: 250px; } .bp .n.in0 { width: 200px; } .bp .n.core .h { font-size: 19px; padding: 14px 16px 10px; } .bp .n.core .b { padding: 2px 16px 14px; white-space: normal; font-size: 15px; } .bp .stage { position: absolute; left: 0; top: 0; width: 210px; height: 260px; } .bp .stage .bbk { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; }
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

export function mountBlueprint(el, { api, toast = () => {}, confirm: sure = async () => true, links = [], self = null, core = 'Core', title = 'Babaroka' }) {
  if (!document.getElementById('bp-css')) document.head.insertAdjacentHTML('beforeend', `<style id="bp-css">${CSS}</style>`);
  el.innerHTML = '<div class="bp" role="application" aria-label="Blueprint"><canvas class="grid0"></canvas><div class="world"><svg class="w" width="1" height="1"></svg><div class="ns"></div><div class="stage"></div></div><div class="tb"><button data-z="1" aria-label="Closer">+</button><button data-z="-1" aria-label="Further">−</button><button data-z="0">Fit</button><button data-z="r">Tidy up</button><button data-z="k">+ Service</button></div><section class="in" hidden aria-live="polite"></section></div>';
  const bp = el.firstChild, world = bp.querySelector('.world'), svg = bp.querySelector('svg.w'), ns = bp.querySelector('.ns'), box = bp.querySelector('.in'), stage = bp.querySelector('.stage'), grid = bp.querySelector('canvas');
  let d = null, pos = {}, cam = { x: 0, y: 0, k: .8 }, sel = null, zone = null, fresh = null, moved = false;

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
    if (e.target.closest('.in, .tb, .stage')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { drag = null; const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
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
    if (a && a.active === z) { await call('POST', '/access', { id: a.id, active: !z }, z ? a.name + ' works offline now' : a.name + ' is connected'); } else draw();
  }
  bp.addEventListener('pointerup', drop); bp.addEventListener('pointercancel', drop);
  bp.addEventListener('click', (e) => { const n = e.target.closest('.n'); if (n && e.detail === 0) { sel = n.dataset.id; fresh = null; draw(); const x = box.querySelector('.x'); if (x) x.focus(); } });   // the keyboard
  bp.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel) { e.stopPropagation(); const id = sel; sel = null; draw(); const n = [...ns.children].find((x) => x.dataset.id === id); if (n) n.focus(); } });
  bp.addEventListener('wheel', (e) => { if (e.target.closest('.in')) return; e.preventDefault(); const r = bp.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0012), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  bp.querySelector('.tb').onclick = (e) => { const z = e.target.dataset.z; if (z === '1' || z === '-1') zoom(z === '1' ? 1.25 : .8); else if (z === '0') fit(); else if (z === 'r') { d.layout = {}; api('POST', '/layout', { layout: null }).catch((x) => toast(x.message, 'bad')); draw(); fit(); } else if (z === 'k') { sel = 'new'; fresh = null; draw(); } };

  // ---------- the rules of one block ----------
  let shown = '';
  const tick = (name, on, text) => `<label class="t"><span>${esc(text)}</span><input type="checkbox" name="${esc(name)}" ${on ? 'checked' : ''}></label>`;
  const rules = (a) => Object.entries(d.can).filter(([k]) => a.kind !== 'key' || !['read', 'command'].includes(k)).map(([k, t]) => tick('can.' + k, a.can[k], t[0].toUpperCase() + t.slice(1))).join('');
  const base = location.origin + '/door';
  function inspect() {
    if (!sel) { box.hidden = true; shown = ''; return; }
    if (shown === sel && box.contains(document.activeElement) && /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox') return;   // never under someone's fingers
    let h = '', wire = () => {}; const q = (s) => box.querySelector(s), top = box.scrollTop;
    if (sel === 'valve') { const o = d.valve.open; h = `<h3>The valve</h3><p>${o ? 'Open. The brains and the knowledge of the core reach the assistant and every open door.' : 'Closed. The core is shut in. The assistant goes on with the offline brain, the apps with their own offline services.'}</p><div class="rw"><button class="btn ${o ? '' : 'go'}" data-a>${o ? 'Close the valve' : 'Open the valve'}</button></div>`;
      wire = () => { q('[data-a]').onclick = async () => { if (o && !await sure('Close the valve? The assistant and the apps will work offline until you open it.')) return; call('POST', '/valve', { open: !o }, o ? 'The valve is closed' : 'The valve is open'); }; }; }
    else if (sel === 'core') { h = `<h3>${esc(core)}</h3><p>Inside the wall: the brains and everything known. It leaves only through the valve.</p>${tick('mode', d.mode === 'online', 'Use the online brains')}<p style="margin-top:8px">Switched off, or when no brain answers, the offline brain does.</p>${d.waiting ? `<h4>Waiting for you</h4><p>${d.waiting} lesson${d.waiting > 1 ? 's' : ''} from the doors.</p>` : ''}<h4>Inside the core</h4>${links.map(([href, t]) => `<p><a href="${esc(href)}">${esc(t)}</a></p>`).join('')}`;
      wire = () => { q('[name=mode]').onchange = (e) => call('POST', '/brains', { mode: e.target.checked ? 'online' : 'offline' }, e.target.checked ? 'Online' : 'Offline brain'); }; }
    else if (sel === 'self') { h = `<h3>${esc(title)}</h3><p>She stands behind the valve, before every door: she hears, reads and commands each app as its door allows.</p><p>${d.valve.open ? 'The valve is open: she thinks with the brains of the core.' : 'The valve is closed: she goes on with the offline brain.'}</p>${self ? self.html() : ''}`; wire = () => { if (self) self.wire(box); }; }
    else if (sel === 'brain:offline') { h = '<h3>Offline brain</h3><p>Answers in code, without any key: the common questions and orders.</p><p>Each app has its own offline commands too.</p>'; }
    else if (sel.startsWith('brain:')) { const b = d.brains.find((x) => 'brain:' + x.id === sel);
      h = `<h3>${esc(b.name)}</h3><p>${b.key ? `Key ending in ${esc(b.key.last4)},, kept encrypted.` : 'No key yet. Get one at ' + esc(b.where) + '.'}</p>${b.last && !b.last.ok ? `<p style="color:#ff9a96">${esc(b.last.error)}</p>` : ''}${tick('on', b.on, 'Use this brain')}
        <h4>Model</h4><input name="model" list="bpm" value="${esc(b.model)}" placeholder="the newest that answers" aria-label="Model"><datalist id="bpm">${b.models.map((m) => `<option value="${esc(m)}">`).join('')}</datalist>
        <h4>${b.key ? 'Replace the key' : 'Add the key'}</h4><form><input name="key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste the key" aria-label="API key"><div class="rw"><button class="btn go">Save and test</button>${b.key ? '<button type="button" class="btn" data-t>Test</button>' : ''}${b.key && b.key.via === 'Deck' ? '<button type="button" class="btn" data-rm>Remove</button>' : ''}</div></form>${b.hears ? '<p style="margin-top:12px">The only brain that hears your voice. Without it, type.</p>' : ''}`;
      const res = (r) => r && r.test && toast(r.test.ok ? `${b.name} answers in ${(r.test.ms / 1000).toFixed(1)} s` : r.test.error, r.test.ok ? 'ok' : 'bad');
      wire = () => { q('[name=on]').onchange = (e) => call('POST', '/brains', { on: { [b.id]: e.target.checked } }); q('[name=model]').onchange = (e) => call('POST', '/brains', { model: { [b.id]: e.target.value } }, 'Model saved');
        q('form').onsubmit = async (e) => { e.preventDefault(); const i = q('[name=key]'), key = i.value.trim(); if (!key) return; i.value = ''; i.blur(); toast('Testing…'); res(await call('POST', `/brains/${b.id}/key`, { key })); };
        const t = q('[data-t]'), rm = q('[data-rm]'); if (t) t.onclick = async () => { t.disabled = true; toast('Testing…'); res(await call('POST', `/brains/${b.id}/test`, {})); }; if (rm) rm.onclick = async () => { if (await sure(`Remove the ${b.name} key?`)) call('DELETE', `/brains/${b.id}/key`, null, 'Removed'); }; }; }
    else { const a = sel === 'new' ? { id: null, kind: 'key', name: '', apps: [], can: { knowledge: true, commands: true, match: true, learn: false, think: false }, criteria: '', active: true } : d.access.find((x) => x.id === sel); if (!a) { sel = null; return inspect(); }
      const key = a.kind === 'key', used = a.used ? `Used ${a.used} times, last ${new Date(a.last).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.` : 'Its app has not used the door yet.';
      h = `<h3>${a.id ? esc(a.name) : 'New service'}</h3><p>${!a.id ? 'Anything that is not in your list of apps: it gets its own door and its own key.' : key ? `Key ending in ${esc(a.last4)}. ${a.used ? used : 'Not used yet.'}` : (a.connected ? '' : 'Not connected yet. ') + used}</p>
        ${fresh ? `<h4>Its key, shown only now</h4><div class="key">${esc(fresh)}</div><div class="rw"><button class="btn go" data-copy>Copy</button></div>` : ''}
        ${a.id ? tick('active', a.active, 'The door is open') : ''}${key ? `<h4>Name</h4><input name="name" maxlength="60" value="${esc(a.name)}" aria-label="Name"><h4>For which apps</h4>${d.apps.map((x) => tick('app.' + x.id, a.apps.includes(x.id), x.name)).join('')}` : ''}
        <h4>What may pass</h4>${rules(a)}<h4>Its own criteria</h4><textarea name="criteria" rows="4" maxlength="2000" placeholder="For example: only short answers, never talk about prices." aria-label="Criteria">${esc(a.criteria)}</textarea>
        <div class="rw"><button class="btn go" data-s>${a.id ? 'Save' : 'Make the door'}</button>${key && a.id ? '<button class="btn" data-del>Delete</button>' : ''}</div>
        ${a.id ? `<details style="margin-top:16px"><summary style="cursor:pointer">As a file</summary><pre>${esc(JSON.stringify({ service: a.name, apps: a.apps, door: a.active ? 'open' : 'closed', may: a.can, criteria: a.criteria || null, address: base, key: key ? 'bbk_…' + a.last4 : 'its own token', whenClosed: 'its own offline services' }, null, 2))}</pre></details>` : ''}`;
      const read = () => ({ ...(a.id ? { id: a.id } : {}), can: Object.fromEntries([...box.querySelectorAll('[name^="can."]')].map((i) => [i.name.slice(4), i.checked])), criteria: q('[name=criteria]').value, ...(key ? { name: q('[name=name]').value, apps: [...box.querySelectorAll('[name^="app."]:checked')].map((i) => i.name.slice(4)) } : {}) });
      wire = () => { const act = q('[name=active]'); if (act) act.onchange = () => call('POST', '/access', { id: a.id, active: act.checked }, act.checked ? 'The door is open' : a.name + ' works offline now'); const cp = q('[data-copy]'); if (cp) cp.onclick = () => navigator.clipboard.writeText(fresh).then(() => toast('Copied', 'ok'), () => toast('Select it and copy', 'bad'));
        q('[data-s]').onclick = async (e) => { e.target.focus(); const before = new Set(d.access.map((x) => x.id)), r = await call('POST', '/access', read(), 'Saved'); if (r && r.key) { fresh = r.key; sel = (r.access.find((x) => !before.has(x.id)) || {}).id || null; draw(); } };
        const del = q('[data-del]'); if (del) del.onclick = async () => { if (await sure(`Delete the door of ${a.name}? Its key stops working at once.`)) { sel = null; call('DELETE', '/access/' + encodeURIComponent(a.id), null, 'Deleted'); } }; }; }
    box.innerHTML = '<button class="x" aria-label="Close"><i class="ph ph-x"></i></button>' + h; box.hidden = false; q('.x').onclick = () => { sel = null; draw(); }; wire(); box.scrollTop = shown === sel ? top : 0; if (shown !== sel) seen(); shown = sel;
  }
  function seen() {   // the chosen block stays beside its rules, never under them
    const p = pos[sel]; if (!p) return; const w = bp.clientWidth, h = bp.clientHeight, wide = w >= 700, x = cam.x + p[0] * cam.k, y = cam.y + p[1] * cam.k, r = wide ? w - 380 : w - 12, b = wide ? h - 12 : h - box.offsetHeight - 20;
    if (x + W * cam.k > r) cam.x -= x + W * cam.k - r; else if (x < 12) cam.x += 12 - x; if (y + H * cam.k > b) cam.y -= y + H * cam.k - b; else if (y < 12) cam.y += 12 - y; view();
  }
  const ro = new ResizeObserver(() => { if (d) view(); }); ro.observe(bp);
  return { load: async () => { d = await api('GET', '/'); draw(); fit(); dispatchEvent(new Event('babaroka-stage')); return d; }, state: () => d, select: (id) => { sel = id; draw(); } };
}
