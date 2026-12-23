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
| Assistant | stands behind the valve, before every door | hears, reads and commands each app as its door allows |
| Brains | AI providers in an order the owner sets | the first that answers wins; the last is always the offline brain |
| Offline brain | questions and orders matched in code | works with no key and no internet |
| Wall | the boundary | no app reaches the core, or another app, around it |
| Valve | one switch between the core and everything else | closed: the assistant goes on with the offline brain, the apps with theirs |
| Door | one per app: rules, criteria, open / closed | closed means the app works offline, never that it breaks |

## Start

1. Ask for the assistant's name, the list of apps and which AI keys the owner has. The owner types keys in himself; never ask for
   them in the chat and never write them to a file or a commit.
2. Look at what exists: how the apps authenticate, where secrets live, what an app can already report and do. Connect to that
   instead of adding a second way.
3. Run the example to show the idea: `ADMIN_TOKEN=<any long text> node example/server.mjs`, then open http://localhost:4900.
4. Build in this order, each step working before the next: doors and valve, brains, offline brain, blueprint, the assistant's voice or
   figure.

## Build

- **Server**: `example/server.mjs` is the smallest complete version, without packages. Carry its rules over to the project's own
  framework and database; do not add a second server next to an existing one.
- **Blueprint**: copy `example/public/blueprint.js` as it is. `mountBlueprint(element, { api, title, links, self })` needs one function,
  `api(method, path, body)`. The data it expects is in `references/contract.md`.
- **Core to app**: put one function between the core and every app (`through` in the example). It asks the door and the rule
  before each call. A GET needs `read`, anything else `command`.
- **App to core**: each app uses its own token. Store only a hash of it.

- **Commands**: every app lists what can be done in it, in code (`ACTS` in the example), so the assistant has all of it without a brain and
  with the valve closed. The owner taps an app, sees its commands, runs one, or chains them with + into a combination, also across
  apps. A saved combination answers to its name. A chain stops at the first command that fails.

## Add an app to a system that already has this

1. Add it to the list of apps: its door appears, open, with the default rules.
2. Give it its own token and its criteria.
3. In the app: on 423, 401, 429, 5xx or a timeout use its own offline commands. The person sees no error.
4. Check: close its door. The app must still work, and the core must say that the door is closed.

## Rules that do not bend

- An action that restarts, deletes, pays or sends still needs the owner's confirmation, door open or not.
- What an app teaches the core waits for the owner's approval; it could carry someone else's instructions.
- `think` (using the owner's AI keys) is off for every new door and has a limit.
- A key is shown once, when it is made. After that only its last 4 characters.
- The blueprint is for the owner only, behind the project's real sign-in.

## Done when

- [ ] With every AI key removed, the assistant still answers the common questions.
- [ ] With the first brain failing, the next one answers in the same conversation.
- [ ] With the valve closed, a command and a saved combination still run through the open doors.
- [ ] With one door closed, that app works offline and the others notice nothing.
- [ ] With the valve closed, no brain is asked and nothing leaves the core; the assistant still answers offline.
- [ ] An app's token opens no other app's door.
- [ ] No key appears in any answer, log or commit.
