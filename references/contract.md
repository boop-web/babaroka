# The contract

## The state the blueprint draws
`api('GET', '/')`, and every change below, returns it:

```json
{ "valve": { "open": true }, "layout": { "app:shop": [590, 0] }, "mode": "online", "now": "gemini", "waiting": 0,
  "brains": [{ "id": "gemini", "name": "Gemini", "on": true, "hears": true, "model": "", "models": ["…"], "where": "where to get a key",
               "key": { "last4": "abcd", "via": "Deck" }, "last": { "ok": true, "ms": 420, "error": null } }],
  "apps": [{ "id": "shop", "name": "Shop" }],
  "can": { "read": "let the core read its state", "command": "take commands from the core", "knowledge": "…", "think": "…" },
  "access": [{ "id": "app:shop", "kind": "app", "name": "Shop", "apps": ["shop"], "can": { "read": true }, "criteria": "", "active": true,
               "connected": true, "up": true, "last4": null, "used": 0, "last": null }] }
```
`now` is the brain that would answer, or `offline`. `kind` is `app`, or `key` for a service made in the blueprint.

## The changes
| call | body |
|---|---|
| `POST /valve` | `{open}` |
| `POST /layout` | `{layout: {id: [x, y]}}`, or `{layout: null}` to tidy up |
| `POST /brains` | any of `{mode: "online"\|"offline", order: [ids], on: {id: bool}, model: {id: name}}` |
| `POST /brains/:id/key` | `{key}`: tested, kept encrypted; a key that did not answer never replaces one that is there. Answers `{test: {ok, ms, error}, …state}` |
| `DELETE /brains/:id/key`, `POST /brains/:id/test` | |
| `POST /access` | `{id, active?, can?, criteria?}`; without `id` a new service `{name, apps, can, criteria}` answers `{key, …state}` once |
| `DELETE /access/:id` | only services with a key |

## Commands and combinations
| call | answers |
|---|---|
| `GET /app/:id` | `{app, name, closed, commands: [{key, name, icon, kind: "read"\|"act"\|"card", ask?, now?, absent?}], inside: [{say, what, more}], ready: [{name, steps}], combos: [{id, name, say, steps}]}` |
| `POST /do {app, key, wait?, hold?}` | `{ok, text, ms, running?, started?, busy?, unsure?}`; one command. The page runs a chain one command at a time |
| `POST /combos {name, say?, steps: [{app, key}]}`, `DELETE /combos/:id` | `{combos}` |

`card`: needs a stronger confirmation, so it never joins a chain. `ask`: it changes how the app works, so the page asks first.

A long command: answer `{running: true}` after about 45 s; the page asks again with `wait: true`, which never starts it a second time.
If the command only starts a job in the app, follow the job to its end; if you cannot, answer `started`, never "done".
Maintenance: `pause` and `resume` are the keys for it. When a chain stops between them, the page still sends `resume`. `hold` names the
apps the chain keeps in maintenance: if the server hears nothing more for 15 minutes (page closed, phone off), it sends `resume` itself.
Keep that in the database, so that it also works after a restart. An error carries the HTTP `status`, so the page can tell "signed out"
from "no connection".

## The door
`Authorization: Bearer <the app's token or a service's key>`

| call | rule |
|---|---|
| `GET /door` | who am I, my apps, my criteria, what I may do |
| `GET /door/knowledge?app=`, `GET /door/commands?app=` | `knowledge`, `commands` |
| `POST /door/match {app, say}` | `match` |
| `POST /door/learn {app, text}` | `learn`: waits for the owner |
| `POST /door/think {app, text}` | `think` |

401: unknown token. 403: this door may not do that. 423 `{offline: true}`: the door or the valve is closed. 429: too many.
