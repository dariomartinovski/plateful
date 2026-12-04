import { getDoc, getDocs } from 'firebase/firestore';

import { today } from '../../lib/dates';
import { exportFileName, toPlainJson } from '../../lib/exportData';
import { settingsDoc, userCollection } from '../../lib/paths';

/**
 * Reads all of the user's data (from the server when online, otherwise the
 * local cache) and downloads it as one JSON file.
 */
export async function exportAllData(uid: string): Promise<void> {
  const read = async (name: 'ingredients' | 'dishes' | 'plan' | 'checks') =>
    (await getDocs(userCollection(uid, name))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const [ingredients, dishes, plan, checks, settings] = await Promise.all([
    read('ingredients'),
    read('dishes'),
    read('plan'),
    read('checks'),
    getDoc(settingsDoc(uid)).then((s) => s.data() ?? null),
  ]);
  const data = toPlainJson({
    app: 'Plateful',
    version: 1,
    exportedAt: new Date(),
    ingredients,
    dishes,
    plan,
    checks,
    settings,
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
