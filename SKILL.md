---
name: babaroka
description: Build or extend a system of several apps or services around one central assistant, with the "core, wall, valve, doors" architecture and a drag-and-drop blueprint to manage it. Use when someone wants one assistant that knows, watches and commands all their apps, wants one place for AI keys and models with an offline fallback, wants per-app access rules and a kill switch, or adds a new app to a system already built this way.
---

# Babaroka: one core, one wall, one valve, a door per app

```
brains ──> CORE ──> | wall | valve ──> ASSISTANT ──> door ──> app
                                                 ──> door ──> service
```

| part | what it is | the rule |
|---|---|---|
| Core | the brains, the keys and everything known | the only place that holds AI keys |
| Assistant | stands behind the valve, before every door | reads and commands each app as its door allows |
| Brains | AI providers in an order the owner sets | the first that answers wins; the last is always the offline brain |
| Offline brain | questions and orders matched in code | works with no key and no internet |
| Wall | the boundary | no app reaches the core, or another app, around it |
| Valve | one switch between the core and everything else | closed: no brain is asked; the assistant goes on with the offline brain, the apps with theirs |
| Door | one per app: rules, criteria, open / closed | closed means the app works offline, never that it breaks |

## Start

1. Ask for the assistant's name, the list of apps and which AI providers the owner has keys for. The owner types the keys into the
   blueprint; never ask for them in the chat and never write them to a file or a commit.
2. Look at what exists: how the apps authenticate, where secrets live, what an app can already report and do. Connect to that
   instead of adding a second way.
3. Show the idea with the example. It is in this skill's folder, not in the project: `README.md` there says how to start it.
4. Build in this order, each step working before the next: doors and valve, brains, offline brain, blueprint, the assistant's voice or
   figure.

## Build

- **Server**: `example/server.mjs` is a small working core without packages. Carry its rules over to the project's own framework, sign-in
  and database; do not add a second server next to an existing one. `README.md` lists what the example leaves out.
- **Blueprint**: copy `example/public/blueprint.js` as it is. `mountBlueprint(element, { api, toast, confirm, title, links, self })` needs one
  function, `api(method, path, body)`; `example/public/page.js` shows it. The data it expects is in `references/contract.md`.
- **Core to app**: put one function between the core and every app (`through` in the example). It asks the door and the rule before each
  call: a GET needs `read`, anything else `command`. It shows the app a secret that only this app and the core know
  (`Authorization: Bearer`, from the environment). The app refuses every order without it: `example/app.mjs`.
- **App to core**: each app uses its own token. Store only a hash of it.
- **Commands**: every app lists what can be done in it, in code (`ACTS` in the example), so the assistant has all of it without a brain and
  with the valve closed. Mark the harmless ones `safe: true`; anything unmarked is risky. The owner taps an app, runs a command, or chains
  several with + into a combination, also across apps. Saying a combination's name runs it. A chain stops at the first command that fails.

## Add an app to a system that already has this

1. Add it to the list of apps: its door appears, open, with the default rules. Give the core its address and its secret.
2. In the blueprint, under Rules: make its token and write its criteria.
3. In the app: on 423, 401, 403, 429, 5xx or a timeout use its own offline commands. The person sees no error.
4. Check: close its door. The app must still work, and the core must say that the door is closed.

## Rules that do not bend

- A risky command (it restarts, deletes, pays, sends, or nobody marked it) needs the owner's yes, door open or not. The server enforces
  it: it refuses with 409 and an id that is good once, for this one command and for a short time; the page asks and sends the id back.
- What an app teaches the core waits for the owner's approval; it could carry someone else's instructions.
- `think` (using the owner's AI keys) is off for every new door and has a limit.
- With the valve closed nothing is sent to a provider, not even to test a key.
- A key or token is shown once, when it is made. After that only its last 4 characters.
- The blueprint is for the owner only, behind the project's real sign-in. If that sign-in uses a cookie, a foreign site can send requests
  with it: set the cookie `SameSite=Strict`, accept only `application/json`, and refuse a foreign `Origin` or `Sec-Fetch-Site`.
- Count failed sign-ins per address, but look a token up first: wrong tries by someone else must never lock out a right one.
- When the stored rules cannot be read, start with every door closed. Never treat damage as a first start.
- Escape everything an app or a brain says before it goes into the page.

## Done when

`node example/test.mjs` proves these for the example, all but the last. Write the same checks for the project.

- [ ] With every AI key removed, the assistant still answers the common questions.
- [ ] With the first brain failing, the next one answers the same question.
- [ ] With the valve closed, no brain is asked and the assistant still answers offline.
- [ ] With the valve closed, a command and a saved combination still run through the open doors.
- [ ] With one door closed, that app works offline and the others notice nothing.
- [ ] An app's token opens no other app's door, and an app takes no order without the core's secret.
- [ ] A risky command does not run without a yes for exactly that command.
- [ ] A flood of wrong tokens locks out no right one, and a malformed request stops nothing.
- [ ] No key appears in any answer, in what the server prints or readable in the data file.
- [ ] No key is in a commit. No test does this one: look at the diff before every commit.
