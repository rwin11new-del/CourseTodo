import type { CourseItem, CourseType, PeriodTime, TodoItem, ConflictItem } from './types';

/** Default 12-period bell schedule from memory/plan.md (CAUC 08:00 - 21:45) */
export const DEFAULT_PERIOD_SCHEDULE: PeriodTime[] = [
  { period: 1, start: '08:00', end: '08:45' },
  { period: 2, start: '08:50', end: '09:35' },
  { period: 3, start: '10:05', end: '10:50' },
  { period: 4, start: '10:55', end: '11:40' },
  { period: 5, start: '13:30', end: '14:15' },
  { period: 6, start: '14:20', end: '15:05' },
  { period: 7, start: '15:35', end: '16:20' },
  { period: 8, start: '16:25', end: '17:10' },
  { period: 9, start: '18:30', end: '19:15' },
  { period: 10, start: '19:20', end: '20:05' },
  { period: 11, start: '20:10', end: '20:55' },
  { period: 12, start: '21:00', end: '21:45' },
];

export const COURSE_TYPE_META: Record<
  CourseType,
  { label: string; symbol: string; className: string }
> = {
  theory: { label: '理论', symbol: '理论', className: 'course-theory' },
  lab: { label: '实验', symbol: '实验', className: 'course-lab' },
  computer: { label: '上机', symbol: '上机', className: 'course-computer' },
  practice: { label: '实践', symbol: '实践', className: 'course-practice' },
  online: { label: '网课', symbol: '网课', className: 'course-online' },
  other: { label: '其他', symbol: '其他', className: 'course-other' },
};

export const WEEKDAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'];
export const WEEKDAY_FULL = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

export function formatPeriodRange(
  startPeriod: number,
  endPeriod: number,
  periods: PeriodTime[]
): { start: string; end: string; label: string } {
  const s = periods.find((p) => p.period === startPeriod);
  const e = periods.find((p) => p.period === endPeriod);
  const start = s?.start ?? '--:--';
  const end = e?.end ?? '--:--';
  const label = startPeriod === endPeriod ? `第 ${startPeriod} 节` : `第 ${startPeriod}-${endPeriod} 节`;
  return { start, end, label };
}

/** ISO weekday 1 (Mon) .. 7 (Sun) */
export function getIsoWeekday(date: Date): number {
  const d = date.getDay();
  return d === 0 ? 7 : d;
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, delta: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
  return next;
}

export function getMondayOfWeek(date: Date): Date {
  const wd = getIsoWeekday(date);
  return addDays(date, -(wd - 1));
}

export function getWeekNumber(date: Date, firstWeekMondayIso: string): number {
  const start = parseIsoDate(firstWeekMondayIso);
  const utcDate = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const diffDays = Math.floor((utcDate - utcStart) / 86_400_000);
  return Math.floor(diffDays / 7) + 1;
}

export function formatShortTimeNow(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function formatChineseDateHeader(date: Date): string {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const wd = WEEKDAY_FULL[getIsoWeekday(date) - 1];
  return `${m} 月 ${d} 日 · ${wd}`;
}

/** Merge consecutive sessions of the same course on the same day into one block */
export function mergeConsecutiveCourses(courses: CourseItem[]): CourseItem[] {
  const scheduled = courses.filter(
    (c) => !c.isUnscheduled && c.dayOfWeek >= 1 && c.dayOfWeek <= 7 && c.startPeriod >= 1
  );
  const sorted = [...scheduled].sort((a, b) => {
    if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
    if (a.startPeriod !== b.startPeriod) return a.startPeriod - b.startPeriod;
    const locCmp = a.location.localeCompare(b.location);
    if (locCmp !== 0) return locCmp;
    return a.name.localeCompare(b.name);
  });

  const merged: CourseItem[] = [];
  for (const item of sorted) {
    const safeEnd = Math.max(item.startPeriod, item.endPeriod);
    let matchIdx = -1;
    for (let i = merged.length - 1; i >= 0; i -= 1) {
      const candidate = merged[i];
      if (candidate.dayOfWeek !== item.dayOfWeek) break;
      if (
        candidate.name === item.name &&
        candidate.location === item.location &&
        candidate.endPeriod + 1 === item.startPeriod &&
        candidate.overrideAction === item.overrideAction &&
        candidate.overrideId === item.overrideId
      ) {
        matchIdx = i;
        break;
      }
    }
    if (matchIdx !== -1) {
      const prev = merged[matchIdx];
      const prevIds = prev.mergedSourceIds ?? [prev.sourceCourseId ?? prev.id];
      const nextId = item.sourceCourseId ?? item.id;
      const combinedIds = prevIds.includes(nextId) ? prevIds : [...prevIds, nextId];
      merged[matchIdx] = {
        ...prev,
        endPeriod: safeEnd,
        mergedSourceIds: combinedIds,
      };
    } else {
      merged.push({
        ...item,
        endPeriod: safeEnd,
        mergedSourceIds: item.mergedSourceIds ?? [item.sourceCourseId ?? item.id],
      });
    }
  }
  return merged;
}

/** Detect overlaps between a proposed todo time slot and courses/existing todos */
export function detectTodoConflicts(
  candidate: { date: string; allDay: boolean; startTime?: string; endTime?: string },
  coursesForDay: CourseItem[],
  todosForDay: TodoItem[],
  periods: PeriodTime[],
  excludeTodoId?: string
): ConflictItem[] {
  const conflicts: ConflictItem[] = [];

  if (candidate.allDay) {
    for (const course of coursesForDay) {
      if (course.isUnscheduled) continue;
      const range = formatPeriodRange(course.startPeriod, course.endPeriod, periods);
      conflicts.push({
        id: `course-${course.id}`,
        kind: 'course',
        title: course.name,
        timeRange: `${range.start}–${range.end}`,
        detail: `${range.label} · ${course.location}`,
      });
    }
    for (const todo of todosForDay) {
      if (todo.id === excludeTodoId || todo.done) continue;
      conflicts.push({
        id: `todo-${todo.id}`,
        kind: 'todo',
        title: todo.title,
        timeRange: todo.allDay ? '全天' : `${todo.startTime ?? '--:--'}–${todo.endTime ?? '--:--'}`,
        detail: `分组：${todo.group}`,
      });
    }
    return conflicts;
  }

  if (!candidate.startTime || !candidate.endTime) {
    return [];
  }
  const cStart = toMinutes(candidate.startTime);
  const cEnd = toMinutes(candidate.endTime);
  if (cEnd <= cStart) return [];

  for (const course of coursesForDay) {
    if (course.isUnscheduled) continue;
    const range = formatPeriodRange(course.startPeriod, course.endPeriod, periods);
    const s = toMinutes(range.start);
    const e = toMinutes(range.end);
    if (cStart < e && cEnd > s) {
      conflicts.push({
        id: `course-${course.id}`,
        kind: 'course',
        title: course.name,
        timeRange: `${range.start}–${range.end}`,
        detail: `${range.label} · ${course.location}`,
      });
    }
  }

  for (const todo of todosForDay) {
    if (todo.id === excludeTodoId || todo.done) {
      continue;
    }
    if (todo.allDay) {
      conflicts.push({
        id: `todo-${todo.id}`,
        kind: 'todo',
        title: todo.title,
        timeRange: '全天',
        detail: `分组：${todo.group}（全天事项）`,
      });
      continue;
    }
    if (!todo.startTime || !todo.endTime) continue;
    const s = toMinutes(todo.startTime);
    const e = toMinutes(todo.endTime);
    if (cStart < e && cEnd > s) {
      conflicts.push({
        id: `todo-${todo.id}`,
        kind: 'todo',
        title: todo.title,
        timeRange: `${todo.startTime}–${todo.endTime}`,
        detail: `分组：${todo.group}`,
      });
    }
  }

  return conflicts;
}
