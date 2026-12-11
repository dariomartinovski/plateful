import { getDoc, getDocs, type DocumentReference } from 'firebase/firestore';

import { today } from '../../lib/dates';
import { exportFileName, toPlainJson } from '../../lib/exportData';
import {
  householdCollection,
  householdDoc,
  householdSettingsDoc,
  membersCollection,
  personalSettingsDoc,
  type HouseholdCollectionName,
} from '../../lib/paths';

/**
 * Reads the household's data (optionally only the person's own dishes) (from the server when online, otherwise the
 * local cache) plus the person's own settings, and downloads it as one JSON
 * file.
 */
export async function exportAllData(
  householdId: string,
  uid: string,
  options: { onlyMyDishes?: boolean } = {},
): Promise<void> {
  const read = async (name: HouseholdCollectionName) =>
    (await getDocs(householdCollection(householdId, name))).docs.map((d) => ({
      id: d.id,
      ...(d.data() as Record<string, unknown>),
    }));
  const one = (ref: DocumentReference) =>
    getDoc(ref).then((s) => (s.exists() ? { id: s.id, ...s.data() } : null));
  const [ingredients, allDishes, plan, checks, household, members, settings, personalSettings] =
    await Promise.all([
      read('ingredients'),
      read('dishes'),
      read('plan'),
      read('checks'),
      one(householdDoc(householdId)),
      getDocs(membersCollection(householdId)).then((q) =>
        q.docs.map((d) => ({ uid: d.id, ...d.data() })),
      ),
      getDoc(householdSettingsDoc(householdId)).then((s) => s.data() ?? null),
      getDoc(personalSettingsDoc(uid)).then((s) => s.data() ?? null),
    ]);
  const dishes = options.onlyMyDishes
    ? allDishes.filter((d) => (d as { ownerUid?: unknown }).ownerUid === uid)
    : allDishes;
  const data = toPlainJson({
    app: 'Plateful',
    version: 2,
    exportedAt: new Date(),
    householdId,
    onlyMyDishes: !!options.onlyMyDishes,
    household,
    members,
    ingredients,
    dishes,
    plan,
    checks,
    settings,
    personalSettings,
  });

  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFileName(today());
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
