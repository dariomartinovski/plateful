# Meal Planner: Implementation Plan

*Step-by-step build plan in phases. The product behavior is defined in the separate Product Spec; this document covers how to build it.*

## 1. Stack and decisions

| Area | Choice | Why |
| --- | --- | --- |
| Language | TypeScript | Catches data-shape mistakes in the aggregation logic early. |
| UI | React + Vite | Fast dev server, simple build, familiar. |
| Styling | Tailwind CSS | Quick mobile-first layout without writing much CSS. |
| Routing | React Router | Standard, simple. |
| Backend | Firebase | Auth, Firestore, Storage and Hosting in one place. |
| Data | Firestore with offline persistence | Sync across devices and offline use for free. |
| Drag and drop | dnd-kit | Works with pointer and keyboard, good React support. |
| Searchable select | react-select (Creatable) | Search existing items or create a new one inline. |
| Server state | Firestore real-time listeners + a small React context/hook layer | Avoids adding a heavy state library. |
| Dates | date-fns | Small, handles week math. Dates stored as `YYYY-MM-DD` strings. |
| PWA | vite-plugin-pwa | Manifest, service worker, installability. |
| Tests | Vitest + Testing Library | Unit-test the aggregation logic thoroughly. |

**Key technical decisions**

1. **Per-user data paths.** Everything lives under `users/{uid}/...` so security rules are one simple rule and multi-user can be added later.
2. **References, not copies.** Dishes store ingredient ids; plan entries store dish ids. All derived views (shopping list, breakdown) are computed on the client from these.
3. **Dates as strings.** Plan dates are `YYYY-MM-DD` strings, not timestamps, to avoid time zone bugs.
4. **Aggregation is a pure function.** `buildShoppingList(planEntries, dishes, ingredients, options)` takes plain data and returns plain data. It has no React or Firebase inside, so it can be tested in isolation.
5. **Client-side image resize.** Photos are resized (about 1000 px on the long side, JPEG) before upload to keep storage and load times small.

## 2. Firestore structure

```
users/{uid}/
  ingredients/{ingredientId}   { name, nameLower, isStaple, inPantry }
  dishes/{dishId}              { title, photoUrl, photoPath, servings, categories[],
                                 notes, prepLeadDays, lines[], createdAt, lastCookedAt }
                               lines[] = { ingredientId, amount|null, unit|null }
  plan/{entryId}               { date, slot, dishId, servingsOverride|null }
  checks/{checkId}             { ingredientId, rangeStart, rangeEnd, checked }
  settings/main                { weekStart, slots[], defaultRange, showBreakdown }

Storage: users/{uid}/dishes/{dishId}.jpg
```

**Indexes and queries**

- Plan entries are queried by `date` range (`>=` start, `<=` end). One single-field index on `date` is enough.
- Dish search and ingredient filtering are done in memory on the client. For a personal collection of a few hundred dishes this is instant and avoids complex Firestore queries.

**Security rules (outline)**

- Allow read and write on `users/{uid}/**` only when `request.auth.uid == uid`.
- Storage rule: same check on the `users/{uid}/` path, with a size limit (for example 2 MB) and an `image/*` content type check.

## 3. Project structure

```
src/
  app/            routes, layout, providers
  features/
    auth/
    dishes/       pool, card, detail, editor, filters
    ingredients/  manager, select component
    planner/      week grid, slot, entry, dnd, copy-week
    shopping/     range picker, list, breakdown, checks, prep view
    pantry/       pantry list, what-can-I-cook
    settings/
  lib/
    firebase.ts   init + offline persistence
    shopping.ts   pure aggregation logic
    units.ts      amount/unit formatting and summing
    dates.ts      week and range helpers
    image.ts      resize before upload
  types/          shared TypeScript types
```

## 4. Phases

Each phase ends with something usable and a short checklist of what must work before moving on.

### Phase 0: Setup

**Goal:** an empty app that deploys.

1. Create the Vite + React + TypeScript project.
2. Add Tailwind, React Router, date-fns.
3. Create a Firebase project; enable Authentication (Google), Firestore, Storage and Hosting.
4. Add the Firebase config through environment variables.
5. Set up ESLint, Prettier and Vitest.
6. Set up a Git repository and a first commit.
7. Deploy a placeholder page to Firebase Hosting to prove the pipeline works.

**Done when:** the placeholder is live on a public URL and `npm test` runs.

### Phase 1: Foundation (auth and data layer)

**Goal:** signed-in user, typed data access, offline cache.

1. Define all TypeScript types (`Ingredient`, `Dish`, `PlanEntry`, `Check`, `Settings`).
2. Initialise Firestore with persistent local cache enabled.
3. Build the Google sign-in screen and an auth context; protect all routes.
4. Write the Firestore security rules and test them with the emulator (a signed-in user reads own data; cannot read someone else's).
5. Create typed hooks: `useIngredients()`, `useDishes()`, `usePlan(range)`, each subscribing to real-time updates.
6. Build the app shell: bottom navigation on mobile, side navigation on desktop, with empty placeholder screens.
7. Set up the Firebase Emulator Suite for local development.

**Done when:** I can sign in, reload and stay signed in, and the hooks return live data written by hand in the emulator.

### Phase 2: Ingredients and dishes

**Goal:** the dish pool with a working editor.

1. **Ingredient select component.** A creatable select that searches existing ingredients (case-insensitive) and offers "Add *text*" when there is no match. Creating a new ingredient writes it to Firestore and selects it immediately.
2. **Dish editor form.**
   - Title, servings, categories (creatable multi-select), prep lead days, notes.
   - Dynamic ingredient rows: ingredient select, amount (number), unit (creatable select with suggestions), add and remove row.
   - Reorder rows (drag handle or up/down buttons).
   - Validation: title required, servings at least 1, warning on duplicate ingredient.
3. **Photo upload.** File or camera input, preview, client-side resize, upload to Storage, store the URL and path. Replace and remove photo supported; deleting a dish deletes its photo.
4. **Dish card and detail view** with photo, categories, ingredient list and notes.
5. **Dish pool screen.**
   - Grid of cards, empty state with a clear "Add your first dish" prompt.
   - Free-text search across title, ingredient names, categories and notes.
   - Category filter chips.
   - Ingredient filter (multi-select) with an All / Any switch.
   - Sorting (title, newest).
6. **Delete dish** with confirmation.

**Done when:** I can add five real dishes with photos, find them by ingredient, category and text, and edit and delete them. Everything works with the network turned off after the first load.

### Phase 3: Week planner

**Goal:** assign dishes to days and slots.

1. Date helpers: start of week (configurable), list of 7 days, previous and next week, today.
2. Planner grid: columns for days, rows for slots (Breakfast, Lunch, Dinner, Snack), showing entries from `usePlan(weekRange)`.
3. **Tap-to-assign (works everywhere, built first).**
   - Tap an empty slot to open a dish picker sheet with search and category filter.
   - Choosing a dish creates a `PlanEntry`.
   - Tap an entry for actions: change servings, move to another slot or day, remove.
4. **Drag and drop (desktop enhancement).**
   - Side panel with the dish list as drag sources.
   - Slots are drop targets; existing entries can be dragged between slots.
   - Keyboard support via dnd-kit sensors.
5. Support multiple dishes per slot.
6. Week navigation and a "Today" button; highlight the current day.
7. **Copy last week.** Reads the previous week's entries, writes copies shifted by 7 days. If the current week is not empty, ask: replace or merge. Use a Firestore batched write so it is all-or-nothing.
8. Handle deleted dishes gracefully (an entry pointing to a missing dish shows as "Deleted dish" and can be removed).

**Done when:** I can plan a full Monday to Friday on both my phone (tap) and my laptop (drag), and copy it to the next week.

### Phase 4: Prep and shopping list

**Goal:** the heart of the app, an explained, checkable list.

1. **Units and amounts (`units.ts`).**
   - `scale(amount, planned, base)` for servings scaling.
   - Summing that groups by unit (case-insensitive, trimmed) and keeps different units separate.
   - Display formatting: rounding to at most 2 decimals, trimming trailing zeros, friendly output for pcs.
2. **Aggregation (`shopping.ts`), written test-first.** Input: plan entries in a range, dishes, ingredients, options (`includeStaples`). Output: for each ingredient
   - `totals`: list of `{ amount, unit }` groups,
   - `unspecifiedCount`: number of lines without an amount,
   - `sources`: list of `{ dishId, dishTitle, date, slot, amount, unit }` for the breakdown.
3. **Unit tests** covering at least:
   - Same ingredient, same unit, two dishes sums correctly.
   - Same ingredient, different units stays as two parts.
   - Missing amounts are counted, never treated as zero.
   - Servings override scales correctly.
   - Staples are excluded unless requested.
   - The same dish planned twice in the range counts twice.
   - Empty range returns an empty list.
4. **Range picker:** Tomorrow, Next 2 days, This week, Custom (start and end dates).
5. **Shopping list UI.**
   - One row per ingredient: name, total, and an expand control that reveals the breakdown (*2 for Pancakes, Breakfast Tue*).
   - "Show staples" toggle.
   - Pantry items shown dimmed or in a separate group.
   - Setting for breakdown always visible or collapsed.
6. **Checkable items.** Checking writes a `ShoppingCheck` keyed by ingredient and range, syncing across devices. Checked items are greyed and moved to the bottom. A "Clear checks" action resets them.
7. **Prep lead time.**
   - For each planned entry compute `prepDate = date - prepLeadDays`.
   - A "Prep today / tomorrow" section lists dishes that must be started on the selected day with their ingredients.
   - Range semantics: the shopping list covers dishes **eaten** in the range; the prep section covers dishes that must be **started** in the range.
8. **In-app reminder banner** on the home screen: "Prep today for: ..." and "Buy for tomorrow: N items".

**Done when:** with a real planned week, the Tomorrow and Next 2 days views give a correct list with correct breakdown, and checks persist after reload and on a second device.

### Phase 5: Pantry, "what can I cook", copy and ingredient management

**Goal:** the convenience features.

1. **Pantry screen.** Searchable list of ingredients with an "I have it" toggle (writes `inPantry`). Staples are always treated as available.
2. **What can I cook.**
   - Input: selected ingredients, or "use my pantry".
   - For each dish compute missing non-staple ingredients.
   - Rank: fully cookable first, then fewest missing.
   - Show "Can cook now" or "Missing N: ..." on each result, with a link to the dish and an "Add to plan" action.
3. **Ingredient manager.**
   - List with usage counts and a staple toggle.
   - Rename (single document update).
   - Merge: pick source and target, batch-update every dish that references the source, then delete the source.
   - Delete only if unused.
4. **Last cooked.** Add a "Mark as cooked" action on plan entries that sets `lastCookedAt` on the dish; show it on the dish card and allow sorting by it.
5. **Settings screen.** Week start day, slot names, default range, breakdown default.

**Done when:** I can set my pantry, see which dishes I can cook, merge a duplicate ingredient and see all dishes updated.

### Phase 6: Polish, PWA and deploy

**Goal:** feels like a real app and is hosted.

1. **PWA.** Web manifest (name, icons, theme color), service worker via `vite-plugin-pwa`, offline fallback, install prompt hint. Test "Add to Home Screen" on Android and iPhone.
2. **Responsive pass.** Check every screen at 360 px and 1280 px wide; make tap targets large; sticky bottom actions on forms.
3. **States.** Loading skeletons, empty states, error messages, offline indicator, and confirmation dialogs for destructive actions.
4. **Performance.** Lazy-load photos, route-level code splitting, confirm thumbnails are small.
5. **Accessibility basics.** Labels on all inputs, focus states, keyboard-operable planner, contrast check.
6. **Export.** Settings action to download all data as JSON as a backup.
7. **Production deploy.** Build, deploy the Hosting site, deploy the Firestore and Storage rules, set up a custom domain if wanted.
8. **Budget and safety.** Set a billing alert in Firebase and confirm usage stays inside the free tier.

**Done when:** the app is installed on my phone, works offline, and I am using it for my real weekly planning.

### Phase 7 (optional): Push notifications

Only after the rest feels good.

1. Add Firebase Cloud Messaging and request notification permission.
2. Store the device token in Firestore.
3. Add a scheduled Cloud Function (requires the Blaze plan) that runs each evening, finds tomorrow's prep and shopping needs, and sends a notification.
4. Add notification settings (time of day, on/off).
5. Note: on iPhone, web push only works once the PWA is installed to the Home Screen.

## 5. Testing strategy

- **Unit tests (most important):** `units.ts` and `shopping.ts`. These hold all the tricky logic.
- **Component tests:** the ingredient select (search, create), the dish editor (validation, adding and removing rows).
- **Security rules tests:** run against the emulator.
- **Manual test script** before each deploy: sign in, add a dish with a photo, plan two days, check the Tomorrow list, go offline and confirm it still loads, check an item and reload.

## 6. Risks and how to handle them

| Risk | Mitigation |
| --- | --- |
| Duplicate ingredient names creep in | Search-or-create select, case-insensitive duplicate check, merge tool. |
| Aggregation gives wrong totals | Pure function with unit tests written before the UI. |
| Drag and drop is clumsy on touch | Tap-to-assign is built first and is the primary mobile flow. |
| Photos make the app slow or costly | Client-side resize, lazy loading, a 2 MB storage rule. |
| Offline edits conflict | Last write wins is acceptable for a single user; keep entries as separate documents to reduce overlap. |
| Firebase costs surprise me | Billing alert, stay on the free tier, avoid Cloud Functions until Phase 7. |
| Data loss | JSON export, confirmations on destructive actions. |
| Scope creep | Ship Phases 0 to 4 first and use the app for real before building Phase 5 onward. |

## 7. Suggested order of work

1. Phases 0 and 1 in a first sitting to get the foundation and deploy pipeline working.
2. Phase 2 and start entering real dishes immediately; real data will reveal what the editor is missing.
3. Phase 3 and 4 are the core value. Build the aggregation logic test-first before its UI.
4. Use the app for one real week before starting Phase 5.
5. Phase 6 when the workflow feels right; Phase 7 only if in-app reminders are not enough.

## 8. Definition of done for the first release

Phases 0 to 4 plus the PWA part of Phase 6: sign in, manage dishes, plan a week, see an explained and checkable list for the next days, installable on a phone and usable offline.
