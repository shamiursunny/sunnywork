# Code map — how to change this app

Do **not** comment every source line. This file is the human/AI guide. Open only the file you need. Follow `TASKS.md` Remaining[0].

Product: Make-style visual automations. State lives in the browser (Zustand + persist). Sign-in is real (Google, X, email).

---

## How a change should flow

1. Read `TASKS.md` Remaining[0] — not this whole repo.
2. Find the file in the tables below.
3. Edit that file (and its types if the shape of data changes).
4. Check the item off in `TASKS.md`.

Never edit `src/lib/auth/` except `email-password.ts`. Never add Facebook/LinkedIn/GitHub/Apple login.

---

## Runtime path

```
Browser
  routes (TanStack Start file routes)
    marketing pages  →  /login  →  /org/* (gated)
  OrgShell           →  ClientGate (hydrate persist) + scheduler + ⌘K
  Zustand store      →  engine.runScenario  →  catalog executors
  localStorage key   `make-workspace-v1` (debounced)
```

Trigger: **Run once**, webhook test, or live scheduler (only while the tab is open).

---

## `src/lib/make/` — domain (start here for behavior)

| File | What it is | Change this when |
|---|---|---|
| `types.ts` | Scenario, module, edge, store, connection, execution | New field on a module/scenario |
| `catalog.ts` | Apps + modules + `appNeedsConnection` | Add/edit a module or app |
| `engine.ts` | Graph runner, bundles, commit/rollback, connections | How a run executes |
| `mapper.ts` | `{{1.field}}` interpolation | Mapping syntax |
| `functions.ts` | `if`, `formatDate`, `get`, … | New mapping function |
| `filters.ts` | AND/OR route filters | Filter operators |
| `schema.ts` | Sample payload → field tree | Determine structure |
| `store.ts` | Zustand actions + persist | New workspace action |
| `seed.ts` | Sample scenarios/connections/stores | Demo data |
| `templates.ts` | Template gallery | New template |
| `layout.ts` | Align, clone, snapshots | Canvas geometry |
| `ids.ts` | `uid("scn")` | ID prefix |
| `values.ts` | Coercion helpers | Parsing values |
| `server-fns.ts` | HTTP proxy / Grok server calls | Real outbound HTTP |

---

## `src/components/builder/` — scenario editor

| File | What it is | Change this when |
|---|---|---|
| `canvas.tsx` | Pan/zoom, drag (local, commit on pointer up), edges | Canvas UX |
| `module-node.tsx` | Circular module chip | Module look |
| `config-panel.tsx` | Params, connection, mapper, error handler, routes | Inspector fields |
| `mapper-panel.tsx` | Click fields / functions into inputs | Mapping UI |
| `filter-editor.tsx` | Route conditions | Filter UI |
| `picker.tsx` | Add-module catalog | Picker list |
| `run-inspector.tsx` | Per-step I/O, retry | Execution drawer |
| `maia.tsx` | In-editor assistant panel | Maia copy |

Editor route: `src/routes/org/scenarios.$id.tsx` (Run once, undo, notes, versions, payload).

---

## `src/components/org/` — workspace chrome

| File | What it is |
|---|---|
| `shell.tsx` | Sidebar, auth gate, credits, editor vs list layout |
| `account-menu.tsx` | Avatar, Profile, **Sign out** (`signOut("/login")`) |
| `client-gate.tsx` | Wait for persist hydrate |
| `scheduler.tsx` | 20s tick; store skips if nothing is scheduled |
| `command-palette.tsx` | ⌘K jump |

---

## `src/routes/` — pages

| Path | File | Notes |
|---|---|---|
| `/` `/product` `/apps` `/templates` `/pricing` | `index.tsx`, `product.tsx`, … | Marketing |
| `/login` | `login.tsx` | Google, X, email/password |
| `/api/auth/*` | `api/auth/$.ts` | Better Auth (do not rewrite) |
| `/org` | `org/route.tsx` → `OrgShell` | Gate + chrome |
| `/org` list | `org/index.tsx` | Scenarios table |
| `/org/scenarios/:id` | `org/scenarios.$id.tsx` | Visual builder |
| `/org/settings` | `org/settings.tsx` | Profile, org name, timezone |
| `/org/connections` | `org/connections.tsx` | Bindable accounts |
| `/org/datastores` | `org/datastores.tsx` | Unique key, add/edit/delete |
| `/org/webhooks` | `org/webhooks.tsx` | Token + field tree |
| `/org/history` | `org/history.tsx` | Past runs |
| `/org/grid` `templates` `agents` `keys` | matching files | Workspace extras |

Root document: `src/routes/__root.tsx` (fonts are **system**, not Google).

---

## Auth (frozen)

- Enable flag: no `VITE_AUTH_ENABLED=false` in `.grok/app-env.json`.
- Client: `src/lib/auth/client.ts` — `signIn`, `signOut` (never `authClient.signOut()`).
- Gates: `src/lib/auth/gates.tsx` — `RedirectToSignIn`, `SignedIn`, `SignedOut`.
- Email switch: `src/lib/auth/email-password.ts` only.

---

## Persist

`useMakeStore` in `store.ts`. Debounced 400ms. Caps: 20 executions, 8 versions/scenario. Drag does **not** write until pointer up.

---

## Out of scope (do not build)

Real Slack/Gmail OAuth, public Make API, teams, 1,000 apps, extra social providers, cron when the tab is closed, line-by-line source comments.
