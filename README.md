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
| `npm run build`          | Type-check and build to `dist/` (with the service worker)      |
| `npm run preview`        | Serve the built `dist/` at http://localhost:4173 (PWA testing) |
| `npm test`               | Run the Vitest tests once (`test:watch` to watch)              |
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
- **Firestore rules** (`firestore.rules`): only the signed-in owner can read or write
  `users/{uid}/**`; everything else is denied.
- **Firestore indexes** (`firestore.indexes.json`): empty. Every query uses single-field indexes
  (date range on `plan`, two equalities on `checks`), which Firestore creates automatically.

Check the rules compile without deploying: `npx firebase deploy --only firestore:rules --dry-run`.

After a deploy, open the app: an installed copy shows **New version available · Reload** within an
hour (or on its next start).

If you add a custom domain later, add it under Authentication → Settings → Authorised domains,
or Google sign-in will be refused there.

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
9. **Settings → Export all data as JSON** downloads a file with ingredients, dishes, plan, checks
   and settings.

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
    dishes/       pool, card, detail, editor, last cooked
    ingredients/  ingredient select, manager screen, merge
    planner/      day view, week grid, drag and drop, copy week
    shopping/     range picker, list, breakdown, checks, prep, reminder
    pantry/       pantry list, "What can I cook?"
    settings/     settings screen, meal slot editor, JSON export
  lib/            pure logic (unit tested) + Firebase setup
    firebase.ts   Firebase app + Auth
    db.ts         Firestore with persistent multi-tab cache (loaded after sign-in)
  types/          Ingredient, Dish, PlanEntry, ShoppingCheck, Settings
public/           icon.svg (icon source) and the generated PWA icons
firestore.rules   security rules (deployed with npm run deploy)
```

### Data layer notes

- All data lives under `users/{uid}/...`. Plan dates are `"YYYY-MM-DD"` strings.
- Hooks return `{ data, loading, error }` and update live via `onSnapshot`; they read from the
  local cache first, so they work offline.
- Nothing caches Firestore traffic in the service worker; Firestore's own IndexedDB persistence
  handles offline data. The service worker only precaches the app shell (HTML, JS, CSS, icons).
- `add*` helpers return `{ id, done }`. The local cache updates immediately; `done` resolves only
  when the server confirms, which never happens offline, so don't block the UI on it.
