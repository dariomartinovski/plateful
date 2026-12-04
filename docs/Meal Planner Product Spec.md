# Meal Planner: Product Spec

*Intent, features and behavior. This document describes what we are building and why. How to build it is in the separate Implementation Plan.*

## 1. Purpose and intent

### The problem

I cook a fairly small rotation of dishes, but the knowledge of what they are, what goes in them and when I plan to make them lives in my head. This causes three recurring annoyances:

- I forget which dishes I have, so I repeat the same few.
- I plan meals loosely and then discover mid-week that I am missing an ingredient.
- Working out "what do I need to buy for the next few days" means opening each recipe one by one and adding things up by hand.

### The intent

Build a personal meal planner around one core loop:

**Collect dishes → tag them → plan them on a calendar → get an automatic, explained list of what I need.**

The app should make planning feel lighter than not planning. If entering a dish or assigning it to a day feels like work, the app has failed.

### Guiding principles

1. **Enter data once.** Ingredients are entered per dish a single time. Filtering, "what can I cook", the prep list and the shopping list are all derived from that same data.
2. **Explain, don't just total.** Any aggregated number must be traceable back to the dishes it came from (for example *Banana ×3 = 2 for Pancakes + 1 for Chia pudding*).
3. **Fast entry beats perfect data.** Quantities are optional, units are optional, notes are optional. The app degrades gracefully when data is missing instead of blocking the user.
4. **Works in the kitchen.** Mobile-first, usable with one hand, usable with poor signal.
5. **Simple over clever.** No guessing. When the app cannot safely combine two values, it shows both instead of inventing a result.

### Non-goals (for the first release)

- Nutrition or calorie tracking.
- Importing recipes from websites.
- Multi-user households, sharing, or social features.
- Grocery store integrations, prices, or delivery.
- Unit conversion between different systems (g to cups).
- Native Android/iOS apps (the app is a web app installable as a PWA).

## 2. Who it is for

Primarily a single user (me), on a phone in the kitchen and a computer when planning. The data must sync between devices. Designing it as a single-user app keeps the first version small, but the data should be stored per user so that adding more people later does not require a rewrite.

## 3. Core concepts

| Concept | Meaning |
| --- | --- |
| **Dish** | A recipe I make: photo, title, servings, categories, ingredient lines, notes, prep lead time. |
| **Ingredient** | A single shared entry in my ingredient list (for example "banana"). Exists once, referenced by many dishes. |
| **Ingredient line** | One row inside a dish: an ingredient plus an optional amount and optional unit. |
| **Category** | A dish-level tag such as Breakfast, Dinner, Evening, Work. Different from ingredient tags. |
| **Staple** | An ingredient flag for things I always have (salt, oil, pepper). Hidden from lists by default. |
| **Plan entry** | A dish assigned to a specific date and meal slot. |
| **Slot** | A named time-of-day bucket within a day: Breakfast, Lunch, Dinner, Snack. |
| **Prep lead time** | How many days ahead a dish needs preparation (for example marinating overnight = 1 day). |
| **Pantry** | The set of ingredients I currently have at home. |

## 4. Features

### 4.1 Dish pool

A browsable collection of all my dishes, shown as cards (photo, title, category chips).

**Behavior**

- Search by free text across title, ingredients, categories and notes.
- Filter by one or more ingredients (default: dish must contain **all** selected ingredients; switchable to **any**).
- Filter by one or more categories.
- Filters and search combine (AND across the filter types).
- Sort by title, recently added, or last cooked.
- Dishes without a photo show a neutral placeholder.
- Tapping a card opens the dish detail view with an Edit action and an "Add to plan" action.

### 4.2 Dish editor

A single form used for both creating and editing.

**Fields**

- **Photo** (optional). Taken from camera or chosen from files. Resized in the browser before upload so storage and loading stay light.
- **Title** (required).
- **Servings** (required, default 2). The number of portions the ingredient amounts are written for.
- **Categories** (multi-select, can create new ones).
- **Ingredient lines**, each with:
  - **Ingredient**: a searchable select. Typing filters existing ingredients; if nothing matches, an option "Add *typed text*" creates a new ingredient on the spot.
  - **Amount** (optional number).
  - **Unit** (optional; suggestions such as g, kg, ml, l, pcs, tbsp, tsp, cup; free entry allowed).
  - Rows can be added, removed and reordered.
- **Prep lead time** in days (default 0).
- **Notes / steps** (optional free text).

**Rules**

- Adding the same ingredient twice to one dish shows a warning (it is allowed, but usually a mistake).
- Ingredient names are compared case-insensitively and with whitespace trimmed when checking whether a name already exists. This, plus the search-or-create select, is how name consistency is enforced.
- Deleting a dish that is used in the plan asks for confirmation and states how many planned entries will be removed.

### 4.3 Ingredients

A manager screen listing every ingredient.

- Rename an ingredient (updates everywhere because dishes reference it, not copy it).
- Toggle **Staple**.
- Merge two ingredients (for example "yoghurt" into "yogurt"): all dishes are repointed to the kept one.
- Delete an ingredient only when no dish uses it.
- Shows how many dishes use each ingredient.

### 4.4 Week planner (plan mode)

A calendar where dishes are assigned to days and slots.

**Layout**

- Shows one week at a time (Monday start by default, configurable), with columns for days and rows for slots.
- Navigation: previous week, next week, jump to today.
- A side panel (a bottom sheet on mobile) lists dishes with search and category filter.

**Interactions**

- **Desktop:** drag a dish from the panel into a slot; drag existing entries between slots and days; drag out or use a remove button to delete.
- **Mobile:** tap an empty slot, pick a dish from the sheet. Tap an entry to move, change servings, or remove. Drag and drop is not required on touch devices.
- A slot can hold more than one dish (for example a main and a side).
- Each entry can override servings (for example cooking for 4 instead of the dish default 2).
- **Copy last week:** copies all entries from the previous week into the current one. If the target week already has entries, the user chooses between replacing or merging.
- Entries show the dish photo thumbnail and title.
- A small indicator on a day shows if any planned dish needs prep that day (see 4.5).

### 4.5 Prep and shopping view

The part that turns a plan into action.

**Range selection** Preset ranges: *Tomorrow*, *Next 2 days*, *This week*, *Custom range* (any start and end date). The range is always about **when the dish is eaten**.

**Aggregated ingredient list**

- Combines all ingredient lines from all planned dishes in the range.
- Scales each line by (planned servings ÷ dish servings).
- Each ingredient appears once with a total and an expandable breakdown, for example:
  - **Banana × 3**
    - 2 for Pancakes (Breakfast, Tue)
    - 1 for Chia pudding (Breakfast, Wed)
- The breakdown is visible on tap or always shown, with a user setting for the default.
- Ingredients without amounts show as a count of dishes: "Greek yogurt (needed in 2 dishes)".
- Sorted alphabetically, optionally grouped by a category later.

**Combining rules**

- Amounts add up only when the unit is identical (including both empty).
- Mixed units for the same ingredient are shown as separate parts of one line, for example "Milk: 200 ml + 1 cup". No conversion is attempted.
- Lines without an amount never silently count as zero; they show as "+ some" next to the numeric total.

**Staples**

- Staple ingredients are hidden by default. A toggle "Show staples" reveals them.

**Pantry**

- Ingredients marked as in-pantry are shown dimmed or in a separate "You have this" group so the focus is on what to buy.

**Checkable list**

- Each ingredient row has a checkbox for "got it".
- Checked state persists and syncs across devices.
- Checked items move to the bottom or are greyed out; a "clear checks" action resets them.
- The checked state is tied to the range and ingredient, so changing the plan does not lose unrelated checks.

**Prep lead time**

- A dish with lead time N that is planned on date D needs prep on D minus N days.
- A "Prep needed" section lists, for the selected day, which dishes must be started and what ingredients they require.
- The default view for "Tomorrow" therefore includes both what I will eat tomorrow and what I must start today for the day after.

**In-app reminders**

- When the app is opened, a banner shows what needs preparing today for upcoming days, and what to buy for tomorrow.
- Real push notifications are out of scope for the first release.

### 4.6 Pantry

A screen to tick which ingredients I currently have.

- Searchable list of all ingredients with a toggle for each.
- Used by "What can I cook?" and by the shopping list to dim things I already own.
- Staples are treated as always in the pantry.

### 4.7 "What can I cook?"

Pick ingredients (or use the pantry) and see matching dishes.

- Results are ranked by how complete the match is.
- Each result shows *Can cook now* (all non-staple ingredients available) or *Missing N* with the list of what is missing.
- Tap a result to open the dish or add it to the plan.

### 4.8 Servings scaling

- Every dish has a base servings number.
- Every plan entry can override servings.
- All aggregated amounts scale linearly. Results are rounded sensibly (for example to at most 2 decimals, and whole numbers for "pcs" displayed with a fraction if needed).

### 4.9 Accounts and sync

- Sign in with Google (and optionally email link).
- Data belongs to the signed-in user and is private.
- Data syncs across devices and works offline, syncing when the connection returns.

## 5. Data model (conceptual)

- **Ingredient**: id, name, isStaple, inPantry.
- **Dish**: id, title, photoUrl, servings, categories\[\], notes, prepLeadDays, lines\[\] (ingredientId, amount?, unit?), createdAt, lastCookedAt?.
- **PlanEntry**: id, date (calendar day, not timestamp), slot, dishId, servingsOverride?.
- **ShoppingCheck**: ingredientId, rangeStart, rangeEnd, checked.
- **Settings**: week start day, default range, breakdown visibility, slot names.

Important: plan entries and dishes store **references**, not copies. This is what makes the "where does this come from" breakdown possible and keeps edits consistent everywhere.

## 6. Screens summary

1. Sign in
2. Dish pool (home)
3. Dish detail and Dish editor
4. Week planner
5. Prep and shopping
6. Pantry and "What can I cook?"
7. Ingredients manager
8. Settings

## 7. Quality requirements

- **Mobile-first**: fully usable at 360 px wide, large tap targets.
- **Offline-tolerant**: viewing dishes, the plan and the shopping list must work without connection; edits queue and sync.
- **Fast**: dish pool loads from cache instantly; photos are small and lazy-loaded.
- **Installable**: works as a PWA from the home screen.
- **Accessible basics**: keyboard operable planner on desktop, labelled form fields, sufficient contrast.
- **Data safety**: no data loss when editing offline; destructive actions require confirmation; an export of all data as JSON is available.
- **Privacy**: all data readable and writable only by its owner.

## 8. Success criteria

The app is successful if, after a few weeks of use:

- Adding a new dish takes under a minute.
- Planning a full week takes a few minutes.
- Opening the Prep view answers "what do I need to buy for the next 2 days?" without opening any individual recipe.
- I actually keep using it instead of going back to guessing.

## 9. Future ideas (not in scope now)

- Real push notifications.
- Recipe import from a URL.
- Unit conversion.
- Sharing a plan or dishes with a partner or household.
- Statistics (most cooked, least cooked, variety).
- Smart suggestions to fill empty slots.
- Meal templates (for example "my usual Monday").

## 10. Open questions

- Should a dish be allowed in more than one slot on the same day without warning?
- Should the shopping check state reset automatically at the end of a range?
- Should "last cooked" be set automatically when a planned date passes, or by an explicit "I cooked this" action?
- Do categories need an order or colors, or is a plain list enough?
