# The contract

## The state the blueprint draws
`api('GET', '/')`, and every change below, returns it:

```json
{ "name": "Babaroka", "notice": null, "valve": { "open": true }, "layout": { "app:shop": [590, 0] }, "mode": "online", "now": "gemini", "waiting": 0,
  "brains": [{ "id": "gemini", "name": "Gemini", "on": true, "hears": false, "model": "", "models": ["…"], "where": "where to get a key",
               "key": { "last4": "abcd", "via": "page" }, "last": { "ok": true, "ms": 420, "error": null } }],
  "apps": [{ "id": "shop", "name": "Shop", "color": "#ff8a3d", "logo": "/shop.svg" }],
  "can": { "read": "let the core read its state", "command": "take commands from the core", "knowledge": "…", "think": "…" },
  "access": [{ "id": "app:shop", "kind": "app", "name": "Shop", "apps": ["shop"], "can": { "read": true }, "criteria": "", "active": true,
               "connected": true, "up": true, "last4": null, "used": 0, "last": null }] }
```

| field | meaning |
|---|---|
| `now` | the brain that would answer, or `offline` |
| `notice` | a sentence the owner must see, for example after a damaged data file; `POST /notice` takes it away |
| `waiting` | how many lessons wait for the owner |
| `key` | `null`: none. `via`: `page`, typed by the owner here, or `server`, from the server's own settings. `again: true`: it cannot be decrypted any more, so it has to be typed again |
| `hears` | optional: this brain understands a voice. The example never sends it |
| `color`, `logo` | optional: `#rrggbb`, and a picture from your own server |
| `kind` | `app`, or `key` for a service made in the blueprint |
| `up` | `true`, `false`, or `null` when nobody checks. The example does not check |
| `last4` | the end of the app's token or the service's key, `null` when there is none |

`api` gives back the answer as an object. When the server refuses, it throws an `Error` with the server's sentence as its message, the HTTP `status`, and
all fields of the answer (`confirm` below is one). So the page can tell "signed out" from "no connection".

## The changes
| call | body |
|---|---|
| `POST /valve` | `{open}` |
| `POST /layout` | `{layout: {id: [x, y]}}`, or `{layout: null}` to tidy up |
| `POST /brains` | any of `{mode: "online"\|"offline", order: [ids], on: {id: bool}, model: {id: name}}` |
| `POST /brains/:id/key` | `{key}`: tested, kept encrypted; a key that did not answer never replaces one that works. Answers `{test: {ok, ms, error, untested?}, …state}` |
| `DELETE /brains/:id/key`, `POST /brains/:id/test` | |
| `POST /access` | `{id, active?, can?, criteria?}`; without `id` a new service `{name, apps, can, criteria}` answers `{key, …state}` once |
| `DELETE /access/:id` | only services with a key |
| `POST /token/:app` | a new token for the app, the old one stops at once. Answers `{token, …state}` once |
| `POST /notice` | the owner has read it |

With the valve closed, or `mode` on `offline`, no provider is called. Then `POST /brains/:id/test` answers 423, a first key is kept with
`untested: true`, and a new key for a brain that has a working one is refused with 423.

Every call that changes something is `application/json`. Another `Content-Type` gets 415; a foreign `Origin` or `Sec-Fetch-Site` gets 403.
Ten wrong admin tokens from one address: 429 for that address, for 10 minutes.

## Lessons
| call | answers |
|---|---|
| `GET /lessons` | `{lessons: [{id, area, text, by, byName, active}]}`; `area` is the app it is for |
| `POST /lessons/:id {active: true}` | approved. `{lessons, …state}` |
| `DELETE /lessons/:id` | rejected, or removed later. `{lessons, …state}` |

## Commands and combinations
| call | answers |
|---|---|
| `GET /app/:id` | `{app, name, closed, commands: [{key, name, icon, kind: "read"\|"act"\|"card", ask?, now?, absent?}], inside: [{say, what, more}], ready: [{name, steps}], combos: [{id, name, say, steps}]}` |
| `POST /do {app, key, confirm?}` | `{ok, text, ms, closed?}`; one command. The page runs a chain one command at a time |
| `POST /combos {name, say?, steps: [{app, key}]}`, `DELETE /combos/:id` | `{combos}` |
| `POST /ask {text}` | the assistant: `{say, brain, combo?}`. With `combo` the page runs its steps |

A step is `{app, key, name, ask}`. `icon` is a name from `ICONS` in `blueprint.js`; an unknown one draws a dot.

`ask`: the command is risky, so the page asks first. The server does not rely on the page. Without a valid `confirm` it answers
409 `{error, confirm, app, key, name, seconds}` and runs nothing. The page sends the same command again with that `confirm`. The id is good
once, for exactly this command, for `seconds`. A command that nobody marked as safe is risky.

`card`: needs a stronger confirmation of your own, so it never joins a chain. Give `mountBlueprint` a function `card(command, app)`.

### Long commands and maintenance: in the blueprint, not in the example server
`POST /do` may also take `wait` and `hold`, and answer `running`, `started`, `busy` or `unsure`.

A long command: answer `{running: true}` after about 45 s; the page asks again with `wait: true`, which never starts it a second time.
If the command only starts a job in the app, follow the job to its end; if you cannot, answer `started`, never "done".
Maintenance: `pause` and `resume` are the keys for it. When a chain stops between them, the page still sends `resume`. `hold` names the
apps the chain keeps in maintenance: if the server hears nothing more for 15 minutes (page closed, phone off), it sends `resume` itself.
Keep that in the database, so that it also works after a restart. Mark `resume` as safe, or it waits for a yes that nobody gives.

## The core to an app
`Authorization: Bearer <the secret of this app>`, on every call, from the server's environment (`SHOP_SECRET`). The app compares it in constant
time and answers 401 to anything else. It never follows a redirect. The example calls `GET /health`, `POST /selftest` and `POST /cache/clear`;
the answer is a small JSON object, and `ok: false` in it means that the command failed.

## The door: an app to the core
`Authorization: Bearer <the app's token or a service's key>`

| call | rule |
|---|---|
| `GET /door` | who am I, my apps, my criteria, what I may do |
| `GET /door/knowledge?app=`, `GET /door/commands?app=` | `knowledge`, `commands` |
| `POST /door/match {app, say}` | `match` |
| `POST /door/learn {app, text}` | `learn`: waits for the owner |
| `POST /door/think {app, text}` | `think`: `{say, brain}`; `brain` is `offline` when no online brain answered |

400: malformed. 401: unknown token. 403: this door may not do that. 423 `{offline: true}`: the door or the valve is closed. 429: too many.
Whatever it is, the app goes on by itself. An unknown token counts against its address; a right one is never held up by that.
