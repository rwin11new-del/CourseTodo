import type { CourseItem, SemesterOption, SessionOverride } from './types';
import type { AdjustDayItem } from './calendarExtras';
import { isValidIsoDate } from './exams';
import { getIsoWeekday, getWeekNumber, mergeConsecutiveCourses, parseIsoDate } from './schedule';

export const ADJUSTMENTS_STORAGE_KEY = 'course-todo.adjustments.v1';

export interface StoredAdjustmentsState {
  version: 1;
  overrides: SessionOverride[];
}

export interface LoadedAdjustmentsResult {
  overrides: SessionOverride[];
  storageUnavailable: boolean;
  repaired: boolean;
  notice?: string;
}

export type SaveAdjustmentsResult =
  | { ok: true }
  | { ok: false; error: 'unavailable' | 'quota' | 'unknown' };

const VALID_ACTIONS = new Set<SessionOverride['action']>(['moved', 'cancelled', 'makeup']);

function probeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = '__course_todo_adj_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidOverride(raw: unknown): raw is SessionOverride {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.id !== 'string' ||
    r.id.trim().length === 0 ||
    typeof r.courseId !== 'string' ||
    r.courseId.trim().length === 0 ||
    typeof r.date !== 'string' ||
    !isValidIsoDate(r.date) ||
    typeof r.action !== 'string' ||
    !VALID_ACTIONS.has(r.action as SessionOverride['action'])
  ) {
    return false;
  }
  if (r.newDate !== undefined && (typeof r.newDate !== 'string' || !isValidIsoDate(r.newDate))) {
    return false;
  }
  if (r.startPeriod !== undefined) {
    if (typeof r.startPeriod !== 'number' || !Number.isInteger(r.startPeriod) || r.startPeriod < 1 || r.startPeriod > 12) {
      return false;
    }
  }
  if (r.endPeriod !== undefined) {
    if (typeof r.endPeriod !== 'number' || !Number.isInteger(r.endPeriod) || r.endPeriod < 1 || r.endPeriod > 12) {
      return false;
    }
  }
  return true;
}

export function loadStoredAdjustments(): LoadedAdjustmentsResult {
  const storage = probeLocalStorage();
  if (!storage) {
    return {
      overrides: [],
      storageUnavailable: true,
      repaired: false,
      notice: '浏览器本地存储不可用，课程调整仅保留在本次会话',
    };
  }
  try {
    const raw = storage.getItem(ADJUSTMENTS_STORAGE_KEY);
    if (raw === null) {
      return { overrides: [], storageUnavailable: false, repaired: false };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        overrides: [],
        storageUnavailable: false,
        repaired: true,
        notice: '本地调课记录格式异常，已重置',
      };
    }
    const obj = parsed as Partial<StoredAdjustmentsState>;
    const rawList = Array.isArray(obj.overrides) ? obj.overrides : [];
    const seen = new Set<string>();
    const valid: SessionOverride[] = [];
    let dropped = 0;

    for (const item of rawList) {
      if (!isValidOverride(item)) {
        dropped += 1;
        continue;
      }
      if (seen.has(item.id)) {
        dropped += 1;
        continue;
      }
      seen.add(item.id);
      const startPeriod = item.startPeriod;
      const endPeriod =
        item.endPeriod !== undefined && startPeriod !== undefined
          ? Math.max(startPeriod, item.endPeriod)
          : item.endPeriod;
      const extraCourseIds = Array.isArray(item.extraCourseIds)
        ? item.extraCourseIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim())
        : undefined;
      valid.push({
        id: item.id.trim(),
        courseId: item.courseId.trim(),
        ...(extraCourseIds && extraCourseIds.length > 0 ? { extraCourseIds } : {}),
        date: item.date.trim(),
        action: item.action,
        newDate: item.newDate?.trim() || undefined,
        startPeriod,
        endPeriod,
        location: typeof item.location === 'string' && item.location.trim() ? item.location.trim() : undefined,
        note: typeof item.note === 'string' ? item.note.trim() : '',
      });
    }

    return {
      overrides: valid,
      storageUnavailable: false,
      repaired: dropped > 0,
      notice: dropped > 0 ? `已自动忽略 ${dropped} 条无效调课记录` : undefined,
    };
  } catch {
    return {
      overrides: [],
      storageUnavailable: false,
      repaired: true,
      notice: '本地调课记录读取失败，已重置',
    };
  }
}

export function saveStoredAdjustments(overrides: SessionOverride[]): SaveAdjustmentsResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'unavailable' };
    }
    const payload: StoredAdjustmentsState = { version: 1, overrides };
    window.localStorage.setItem(ADJUSTMENTS_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, error: isQuota ? 'quota' : 'unknown' };
  }
}

export function createOverrideId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ov-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `ov-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getCourseBaseId(course: CourseItem): string {
  return course.sourceCourseId ?? course.id;
}

export function getCourseAllBaseIds(course: CourseItem): string[] {
  const base = getCourseBaseId(course);
  const extras = course.mergedSourceIds ?? [];
  return Array.from(new Set([base, ...extras]));
}

function isCourseHiddenOnDate(
  courseId: string,
  dateIso: string,
  overrides: SessionOverride[]
): boolean {
  return overrides.some(
    (o) =>
      o.date === dateIso &&
      (o.action === 'cancelled' || o.action === 'moved') &&
      (o.courseId === courseId || (o.extraCourseIds?.includes(courseId) ?? false))
  );
}

export function formatOverrideActionLabel(action: SessionOverride['action']): string {
  if (action === 'cancelled') return '停课';
  if (action === 'moved') return '调课';
  return '补课';
}

/**
 * Computes effective scheduled courses for a single civil date (YYYY-MM-DD),
 * applying cancelled, moved, and makeup session overrides while preserving
 * consecutive-period merging.
 */
export function getEffectiveCoursesForDate(
  dateIso: string,
  semester: SemesterOption,
  courses: CourseItem[],
  overrides: SessionOverride[],
  adjustDays: AdjustDayItem[] = []
): CourseItem[] {
  const dateObj = parseIsoDate(dateIso);
  const wd = getIsoWeekday(dateObj);
  const weekNum = getWeekNumber(dateObj, semester.firstWeekMonday);
  const inSemester = weekNum >= 1 && weekNum <= semester.totalWeeks;

  const dayAdjusts = adjustDays.filter((a) => a.date === dateIso);
  const isRestDay = dayAdjusts.some((a) => a.kind === 'rest');
  const makeupFollowWeekdays = dayAdjusts
    .filter((a) => a.kind === 'makeup' && typeof a.followWeekday === 'number')
    .map((a) => ({ id: a.id, weekday: a.followWeekday as number, name: a.name }));

  const courseById = new Map<string, CourseItem>();
  for (const c of courses) {
    courseById.set(c.id, c);
  }

  const baseForDay =
    inSemester && !isRestDay
      ? courses.filter(
          (c) => !c.isUnscheduled && c.dayOfWeek === wd && c.weeks.includes(weekNum)
        )
      : [];

  const result: CourseItem[] = [];

  for (const c of baseForDay) {
    if (!isCourseHiddenOnDate(c.id, dateIso, overrides)) {
      result.push({
        ...c,
        sourceCourseId: c.id,
        occurrenceDate: dateIso,
      });
    }
  }

  // Apply adjust-day makeup weekday course substitution (still honoring cancelled/moved overrides!)
  for (const adj of makeupFollowWeekdays) {
    const refWeek = inSemester ? weekNum : 1;
    const followed = courses.filter(
      (c) =>
        !c.isUnscheduled &&
        c.dayOfWeek === adj.weekday &&
        (c.weeks.length === 0 || c.weeks.includes(refWeek) || !inSemester)
    );
    for (const c of followed) {
      if (isCourseHiddenOnDate(c.id, dateIso, overrides)) continue;
      result.push({
        ...c,
        id: `${c.id}__adj_${adj.id}`,
        sourceCourseId: c.id,
        overrideAction: 'makeup',
        occurrenceDate: dateIso,
        dayOfWeek: wd,
        note: adj.name,
      });
    }
  }

  for (const o of overrides) {
    const src = courseById.get(o.courseId);
    if (!src) continue;

    if (o.action === 'moved') {
      const targetDate = o.newDate || o.date;
      if (targetDate !== dateIso) continue;
      const startPeriod = o.startPeriod ?? (src.startPeriod >= 1 ? src.startPeriod : 1);
      const endPeriod = Math.max(
        startPeriod,
        o.endPeriod ?? (src.endPeriod >= 1 ? src.endPeriod : startPeriod)
      );
      result.push({
        ...src,
        id: `${src.id}__ov_${o.id}`,
        sourceCourseId: src.id,
        overrideId: o.id,
        overrideAction: 'moved',
        occurrenceDate: targetDate,
        originalDate: o.date,
        dayOfWeek: wd,
        startPeriod,
        endPeriod,
        location: o.location || src.location,
        note: o.note || src.note,
        isUnscheduled: false,
      });
    } else if (o.action === 'makeup') {
      if (o.date !== dateIso) continue;
      const startPeriod = o.startPeriod ?? (src.startPeriod >= 1 ? src.startPeriod : 1);
      const endPeriod = Math.max(
        startPeriod,
        o.endPeriod ?? (src.endPeriod >= 1 ? src.endPeriod : startPeriod)
      );
      result.push({
        ...src,
        id: `${src.id}__mk_${o.id}`,
        sourceCourseId: src.id,
        overrideId: o.id,
        overrideAction: 'makeup',
        occurrenceDate: o.date,
        originalDate: o.date,
        dayOfWeek: wd,
        startPeriod,
        endPeriod,
        location: o.location || src.location,
        note: o.note || src.note,
        isUnscheduled: false,
      });
    }
  }

  return mergeConsecutiveCourses(result);
}

/**
 * Returns overrides that are associated with any course ID in `deletedCourseIds`
 * (via `courseId` or `extraCourseIds`), along with the remaining overrides.
 */
export function partitionOverridesByDeletedCourses(
  overrides: SessionOverride[],
  deletedCourseIds: Set<string>
): { kept: SessionOverride[]; removedCount: number } {
  if (deletedCourseIds.size === 0) {
    return { kept: overrides, removedCount: 0 };
  }
  const kept: SessionOverride[] = [];
  let removedCount = 0;
  for (const o of overrides) {
    const matchesPrimary = deletedCourseIds.has(o.courseId);
    const matchesExtra = Boolean(o.extraCourseIds?.some((id) => deletedCourseIds.has(id)));
    if (matchesPrimary || matchesExtra) {
      removedCount += 1;
    } else {
      kept.push(o);
    }
  }
  return { kept, removedCount };
}

/**
 * Returns adjustments whose original date or target date falls inside `dateIsos`,
 * belonging to courses in the current semester.
 */
export function getOverridesTouchingDates(
  dateIsos: string[],
  courses: CourseItem[],
  overrides: SessionOverride[]
): Array<SessionOverride & { courseName: string }> {
  const dateSet = new Set(dateIsos);
  const courseById = new Map<string, CourseItem>();
  for (const c of courses) {
    courseById.set(c.id, c);
  }
  const out: Array<SessionOverride & { courseName: string }> = [];
  for (const o of overrides) {
    const src = courseById.get(o.courseId);
    if (!src) continue;
    const target = o.action === 'moved' ? o.newDate || o.date : o.date;
    if (dateSet.has(o.date) || dateSet.has(target)) {
      out.push({ ...o, courseName: src.name });
    }
  }
  return out;
}
