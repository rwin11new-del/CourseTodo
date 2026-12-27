import type { CourseItem, CourseType, Exam, SemesterOption } from './types';
import { FALLBACK_COURSES, FALLBACK_EXAMS, DEFAULT_SEMESTERS } from './fallbackPreview';
import { isValidExamTime, isValidIsoDate } from './exams';

/**
 * Backend integration contract:
 *   src/domain/mock.ts exports named `mockCourses` where each entry has `name: string`.
 *
 * We use Vite's `import.meta.glob` so this branch:
 *   1. Automatically reads `src/domain/mock.ts` -> `mockCourses` once merged with phase1-data.
 *   2. Compiles and previews cleanly in standalone phase1-ui checkouts without committing src/domain/*.
 */
type RawMockCourse = {
  name: string;
  [key: string]: unknown;
};

type RawMockExam = {
  id?: unknown;
  name?: unknown;
  date?: unknown;
  startTime?: unknown;
  location?: unknown;
  [key: string]: unknown;
};

type RawMockSemester = {
  id?: unknown;
  name?: unknown;
  label?: unknown;
  termCode?: unknown;
  firstMonday?: unknown;
  firstWeekMonday?: unknown;
  weeks?: unknown;
  totalWeeks?: unknown;
  [key: string]: unknown;
};

type DomainMockModule = {
  mockSemesters?: RawMockSemester[];
  mockCourses?: RawMockCourse[];
  mockExams?: RawMockExam[];
};

const domainModules = import.meta.glob<DomainMockModule>('../domain/mock.ts', {
  eager: true,
});

function inferCourseType(raw: RawMockCourse): CourseType {
  const hint = String(raw.type ?? raw.courseType ?? raw.kind ?? raw.category ?? raw.name).toLowerCase();
  if (hint.includes('lab') || hint.includes('实验') || hint.includes('\u2606')) return 'lab';
  if (hint.includes('computer') || hint.includes('上机') || hint.includes('\u25c6')) return 'computer';
  if (hint.includes('practice') || hint.includes('实践') || hint.includes('\u25a0')) return 'practice';
  if (hint.includes('online') || hint.includes('网课')) return 'online';
  if (hint.includes('other') || hint.includes('其他')) return 'other';
  return 'theory';
}

function asNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asWeeks(value: unknown): number[] {
  if (Array.isArray(value)) {
    const nums = value.map((v) => asNumber(v, NaN)).filter((n) => Number.isFinite(n));
    if (nums.length > 0) return nums;
  }
  return Array.from({ length: 16 }, (_, i) => i + 1);
}

function normalizeCourse(raw: RawMockCourse, index: number): CourseItem {
  const type = inferCourseType(raw);
  const isUnscheduled =
    raw.isUnscheduled === true ||
    raw.unscheduled === true ||
    type === 'online' ||
    (type === 'practice' && !raw.dayOfWeek && !raw.weekday && !raw.day);

  const defaultDay = ((index % 7) + 1) as number;
  const slotIndex = index % 4;
  const defaultStart = [1, 3, 5, 7][slotIndex];
  const dayOfWeek = isUnscheduled
    ? 0
    : Math.max(1, Math.min(7, Math.round(asNumber(raw.dayOfWeek ?? raw.weekday ?? raw.day, defaultDay))));
  const startPeriod = isUnscheduled
    ? 0
    : Math.max(1, Math.min(12, Math.round(asNumber(raw.startPeriod ?? raw.periodStart, defaultStart))));
  const endPeriod = isUnscheduled
    ? 0
    : Math.max(
        startPeriod,
        Math.min(12, Math.round(asNumber(raw.endPeriod ?? raw.periodEnd, Math.min(12, startPeriod + 1))))
      );

  const weeks = asWeeks(raw.weeks);
  const weeksText =
    typeof raw.weeksText === 'string' && raw.weeksText.trim()
      ? raw.weeksText
      : typeof raw.weekLabel === 'string' && raw.weekLabel.trim()
        ? raw.weekLabel
        : '1-16周';

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : `domain-course-${index}`,
    name: raw.name,
    type,
    teacher: typeof raw.teacher === 'string' && raw.teacher.trim() ? raw.teacher : '待定教师',
    location:
      typeof raw.location === 'string' && raw.location.trim()
        ? raw.location
        : typeof raw.room === 'string' && raw.room.trim()
          ? raw.room
          : isUnscheduled
            ? '线上 / 实践场地'
            : '教学楼待定',
    campus: typeof raw.campus === 'string' && raw.campus.trim() ? raw.campus : '主校区',
    dayOfWeek,
    startPeriod,
    endPeriod,
    weeksText,
    weeks,
    credits: asNumber(raw.credits ?? raw.credit, 2.0),
    hours: asNumber(raw.hours, isUnscheduled ? 24 : 32),
    semesterId:
      typeof raw.semesterId === 'string' && raw.semesterId.trim()
        ? raw.semesterId
        : '2026-2027-1',
    teachingClass: typeof raw.teachingClass === 'string' ? raw.teachingClass : undefined,
    note: typeof raw.note === 'string' ? raw.note : undefined,
    isUnscheduled,
  };
}

export interface LoadedSemestersResult {
  semesters: SemesterOption[];
  source: 'domain-mock' | 'local-fallback';
}

export function loadPreviewSemesters(): LoadedSemestersResult {
  const mod = domainModules['../domain/mock.ts'];
  if (mod && Array.isArray(mod.mockSemesters) && mod.mockSemesters.length > 0) {
    const normalized: SemesterOption[] = [];
    mod.mockSemesters.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `domain-sem-${idx}`;
      const label =
        typeof raw.label === 'string' && raw.label.trim()
          ? raw.label.trim()
          : typeof raw.name === 'string' && raw.name.trim()
            ? raw.name.trim()
            : id;
      const termCode =
        typeof raw.termCode === 'string' && raw.termCode.trim()
          ? raw.termCode.trim()
          : typeof raw.name === 'string' && raw.name.trim()
            ? raw.name.trim()
            : id;
      const rawStart =
        typeof raw.firstWeekMonday === 'string' && isValidIsoDate(raw.firstWeekMonday)
          ? raw.firstWeekMonday.trim()
          : typeof raw.firstMonday === 'string' && isValidIsoDate(raw.firstMonday)
            ? raw.firstMonday.trim()
            : '2026-09-07';
      const rawWeeks = Number(raw.totalWeeks ?? raw.weeks ?? 18);
      const totalWeeks = Number.isFinite(rawWeeks) ? Math.max(1, Math.min(30, Math.round(rawWeeks))) : 18;
      normalized.push({
        id,
        label,
        termCode,
        firstWeekMonday: rawStart,
        totalWeeks,
      });
    });
    if (normalized.length > 0) {
      return { semesters: normalized, source: 'domain-mock' };
    }
  }
  return { semesters: DEFAULT_SEMESTERS, source: 'local-fallback' };
}

export interface LoadedCoursesResult {
  courses: CourseItem[];
  source: 'domain-mock' | 'local-fallback';
}

export function loadPreviewCourses(): LoadedCoursesResult {
  const mod = domainModules['../domain/mock.ts'];
  if (mod && Array.isArray(mod.mockCourses) && mod.mockCourses.length > 0) {
    const valid = mod.mockCourses.filter(
      (item): item is RawMockCourse => !!item && typeof item.name === 'string' && item.name.trim().length > 0
    );
    if (valid.length > 0) {
      return {
        courses: valid.map(normalizeCourse),
        source: 'domain-mock',
      };
    }
  }
  return {
    courses: FALLBACK_COURSES,
    source: 'local-fallback',
  };
}

export interface LoadedExamsResult {
  exams: Exam[];
  source: 'domain-mock' | 'local-fallback';
}

export function loadPreviewExams(): LoadedExamsResult {
  const mod = domainModules['../domain/mock.ts'];
  if (mod && Array.isArray(mod.mockExams) && mod.mockExams.length > 0) {
    const normalized: Exam[] = [];
    mod.mockExams.forEach((raw, index) => {
      if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) return;
      if (typeof raw.date !== 'string' || !isValidIsoDate(raw.date)) return;
      if (typeof raw.startTime !== 'string' || !isValidExamTime(raw.startTime)) return;
      normalized.push({
        id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `domain-exam-${index}`,
        name: raw.name.trim(),
        date: raw.date.trim(),
        startTime: raw.startTime.trim(),
        location: typeof raw.location === 'string' ? raw.location.trim() : '',
      });
    });
    if (normalized.length > 0) {
      return {
        exams: normalized,
        source: 'domain-mock',
      };
    }
  }
  return {
    exams: FALLBACK_EXAMS,
    source: 'local-fallback',
  };
}
