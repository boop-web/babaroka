// The page around the blueprint: signing in, asking the owner, short messages. In your project your own page does this.
import { mountBlueprint } from './blueprint.js';

const $ = (id) => document.getElementById(id), STORE = 'core-admin';
let token = sessionStorage.getItem(STORE) || '', blueprint = null;   // it ends with this tab

const toast = (text, kind = '') => { const t = $('toast'); t.textContent = text; t.className = kind; clearTimeout(toast.timer); toast.timer = setTimeout(() => (t.textContent = ''), 4500); };

const sure = (text) => new Promise((resolve) => {   // yes or no; Escape is no
  const box = $('sure'); $('sure-text').textContent = text; box.returnValue = 'no';
  box.onclick = (e) => { const v = e.target.value; if (v) box.close(v); };
  box.onclose = () => resolve(box.returnValue === 'yes'); box.showModal();
});

function signIn(why = '') {
  token = ''; sessionStorage.removeItem(STORE); $('out').hidden = true; $('why').textContent = why; $('token').value = '';
  if (!$('signin').open) $('signin').showModal(); $('token').focus();
}

// what the blueprint needs: the answer as an object, or an Error that carries the fields of the answer and its status
async function api(method, path, body) {
  const r = await fetch('/admin' + path, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401) signIn(j.error); throw Object.assign(new Error(j.error || 'It answered ' + r.status), j, { status: r.status }); }
  return j;
}

async function start() {
  try {
    if (!blueprint) blueprint = mountBlueprint($('bp'), { api, toast, confirm: sure });
    const s = await blueprint.load(); document.title = $('bp').ariaLabel = `${s.name}: blueprint`; $('signin').close(); $('out').hidden = false; sessionStorage.setItem(STORE, token);
  } catch (e) { if (e.status !== 401) signIn(e.message); }
}

$('signin').addEventListener('cancel', (e) => e.preventDefault());
$('signin').querySelector('form').onsubmit = (e) => {
  e.preventDefault(); const typed = $('token').value.trim();
  if (!/^[\x21-\x7e]+$/.test(typed)) { $('why').textContent = 'A token has no spaces.'; return; }
  token = typed; start();
};
$('out').onclick = () => { signIn(); location.reload(); };
if (token) start(); else signIn();
