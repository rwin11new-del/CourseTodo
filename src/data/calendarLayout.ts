import type { PeriodTime } from './types';
import { toMinutes } from './schedule';

export const MIN_EVENT_ROW_SPAN = 0.45;
const EPS = 1e-4;

/**
 * Maps a local wall-clock HH:mm string to a continuous vertical coordinate
 * in the period grid `[0, periods.length]`.
 * - Before first period start -> 0
 * - Inside period i `[start, end]` -> `(i - 1) + (t - start) / (end - start)`
 * - In break gap between period i and period i+1 -> boundary `i`
 * - After last period end -> `periods.length`
 */
export function timeToPeriodCoord(hhmm: string, periods: PeriodTime[]): number {
  const count = periods.length;
  if (count === 0) return 0;

  const sorted = [...periods].sort((a, b) => a.period - b.period);
  const t = toMinutes(hhmm);
  const firstStart = toMinutes(sorted[0].start);
  if (t <= firstStart) return 0;

  for (let idx = 0; idx < sorted.length; idx += 1) {
    const p = sorted[idx];
    const pStart = toMinutes(p.start);
    const pEnd = toMinutes(p.end);
    if (t <= pEnd) {
      if (t <= pStart) {
        // In gap before this period -> exact line between prev period and this period
        return idx;
      }
      const span = Math.max(1, pEnd - pStart);
      return idx + (t - pStart) / span;
    }
    const next = sorted[idx + 1];
    if (next && t < toMinutes(next.start)) {
      return idx + 1;
    }
  }

  return count;
}

/**
 * Converts a start/end HH:mm range into clamped `[startCoord, endCoord]`
 * guaranteed to have at least `MIN_EVENT_ROW_SPAN` visible rows.
 */
export function timeRangeToPeriodSpan(
  startTime: string,
  endTime: string,
  periods: PeriodTime[]
): { start: number; end: number } {
  const maxCoord = Math.max(1, periods.length);
  const rawStart = timeToPeriodCoord(startTime, periods);
  const rawEnd = timeToPeriodCoord(endTime, periods);
  let start = Math.max(0, Math.min(rawStart, maxCoord - MIN_EVENT_ROW_SPAN));
  let end = Math.max(start + MIN_EVENT_ROW_SPAN, Math.min(rawEnd, maxCoord));
  if (end > maxCoord) {
    end = maxCoord;
    start = Math.max(0, end - MIN_EVENT_ROW_SPAN);
  }
  return { start, end };
}

export interface TimedGridItem {
  id: string;
  start: number;
  end: number;
  kindOrder: number; // tie-breaker: e.g. exam=0, course=1, todo=2
}

export interface PositionedGridItem<T extends TimedGridItem> {
  item: T;
  lane: number;
  laneCount: number;
}

/**
 * Greedy lane assignment per connected overlapping cluster so concurrent
 * courses, timed todos, and exams split column width equally without overlap.
 */
export function assignCollisionLanes<T extends TimedGridItem>(
  items: T[]
): Array<PositionedGridItem<T>> {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => {
    if (Math.abs(a.start - b.start) > EPS) return a.start - b.start;
    if (Math.abs(a.end - b.end) > EPS) return b.end - a.end;
    if (a.kindOrder !== b.kindOrder) return a.kindOrder - b.kindOrder;
    return a.id.localeCompare(b.id, 'zh-CN');
  });

  const results: Array<PositionedGridItem<T>> = [];
  let cluster: T[] = [];
  let clusterEnd = -Infinity;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const assignments: Array<{ item: T; lane: number }> = [];

    for (const item of cluster) {
      let chosenLane = -1;
      for (let i = 0; i < laneEnds.length; i += 1) {
        if (laneEnds[i] <= item.start + EPS) {
          chosenLane = i;
          break;
        }
      }
      if (chosenLane === -1) {
        chosenLane = laneEnds.length;
        laneEnds.push(item.end);
      } else {
        laneEnds[chosenLane] = item.end;
      }
      assignments.push({ item, lane: chosenLane });
    }

    const laneCount = Math.max(1, laneEnds.length);
    for (const a of assignments) {
      results.push({ item: a.item, lane: a.lane, laneCount });
    }
    cluster = [];
    clusterEnd = -Infinity;
  };

  for (const item of sorted) {
    if (cluster.length === 0) {
      cluster.push(item);
      clusterEnd = item.end;
    } else if (item.start < clusterEnd - EPS) {
      cluster.push(item);
      if (item.end > clusterEnd) clusterEnd = item.end;
    } else {
      flushCluster();
      cluster.push(item);
      clusterEnd = item.end;
    }
  }
  flushCluster();

  return results;
}
