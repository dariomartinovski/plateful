import { useId } from 'react';

import {
  formatRangeLabel,
  RANGE_LABELS,
  type DateRange,
  type RangeChoice,
  type RangePreset,
} from '../../lib/ranges';

interface RangePickerProps {
  choice: RangeChoice;
  range: DateRange;
  onChange: (choice: RangeChoice) => void;
}

const PRESETS: RangePreset[] = ['tomorrow', 'next2days', 'thisWeek', 'custom'];

/** Preset chips plus start/end inputs for a custom range. Shows the resolved days. */
export function RangePicker({ choice, range, onChange }: RangePickerProps) {
  const id = useId();

  function select(preset: RangePreset) {
    if (preset === 'custom')
      onChange({ preset: 'custom', start: range.start, end: range.end }); // start from the current days
    else onChange({ preset });
  }

  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label="Shopping range"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0"
      >
        {PRESETS.map((preset) => {
          const on = choice.preset === preset;
          return (
            <button
              key={preset}
              type="button"
              aria-pressed={on}
              onClick={() => select(preset)}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
                on
                  ? 'text-on-accent border-green-700 bg-green-700'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              {RANGE_LABELS[preset]}
            </button>
          );
        })}
      </div>

      {choice.preset === 'custom' ? (
        <div className="flex flex-wrap items-end gap-3">
          {(['start', 'end'] as const).map((field) => (
            <div key={field}>
              <label
                htmlFor={`${id}-${field}`}
                className="mb-1 block text-xs font-medium text-stone-600"
              >
                {field === 'start' ? 'From' : 'To'}
              </label>
              <input
                id={`${id}-${field}`}
                type="date"
                value={choice[field]}
                onChange={(e) => onChange({ ...choice, [field]: e.target.value })}
                className="block min-h-11 rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
              />
            </div>
          ))}
        </div>
      ) : null}
      <p className="text-sm text-stone-600" aria-live="polite">
        Meals eaten {range.start === range.end ? 'on' : 'from'}{' '}
        <span className="font-medium text-stone-800">{formatRangeLabel(range)}</span>
      </p>
    </div>
  );
}
