import { useCallback, useMemo, useState } from 'react';

import { addDays } from '../../lib/dates';
import { maxPrepLeadDays } from '../../lib/prep';
import { buildReminder, type Reminder } from '../../lib/reminders';
import { useUid } from '../auth/AuthContext';
import { useDishes } from '../dishes/useDishes';
import { useIngredients } from '../ingredients/useIngredients';
import { usePlan } from '../planner/usePlan';
import { useToday } from '../planner/useToday';
import { useChecks } from './useChecks';

const dismissKey = (uid: string) => `plateful:reminder-dismissed:${uid}`;

/**
 * Today's reminder ("Prep today for …", "Buy for tomorrow: N items"), or null
 * when there is nothing to say, the data is loading, or it was dismissed today.
 */
export function useReminder(): { reminder: Reminder | null; dismiss: () => void } {
  const uid = useUid();
  const todayIso = useToday();
  const tomorrow = addDays(todayIso, 1);
  const dishes = useDishes();
  const ingredients = useIngredients();
  const lead = maxPrepLeadDays(dishes.data);
  const plan = usePlan(todayIso, addDays(tomorrow, lead));
  const checks = useChecks(tomorrow, tomorrow);

  const [dismissedOn, setDismissedOn] = useState(() => {
    try {
      return uid ? localStorage.getItem(dismissKey(uid)) : null;
    } catch {
      return null;
    }
  });
  const dismiss = useCallback(() => {
    if (!uid) return;
    try {
      localStorage.setItem(dismissKey(uid), todayIso);
    } catch {
      // Not remembered across reloads; still hidden for this visit.
    }
    setDismissedOn(todayIso);
  }, [uid, todayIso]);

  const loading = dishes.loading || ingredients.loading || plan.loading || checks.loading;
  const reminder = useMemo(
    () =>
      loading
        ? null
        : buildReminder({
            planEntries: plan.data,
            dishes: dishes.data,
            ingredients: ingredients.data,
            today: todayIso,
            checkedTomorrow: checks.checkedIds,
          }),
    [loading, plan.data, dishes.data, ingredients.data, todayIso, checks.checkedIds],
  );

  const empty = !reminder || (reminder.prepToday.length === 0 && reminder.buyTomorrowCount === 0);
  return { reminder: empty || dismissedOn === todayIso ? null : reminder, dismiss };
}
