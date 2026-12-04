import { primaryButton, secondaryButton } from '../../app/ui/buttons';
import { Sheet } from '../../app/ui/Sheet';
import type { CopyMode } from '../../lib/copyWeek';

interface CopyWeekSheetProps {
  previousCount: number;
  currentCount: number;
  onChoose: (mode: CopyMode) => void;
  onClose: () => void;
}

/** Asked when copying last week into a week that already has entries. */
export function CopyWeekSheet({
  previousCount,
  currentCount,
  onChoose,
  onClose,
}: CopyWeekSheetProps) {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return (
    <Sheet
      open
      title="Copy last week"
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            onClick={() => onChoose('merge')}
            className={`${primaryButton} sm:flex-1`}
          >
            Merge
          </button>
          <button
            type="button"
            onClick={() => onChoose('replace')}
            className={`${secondaryButton} sm:flex-1`}
          >
            Replace
          </button>
        </div>
      }
    >
      <div className="space-y-3 px-4 py-4 text-stone-700">
        <p>
          This week already has {plural(currentCount, 'planned dish')}. Last week has{' '}
          {plural(previousCount, 'planned dish')}.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            <strong>Merge</strong> keeps this week and adds last week&rsquo;s dishes, skipping any
            already planned for the same day and meal.
          </li>
          <li>
            <strong>Replace</strong> removes this week&rsquo;s dishes first.
          </li>
        </ul>
      </div>
    </Sheet>
  );
}
