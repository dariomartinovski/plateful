/*
 * Phase 7.1 migration: copy each person's data from users/{uid}/... into their
 * own solo household, households/{uid}/...
 *
 * Runs locally with the admin SDK (which ignores security rules). Never part of
 * the web build: nothing under src/ imports it.
 *
 *   npm run migrate -- [--apply] [--uid <uid>] [--force] [--project <id>]
 *
 *   (default)       dry run: reads everything, writes nothing, prints what it would do
 *   --dry-run       the same, said out loud
 *   --apply         actually write
 *   --uid <uid>     only this person
 *   --force         copy into collections/documents that already have data
 *                   (same ids are overwritten; nothing is deleted)
 *   --project <id>  Firebase project (default: .firebaserc default project)
 *
 * Credentials: Application Default Credentials (gcloud auth application-default
 * login). With FIRESTORE_EMULATOR_HOST set it talks to the emulator instead
 * (and to the Auth emulator if FIREBASE_AUTH_EMULATOR_HOST is set).
 *
 * The old users/{uid}/... data is only read, never changed or deleted.
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  FieldValue,
  getFirestore,
  type DocumentData,
  type DocumentReference,
  type Firestore,
} from 'firebase-admin/firestore';

import { buildBootstrapDocs, displayNameFor, householdName } from '../src/lib/household.ts';
import { HOUSEHOLD_SETTING_KEYS, PERSONAL_SETTING_KEYS } from '../src/types/settings.ts';

const COLLECTIONS = ['ingredients', 'dishes', 'plan', 'checks'] as const;
const MAX_BATCH = 500;

type Row = { found: number; copied: number; skipped: number };
type Summary = Record<string, Row>;

// ---------------------------------------------------------------- arguments

const { values: args } = parseArgs({
  options: {
    apply: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    uid: { type: 'string' },
    force: { type: 'boolean', default: false },
    project: { type: 'string' },
  },
});

if (args.apply && args['dry-run']) {
  console.error('Pass either --apply or --dry-run, not both.');
  process.exit(1);
}
const apply = args.apply;
const emulator = process.env.FIRESTORE_EMULATOR_HOST;

function defaultProject(): string | undefined {
  try {
    return JSON.parse(readFileSync('.firebaserc', 'utf8')).projects?.default;
  } catch {
    return undefined;
  }
}
const projectId =
  args.project ??
  process.env.GCLOUD_PROJECT ??
  process.env.GOOGLE_CLOUD_PROJECT ??
  (emulator ? 'demo-plateful' : defaultProject());

if (!projectId) {
  console.error('No project: pass --project <id> or set GOOGLE_CLOUD_PROJECT.');
  process.exit(1);
}

// The emulator needs no credentials; production uses ADC (no key files).
const app = initializeApp(
  emulator ? { projectId } : { projectId, credential: applicationDefault() },
);
const db = getFirestore(app);
// On the emulator, Auth is used only if the Auth emulator runs too.
const auth = !emulator || process.env.FIREBASE_AUTH_EMULATOR_HOST ? getAuth(app) : null;

// ---------------------------------------------------------------- writing

/** Collects writes and commits them in batches of at most 500 (only with --apply). */
class Writer {
  private pending: Array<{ ref: DocumentReference; data: DocumentData }> = [];
  written = 0;
  private readonly firestore: Firestore;

  constructor(firestore: Firestore) {
    this.firestore = firestore;
  }

  set(ref: DocumentReference, data: DocumentData) {
    this.pending.push({ ref, data });
  }

  async flush() {
    if (!apply) {
      this.pending = [];
      return;
    }
    while (this.pending.length > 0) {
      const chunk = this.pending.splice(0, MAX_BATCH);
      const batch = this.firestore.batch();
      for (const { ref, data } of chunk) batch.set(ref, data);
      await batch.commit();
      this.written += chunk.length;
    }
  }
}

function count(summary: Summary, key: string, patch: Partial<Row>) {
  const row = (summary[key] ??= { found: 0, copied: 0, skipped: 0 });
  row.found += patch.found ?? 0;
  row.copied += patch.copied ?? 0;
  row.skipped += patch.skipped ?? 0;
}

function pick(data: DocumentData, keys: readonly string[]): DocumentData {
  return Object.fromEntries(keys.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
}

// ---------------------------------------------------------------- people

/** The person's name from their Auth record, or null without one. */
async function displayNameOf(uid: string): Promise<string | null> {
  if (!auth) return null;
  try {
    const user = await auth.getUser(uid);
    return displayNameFor({ displayName: user.displayName ?? null, email: user.email ?? null });
  } catch {
    return null;
  }
}

/** Everyone with old data: Auth users plus any users/{uid} (even without fields). */
async function allUids(): Promise<string[]> {
  const uids = new Set<string>();
  for (const ref of await db.collection('users').listDocuments()) uids.add(ref.id);
  if (!auth) return [...uids].sort();
  try {
    let pageToken: string | undefined;
    do {
      const page = await auth.listUsers(1000, pageToken);
      page.users.forEach((u) => uids.add(u.uid));
      pageToken = page.pageToken;
    } while (pageToken);
  } catch (e) {
    console.warn(`! Could not list Auth users (${(e as Error).message}); using Firestore only.`);
  }
  return [...uids].sort();
}

// ---------------------------------------------------------------- one person

async function migrate(uid: string, summary: Summary, writer: Writer) {
  const knownName = await displayNameOf(uid);
  const displayName = knownName ?? displayNameFor({ displayName: null, email: null });
  const userRef = db.doc(`users/${uid}`);
  const householdRef = db.doc(`households/${uid}`);
  const memberRef = db.doc(`households/${uid}/members/${uid}`);
  const docs = buildBootstrapDocs({ uid, displayName }, FieldValue.serverTimestamp());
  // Without a name, "My household" rather than "Me's household".
  if (!knownName) docs.household.name = householdName('');
  const log: string[] = [];
  if (!knownName) log.push('no Auth record found: name "Me", household "My household"');

  // Household, member, user document: created only when missing.
  const [userSnap, householdSnap, memberSnap] = await db.getAll(userRef, householdRef, memberRef);
  for (const [key, snap, ref, data] of [
    ['households', householdSnap, householdRef, docs.household],
    ['members', memberSnap, memberRef, docs.member],
  ] as const) {
    count(summary, key, { found: snap.exists ? 1 : 0 });
    if (snap.exists) {
      count(summary, key, { skipped: 1 });
      log.push(`${key}: exists, kept`);
    } else {
      writer.set(ref, data);
      count(summary, key, { copied: 1 });
    }
  }

  count(summary, 'users', { found: userSnap.exists ? 1 : 0 });
  if (!userSnap.exists) {
    writer.set(userRef, docs.user);
    count(summary, 'users', { copied: 1 });
  } else if (!userSnap.get('householdId')) {
    // Only adds the missing fields; anything else on the document stays.
    writer.set(userRef, {
      ...userSnap.data(),
      displayName: userSnap.get('displayName') ?? displayName,
      householdId: uid,
    });
    count(summary, 'users', { copied: 1 });
    log.push('users: added householdId');
  } else {
    count(summary, 'users', { skipped: 1 });
    if (userSnap.get('householdId') !== uid) {
      log.push(`users: already points at household ${userSnap.get('householdId')}, kept`);
    }
  }

  // Shared collections, same document ids.
  for (const name of COLLECTIONS) {
    const source = await db.collection(`users/${uid}/${name}`).get();
    const target = db.collection(`households/${uid}/${name}`);
    count(summary, name, { found: source.size });
    if (source.empty) continue;

    const targetHasData = !(await target.limit(1).get()).empty;
    if (targetHasData && !args.force) {
      count(summary, name, { skipped: source.size });
      log.push(`${name}: target already has documents, skipped (use --force)`);
      continue;
    }
    for (const d of source.docs) {
      const data = d.data();
      writer.set(
        target.doc(d.id),
        name === 'dishes'
          ? { ...data, ownerUid: data.ownerUid ?? uid, ownerName: data.ownerName ?? displayName }
          : data,
      );
    }
    count(summary, name, { copied: source.size });
  }

  // Settings: split into the household's and the person's own.
  const settings = await db.doc(`users/${uid}/settings/main`).get();
  count(summary, 'settings', { found: settings.exists ? 1 : 0 });
  if (settings.exists) {
    const data = settings.data() ?? {};
    let wrote = false;
    for (const [label, ref, keys] of [
      ['household settings', db.doc(`households/${uid}/settings/main`), HOUSEHOLD_SETTING_KEYS],
      ['personal settings', db.doc(`users/${uid}/settings/personal`), PERSONAL_SETTING_KEYS],
    ] as const) {
      const part = pick(data, keys);
      if (Object.keys(part).length === 0) continue;
      const exists = (await ref.get()).exists;
      if (exists && !args.force) {
        log.push(`${label}: target exists, skipped (use --force)`);
        continue;
      }
      writer.set(ref, part);
      wrote = true;
    }
    count(summary, 'settings', wrote ? { copied: 1 } : { skipped: 1 });
  }

  await writer.flush();
  console.log(`${uid} (${displayName})${log.length ? '\n    ' + log.join('\n    ') : ''}`);
}

// ---------------------------------------------------------------- main

async function main() {
  console.log(
    `Plateful → households migration\n` +
      `  project:  ${projectId}${emulator ? ` (emulator ${emulator})` : ''}\n` +
      `  mode:     ${apply ? 'APPLY (writing)' : 'dry run (nothing is written; pass --apply)'}\n` +
      `  force:    ${args.force ? 'yes' : 'no'}\n`,
  );

  const uids = args.uid ? [args.uid] : await allUids();
  if (uids.length === 0) {
    console.log('No users found.');
    return;
  }

  const summary: Summary = {};
  const writer = new Writer(db);
  for (const uid of uids) await migrate(uid, summary, writer);

  console.log(`\n${uids.length} user(s)`);
  console.table(summary);
  console.log(
    apply
      ? `Wrote ${writer.written} document(s). Old users/{uid}/... data was not touched.`
      : 'Dry run: nothing was written. Run again with --apply to write.',
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
