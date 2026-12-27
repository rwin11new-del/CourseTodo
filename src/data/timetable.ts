import type { CourseItem, CourseType, ParsedCourse, SemesterOption } from './types';
import { isValidIsoDate } from './exams';
import { deriveSemesterLabel } from './pdfImport';
import { getMondayOfWeek, parseIsoDate, toIsoDate } from './schedule';

export const TIMETABLE_STORAGE_KEY = 'course-todo.timetable.v1';

const VALID_TYPES = new Set<CourseType>([
  'theory',
  'lab',
  'computer',
  'practice',
  'online',
  'other',
]);

let idCounter = 0;

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

export function isMondayIso(iso: string): boolean {
  if (!isValidIsoDate(iso)) return false;
  return parseIsoDate(iso).getDay() === 1;
}

/** Returns the local civil Monday (YYYY-MM-DD) of the week containing `iso`. */
export function snapToMondayIso(iso: string): string {
  if (!isValidIsoDate(iso)) return iso;
  return toIsoDate(getMondayOfWeek(parseIsoDate(iso)));
}

export interface StoredTimetableState {
  version: 1;
  semesters: SemesterOption[];
  courses: CourseItem[];
  activeSemesterId: string;
}

export interface LoadedTimetableResult {
  semesters: SemesterOption[];
  courses: CourseItem[];
  activeSemesterId: string;
  source: 'stored' | 'fallback';
  storageUnavailable: boolean;
  repaired: boolean;
  notice?: string;
}

function isValidSemester(raw: unknown): raw is SemesterOption {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.trim().length > 0 &&
    typeof r.termCode === 'string' &&
    r.termCode.trim().length > 0 &&
    typeof r.label === 'string' &&
    typeof r.firstWeekMonday === 'string' &&
    isValidIsoDate(r.firstWeekMonday) &&
    typeof r.totalWeeks === 'number' &&
    Number.isFinite(r.totalWeeks) &&
    r.totalWeeks >= 1 &&
    r.totalWeeks <= 30
  );
}

function isValidCourse(raw: unknown): raw is CourseItem {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.trim().length > 0 &&
    typeof r.name === 'string' &&
    r.name.trim().length > 0 &&
    typeof r.semesterId === 'string' &&
    r.semesterId.trim().length > 0 &&
    typeof r.type === 'string' &&
    VALID_TYPES.has(r.type as CourseType) &&
    typeof r.dayOfWeek === 'number' &&
    typeof r.startPeriod === 'number' &&
    typeof r.endPeriod === 'number' &&
    Array.isArray(r.weeks) &&
    typeof r.credits === 'number' &&
    typeof r.hours === 'number'
  );
}

function probeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = '__course_todo_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadStoredTimetable(
  fallbackSemesters: SemesterOption[],
  fallbackCourses: CourseItem[]
): LoadedTimetableResult {
  const storage = probeLocalStorage();
  if (!storage) {
    return {
      semesters: fallbackSemesters,
      courses: fallbackCourses,
      activeSemesterId: fallbackSemesters[0]?.id ?? '2026-2027-1',
      source: 'fallback',
      storageUnavailable: true,
      repaired: false,
      notice: '浏览器本地存储不可用，已降级为内存态运行（刷新后导入数据会丢失）',
    };
  }

  try {
    const raw = storage.getItem(TIMETABLE_STORAGE_KEY);
    if (raw === null) {
      return {
        semesters: fallbackSemesters,
        courses: fallbackCourses,
        activeSemesterId: fallbackSemesters[0]?.id ?? '2026-2027-1',
        source: 'fallback',
        storageUnavailable: false,
        repaired: false,
      };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        semesters: fallbackSemesters,
        courses: fallbackCourses,
        activeSemesterId: fallbackSemesters[0]?.id ?? '2026-2027-1',
        source: 'fallback',
        storageUnavailable: false,
        repaired: true,
        notice: '本地课表数据格式异常，已恢复默认示例课表',
      };
    }

    const obj = parsed as Partial<StoredTimetableState>;
    const rawSemesters = Array.isArray(obj.semesters) ? obj.semesters : [];
    const rawCourses = Array.isArray(obj.courses) ? obj.courses : [];

    const validSemesters = rawSemesters.filter(isValidSemester);
    const validSemesterIds = new Set(validSemesters.map((s) => s.id));
    const validCourses = rawCourses
      .filter(isValidCourse)
      .filter((c) => validSemesterIds.has(c.semesterId));

    if (validSemesters.length === 0) {
      return {
        semesters: fallbackSemesters,
        courses: fallbackCourses,
        activeSemesterId: fallbackSemesters[0]?.id ?? '2026-2027-1',
        source: 'fallback',
        storageUnavailable: false,
        repaired: true,
        notice: '本地课表缺少有效学期记录，已恢复默认示例课表',
      };
    }

    const droppedSemesters = rawSemesters.length - validSemesters.length;
    const droppedCourses = rawCourses.length - validCourses.length;
    const activeSemesterId =
      typeof obj.activeSemesterId === 'string' && validSemesterIds.has(obj.activeSemesterId)
        ? obj.activeSemesterId
        : validSemesters[0].id;

    return {
      semesters: validSemesters,
      courses: validCourses,
      activeSemesterId,
      source: 'stored',
      storageUnavailable: false,
      repaired: droppedSemesters > 0 || droppedCourses > 0,
      notice:
        droppedSemesters > 0 || droppedCourses > 0
          ? `本地课表已修复（忽略 ${droppedSemesters} 个无效学期、${droppedCourses} 条无效课程）`
          : undefined,
    };
  } catch {
    return {
      semesters: fallbackSemesters,
      courses: fallbackCourses,
      activeSemesterId: fallbackSemesters[0]?.id ?? '2026-2027-1',
      source: 'fallback',
      storageUnavailable: false,
      repaired: true,
      notice: '本地课表读取失败，已恢复默认示例课表',
    };
  }
}

export type SaveTimetableResult =
  | { ok: true }
  | { ok: false; error: 'unavailable' | 'quota' | 'unknown' };

export function saveStoredTimetable(state: {
  semesters: SemesterOption[];
  courses: CourseItem[];
  activeSemesterId: string;
}): SaveTimetableResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'unavailable' };
    }
    const payload: StoredTimetableState = {
      version: 1,
      semesters: state.semesters,
      courses: state.courses,
      activeSemesterId: state.activeSemesterId,
    };
    window.localStorage.setItem(TIMETABLE_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, error: isQuota ? 'quota' : 'unknown' };
  }
}

export interface ImportTimetablePayload {
  semesterName: string;
  firstWeekMonday: string;
  totalWeeks: number;
  courses: ParsedCourse[];
}

export function buildImportedSemesterAndCourses(
  existingSemesters: SemesterOption[],
  payload: ImportTimetablePayload
): { semester: SemesterOption; courses: CourseItem[] } {
  const termCode = payload.semesterName.trim();
  const baseLabel = deriveSemesterLabel(termCode);
  const sameCount = existingSemesters.filter((s) => s.termCode === termCode).length;
  const slug = termCode.replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'term';
  const semesterId = makeId(`imp-${slug}`);

  const semester: SemesterOption = {
    id: semesterId,
    termCode,
    label: sameCount > 0 ? `${baseLabel}（导入 ${sameCount}）` : `${baseLabel}（导入）`,
    firstWeekMonday: payload.firstWeekMonday,
    totalWeeks: Math.max(1, Math.min(30, Math.round(payload.totalWeeks))),
  };

  const courses: CourseItem[] = payload.courses.map((raw, idx) => {
    const isUnscheduled = raw.isUnscheduled || raw.dayOfWeek === 0 || raw.startPeriod === 0;
    const startPeriod = isUnscheduled ? 0 : Math.max(1, Math.min(12, Math.round(raw.startPeriod)));
    const endPeriod = isUnscheduled
      ? 0
      : Math.max(startPeriod, Math.min(12, Math.round(raw.endPeriod)));
    return {
      id: `${semesterId}-c${idx + 1}-${makeId('k').slice(-4)}`,
      semesterId,
      name: raw.name.trim(),
      type: raw.type,
      teacher: raw.teacher.trim() || '待定',
      location: raw.location.trim() || (isUnscheduled ? '线上 / 实践场地' : '场地待定'),
      campus: raw.campus.trim() || (raw.type === 'online' ? '线上' : '东丽校区'),
      dayOfWeek: isUnscheduled ? 0 : Math.max(1, Math.min(7, Math.round(raw.dayOfWeek))),
      startPeriod,
      endPeriod,
      weeksText: raw.weeksText.trim(),
      weeks: [...raw.weeks].sort((a, b) => a - b),
      credits: Math.max(0, raw.credits),
      hours: Math.max(0, raw.hours),
      teachingClass: raw.teachingClass?.trim() || undefined,
      note: raw.note?.trim() || undefined,
      isUnscheduled,
    };
  });

  return { semester, courses };
}
