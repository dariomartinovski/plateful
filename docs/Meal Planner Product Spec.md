# Plateful: Product Spec

*Intent, features and behavior. This document describes what Plateful is and why. How it is built is in the separate Implementation Plan.*

## Status

The core planner (dishes, ingredients, week planner, prep and shopping list, pantry, installable PWA) is built and deployed. Households (section 4.10) are the next feature. Photos and push notifications are deferred because both need paid Firebase services (section 9).

## 1. Purpose and intent

### The problem

I cook a fairly small rotation of dishes, but what they are, what goes in them and when I plan to make them lives in my head. This causes three recurring annoyances:

- I forget which dishes I have, so I repeat the same few.
- I plan meals loosely and then discover mid-week that I am missing an ingredient.
- Working out what to buy for the next few days means opening each recipe one by one and adding things up by hand.

When people share a home it gets worse: each person knows their own dishes, nobody sees the whole plan, and the shopping list lives in someone's head.

### The intent

Build a meal planner, for one person or for a household, around one core loop:

**Collect dishes → tag them → plan them on a calendar → get an automatic, explained list of what is needed.**

The app should make planning feel lighter than not planning. If entering a dish or assigning it to a day feels like work, the app has failed.

### Guiding principles

1. **Enter data once.** Ingredients are entered per dish a single time. Filtering, what can I cook, the prep list and the shopping list are all derived from that same data.
2. **Explain, don't just total.** Any aggregated number must be traceable back to the dishes it came from (for example *Banana ×3 = 2 for Pancakes + 1 for Chia pudding*).
3. **Fast entry beats perfect data.** Quantities, units and notes are optional. The app degrades gracefully when data is missing instead of blocking the user.
4. **Works in the kitchen.** Mobile-first, usable with one hand, usable with poor signal.
5. **Simple over clever.** No guessing. When the app cannot safely combine two values, it shows both instead of inventing a result.
6. **One code path for one or many people.** Every person belongs to a household. A solo user simply has a household of one.
7. **Free to run.** Plateful uses only services in Firebase's no-cost Spark plan: no server code and no billing account.

### Non-goals

- Nutrition or calorie tracking.
- Importing recipes from websites.
- Social features beyond the household: public profiles, followers or a global friends list.
- Grocery store integrations, prices, or delivery.
- Unit conversion between different systems (g to cups).
- Native Android or iOS apps (Plateful is a web app installable as a PWA).
- Anything that requires a paid plan.

## 2. Who it is for

Mainly me and anyone I share a home with: each person on their own phone in the kitchen and on a computer when planning. Each person has their own Google account, and people who live together join one household that shares dishes, pantry, plan and shopping list (see 4.10). Data syncs between devices.

## 3. Core concepts

| Concept | Meaning |
| --- | --- |
| **Household** | A group of people who share dishes, ingredients, pantry, plan and shopping list. Every person is in exactly one. |
| **Member** | A person in a household. Either the household's owner or a regular member. |
| **Invite code** | A short code the household owner shares so that someone can join. |
| **Dish** | A recipe: title, servings, categories, ingredient lines, notes, prep lead time, and an owner (the member who created it). |
| **Ingredient** | A single shared entry in the household's ingredient list (for example banana). Exists once, referenced by many dishes. |
| **Ingredient line** | One row inside a dish: an ingredient plus an optional amount and optional unit. |
| **Category** | A dish-level tag such as Breakfast, Dinner, Evening, Work. Different from ingredient tags. |
| **Staple** | An ingredient flag for things always at home (salt, oil, pepper). Hidden from lists by default. |
| **Plan entry** | A dish assigned to a specific date and meal slot. |
| **Slot** | A named time-of-day bucket within a day: Breakfast, Lunch, Dinner, Snack. |
| **Prep lead time** | How many days ahead a dish needs preparation (for example marinating overnight = 1 day). |
| **Pantry** | The set of ingredients currently at home. |

## 4. Features

### 4.1 Dish pool

A browsable collection of all the household's dishes, shown as cards with title, category chips and the owner's name at the bottom right.

**Behavior**

- Search by free text across title, ingredients, categories and notes.
- Filter by one or more ingredients (default: the dish must contain **all** selected; switchable to **any**).
- Filter by one or more categories, and by owner.
- Filters and search combine (AND across the filter types).
- Sort by title, recently added, or last cooked (oldest first), and filter to dishes never cooked.
- Dishes without a photo show a neutral placeholder.
- Tapping a card opens the dish detail with Add to plan and Duplicate, and for the owner Edit and Delete.

### 4.2 Dish editor

A single form used for both creating and editing.

**Fields**

- **Title** (required).
- **Servings** (required, default 2). The number of portions the ingredient amounts are written for.
- **Categories** (multi-select, can create new ones).
- **Ingredient lines**, each with:
  - **Ingredient**: a searchable select. Typing filters existing ingredients; if nothing matches, an option Add *typed text* creates a new ingredient on the spot.
  - **Amount** (optional number).
  - **Unit** (optional; suggestions such as g, kg, ml, l, pcs, tbsp, tsp, cup; free entry allowed).
  - Rows can be added, removed and reordered.
- **Prep lead time** in days (default 0).
- **Notes / steps** (optional free text).
- **Photo** (optional, planned for later). Taken from camera or chosen from files and resized in the browser before upload.

**Rules**

- Adding the same ingredient twice to one dish shows a warning (allowed, but usually a mistake).
- Ingredient names are compared case-insensitively with whitespace trimmed when checking whether a name already exists. This, plus the search-or-create select, is how name consistency is enforced.
- Deleting a dish that is used in the plan asks for confirmation and states how many planned entries will be removed.

### 4.3 Ingredients

A manager screen listing every ingredient in the household.

- Rename an ingredient (updates everywhere because dishes reference it, not copy it).
- Toggle **Staple**.
- Merge two ingredients (for example yoghurt into yogurt): all dishes are repointed to the kept one. Likely duplicates are highlighted as merge suggestions.
- Delete an ingredient only when no dish uses it.
- Shows how many dishes use each ingredient.

### 4.4 Week planner (plan mode)

A calendar where dishes are assigned to days and slots.

**Layout**

- Shows one week at a time (Monday start by default, configurable), with columns for days and rows for slots. On a phone, one day at a time with a week strip.
- Navigation: previous week, next week, jump to today.
- A side panel (a bottom sheet on mobile) lists dishes with search, category and owner filters.

**Interactions**

- **Desktop:** drag a dish from the panel into a slot; drag existing entries between slots and days; use a remove button to delete.
- **Mobile:** tap an empty slot, pick a dish from the sheet. Tap an entry to move, change servings, mark as cooked, or remove. Drag and drop is not required on touch devices.
- A slot can hold more than one dish (for example a main and a side).
- Each entry can override servings (for example cooking for 4 instead of the dish default 2).
- **Copy last week:** copies all entries from the previous week into the current one. If the target week already has entries, the user chooses between replacing and merging.
- Entries show the dish title and the owner's name.
- A small indicator on a day shows if any planned dish needs prep that day (see 4.5).

### 4.5 Prep and shopping view

The part that turns a plan into action.

**Range selection.** Presets: *Tomorrow*, *Next 2 days*, *This week*, *Custom range* (any start and end date). The range is always about **when the dish is eaten**.

**Aggregated ingredient list**

- Combines all ingredient lines from all planned dishes in the range.
- Scales each line by (planned servings ÷ dish servings).
- Each ingredient appears once with a total and an expandable breakdown, for example:
  - **Banana × 3**
    - 2 for Pancakes (Breakfast, Tue)
    - 1 for Chia pudding (Breakfast, Wed)
- The breakdown names the dish and its owner, and is collapsed or always visible according to a personal setting.
- Ingredients without amounts show as a count of dishes: Greek yogurt (needed in 2 dishes).
- Sorted alphabetically.

**Combining rules**

- Amounts add up only when the unit is identical (including both empty).
- Mixed units for the same ingredient are shown as separate parts of one line, for example Milk: 200 ml + 1 cup. No conversion is attempted.
- Lines without an amount never silently count as zero; they show as + some next to the numeric total.

**Staples.** Staple ingredients are hidden by default. A toggle Show staples reveals them.

**Pantry.** Ingredients marked as in the pantry are dimmed in a separate You have this group, so the focus is on what to buy.

**Checkable list**

- Each ingredient row has a checkbox for got it.
- Checked state persists and syncs live between all household members and devices.
- Checked items move to the bottom and are greyed out; a Clear checks action resets them.
- The checked state is tied to the range and the ingredient, so changing the plan does not lose unrelated checks.

**Prep lead time**

- A dish with lead time N planned on date D needs prep on D minus N days.
- A Prep section lists, for the selected range, which dishes must be started and what ingredients they require.
- The Tomorrow view therefore includes both what is eaten tomorrow and what must be started today for the day after.

**In-app reminders.** When the app is opened, a banner shows what needs preparing today and what to buy for tomorrow. Real push notifications are deferred (section 9).

### 4.6 Pantry

A screen to tick which ingredients are currently at home. The pantry belongs to the household.

- Searchable list of all ingredients with a toggle for each, and a filter for in pantry or not.
- Used by What can I cook and by the shopping list to dim things already owned.
- Staples are treated as always in the pantry.
- A Clear pantry action, with confirmation.

### 4.7 What can I cook?

Pick ingredients (or use the pantry) and see matching dishes.

- Results are ranked by how complete the match is.
- Each result shows *Can cook now* (all non-staple ingredients available) or *Missing N* with the list of what is missing.
- Tap a result to open the dish or add it to the plan.

### 4.8 Servings scaling

- Every dish has a base servings number.
- Every plan entry can override servings.
- All aggregated amounts scale linearly. Results are rounded sensibly (at most 2 decimals, trailing zeros trimmed).

### 4.9 Accounts and sync

- Sign in with Google.
- Data belongs to the signed-in user's household and is visible only to its members (see 4.10).
- Data syncs across devices and works offline, syncing when the connection returns.
- Settings are split: household settings (slot names, week start day, default range) are shared; personal settings (breakdown display, show staples) belong to each person.

### 4.10 Households

A household is a group of people who share one dish pool, ingredient list, pantry, plan and shopping list. Every person belongs to exactly one household. A solo user has a household of one, created automatically at first sign-in, so the app works the same for one person or several.

**What is shared and what is personal**

| Shared by the household | Personal to each person |
| --- | --- |
| Dishes, each labeled with its owner | Display preferences: breakdown, show staples |
| Ingredient list | Current search and filter choices |
| Pantry |  |
| Week plan, slot names and week start day |  |
| Shopping list and checked items |  |

**Dish ownership**

- Every dish has an owner: the member who created it. The owner's name appears at the bottom right of each dish card, planner entry and picker result, so dishes are easy to tell apart.
- Any member can add any dish to the plan, change the planned servings and mark it as cooked.
- Only the owner can edit or delete a dish. If the owner is no longer in the household, any member can edit or delete it.
- Any member can duplicate a dish. The copy is owned by that member and fully editable.
- The dish pool can be filtered by owner.

**Roles**

| Role | Can do |
| --- | --- |
| Owner (the household's creator) | Everything a member can, plus rename the household, see and regenerate the invite code, remove members and transfer ownership. |
| Member | Use all shared data, manage their own dishes, leave the household. |

The owner cannot leave without first transferring ownership. If the last member leaves, the household is closed and its data becomes inaccessible.

**Joining by code**

- Each household has an invite code of 8 characters (for example K7M2-9QXP), visible to its owner. There are no links and no friends list.
- The person must be signed in. They open Household, choose Join a household and enter the code.
- Regenerating the code immediately invalidates the old one. A household holds up to 10 members.
- A person can join only while they are the sole member of their current household. Otherwise they leave it first.
- If the joiner already has dishes, the app asks whether to bring them (default: yes). Brought dishes are copied into the new household and stay owned by the joiner. Their ingredients are matched by name to the household's ingredient list and any missing ones are added. The joiner's old household, with its plan and pantry, is kept untouched and dormant, and the joiner returns to it if they leave.

**Leaving and removal**

- When a member leaves, their dishes stay in the household and still show their name.
- A leaving member returns to their personal household. They can choose Take a copy of my dishes, which copies them into it. They can also export their data as JSON.
- When the owner removes a member, that person returns to their personal household. Their dishes stay in the shared household and they cannot copy them afterwards, so the app warns the owner first and suggests asking the member to leave on their own.
- Plan entries that use the person's dishes stay in the plan.

**Live behavior**

- Every member sees changes to the plan, pantry and shopping checks live.
- Simultaneous edits to the same item follow last write wins, which is acceptable for a household.
- The shopping list breakdown names the dish and its owner, for example 2 for Pancakes (Darko).

## 5. Data model (conceptual)

- **Household**: id, name, owner, member list, created date.
- **Member**: person, display name, role (owner or member), joined date.
- **Person**: id, display name, current household, personal settings.
- **Ingredient**: id, name, isStaple, inPantry.
- **Dish**: id, title, servings, categories, notes, prep lead days, ingredient lines (ingredient, optional amount, optional unit), owner id, owner name, created date, last cooked date, optional photo.
- **PlanEntry**: id, date (calendar day, not timestamp), slot, dish, optional servings override, added by.
- **ShoppingCheck**: ingredient, range start, range end, checked.
- **Invite**: code pointing to a household.
- **Settings**: household level (week start day, slot names, default range) and personal level (breakdown visibility, show staples).

Important: plan entries and dishes store **references**, not copies. This is what makes the where does this come from breakdown possible and keeps edits consistent everywhere. The owner's name is the one deliberate copy, stored on the dish so the label survives the owner leaving.

## 6. Screens summary

1. Sign in
2. Dish pool (home)
3. Dish detail and Dish editor
4. Week planner
5. Prep and shopping
6. Pantry and What can I cook
7. Ingredients manager
8. Settings
9. Household (members, invite code, leave) and Join a household, both reached from Settings

## 7. Quality requirements

- **Mobile-first**: fully usable at 360 px wide, large tap targets.
- **Offline-tolerant**: viewing dishes, the plan and the shopping list must work without connection; edits queue and sync.
- **Fast**: the dish pool loads from cache instantly.
- **Installable**: works as a PWA from the home screen.
- **Accessible basics**: keyboard operable planner on desktop, labelled form fields, sufficient contrast.
- **Data safety**: no data loss when editing offline; destructive actions require confirmation; an export of all data as JSON is available.
- **Privacy**: all data is readable and writable only by the members of the household it belongs to, enforced by security rules.
- **Free to run**: no paid plan, no server code.

## 8. Success criteria

The app is successful if, after a few weeks of use:

- Adding a new dish takes under a minute.
- Planning a full week takes a few minutes.
- Opening the Prep view answers what do I need to buy for the next 2 days without opening any individual recipe.
- A second person can join a household with a code in under a minute and immediately sees the same plan and shopping list.
- We actually keep using it instead of going back to guessing.

## 9. Deferred and future ideas

**Deferred, because they need paid Firebase services**

- **Dish photos.** Cloud Storage may require the paid Blaze plan. The data model already has an optional photo field.
- **Push notifications.** Sending scheduled notifications needs a Cloud Function, which needs the Blaze plan. In-app reminders cover this for now.

**Future ideas**

- Recipe import from a URL.
- Unit conversion.
- Sharing a single dish with someone outside the household as a copy.
- Statistics (most cooked, least cooked, variety).
- Smart suggestions to fill empty slots.
- Meal templates (for example my usual Monday).
- Default servings that follow the number of people in the household.

## 10. Open questions

- Should a dish be allowed in more than one slot on the same day without warning?
- Should the shopping check state reset automatically at the end of a range?
- Should last cooked be set automatically when a planned date passes, or only by an explicit I cooked this action?
- Do categories need an order or colors, or is a plain list enough?
- Should a dish have a private option that hides it from other members?
- Should plan entries show who added them, in addition to who owns the dish?
- Is 10 members the right limit?
