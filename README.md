# Babaroka

A skill for Claude Code: one assistant at the centre of all your apps, a wall around it, one valve, and a door with its own rules for each app. You manage it by dragging blocks on a blueprint. A small working example without any package is included.

```
brains ──> CORE ──> | wall | valve ──> ASSISTANT ──> door ──> app
                                                 ──> door ──> service
```

## Install

macOS and Linux:

```sh
git clone https://github.com/boop-web/babaroka ~/.claude/skills/babaroka
```

Windows (PowerShell):

```powershell
git clone https://github.com/boop-web/babaroka "$HOME\.claude\skills\babaroka"
```

Then open Claude Code in your project and ask: "build my system with babaroka".

## See the example

You need Node 20.6 or newer, nothing else. The example wants an admin token: **16 to 300 characters, no spaces**. These lines make one and show it.

macOS and Linux:

```sh
cd ~/.claude/skills/babaroka
export ADMIN_TOKEN=$(node -p "require('crypto').randomBytes(24).toString('base64url')")
echo $ADMIN_TOKEN
node example/server.mjs
```

Windows (PowerShell):

```powershell
cd "$HOME\.claude\skills\babaroka"
$env:ADMIN_TOKEN = node -p "require('crypto').randomBytes(24).toString('base64url')"
$env:ADMIN_TOKEN
node example/server.mjs
```

Open http://localhost:4900 and sign in with the token. Drag an app into the lower field to close its door, press the valve, press a block to see its rules.

### Connect a small app

`example/app.mjs` is one app, as small as it gets: it takes orders from the core only, and goes on alone when its door is closed. Stop the server and start both, each in its own terminal. Both need the same `SHOP_SECRET` (made like the admin token); the server also needs your `ADMIN_TOKEN` again.

```sh
# macOS and Linux
SHOP_SECRET=<secret> node example/app.mjs shop
SHOP_SECRET=<secret> SHOP_URL=http://127.0.0.1:4911 node example/server.mjs
```

```powershell
# PowerShell: the app
$env:SHOP_SECRET = "<secret>"; node example/app.mjs shop
# PowerShell: the server
$env:SHOP_SECRET = "<secret>"; $env:SHOP_URL = "http://127.0.0.1:4911"; node example/server.mjs
```

The other way, from the app to the core: in the blueprint press the app, then Rules, then "Make its token", and start the app with `SHOP_TOKEN=<token>`. With "Ask a brain" allowed there and a key typed into a brain, http://127.0.0.1:4911/say?text=hello is answered by that brain. Close the door, and the app answers by itself.

## Check it

```sh
node example/test.mjs
```

It starts the real server with small apps and fake brains on free ports, needs no key and no internet, takes less than half a minute and leaves nothing behind.

## Settings

All are environment variables. You can also write them into a file, one `NAME=value` per line, and start with `node --env-file=my.env example/server.mjs`. Never commit that file.

| variable | what it does | if it is not set |
|---|---|---|
| `ADMIN_TOKEN` | signs the owner in. 16 to 300 characters, no spaces | the server does not start |
| `CENTER_SECRET` | encrypts the AI keys in the data file. Same rule as the token. After a change the keys have to be typed again | `ADMIN_TOKEN` is used, so a new admin token means typing the keys again |
| `SHOP_URL`, `HOME_URL`, `NOTES_URL` | where each app listens. Use https unless it is on the same machine or in a private network | the app is shown as not connected |
| `SHOP_SECRET`, `HOME_SECRET`, `NOTES_SECRET` | what the core shows to that app in every order. Same rule as the token | needed as soon as the address is set |
| `ASSISTANT_NAME` | the name of your assistant | `Babaroka` |
| `PORT` | 0 takes any free one | `4900` |
| `HOST` | the address to listen on | `127.0.0.1`, this machine only |
| `DATA_FILE` | where rules, lessons and encrypted keys are kept | `example/data.json` |
| `TRUST_PROXY` | how many reverse proxies stand in front, for example `1` | `0`: the header `X-Forwarded-For` is ignored |
| `PUBLIC_ORIGIN` | the address in the browser, for example `https://core.example.com` | the page must have the same host as the `Host` header |
| `CONFIRM_SECONDS` | how long a yes to a risky command is good, 1 to 600 | `60` |
| `BRAIN_GEMINI_URL`, `BRAIN_NVIDIA_URL`, `BRAIN_OPENSCALE_URL` | another address for a provider; http only on this machine. The test uses it | the provider's own address |

The apps, brains, commands and offline answers are lists at the top of `example/server.mjs`. Model names change often: type another one in the blueprint when a provider retires one.

### Behind a reverse proxy

Let the proxy do HTTPS, set `TRUST_PROXY=1` and `PUBLIC_ORIGIN`, and keep `HOST` as it is. The proxy must set or extend `X-Forwarded-For`. Without `TRUST_PROXY` all callers count as one address: then ten wrong admin tokens from anybody make the owner wait 10 minutes too. The tokens of apps are never held up by wrong tries of others.

## What the example does

- Brains in your order with failover, and an offline brain in code that needs no key.
- One valve. Closed, no provider is called at all: no question, no key test. A question that is under way is cut off.
- A door per app with its own rules, criteria and token, and extra services with a key of their own.
- Commands and saved combinations. A risky one runs only after your yes, and the server checks that.
- Lessons that apps propose. You approve or reject them in the block "Core".
- AI keys encrypted (AES-256-GCM), tokens kept only as a hash, a strict Content-Security-Policy, nothing loaded from outside.
- A damaged data file is put aside as `data.json.damaged-<time>`, and the server starts with every door closed.

## What it does not do

- It is an example, not a product: one owner with one token, one process, a file instead of a database, no HTTPS of its own.
- No voice, no figure, no memory of a conversation: every question stands alone.
- It does not watch the apps by itself. You see an app's health when you ask for it.
- No long-running commands and no maintenance mode. `wait`, `hold`, `pause` and `resume` in `references/contract.md` are supported by the blueprint, not by this server.

## Licence

MIT, see `LICENSE`.
