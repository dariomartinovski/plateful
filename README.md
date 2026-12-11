# Plateful

A personal meal planner: collect dishes, plan them on a calendar, get an explained shopping list.
See [docs/](docs/) for the product spec and implementation plan.

**Stack:** React + TypeScript (Vite), Tailwind CSS, React Router, date-fns, react-select, dnd-kit,
Firebase (Google Auth, Firestore with offline persistence, Hosting), vite-plugin-pwa, Vitest.

It is an installable PWA: it opens offline, follows the system dark mode, and shows a
"New version available" prompt after a deploy.

## Setup

Requires Node 20.19+ (developed on Node 24).

1. **Install dependencies**

   ```sh
   npm install
   ```

2. **Fill in `.env.local`**

   `.env.local` is git-ignored and already exists with empty values (if not, copy `.env.example`).
   Fill it in from Firebase console → Project settings → General → Your apps → your web app:

   ```sh
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_STORAGE_BUCKET=your-project-id.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

   Until every value is set, the app shows a "Firebase is not configured" screen listing what is missing.

3. **Project id for deploys**

   `.firebaserc` holds the Firebase project id (`plateful-ff9f6`). Change it if you deploy to
   another project.

4. **Run the dev server**

   ```sh
   npm run dev
   ```

   Open http://localhost:5173 and sign in with Google. `localhost` is an authorised sign-in
   domain by default.

## Scripts

| Command                  | What it does                                                   |
| ------------------------ | -------------------------------------------------------------- |
| `npm run dev`            | Start the Vite dev server (no service worker in dev)           |
| `npm run dev:emulators`  | The dev server against the local emulators (`.env.emulators`)  |
| `npm run build`          | Type-check and build to `dist/` (with the service worker)      |
| `npm run preview`        | Serve the built `dist/` at http://localhost:4173 (PWA testing) |
| `npm test`               | Run the Vitest tests once (`test:watch` to watch)              |
| `npm run test:rules`     | Rules tests + household flow tests in the Firestore emulator   |
| `npm run emulators`      | Start the Firestore + Auth emulators (UI at localhost:4000)    |
| `npm run migrate`        | Copy old `users/{uid}` data into households (dry run default)  |
| `npm run lint`           | Run ESLint                                                     |
| `npm run typecheck`      | Type-check only                                                |
| `npm run format`         | Format everything with Prettier                                |
| `npm run icons`          | Regenerate the PWA icons in `public/` from `public/icon.svg`   |
| `npm run deploy`         | Test, build, then deploy Hosting + Firestore rules and indexes |
| `npm run deploy:hosting` | Test, build, then deploy Hosting only                          |

## Deploy

The Firebase CLI is a dev dependency, so use it through `npx`:

```sh
npx firebase login      # once per machine
npm run deploy          # tests → build → firebase deploy --only hosting,firestore:rules,firestore:indexes
```

The site is served at `https://plateful-ff9f6.web.app` (and `.firebaseapp.com`).

What gets deployed:

- **Hosting** (`firebase.json`): serves `dist/`, rewrites every path to `index.html` (SPA).
  Hashed files in `/assets/` are cached for a year (`immutable`); `index.html`, `sw.js`,
  `workbox-*.js`, `registerSW.js` and `manifest.webmanifest` are `no-cache`, so a deploy is picked
  up on the next visit. Icons are cached for a day.
- **Firestore rules** (`firestore.rules`, the file `firebase.json` points at): household data is
  readable and writable by the household's members; `users/{uid}` is private to that person; the
  old pre-household paths are read-only; everything else is denied. See
  [Data structure](#data-structure-households) and [Rules tests](#rules-tests).
- **Firestore indexes** (`firestore.indexes.json`): empty. Every query uses single-field indexes
  (date range on `plan`, two equalities on `checks`), which Firestore creates automatically.

Check the rules compile without deploying: `npx firebase deploy --only firestore:rules --dry-run`.

After a deploy, open the app: an installed copy shows **New version available · Reload** within an
hour (or on its next start).

If you add a custom domain later, add it under Authentication → Settings → Authorised domains,
or Google sign-in will be refused there.

## Data structure (households)

Shared data belongs to a **household** of up to 10 people. Every person belongs to exactly one;
a solo user has a household of one (id = their uid), created at first sign-in.

```
households/{hid}                 { name, ownerUid, memberUids[], inviteCode: null, createdAt }
  members/{uid}                  { displayName, role: "owner" | "member", joinedAt, joinCode? }
  private/invite                 { code }                     owner only
  ingredients/{id}               shared
  dishes/{id}                    shared; ownerUid, ownerName
  plan/{id}                      shared; addedByUid
  checks/{id}                    shared
  settings/main                  { slots, weekStart, defaultRange }   shared

invites/{code}                   { householdId }   get by exact id only, never listed

users/{uid}                      { displayName, householdId }          private
  settings/personal              { showBreakdown, showStaples }        private
  devices/{id}                   (later: notifications)

users/{uid}/ingredients, dishes, plan, checks, settings/main
                                 OLD (Phases 0–6): read-only backup, no longer used by the app
```

- Household ids are the person's uid (the solo household) or `<uid>_<random>` (a new personal
  household, e.g. after transferring ownership and leaving).
- `HouseholdProvider` listens to `users/{uid}` live and switches household when `householdId`
  changes (the whole signed-in tree remounts, so nothing from the previous household is shown).
  On first sign-in it creates the solo household once the _server_ confirms there is none.
- **Settings:** `useSettings()` merges household settings (slots, week start, default range) and
  personal settings (breakdown, staples). Personal settings follow the person across households.
- **Export** (Settings → Export all data as JSON) covers the household and members, all shared
  collections and both settings documents, optionally only your own dishes.

### Membership flows

There is no server code (free Spark plan). Every change is a batched client write in
`src/features/household/ops.ts`, and `firestore.rules` is the only guard.

| Flow                             | Batch                                                                                                                                                                                                                                                                                                    |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Invite code** (owner)          | create `invites/{new}`, set `private/invite`, delete `invites/{old}` (regenerating kills the old code at once). Codes: 8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, `crypto.getRandomValues`, shown as `K7M2-9QXP`.                                                                             |
| **Join**                         | get `invites/{code}`; then one batch: create `members/{uid}` with `joinCode`, add uid to `memberUids`, set `users/{uid}.householdId`. Only while you're the only member of your current household, which stays as it is (dormant). Every failure shows "That code doesn't work".                         |
| **Bring my dishes** (after join) | your own dishes copied with the same ids, ingredients matched by name (missing ones created), in batches of ≤ 500. If it fails you are already a member: a banner offers **Retry copying my dishes** (safe to repeat).                                                                                   |
| **Leave**                        | optionally copy your dishes home first; then one batch: remove your uid, delete your member document, point `users/{uid}` at your own household. Home is `households/{uid}` if you're still its only member and owner, else a new `<uid>_<random>` household. The owner can't leave while others remain. |
| **Remove** (owner)               | remove the uid and delete their member document. The removed person's app loses access, confirms with the server that it still points there, returns home and says "You were removed from …". Their dishes stay.                                                                                         |
| **Transfer** (owner)             | set `ownerUid` and swap both member roles.                                                                                                                                                                                                                                                               |

### Rules in short

- Members read and write ingredients, plan, checks and settings; non-members get nothing.
- `memberUids` changes only as: **join** (a non-member appends only their own uid, ≤ 10, and the
  same batch creates their member document with a `joinCode` whose invite points here),
  **leave** (only your own uid; the owner only as the last member), **remove** (the owner removes
  one uid, never their own), **transfer** (owner → an existing member, roles swapped in the same
  batch). Rename by the owner. No client deletes a household.
- Dishes: created with yourself as owner; edited or deleted by the owner, or by anyone once the
  owner has left. Any member may also set `lastCookedAt`, or rewrite `lines` keeping their count
  (ingredient merge). `ownerUid` never changes.
- `users/{uid}`: private; `householdId` only points at a household that (after the batch) lists you.
- `invites/{code}`: get by exact id when signed in, never list; created/deleted only by the owner
  of the household it points at; id must be a valid code, data exactly `{ householdId }`.

## Migrating to households

`scripts/migrate-to-households.ts` copies each person's old `users/{uid}/...` data into
`households/{uid}/...`, keeping the same document ids. It runs on your machine with the Firebase
Admin SDK (which ignores security rules) and is never part of the web build.

For each user (or the one given with `--uid`) it:

- creates `households/{uid}`, `households/{uid}/members/{uid}` and `users/{uid}` if missing
  (name from the Auth user record);
- copies `ingredients`, `dishes`, `plan`, `checks`, setting `ownerUid`/`ownerName` on every dish;
- splits `settings/main`: `slots`, `weekStart`, `defaultRange` → `households/{uid}/settings/main`;
  `showBreakdown`, `showStaples` → `users/{uid}/settings/personal`;
- skips any target collection or settings document that already has data (and says so), unless
  `--force`; never changes or deletes the old data;
- writes in batches of at most 500 and prints found / copied / skipped per collection.

| Flag             | Meaning                                                        |
| ---------------- | -------------------------------------------------------------- |
| _(none)_         | Dry run: reads and reports, writes nothing                     |
| `--dry-run`      | The same, explicitly                                           |
| `--apply`        | Write                                                          |
| `--uid <uid>`    | Only this user                                                 |
| `--force`        | Copy even into collections that already have documents         |
| `--project <id>` | Project id (default: `.firebaserc`, or `GOOGLE_CLOUD_PROJECT`) |

### 1. Try it on the emulator

```sh
npm run emulators                        # terminal 1 (Firestore + Auth, UI at localhost:4000)

# terminal 2
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099   # optional: names from emulator Auth users
# add some old-style data under users/{uid}/... in the emulator UI, then:
npm run migrate                          # dry run
npm run migrate -- --apply
npm run migrate -- --apply               # again: everything is skipped (idempotent)
```

### 2. Run it against production

No service account key files: the script uses Application Default Credentials. Key files
(`*service-account*.json`, `*-firebase-adminsdk-*.json`, …) are git-ignored; don't create any.

```sh
unset FIRESTORE_EMULATOR_HOST FIREBASE_AUTH_EMULATOR_HOST
gcloud auth application-default login    # once; an account with access to the project
npm run migrate                          # dry run against plateful-ff9f6: read the summary
npm run migrate -- --apply
```

If the Google Cloud SDK complains about a quota project, run
`gcloud auth application-default set-quota-project plateful-ff9f6`.

## Rollout order (Phase 7.1, done)

Follow this order: the new client only reads `households/...`, and the new rules make the old
paths read-only.

1. **Export** your data from the current app: Settings → Export all data as JSON. Keep the file.
2. **Migrate production** with `npm run migrate` (dry run), check the summary, then
   `npm run migrate -- --apply`, **before** deploying the new client and rules (the Admin SDK
   ignores rules, so order matters only for the clients).
3. **Deploy the new rules and client together:**
   ```sh
   npm test && npm run test:rules && npm run build
   npx firebase deploy --only hosting,firestore:rules
   ```
   (`npm run deploy` does the same plus the empty `firestore:indexes`.)
4. **Keep the old `users/{uid}/...` data** for a few days; remove it only after checking the app
   (and the export) on every device.

Open clients still running the old version will get "You don't have access" errors on writes to
the old paths until they reload into the new version.

## Rules tests

```sh
npm run test:rules     # starts the emulator, runs the tests, stops it (needs Java 11+)
```

Runs with `vitest.rules.config.ts` against the Firestore emulator (`demo-` project ids, so they can
never touch production):

- `tests/rules/firestore.rules.test.ts`: the 7.1 cases (non-members denied everywhere, members
  read/write shared data, solo bootstrap, dish ownership, private `users/{uid}`, legacy paths
  read-only).
- `tests/rules/membership.rules.test.ts`: join with a valid code; fails with a wrong, regenerated,
  missing or malformed code, at 10 members, without the member document, or with a leftover
  member document; no adding someone else; leave only yourself; owner-only removal, never the
  owner; the owner can't leave while others remain; transfer only owner → member with roles
  swapped; invites never listed, owner-only create/delete, well-formed only; `private/invite`
  owner-only; `householdId` only to your households; creating households only as sole owner with
  your own id; someone else's dish only `lastCookedAt` or same-size `lines`.
- `tests/flows/households.flow.test.ts`: the app's own `ops.ts` functions as two or more users:
  join with/without dishes, retrying the copy, wrong/regenerated codes, the 10-member limit, leave
  with/without a copy, removal and returning home, transfer then the old owner leaving into a new
  household.

## Try households locally (emulators)

```sh
npm run emulators         # terminal 1: Firestore + Auth emulators, UI at http://localhost:4000
npm run dev:emulators     # terminal 2: the app at http://localhost:5173, using the emulators
```

Sign-in opens the Auth emulator's fake Google screen: add any name/e-mail. Use two browser
profiles (or a normal and a private window) for two people. Data disappears when the emulators stop.

## Two-account test (emulators first, then production after deploying)

Two browsers or profiles: **A** and **B**, each signed in with a different account.

1. **A:** Settings → Household. One member, A is Owner. **Create invite code**; **Copy** it.
2. **B:** add a dish (e.g. "Pesto" with "Basil" and "egg"). Settings → **Join a household**, paste
   the code (typing `k7m2 9qxp` becomes `K7M2-9QXP`), keep **Bring my dishes** on, **Join**.
   B lands on Dishes in A's household with B's dishes; "Basil" was added, "egg" matched A's "Egg".
3. Both: dish cards, the dish detail, planner entries and the picker show the owner's name at the
   bottom right. The pool and the picker have owner chips ("My dishes", "A").
4. **B:** open A's dish: no Edit/Delete, a note, and **Duplicate** (the copy is B's). Mark A's dish
   as cooked from the planner: works.
5. **A:** plan B's dish; **B** plans A's dish. Both planners update live. Open an entry: "Added by …".
6. Shopping list: check an item on A; it is checked on B within a second or two. The breakdown
   reads "2 for Pesto (B) · Lunch, Mon". Pantry changes show on both.
7. **A:** Household → **Regenerate**: the old code now gives "That code doesn't work" (try it from
   a third account, or note it before step 8).
8. **B:** Household → **Leave**, tick **Take a copy of my dishes**. B is back in their own
   household with their dishes (including ones made while in A's). A still sees B's dishes with
   B's name, and can now edit them (owner left).
9. **B** joins again with the new code. **A:** **Remove** B (read the warning). B's app shows
   "You were removed from …" and switches to B's own household without a reload.
10. **B** joins again. **A:** **Make owner** on B. Then **A** leaves: A gets a new personal
    household (A's uid household now belongs to B); B is Owner of it.
11. Settings → Export with **Only my dishes**: the file has only your dishes plus everything else.

## Manual test checklist (before each deploy)

Run on a phone (or Chrome device mode) against `npm run preview` or the deployed site.

1. **Sign in** with Google. The Dishes screen loads.
2. **Add a dish** with two ingredients (create one new ingredient). A "Dish saved" toast appears;
   the header shows "Syncing…" briefly, then "All changes saved".
3. **Plan two days**: add the dish for today and something for tomorrow in the Planner.
4. **Open the Tomorrow list** in Shopping: tomorrow's ingredients are listed with totals; tap one to
   see which dish needs it.
5. **Go offline and reload** (airplane mode, or DevTools → Network → Offline): the app still opens,
   the header shows "Offline", and your dishes and plan are there. Check an item, then go back
   online: "Syncing…" → "All changes saved".
6. **Second device**: sign in on another device (or browser); the item you checked is checked there
   too.
7. **Install the PWA** (see below), open it from the Home Screen: it starts full screen, without the
   browser bar, and opens offline.
8. **Dark mode**: switch the system to dark; every screen stays readable.
9. **Settings → Export all data as JSON** downloads a file with the household and members,
   ingredients, dishes, plan, checks and both settings documents.

### Installing

- **Android (Chrome)**: an "Install Plateful" card appears on the Dishes screen (and in Settings);
  tap **Install**. Or use Chrome's menu → **Install app** / **Add to Home screen**.
- **iPhone / iPad (Safari)**: tap **Share** → **Add to Home Screen** → **Add**. The app shows these
  steps in a card too. (Other iOS browsers can't install web apps; use Safari.)
- **Desktop (Chrome / Edge)**: the install icon in the address bar, or the card's **Install**
  button.

## Troubleshooting

| Problem                                         | Fix                                                                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| "Firebase is not configured" screen             | A `VITE_FIREBASE_*` value is missing in `.env.local`. Restart `npm run dev` after editing it.                                   |
| Sign-in popup closes or is blocked              | Allow popups for the site. On a custom domain, add it to Authentication → Authorised domains.                                   |
| "You don't have access to this data"            | The deployed Firestore rules don't match `firestore.rules`: run `npm run deploy`, then sign out and in.                         |
| Empty app after the households update           | The migration hasn't run for you: run `npm run migrate -- --uid <uid> --apply --force` (your old data is still there).          |
| "Waiting for a connection to finish setting up" | First sign-in needs the server once, to create your household. Go online.                                                       |
| "That code doesn't work"                        | Wrong or regenerated code, or the household is full (10). Ask the owner for the current code.                                   |
| "Your dishes weren't copied yet" banner         | Joining worked but copying didn't finish. Tap **Retry copying my dishes** (safe to repeat).                                     |
| Old version after a deploy                      | Tap **Reload** on the "New version available" prompt, or close all app tabs/windows and reopen.                                 |
| "This screen could not be loaded"               | A screen's file from an older version is gone, or you are offline: tap **Reload**.                                              |
| A screen shows "Could not load …"               | Tap **Try again**; it re-opens the connection. "Details" shows the technical message.                                           |
| Changes made offline didn't appear elsewhere    | They sync when that device is online again with the app open (header: "Syncing…" → "All changes saved").                        |
| Stuck on an old service worker while developing | DevTools → Application → Service workers → **Unregister**, then reload. `npm run dev` never registers one.                      |
| Install card never appears on Android           | It only shows once Chrome decides the site is installable (HTTPS, after a short visit). Use the menu's **Install app** instead. |
| Deploy fails with a permissions error           | `npx firebase login` again, and check `.firebaserc` has the right project id.                                                   |

## Project structure

```
src/
  app/            App, routes (lazy screens), layout, error boundary, crash screen
    pwa/          service worker registration + update prompt, install hint
    status/       offline / "Syncing…" / "All changes saved" indicator
    toast/        app-wide toasts (useToast)
    ui/           Sheet, ConfirmDialog, Switch, skeletons, LoadError, EmptyState, focus trap
  features/
    auth/         auth context/provider, sign-in screen, route guard
    household/    HouseholdProvider, useHousehold(), ops.ts (join/leave/remove/transfer/invite),
                  Household and Join screens, pending dish copy banner
    dishes/       pool, card, detail, editor, last cooked
    ingredients/  ingredient select, manager screen, merge
    planner/      day view, week grid, drag and drop, copy week
    shopping/     range picker, list, breakdown, checks, prep, reminder
    pantry/       pantry list, "What can I cook?"
    settings/     settings screen, meal slot editor, JSON export
  lib/            pure logic (unit tested) + Firebase setup
    firebase.ts   Firebase app + Auth
    db.ts         Firestore with persistent multi-tab cache (loaded after sign-in)
  types/          Ingredient, Dish, PlanEntry, ShoppingCheck, Settings, Household, Member, Person
public/           icon.svg (icon source) and the generated PWA icons
scripts/          migrate-to-households.ts (local admin script, not shipped)
tests/rules/      Firestore security rules tests (emulator)
tests/flows/      membership flow tests: ops.ts against the emulator and the real rules
firestore.rules   security rules (deployed with npm run deploy)
```

### Data layer notes

- Shared data lives under `households/{householdId}/...` (`useHouseholdId()`); personal data
  under `users/{uid}/...`. Paths are built in `src/lib/paths.ts`. Plan dates are `"YYYY-MM-DD"`
  strings.
- Hooks return `{ data, loading, error }` and update live via `onSnapshot`; they read from the
  local cache first, so they work offline.
- Nothing caches Firestore traffic in the service worker; Firestore's own IndexedDB persistence
  handles offline data. The service worker only precaches the app shell (HTML, JS, CSS, icons).
- `add*` helpers return `{ id, done }`. The local cache updates immediately; `done` resolves only
  when the server confirms, which never happens offline, so don't block the UI on it.
