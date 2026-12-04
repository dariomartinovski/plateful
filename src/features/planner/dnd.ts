import {
  closestCenter,
  pointerWithin,
  type Announcements,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
  type KeyboardCodes,
} from '@dnd-kit/core';

import { formatDayShort } from '../../lib/dates';
import type { Dish, IsoDate, PlanEntry } from '../../types';

export type DragData =
  { type: 'dish'; dish: Dish } | { type: 'entry'; entry: PlanEntry; title: string };
export interface DropData {
  date: IsoDate;
  slot: string;
}

/** Mouse: the cell under the pointer. Keyboard (no pointer): the nearest cell. */
export const collisionDetection: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

/** Space picks up; Space or Enter drops; Escape cancels. Enter on an entry still opens it. */
export const keyboardCodes: KeyboardCodes = {
  start: ['Space'],
  cancel: ['Escape'],
  end: ['Space', 'Enter'],
};

/**
 * Arrow keys jump from slot cell to slot cell (instead of moving 25 px at a
 * time): pick the nearest droppable in the arrow's direction, preferring ones
 * in the same row or column.
 */
export const slotKeyboardCoordinates: KeyboardCoordinateGetter = (
  event,
  { context, currentCoordinates },
) => {
  const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[
    event.code
  ];
  const { collisionRect, droppableRects, droppableContainers } = context;
  if (!dir || !collisionRect) return undefined;
  event.preventDefault();

  const [dx, dy] = dir as [number, number];
  const cx = collisionRect.left + collisionRect.width / 2;
  const cy = collisionRect.top + collisionRect.height / 2;

  let best: { x: number; y: number; score: number } | null = null;
  for (const container of droppableContainers.getEnabled()) {
    const rect = droppableRects.get(container.id);
    if (!rect) continue;
    const tx = rect.left + rect.width / 2;
    const ty = rect.top + rect.height / 2;
    const along = (tx - cx) * dx + (ty - cy) * dy; // distance in the arrow direction
    const across = Math.abs((tx - cx) * dy) + Math.abs((ty - cy) * dx); // sideways drift
    if (along <= 4) continue;
    const score = along + across * 3;
    if (!best || score < best.score) best = { x: tx, y: ty, score };
  }
  if (!best) return currentCoordinates;
  return { x: best.x - collisionRect.width / 2, y: best.y - collisionRect.height / 2 };
};

const describeDrag = (data: unknown) => {
  const d = data as DragData | undefined;
  return d?.type === 'dish' ? d.dish.title : d?.type === 'entry' ? d.title : 'item';
};
const describeDrop = (data: unknown) => {
  const d = data as DropData | undefined;
  return d ? `${d.slot}, ${formatDayShort(d.date)}` : 'nothing';
};

export const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${describeDrag(active.data.current)}.`,
  onDragOver: ({ active, over }) =>
    over
      ? `${describeDrag(active.data.current)} is over ${describeDrop(over.data.current)}.`
      : `${describeDrag(active.data.current)} is not over a meal slot.`,
  onDragEnd: ({ active, over }) =>
    over
      ? `Dropped ${describeDrag(active.data.current)} on ${describeDrop(over.data.current)}.`
      : `${describeDrag(active.data.current)} was dropped outside the planner. Nothing changed.`,
  onDragCancel: ({ active }) => `Cancelled moving ${describeDrag(active.data.current)}.`,
};

export const screenReaderInstructions = {
  draggable:
    'To move this to a meal slot, press Space. Use the arrow keys to go to another slot, then Space or Enter to drop it, or Escape to cancel. Press Enter to open it.',
};
