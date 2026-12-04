import { useState } from 'react';

import { primaryButton } from '../../app/ui/buttons';
import { Sheet } from '../../app/ui/Sheet';
import { isIsoDate } from '../../lib/dates';
import type { Dish, IsoDate } from '../../types';
import { PlanTargetFields } from './PlanTargetFields';
import { suggestedSlot } from './plannerModel';

interface AddToPlanSheetProps {
  dish: Dish;
  slots: readonly string[];
  defaultDate: IsoDate;
  onAdd: (date: IsoDate, slot: string) => void;
  onClose: () => void;
}

/** Pick a day and meal for a dish. Mount only while open. */
export function AddToPlanSheet({ dish, slots, defaultDate, onAdd, onClose }: AddToPlanSheetProps) {
  const [date, setDate] = useState(defaultDate);
  const [slot, setSlot] = useState(() => suggestedSlot(dish, slots));
  const valid = isIsoDate(date) && slot !== '';

  return (
    <Sheet
      open
      title="Add to plan"
      subtitle={dish.title}
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={!valid}
          onClick={() => onAdd(date, slot)}
          className={`${primaryButton} w-full`}
        >
          Add to plan
        </button>
      }
    >
      <div className="px-4 py-4">
        <PlanTargetFields
          date={date}
          slot={slot}
          slots={slots}
          onDateChange={setDate}
          onSlotChange={setSlot}
        />
      </div>
    </Sheet>
  );
}
