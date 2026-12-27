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

const ISO_DATE_STRICT_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isMondayIso(iso: string): boolean {
  const trimmed = iso.trim();
  if (!ISO_DATE_STRICT_RE.test(trimmed) || !isValidIsoDate(trimmed)) return false;
  return parseIsoDate(trimmed).getDay() === 1;
}

/** Returns the local civil Monday (YYYY-MM-DD) of the week containing `iso`. */
export function snapToMondayIso(iso: string): string {
  const trimmed = iso.trim();
  if (!ISO_DATE_STRICT_RE.test(trimmed) || !isValidIsoDate(trimmed)) return iso;
  return toIsoDate(getMondayOfWeek(parseIsoDate(trimmed)));
}

export function normalizeSemesterKey(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function stripImportedSuffix(label: string): string {
  return label
    .trim()
    .replace(/[（(]\s*导入(?:\s+\d+)?\s*[）)]\s*$/, '')
    .trim();
}

export function isImportedSemester(s: Pick<SemesterOption, 'id' | 'source'>): boolean {
  return s.source === 'imported' || s.id.startsWith('imp-');
}

export function findMatchingSemester(
  semesters: SemesterOption[],
  semesterName: string
): SemesterOption | undefined {
  const targetKey = normalizeSemesterKey(semesterName);
  if (!targetKey) return undefined;
  const importedMatch = semesters.find(
    (s) =>
      isImportedSemester(s) &&
      (normalizeSemesterKey(s.termCode) === targetKey ||
        normalizeSemesterKey(s.label) === targetKey ||
        normalizeSemesterKey(stripImportedSuffix(s.label)) === targetKey)
  );
  if (importedMatch) return importedMatch;
  return semesters.find(
    (s) =>
      normalizeSemesterKey(s.termCode) === targetKey ||
      normalizeSemesterKey(s.label) === targetKey ||
      normalizeSemesterKey(stripImportedSuffix(s.label)) === targetKey
  );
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
  source: 'stored' | 'empty';
  storageUnavailable: boolean;
  repaired: boolean;
  notice?: string;
}

type SemesterValidationResult =
  | { ok: true; semester: SemesterOption }
  | { ok: false; reason: 'non-monday' | 'invalid' };

function validateAndNormalizeSemester(raw: unknown): SemesterValidationResult {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'invalid' };
  const r = raw as Record<string, unknown>;
  if (
    typeof r.id !== 'string' ||
    r.id.trim().length === 0 ||
    typeof r.termCode !== 'string' ||
    r.termCode.trim().length === 0 ||
    typeof r.label !== 'string' ||
    typeof r.firstWeekMonday !== 'string' ||
    typeof r.totalWeeks !== 'number' ||
    !Number.isFinite(r.totalWeeks) ||
    r.totalWeeks < 1 ||
    r.totalWeeks > 30
  ) {
    return { ok: false, reason: 'invalid' };
  }

  const mondayRaw = r.firstWeekMonday.trim();
  if (ISO_DATE_STRICT_RE.test(mondayRaw) && isValidIsoDate(mondayRaw) && !isMondayIso(mondayRaw)) {
    return { ok: false, reason: 'non-monday' };
  }
  if (!isMondayIso(mondayRaw)) {
    return { ok: false, reason: 'invalid' };
  }

  const id = r.id.trim();
  const termCode = r.termCode.trim();
  const label = r.label.trim() || termCode;
  const source: SemesterOption['source'] = r.source === 'imported' ? 'imported' : undefined;

  return {
    ok: true,
    semester: {
      id,
      termCode,
      label,
      firstWeekMonday: mondayRaw,
      totalWeeks: Math.max(1, Math.min(30, Math.round(r.totalWeeks))),
      ...(source ? { source } : {}),
    },
  };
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
    Number.isFinite(r.dayOfWeek) &&
    typeof r.startPeriod === 'number' &&
    Number.isFinite(r.startPeriod) &&
    typeof r.endPeriod === 'number' &&
    Number.isFinite(r.endPeriod) &&
    Array.isArray(r.weeks) &&
    typeof r.credits === 'number' &&
    Number.isFinite(r.credits) &&
    typeof r.hours === 'number' &&
    Number.isFinite(r.hours)
  );
}

function shouldReplaceDuplicateSemester(
  current: SemesterOption,
  candidate: SemesterOption,
  preferredActiveId: string
): boolean {
  const currentIsActive = preferredActiveId !== '' && current.id === preferredActiveId;
  const candidateIsActive = preferredActiveId !== '' && candidate.id === preferredActiveId;
  if (candidateIsActive && !currentIsActive) return true;
  if (currentIsActive && !candidateIsActive) return false;

  const currentImported = isImportedSemester(current);
  const candidateImported = isImportedSemester(candidate);
  if (candidateImported && !currentImported) return true;
  if (currentImported && !candidateImported) return false;

  // Prefer the newer (later) record when both have equal priority
  return true;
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
  fallbackSemesters: SemesterOption[] = [],
  fallbackCourses: CourseItem[] = []
): LoadedTimetableResult {
  const storage = probeLocalStorage();
  if (!storage) {
    return {
      semesters: fallbackSemesters,
      courses: fallbackCourses,
      activeSemesterId: fallbackSemesters[0]?.id ?? '',
      source: 'empty',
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
        activeSemesterId: fallbackSemesters[0]?.id ?? '',
        source: 'empty',
        storageUnavailable: false,
        repaired: false,
      };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        semesters: [],
        courses: [],
        activeSemesterId: '',
        source: 'empty',
        storageUnavailable: false,
        repaired: true,
        notice: '本地课表数据格式异常，已重置为空，请重新导入课表 PDF',
      };
    }

    const obj = parsed as Partial<StoredTimetableState>;
    if (
      !Array.isArray(parsed) &&
      Array.isArray(obj.semesters) &&
      obj.semesters.length === 0 &&
      Array.isArray(obj.courses) &&
      obj.courses.length === 0
    ) {
      return {
        semesters: [],
        courses: [],
        activeSemesterId: '',
        source: 'stored',
        storageUnavailable: false,
        repaired: false,
      };
    }

    const rawSemesters = Array.isArray(obj.semesters) ? obj.semesters : [];
    const rawCourses = Array.isArray(obj.courses) ? obj.courses : [];
    const preferredActiveId =
      typeof obj.activeSemesterId === 'string' ? obj.activeSemesterId.trim() : '';

    let nonMondaySemesters = 0;
    let otherInvalidSemesters = 0;
    const validSemesters: SemesterOption[] = [];

    for (const item of rawSemesters) {
      const checked = validateAndNormalizeSemester(item);
      if (checked.ok) {
        validSemesters.push(checked.semester);
      } else if (checked.reason === 'non-monday') {
        nonMondaySemesters += 1;
      } else {
        otherInvalidSemesters += 1;
      }
    }

    // Deduplicate semesters by normalized id AND normalized termCode
    const uniqueSemesters: SemesterOption[] = [];
    let dedupedSemesters = 0;
    for (const candidate of validSemesters) {
      const candIdKey = normalizeSemesterKey(candidate.id);
      const candTermKey = normalizeSemesterKey(candidate.termCode);
      const matchingIndices: number[] = [];
      for (let i = 0; i < uniqueSemesters.length; i += 1) {
        const existing = uniqueSemesters[i];
        if (
          normalizeSemesterKey(existing.id) === candIdKey ||
          normalizeSemesterKey(existing.termCode) === candTermKey
        ) {
          matchingIndices.push(i);
        }
      }

      if (matchingIndices.length === 0) {
        uniqueSemesters.push(candidate);
        continue;
      }

      dedupedSemesters += matchingIndices.length;
      const firstIdx = matchingIndices[0];
      let winner = uniqueSemesters[firstIdx];
      for (let m = 1; m < matchingIndices.length; m += 1) {
        const extra = uniqueSemesters[matchingIndices[m]];
        if (shouldReplaceDuplicateSemester(winner, extra, preferredActiveId)) {
          winner = extra;
        }
      }
      if (shouldReplaceDuplicateSemester(winner, candidate, preferredActiveId)) {
        winner = candidate;
      }
      uniqueSemesters[firstIdx] = winner;
      for (let m = matchingIndices.length - 1; m >= 1; m -= 1) {
        uniqueSemesters.splice(matchingIndices[m], 1);
      }
    }

    if (uniqueSemesters.length === 0) {
      const detail =
        nonMondaySemesters > 0
          ? `拒绝 ${nonMondaySemesters} 个首周非周一的学期`
          : otherInvalidSemesters > 0
            ? `忽略 ${otherInvalidSemesters} 个无效学期`
            : '缺少有效学期记录';
      return {
        semesters: [],
        courses: [],
        activeSemesterId: '',
        source: 'empty',
        storageUnavailable: false,
        repaired: true,
        notice: `本地课表数据已重置为空（${detail}），请重新导入课表 PDF`,
      };
    }

    const validSemesterIds = new Set(uniqueSemesters.map((s) => s.id));
    const seenCourseIds = new Set<string>();
    const uniqueCourses: CourseItem[] = [];
    let droppedCourses = 0;
    let dedupedCourses = 0;

    for (const item of rawCourses) {
      if (!isValidCourse(item)) {
        droppedCourses += 1;
        continue;
      }
      const courseId = item.id.trim();
      const semesterId = item.semesterId.trim();
      if (!validSemesterIds.has(semesterId)) {
        droppedCourses += 1;
        continue;
      }
      if (seenCourseIds.has(courseId)) {
        dedupedCourses += 1;
        continue;
      }
      seenCourseIds.add(courseId);
      uniqueCourses.push({
        ...item,
        id: courseId,
        semesterId,
        name: item.name.trim(),
        weeks: Array.from(
          new Set(item.weeks.filter((w) => Number.isInteger(w) && w >= 1 && w <= 30))
        ).sort((a, b) => a - b),
      });
    }

    const activeSemesterId = validSemesterIds.has(preferredActiveId)
      ? preferredActiveId
      : uniqueSemesters[0].id;

    const repairParts: string[] = [];
    if (nonMondaySemesters > 0) repairParts.push(`拒绝 ${nonMondaySemesters} 个首周非周一的学期`);
    if (otherInvalidSemesters > 0) repairParts.push(`忽略 ${otherInvalidSemesters} 个无效学期`);
    if (dedupedSemesters > 0) repairParts.push(`合并去重 ${dedupedSemesters} 个重复学期`);
    if (droppedCourses > 0) repairParts.push(`清理 ${droppedCourses} 条无效或孤立课程`);
    if (dedupedCourses > 0) repairParts.push(`去重 ${dedupedCourses} 条重复课程`);

    const repaired = repairParts.length > 0;

    return {
      semesters: uniqueSemesters,
      courses: uniqueCourses,
      activeSemesterId,
      source: 'stored',
      storageUnavailable: false,
      repaired,
      notice: repaired ? `本地课表已自动修复（${repairParts.join('，')}）` : undefined,
    };
  } catch {
    return {
      semesters: [],
      courses: [],
      activeSemesterId: '',
      source: 'empty',
      storageUnavailable: false,
      repaired: true,
      notice: '本地课表读取失败，已重置为空，请重新导入课表 PDF',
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

export interface ApplyImportedTimetableResult {
  semesters: SemesterOption[];
  courses: CourseItem[];
  semester: SemesterOption;
  importedCourses: CourseItem[];
  overwritten: boolean;
  removedCourseCount: number;
}

function buildCoursesForSemester(
  semesterId: string,
  parsedCourses: ParsedCourse[],
  usedIds: Set<string>
): CourseItem[] {
  return parsedCourses.map((raw, idx) => {
    const isUnscheduled = raw.isUnscheduled || raw.dayOfWeek === 0 || raw.startPeriod === 0;
    const startPeriod = isUnscheduled ? 0 : Math.max(1, Math.min(12, Math.round(raw.startPeriod)));
    const endPeriod = isUnscheduled
      ? 0
      : Math.max(startPeriod, Math.min(12, Math.round(raw.endPeriod)));
    let courseId = `${semesterId}-c${idx + 1}`;
    while (usedIds.has(courseId)) {
      courseId = `${semesterId}-c${idx + 1}-${makeId('k').slice(-4)}`;
    }
    usedIds.add(courseId);

    return {
      id: courseId,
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
      weeks: Array.from(
        new Set(raw.weeks.filter((w) => Number.isInteger(w) && w >= 1 && w <= 30))
      ).sort((a, b) => a - b),
      credits: Math.max(0, raw.credits),
      hours: Math.max(0, raw.hours),
      teachingClass: raw.teachingClass?.trim() || undefined,
      note: raw.note?.trim() || undefined,
      isUnscheduled,
    };
  });
}

/**
 * Idempotently applies an imported timetable:
 * - Matches an existing semester by normalized termCode/label (stripping imported suffix).
 * - When matched, overwrites that semester in place and replaces ALL of its courses
 *   (and removes any pre-existing duplicate entries for the same normalized term).
 * - When unmatched, appends a new imported semester with unique course IDs.
 */
export function applyImportedTimetable(
  existingSemesters: SemesterOption[],
  existingCourses: CourseItem[],
  payload: ImportTimetablePayload
): ApplyImportedTimetableResult {
  const termCode = payload.semesterName.trim();
  const targetKey = normalizeSemesterKey(termCode);
  const baseLabel = deriveSemesterLabel(termCode);

  const matching = existingSemesters.filter(
    (s) =>
      normalizeSemesterKey(s.termCode) === targetKey ||
      normalizeSemesterKey(s.label) === targetKey ||
      normalizeSemesterKey(stripImportedSuffix(s.label)) === targetKey
  );
  const primaryMatch = matching.find(isImportedSemester) ?? matching[0];
  const overwritten = Boolean(primaryMatch);
  const replacedIds = new Set(matching.map((s) => s.id));

  const slug = termCode.replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'term';
  const semesterId = primaryMatch ? primaryMatch.id : makeId(`imp-${slug}`);

  const semester: SemesterOption = {
    id: semesterId,
    termCode,
    label: `${baseLabel}（导入）`,
    firstWeekMonday: payload.firstWeekMonday.trim(),
    totalWeeks: Math.max(1, Math.min(30, Math.round(payload.totalWeeks))),
    source: 'imported',
  };

  const keptCourses = existingCourses.filter((c) => !replacedIds.has(c.semesterId));
  const removedCourseCount = existingCourses.length - keptCourses.length;
  const usedIds = new Set(keptCourses.map((c) => c.id));
  const importedCourses = buildCoursesForSemester(semesterId, payload.courses, usedIds);

  let nextSemesters: SemesterOption[];
  if (primaryMatch) {
    let inserted = false;
    nextSemesters = [];
    for (const s of existingSemesters) {
      if (s.id === primaryMatch.id) {
        nextSemesters.push(semester);
        inserted = true;
      } else if (replacedIds.has(s.id)) {
        continue;
      } else {
        nextSemesters.push(s);
      }
    }
    if (!inserted) nextSemesters.push(semester);
  } else {
    nextSemesters = [...existingSemesters, semester];
  }

  return {
    semesters: nextSemesters,
    courses: [...keptCourses, ...importedCourses],
    semester,
    importedCourses,
    overwritten,
    removedCourseCount,
  };
}

export function buildImportedSemesterAndCourses(
  existingSemesters: SemesterOption[],
  payload: ImportTimetablePayload
): { semester: SemesterOption; courses: CourseItem[] } {
  const result = applyImportedTimetable(existingSemesters, [], payload);
  return { semester: result.semester, courses: result.importedCourses };
}
