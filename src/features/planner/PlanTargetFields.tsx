import { useId } from 'react';

interface PlanTargetFieldsProps {
  date: string;
  slot: string;
  slots: readonly string[];
  onDateChange: (date: string) => void;
  onSlotChange: (slot: string) => void;
}

const fieldClass =
  'block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none';

/** Day and slot inputs, used to add an entry or move one. The native date input yields "YYYY-MM-DD". */
export function PlanTargetFields({
  date,
  slot,
  slots,
  onDateChange,
  onSlotChange,
}: PlanTargetFieldsProps) {
  const id = useId();
  const options = slots.includes(slot) || !slot ? slots : [...slots, slot];
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label htmlFor={`${id}-date`} className="mb-1 block text-sm font-medium text-stone-700">
          Day
        </label>
        <input
          id={`${id}-date`}
          type="date"
          required
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className={fieldClass}
        />
      </div>
      <div>
        <label htmlFor={`${id}-slot`} className="mb-1 block text-sm font-medium text-stone-700">
          Meal
        </label>
        <select
          id={`${id}-slot`}
          value={slot}
          onChange={(e) => onSlotChange(e.target.value)}
          className={fieldClass}
        >
          {options.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
