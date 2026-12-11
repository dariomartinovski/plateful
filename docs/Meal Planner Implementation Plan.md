# Plateful: Implementation Plan

*Step-by-step build plan in phases. The product behavior is defined in the separate Product Spec; this document covers how to build it.*

## Status

| Phase | What | Status |
| --- | --- | --- |
| 0 | Setup | Done |
| 1 | Foundation: auth and data layer | Done |
| 2 | Ingredients and dishes | Done (photo upload deferred) |
| 3 | Week planner | Done |
| 4 | Prep and shopping list | Done |
| 5 | Pantry, what can I cook, ingredient manager, last cooked, settings | Done |
| 6 | Polish, PWA and deploy | Done |
| 7 | Households (shared planning) | Next, starting with 7.1 |
| 8 | Push notifications | Blocked: needs the paid Blaze plan |
| Later | Dish photos | Deferred: Cloud Storage may need the Blaze plan |

The project stays on Firebase's free Spark plan. That rules out Cloud Functions, which is why households are built with security rules and client-side batched writes, and why push notifications and photos are deferred.

## 1. Stack and decisions

| Area | Choice | Why |
| --- | --- | --- |
| Language | TypeScript | Catches data-shape mistakes in the aggregation logic early. |
| UI | React + Vite | Fast dev server, simple build, familiar. |
| Styling | Tailwind CSS | Quick mobile-first layout without writing much CSS. |
| Routing | React Router | Standard, simple. |
| Backend | Firebase on the Spark plan: Auth, Firestore, Hosting | Free, and covers sync, offline and hosting in one place. |
| Server code | None | Cloud Functions need the paid Blaze plan. |
| Data | Firestore with offline persistence | Sync across devices and offline use. |
| Drag and drop | dnd-kit | Works with pointer and keyboard, good React support. |
| Searchable select | react-select (Creatable) | Search existing items or create a new one inline. |
| Server state | Firestore real-time listeners + a small React context/hook layer | Avoids a heavy state library. |
| Dates | date-fns | Small, handles week math. Dates stored as `YYYY-MM-DD` strings. |
| PWA | vite-plugin-pwa | Manifest, service worker, installability. |
| Tests | Vitest + Testing Library + Firebase emulator | Unit-test the logic; test security rules against the emulator. |

**Key technical decisions**

1. **Household data paths.** From Phase 7, everything lives under `households/{householdId}/...` and security rules check membership. Before Phase 7 it lives under `users/{uid}/...`, and 7.1 migrates it.
2. **References, not copies.** Dishes store ingredient ids; plan entries store dish ids. All derived views (shopping list, breakdown) are computed on the client from these.
3. **Dates as strings.** Plan dates are `YYYY-MM-DD` strings, not timestamps, to avoid time zone bugs.
4. **Aggregation is a pure function.** `buildShoppingList(planEntries, dishes, ingredients, options)` takes plain data and returns plain data, with no React or Firebase inside, so it can be tested in isolation.
5. **No server code.** Membership changes (join, leave, remove, transfer) are batched client writes, and the security rules are the only guard. They get more tests than anything else.
6. **Photos later.** When Storage is enabled, photos are resized in the browser (about 1000 px, JPEG) before upload.

## 2. Firestore structure

Final structure, after Phase 7:

```
households/{householdId}
  { name, ownerUid, memberUids[], createdAt }
  members/{uid}            { displayName, role: owner|member, joinedAt, joinCode? }
  private/invite           { code }                 (owner only)
  ingredients/{id}         { name, nameLower, isStaple, inPantry }
  dishes/{id}              { title, photoUrl?, photoPath?, servings, categories[], notes,
                             prepLeadDays, lines[], ownerUid, ownerName, createdAt, lastCookedAt }
                           lines[] = { ingredientId, amount|null, unit|null }
  plan/{id}                { date, slot, dishId, servingsOverride|null, addedByUid }
  checks/{id}              { ingredientId, rangeStart, rangeEnd, checked }
  settings/main            { weekStart, slots[], defaultRange }

users/{uid}
  { displayName, householdId }
  settings/personal        { showBreakdown, showStaples }

invites/{code}             { householdId }          (get by exact id only, no listing)
```

The solo household of every user has the id `households/{uid}`.

**Indexes and queries**

- Plan entries are queried by `date` range (`>=` start, `<=` end). One single-field index on `date` is enough.
- Dish search and ingredient filtering are done in memory on the client. For a household with a few hundred dishes this is instant and avoids complex Firestore queries.
- Keep real-time listeners narrow (the plan by date range) to stay inside the free read quota.

**Security rules (outline)**

- A signed-in user can read and write inside `households/{hid}` only when their uid is in that household's `memberUids`.
- A user can create `households/{uid}` (their own solo household) only when the id equals their uid and they are its only member and owner.
- `memberUids` can change in only three shapes, all checked by the rules. **Join:** a non-member adds only their own uid, the list stays at 10 or fewer, and in the same batch they create their own `members` document carrying a `joinCode` whose `invites/{code}` entry points at that household (checked with `get()` and `getAfter()`). **Leave or removal:** a member removes only their own uid, or the owner removes one non-owner uid. **Transfer:** the owner changes `ownerUid` to an existing member.
- `invites/{code}`: any signed-in user can get one document by its exact id but cannot list the collection. Only the owner of the household it points to can create or delete it, and the code must be 8 characters from the allowed alphabet. `private/invite` is readable only by the owner.
- A dish can be created only with `ownerUid` equal to the caller. It can be updated or deleted by its owner, or by any member when its `ownerUid` is no longer in `memberUids`. `ownerUid` never changes on update.
- Ingredients, plan entries, checks and shared settings can be written by any member.
- `users/{uid}` is private to that user. `householdId` can change only to a household whose `memberUids` contains the user, which includes their own solo household.
- Every membership check reads the household document once. At this scale the free quota covers it, and on the Spark plan going over a quota blocks further use instead of billing.

## 3. Project structure

```
src/
  app/            routes, layout, providers
  features/
    auth/
    household/    household screen, members, join, leave, provider
    dishes/       pool, card, detail, editor, filters
    ingredients/  manager, select component
    planner/      week grid, slot, entry, dnd, copy-week
    shopping/     range picker, list, breakdown, checks, prep view
    pantry/       pantry list, what-can-I-cook
    settings/
  lib/
    firebase.ts   init + offline persistence
    shopping.ts   pure aggregation logic
    prep.ts       pure prep-list logic
    cookable.ts   pure what-can-I-cook logic
    units.ts      amount/unit formatting and summing
    dates.ts      week and range helpers
    dishCopy.ts   pure dish copy planning with ingredient remapping (Phase 7)
  types/          shared TypeScript types
scripts/
  migrate-to-households.ts   one-time admin script (Phase 7.1)
```

There is no `functions/` folder.

## 4. Phases

Each phase ends with something usable and a short checklist of what must work before moving on. Phases 0 to 6 are done and are kept here as a record of what was built.

### Phase 0: Setup (done)

**Goal:** an empty app that deploys.

1. Create the Vite + React + TypeScript project.
2. Add Tailwind, React Router, date-fns.
3. Create a Firebase project; enable Authentication (Google), Firestore and Hosting.
4. Add the Firebase config through environment variables.
5. Set up ESLint, Prettier and Vitest.
6. Set up a Git repository and a first commit.
7. Deploy a placeholder page to Firebase Hosting to prove the pipeline works.

**Done when:** the placeholder is live on a public URL and `npm test` runs.

### Phase 1: Foundation (done)

**Goal:** signed-in user, typed data access, offline cache.

1. Define the TypeScript types (`Ingredient`, `Dish`, `PlanEntry`, `Check`, `Settings`).
2. Initialise Firestore with persistent local cache.
3. Build Google sign-in, an auth context and protected routes.
4. Write the Firestore security rules and test them with the emulator.
5. Create typed real-time hooks: `useIngredients()`, `useDishes()`, `usePlan(range)`.
6. Build the app shell: bottom navigation on mobile, side navigation on desktop.
7. Set up the Firebase Emulator Suite for local development.

**Done when:** I can sign in, reload and stay signed in, and the hooks return live data.

### Phase 2: Ingredients and dishes (done, without photos)

**Goal:** the dish pool with a working editor.

1. **Ingredient select component.** A creatable select that searches existing ingredients (case-insensitive) and offers Add *text* when there is no match, creating the ingredient in Firestore and selecting it.
2. **Dish editor form.** Title, servings, categories, prep lead days, notes; dynamic ingredient rows (ingredient, amount, unit) with add, remove and reorder; validation and a duplicate-ingredient warning.
3. **Photo upload. Deferred.** Needs Cloud Storage, which may require the Blaze plan. The `photoUrl` and `photoPath` fields stay empty and cards show a placeholder.
4. **Dish card and detail view.**
5. **Dish pool screen.** Grid of cards, free-text search, category filter, ingredient filter with an All / Any switch, sorting.
6. **Delete dish** with confirmation.

**Done when:** I can add real dishes, find them by ingredient, category and text, edit and delete them, and everything works offline after the first load.

### Phase 3: Week planner (done)

**Goal:** assign dishes to days and slots.

1. Date helpers: configurable week start, 7-day list, previous and next week, today.
2. Planner grid: days as columns, slots as rows (one day at a time on mobile).
3. **Tap-to-assign** (built first, works everywhere): a dish picker sheet with search and category filter, and an entry actions sheet (servings, move, remove).
4. **Drag and drop** as a desktop enhancement with dnd-kit, including keyboard sensors.
5. Multiple dishes per slot.
6. Week navigation and a Today button.
7. **Copy last week** with replace or merge, in one batched write.
8. Deleted dishes show as Deleted dish and can be removed; deleting a dish removes its plan entries.

**Done when:** I can plan a full Monday to Friday on both phone (tap) and laptop (drag), and copy it to the next week.

### Phase 4: Prep and shopping list (done)

**Goal:** the heart of the app, an explained, checkable list.

1. **Units and amounts (`units.ts`).** Servings scaling, summing that groups by unit (case-insensitive, trimmed) and keeps different units separate, and display formatting (at most 2 decimals, trailing zeros trimmed).
2. **Aggregation (`shopping.ts`), written test-first.** Input: plan entries in a range, dishes, ingredients, options (`includeStaples`). Output, per ingredient: `totals` (a list of amount and unit groups), `unspecifiedCount` (lines without an amount) and `sources` (dish, date, slot, amount, unit) for the breakdown.
3. **Unit tests** covering: same unit sums; different units stay as two parts; missing amounts are counted, never zero; servings override scales; staples excluded unless requested; the same dish planned twice counts twice; an empty range returns an empty list.
4. **Range picker:** Tomorrow, Next 2 days, This week, Custom.
5. **Shopping list UI.** One row per ingredient with total and expandable breakdown, a Show staples toggle, pantry items dimmed in a You have this group, and a breakdown visibility setting.
6. **Checkable items.** Checks are stored with a deterministic id (ingredient plus range), sync live, move checked items to the bottom, and can be cleared.
7. **Prep lead time.** `prepDate = date - prepLeadDays`. The Prep section lists dishes that must be started within the range. Range semantics: the shopping list covers dishes **eaten** in the range; the prep section covers dishes **started** in the range.
8. **In-app reminder banner:** Prep today for ... and Buy for tomorrow: N items.

**Done when:** with a real planned week, the Tomorrow and Next 2 days views give a correct list with a correct breakdown, and checks persist after reload and on a second device.

### Phase 5: Pantry, what can I cook, ingredient manager, last cooked, settings (done)

**Goal:** the convenience features.

1. **Pantry screen.** Searchable list with an I have it toggle; staples are always available.
2. **What can I cook** (`cookable.ts`, pure and tested). Missing non-staple ingredients per dish, ranked fully cookable first, then fewest missing, then title. Shows Can cook now or Missing N.
3. **Ingredient manager.** Usage counts, staple toggle, rename, merge (repoint every dish, then delete the source, in one batch), delete only when unused, likely duplicates highlighted.
4. **Last cooked.** A Mark as cooked action on plan entries sets `lastCookedAt` on the dish; shown on cards and usable for sorting.
5. **Settings screen.** Week start day, slot names, default range, breakdown default, show staples default, export all data as JSON.

**Done when:** I can set my pantry, see which dishes I can cook, merge a duplicate ingredient and see all dishes updated.

### Phase 6: Polish, PWA and deploy (done)

**Goal:** feels like a real app and is hosted.

1. **PWA.** Manifest, icons, service worker via `vite-plugin-pwa`, update prompt, install hints for Android and iPhone.
2. **Offline and sync status.** Offline indicator and a saved or syncing indicator based on pending writes.
3. **States.** Loading skeletons, empty states, error messages, an error boundary, confirmation dialogs for every destructive action, toasts.
4. **Responsive pass** at 360, 768 and 1280 px, safe-area insets, dark mode.
5. **Performance.** Route-level code splitting, memoized derived data.
6. **Accessibility basics.** Labels, focus states, keyboard-operable planner, contrast.
7. **Production deploy.** Hosting config with correct cache headers, a deploy script that runs tests, builds and deploys hosting and Firestore rules.

**Done when:** the app is installed on my phone, works offline, and I am using it for my real weekly planning.

### Phase 7: Households (shared planning), next

**Goal:** several people share one dish pool, ingredient list, pantry, plan and shopping list, and each dish shows who owns it. A person always belongs to exactly one household; a solo user has a household of one, so the app has one code path.

**Before starting**

- Phases 0 to 6 are done and deployed.
- The project stays on the free Spark plan. There are no Cloud Functions and no billing account. All membership changes run in the app as batched writes, and the Firestore security rules decide whether each one is allowed.
- Decide the open spec questions, especially whether dishes can be private.
- Take a JSON export of your data first (Settings). The migration touches everything.

**Key decisions**

1. The solo household's id equals the user's uid. This makes automatic creation a simple client write and makes the migration a straight copy.
2. Dishes store `ownerUid` and `ownerName`. The name is copied so the label survives the owner leaving.
3. No backend code. Join, leave, remove, transfer and regenerate-code are batched client writes, and the security rules are the only guard. They get more tests than anything else in the app.
4. Invites live in `invites/{code}`, readable only by exact id. A code is 8 characters from a 32-symbol alphabet without look-alike characters (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), generated with `crypto.getRandomValues`. That is about 10^12 combinations and the collection cannot be listed, so codes are impractical to guess. App Check can be added later for extra protection.
5. Copying keeps document ids. When dishes are copied between households (bringing dishes on join, taking a copy on leave), each dish keeps its id, so repeating a copy overwrites instead of duplicating. Ingredient ids are remapped by `nameLower`, and missing ingredients are created. This is one pure function, unit tested.
6. A person's solo household is never deleted. Joining another household switches `users/{uid}.householdId`; leaving switches it back to the untouched solo household.
7. An emptied household is abandoned, not deleted, because a client cannot delete subcollections reliably. The leftover data is tiny and unreachable.

#### 7.1 Move data under households (no new UI)

1. **Types.** Add `Household`, `Member`, `Person`; add `ownerUid` and `ownerName` to `Dish` and `addedByUid` to `PlanEntry`.
2. **HouseholdProvider.** After sign-in, load `users/{uid}`. If neither `users/{uid}` nor `households/{uid}` exists, create the person, the household and the owner member document in one batch. If the household already exists (for example from the migration), only create the person when missing. Expose `householdId`, the household and the member through `useHousehold()`. The bootstrap documents are built by a pure, tested helper.
3. **Data layer.** Change every hook and write helper (ingredients, dishes, plan, checks, household settings) to use `households/{householdId}/...`. New dishes get the caller as owner; new plan entries get `addedByUid`. Nothing in the UI shows these yet.
4. **Settings split.** Household settings (slots, week start, default range) at `households/{hid}/settings/main`; personal settings (breakdown, show staples) at `users/{uid}/settings/personal`. Defaults keep working when documents do not exist.
5. **Security rules.** Membership-based rules as in section 2, but in this step clients cannot change `memberUids`, `ownerUid` or `members`, and `users/{uid}.householdId` can only be set to the user's own uid on create. Legacy paths `users/{uid}/ingredients`, `dishes`, `plan`, `checks` and `settings/main` become read-only so the old data stays as a backup. `invites` is closed.
6. **Rules tests** (emulator): non-members are denied on every household collection; members can read and write shared data; the solo bootstrap works only for the caller's own uid; clients cannot write `memberUids`, `ownerUid` or `members`; only the owner can edit or delete a dish, unless the owner is not in `memberUids`; `ownerUid` cannot change; legacy paths are read-only.
7. **Migration script** (`scripts/migrate-to-households.ts`, firebase-admin, run locally, never part of the web build). Dry run by default; `--apply` writes; `--uid` limits it to one user. For each user it creates `households/{uid}`, the member and person documents, and copies ingredients, dishes, plan, checks and settings with the same document ids, setting `ownerUid` and `ownerName` on every dish. It is idempotent (skips collections that already have documents), never touches the old data, prints counts, and chunks batches at 500 writes. It works against the emulator when `FIRESTORE_EMULATOR_HOST` is set.
8. **JSON export** reads from the household and includes the household and members documents.
9. **Rollout order.** (a) Export JSON from the current app. (b) Run the migration with a dry run, then `--apply`, against production before deploying the new client. (c) Deploy the new rules and the new client together. (d) Keep the old `users/{uid}/...` data for a few days before removing it.

**Done when:** a single user sees exactly the same app as before, all data comes from `households/{uid}`, and the rules tests pass.

#### 7.2 Invite, join, leave

1. **Rules first.** Extend `firestore.rules` with the join, leave, remove, transfer and invite shapes from section 2, and write the rules tests before any UI.
2. **Invite code (owner).** Generate a code, then in one batch create `invites/{code}`, set `private/invite`, and when regenerating, delete the old `invites/{oldCode}`.
3. **Join.**
   - Check the code by getting `invites/{code}`. Show one generic message (That code doesn't work) for every failure.
   - Batch 1: create `households/{hid}/members/{uid}` with the `joinCode`, add the uid to `households/{hid}.memberUids`, and set `users/{uid}.householdId = hid`.
   - If the user chose to bring their dishes, copy them in chunks of at most 500 writes, with the same ids and remapped ingredients. The old solo household stays untouched.
   - A pure function `planDishCopy(sourceDishes, sourceIngredients, targetIngredients)` returns the ingredients to create and the dishes to write. It is unit tested.
4. **Leave.** If the user chose a copy, first copy their dishes into their own solo household (same ids, remapped ingredients). Then in one batch remove their uid from `memberUids`, delete their `members` document and set `users/{uid}.householdId` back to their uid. The owner can leave only after transferring ownership, or as the last member.
5. **Remove (owner).** One batch removes the uid from `memberUids` and deletes their `members` document. The removed person's app notices it lost access, switches back to their solo household and shows a short message. Warn the owner first: the person's dishes stay, and the person cannot copy them afterwards.
6. **Transfer ownership.** One batch sets `ownerUid` and updates both `members` roles.
7. **Screens.** Household (name, member list with roles, invite code with Copy and Regenerate, Leave, Remove, Transfer) and Join (code input, a summary of what will happen, a confirmation). Add both to Settings navigation.
8. **Partial failure.** If copying dishes fails after a successful join, the person is already a member. Show a Retry copying my dishes action. It is safe to repeat because copies keep their ids.

**Done when:** two Google accounts can create a household, join by code, see each other's data live, and leave again, with dishes handled as described in the spec.

#### 7.3 Ownership and owner labels

1. Set `ownerUid` and `ownerName` when a dish is created.
2. Show the owner's name at the bottom right of dish cards, dish detail, planner entries and the dish picker.
3. Show Edit and Delete only to the owner, or to any member when the owner has left. The rules enforce this; the UI only mirrors it.
4. Add a Duplicate action for any member. The copy is owned by the caller and does not inherit `lastCookedAt`.
5. Add an Owner filter to the dish pool and the picker.
6. Show the owner next to each source in the shopping breakdown, for example 2 for Pancakes (Darko).
7. Set `addedByUid` on new plan entries and show it in the entry actions sheet.

**Done when:** Marko can plan Darko's dishes and the reverse, the labels are correct on every screen, and a non-owner cannot edit a dish unless its owner has left.

#### 7.4 Shared state and edge cases

1. Confirm that pantry, shopping checks, plan and ingredient list are shared and update live across two devices.
2. Handle a person's removal while the app is open: the household listener loses access, so the app returns to their solo household with a short message.
3. Handle departed owners: the owner name stays on their dishes, and editing opens to any member.
4. Make sure the ingredient manager (rename, merge, delete) works on shared data. Deleting an ingredient stays blocked while any dish uses it.
5. Update the JSON export to cover the household's data, with an option for only my dishes.

#### 7.5 Tests and rollout

- **Rules tests (emulator):** everything from 7.1, plus: join succeeds with a valid code and fails with a wrong, regenerated or missing code; join fails at 10 members; a non-member cannot add anyone else's uid; a member can remove only their own uid; only the owner can remove another member, and never the owner; transfer works only from the owner to an existing member; `invites` cannot be listed; only the owner can create or delete invites for their household; `householdId` can be set only to a household the user belongs to.
- **Unit tests:** the dish copy planning (existing ingredient match, new ingredient, case and whitespace differences, same ids on repeat).
- **Flow tests against the emulator:** join, leave with and without a copy, remove, and transfer, using two test users.
- **Manual two-account test:** use two browsers or profiles with two Google accounts. Create a household, join, plan each other's dishes, check items on both devices, leave, and confirm each person's dishes.
- Deploy with `firebase deploy --only hosting,firestore:rules`. Nothing else is needed.

**Done when:** two people run a real week from one shared plan and shopping list.

### Phase 8: Push notifications (blocked on the paid plan)

**Not possible on the free plan.** Sending a scheduled notification needs a Cloud Function, and Cloud Functions need the paid Blaze plan. This phase is skipped for now, and the in-app reminders from Phase 4 stay. The steps below apply only if the project ever moves to Blaze.

1. Add Firebase Cloud Messaging and request notification permission when the user taps a toggle, never on page load.
2. Store each device token under `users/{uid}/devices/{deviceId}`.
3. Add a scheduled Cloud Function that runs each evening, finds tomorrow's prep and shopping needs, and sends a notification.
4. Add notification settings (time of day, which reminders, on or off), kept as personal settings.
5. On iPhone, web push only works once the PWA is installed to the Home Screen.

With households in place, the function reads each household's plan and sends to the devices of every member.

## 5. Testing strategy

- **Unit tests (most important):** `units.ts`, `shopping.ts`, `prep.ts`, `cookable.ts`, `dates.ts` and `dishCopy.ts`. These hold all the tricky logic.
- **Component tests:** the ingredient select (search, create), the dish editor (validation, adding and removing rows), the pantry toggle, the merge flow and settings slot editing.
- **Security rules tests:** run against the emulator. These are the only protection for household data, so they cover every collection and every membership change.
- **Households (Phase 7):** a manual two-account run before each deploy.
- **Manual test script** before each deploy: sign in, add a dish, plan two days, check the Tomorrow list, go offline and confirm it still loads, check an item and reload.

## 6. Risks and how to handle them

| Risk | Mitigation |
| --- | --- |
| Duplicate ingredient names creep in | Search-or-create select, case-insensitive duplicate check, merge tool. |
| Aggregation gives wrong totals | Pure function with unit tests written before the UI. |
| Drag and drop is clumsy on touch | Tap-to-assign is built first and is the primary mobile flow. |
| Offline edits conflict | Last write wins is acceptable for a household; entries are separate documents to reduce overlap. |
| Costs surprise me | Stay on the free Spark plan, no Cloud Functions, no Storage until it is free to use. Over-quota use blocks the app instead of billing. |
| Data loss | JSON export, confirmations on destructive actions. |
| Scope creep | Ship in small phases and use the app for real before building the next one. |

**Household risks**

- **Rules that leak data across households, or that let someone join without a code.** The rules are the only guard, since there is no backend. Mitigation: rules tests for every collection and every membership shape before deploying, and a second account used to try to read the first.
- **Data loss during migration or joining.** Mitigation: JSON export first, run the migration on the emulator, keep the old data for a few days, never delete a solo household, and copies keep their ids.
- **Half-finished joins or copies.** Mitigation: batched writes, a retry action, and copies that are safe to repeat.
- **Guessable invite codes.** Mitigation: 8 characters from 32 symbols, no listing, regeneration, one generic error message, and App Check if needed.
- **Free quota use.** Rules read the household document on every request and real-time listeners count reads. Mitigation: keep listeners narrow (the plan by date range). On the Spark plan the worst case is that the app pauses until the quota resets, because nothing can be billed.

## 7. Suggested order of work

1. Run 7.1 on its own: export, migrate, deploy. Then use the app for a few days.
2. Build 7.2 (rules, invite code, join, leave), testing the rules before any UI.
3. Build 7.3 and 7.4 (owner labels, shared state, edge cases).
4. Run 7.5 with two real accounts and use one shared plan for a week.
5. Revisit photos and notifications only if you decide to use a paid plan.

## 8. Definition of done for households

Phase 7 is done when two people, each on their own account and phone, share one household: they see the same dishes with owner names, plan each other's dishes, share the pantry and a live shopping list, and either can leave without losing their dishes. The security rules tests pass, and the project is still on the free Spark plan.
