import type { Exam } from './types';

export const EXAMS_STORAGE_KEY = 'course-todo.exams.v1';
export const EXAM_TYPES_STORAGE_KEY = 'course-todo.exam-types.v1';
export const DEFAULT_EXAM_TYPE = '期末考试';
export const BUILT_IN_EXAM_TYPES = ['半期考试', '期末考试'] as const;

export function normalizeExamType(raw?: unknown): string {
  if (typeof raw === 'string' && raw.trim().length > 0) return raw.trim();
  return DEFAULT_EXAM_TYPE;
}

export function loadStoredExamTypes(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(EXAM_TYPES_STORAGE_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>(BUILT_IN_EXAM_TYPES);
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const t = item.trim();
      if (!t || seen.has(t)) continue;
      seen.add(t);
      out.push(t);
    }
    return out;
  } catch {
    return [];
  }
}

export function saveStoredExamTypes(customTypes: string[]): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const seen = new Set<string>(BUILT_IN_EXAM_TYPES);
    const clean: string[] = [];
    for (const item of customTypes) {
      const t = item.trim();
      if (!t || seen.has(t)) continue;
      seen.add(t);
      clean.push(t);
    }
    window.localStorage.setItem(EXAM_TYPES_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

let examIdSeq = 0;

/** Collision-safe unique exam ID generator (prefers crypto.randomUUID). */
export function createExamId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `exam-${crypto.randomUUID()}`;
  }
  examIdSeq += 1;
  return `exam-${Date.now()}-${examIdSeq}`;
}

export function isValidIsoDate(value: string): boolean {
  const m = ISO_DATE_RE.exec(value.trim());
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

export function isValidExamTime(value: string): boolean {
  return TIME_RE.test(value.trim());
}

function parseLocalDateTimeMs(dateStr: string, timeStr: string): number {
  const dClean = dateStr.trim();
  const tClean = timeStr.trim();
  if (!isValidIsoDate(dClean) || !isValidExamTime(tClean)) return Number.NaN;
  const dm = ISO_DATE_RE.exec(dClean)!;
  const tm = TIME_RE.exec(tClean)!;
  return new Date(
    Number(dm[1]),
    Number(dm[2]) - 1,
    Number(dm[3]),
    Number(tm[1]),
    Number(tm[2]),
    0,
    0
  ).getTime();
}

function formatLocalDateTime(dt: Date): { date: string; time: string } {
  const y = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return { date: `${y}-${mo}-${d}`, time: `${hh}:${mm}` };
}

/** Adds `hours` to a local YYYY-MM-DD + HH:mm pair with proper midnight rollover. */
export function addHoursToLocalDateTime(
  dateIso: string,
  timeHHMM: string,
  hours = 2
): { date: string; time: string } {
  const baseMs = parseLocalDateTimeMs(dateIso, timeHHMM);
  if (!Number.isFinite(baseMs)) {
    return {
      date: isValidIsoDate(dateIso) ? dateIso.trim() : '',
      time: isValidExamTime(timeHHMM) ? timeHHMM.trim() : '23:59',
    };
  }
  const next = new Date(baseMs + hours * 3_600_000);
  return formatLocalDateTime(next);
}

/**
 * Parses local wall-clock YYYY-MM-DD + HH:mm into a timestamp (ms) without UTC drift.
 * Strictly rejects overflow calendar dates (e.g. 2026-02-30) via isValidIsoDate.
 */
export function parseExamTimestamp(exam: Pick<Exam, 'date' | 'startTime'>): number {
  return parseLocalDateTimeMs(exam.date, exam.startTime);
}

/**
 * Returns the effective deadline/end `{ date, time }` for an exam:
 * 1. Explicit `deadlineDate` + `deadlineTime` when valid
 * 2. Otherwise `date` + valid `endTime` (rolled over if `endTime <= startTime`)
 * 3. Otherwise `date` + `startTime` + 2 hours (local Date rollover)
 */
export function getExamEffectiveDeadline(exam: Exam): { date: string; time: string } {
  const fallbackPlusTwo = addHoursToLocalDateTime(exam.date, exam.startTime, 2);

  const hasValidDlDate = Boolean(exam.deadlineDate && isValidIsoDate(exam.deadlineDate));
  const hasValidDlTime = Boolean(exam.deadlineTime && isValidExamTime(exam.deadlineTime));
  const hasValidEndTime = Boolean(exam.endTime && isValidExamTime(exam.endTime));

  if (hasValidDlDate && hasValidDlTime) {
    return { date: exam.deadlineDate!.trim(), time: exam.deadlineTime!.trim() };
  }

  if (hasValidDlDate && !hasValidDlTime) {
    const time = hasValidEndTime ? exam.endTime!.trim() : fallbackPlusTwo.time;
    return { date: exam.deadlineDate!.trim(), time };
  }

  if (!hasValidDlDate && hasValidDlTime) {
    const d = isValidIsoDate(exam.date) ? exam.date.trim() : fallbackPlusTwo.date;
    return { date: d, time: exam.deadlineTime!.trim() };
  }

  if (hasValidEndTime && isValidIsoDate(exam.date)) {
    const startMs = parseExamTimestamp(exam);
    const endMs = parseLocalDateTimeMs(exam.date, exam.endTime!);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
      return fallbackPlusTwo;
    }
    return { date: exam.date.trim(), time: exam.endTime!.trim() };
  }

  return fallbackPlusTwo;
}

/** Effective end/deadline timestamp (ms). Falls back to startTime if deadline cannot be parsed. */
export function getExamEndMs(exam: Exam): number {
  const dl = getExamEffectiveDeadline(exam);
  const endMs = parseLocalDateTimeMs(dl.date, dl.time);
  if (Number.isFinite(endMs)) return endMs;
  return parseExamTimestamp(exam);
}

/** True once the exam's effective deadline/end has passed (<= nowMs). */
export function isExamEnded(exam: Exam, nowMs: number): boolean {
  const endMs = getExamEndMs(exam);
  if (!Number.isFinite(endMs)) {
    const startMs = parseExamTimestamp(exam);
    return !Number.isFinite(startMs) || startMs <= nowMs;
  }
  return endMs <= nowMs;
}

/** True while nowMs is between start (inclusive) and effective end (exclusive). */
export function isExamOngoing(exam: Exam, nowMs: number): boolean {
  const startMs = parseExamTimestamp(exam);
  const endMs = getExamEndMs(exam);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
  return startMs <= nowMs && nowMs < endMs;
}

export function getExamTypes(exam: Exam): string[] {
  const types = new Set([normalizeExamType(exam.type)]);
  if (Array.isArray(exam.tags)) {
    for (const tag of exam.tags) {
      const clean = cleanOptionalString(tag);
      if (clean) types.add(clean);
    }
  }
  return [...types];
}

export function hasExamStage(exam: Exam): boolean {
  return getExamTypes(exam).some(type => /期中|半期|期末/.test(type));
}

/** Additional tags and editable deadlines do not change import identity. */
export function getExamDedupKey(exam: Exam): string {
  const code = exam.courseCode?.trim();
  return JSON.stringify([
    exam.academicYear?.trim() ?? '',
    exam.term?.trim() ?? '',
    code ? ['code', code] : ['name', exam.name.trim()],
    [exam.date.trim(), exam.startTime.trim(), exam.endTime?.trim() ?? ''],
    normalizeExamType(exam.type),
  ]);
}

export interface PartitionedExams {
  upcoming: Exam[];
  past: Exam[];
  nextExam: Exam | null;
}

/**
 * Splits exams relative to `nowMs` using effective end/deadline time:
 * - upcoming (including currently ongoing): start time ascending (`nextExam` is upcoming[0])
 * - past (ended): end/start time ascending (used for bottom/history sections)
 */
export function partitionAndSortExams(exams: Exam[], nowMs: number): PartitionedExams {
  const upcoming: Exam[] = [];
  const past: Exam[] = [];

  for (const exam of exams) {
    if (isExamEnded(exam, nowMs)) {
      past.push(exam);
    } else {
      upcoming.push(exam);
    }
  }

  const byStartAsc = (a: Exam, b: Exam) => {
    const ta = parseExamTimestamp(a);
    const tb = parseExamTimestamp(b);
    if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return ta - tb;
    if (Number.isFinite(ta) !== Number.isFinite(tb)) return Number.isFinite(ta) ? -1 : 1;
    return a.name.localeCompare(b.name, 'zh-CN');
  };

  const byEndThenStartAsc = (a: Exam, b: Exam) => {
    const ea = getExamEndMs(a);
    const eb = getExamEndMs(b);
    if (Number.isFinite(ea) && Number.isFinite(eb) && ea !== eb) return ea - eb;
    return byStartAsc(a, b);
  };

  upcoming.sort(byStartAsc);
  past.sort(byEndThenStartAsc);

  return {
    upcoming,
    past,
    nextExam: upcoming[0] ?? null,
  };
}

export function formatExamCountdown(targetMs: number, nowMs: number): string {
  const diffMs = targetMs - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) return '已结束';

  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60000));
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  const remMinutes = totalMinutes % 60;

  if (days >= 1) {
    return `还剩 ${days} 天 ${remHours} 小时`;
  }
  if (totalHours >= 1) {
    return `还剩 ${totalHours} 小时 ${remMinutes} 分钟`;
  }
  return `还剩 ${totalMinutes} 分钟`;
}

/** State-aware countdown string: supports ongoing exams using effective end time. */
export function formatExamCountdownForExam(exam: Exam, nowMs: number): string {
  if (isExamEnded(exam, nowMs)) return '已结束';
  if (isExamOngoing(exam, nowMs)) {
    const endMs = getExamEndMs(exam);
    const rem = formatExamCountdown(endMs, nowMs);
    return rem === '已结束' ? '考试进行中' : `考试进行中 · 距结束${rem}`;
  }
  return formatExamCountdown(parseExamTimestamp(exam), nowMs);
}

export function formatExamDateLabel(dateIso: string): string {
  if (!isValidIsoDate(dateIso)) return dateIso;
  const m = ISO_DATE_RE.exec(dateIso.trim())!;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const wd = weekdays[new Date(y, mo - 1, d).getDay()] ?? '';
  return `${y}/${String(mo).padStart(2, '0')}/${String(d).padStart(2, '0')} ${wd}`;
}

/** Formats time span on the exam start day, e.g. `13:00–15:00`. */
export function formatExamTimeRange(exam: Exam): string {
  const start = exam.startTime?.trim() ?? '';
  const end =
    exam.endTime && isValidExamTime(exam.endTime)
      ? exam.endTime.trim()
      : exam.deadlineDate === exam.date && exam.deadlineTime && isValidExamTime(exam.deadlineTime)
        ? exam.deadlineTime.trim()
        : '';
  return end ? `${start}–${end}` : start;
}

/** Formats the effective deadline/end time for display. */
export function formatExamDeadlineLabel(exam: Exam): string {
  const dl = getExamEffectiveDeadline(exam);
  if (!dl.date) return dl.time || '--:--';
  return `${formatExamDateLabel(dl.date)} ${dl.time}`;
}

function cleanOptionalString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isValidExamEntry(raw: unknown): raw is Exam {
  if (!raw || typeof raw !== 'object') return false;
  const rec = raw as Record<string, unknown>;
  return (
    typeof rec.id === 'string' &&
    rec.id.trim().length > 0 &&
    typeof rec.name === 'string' &&
    rec.name.trim().length > 0 &&
    typeof rec.date === 'string' &&
    isValidIsoDate(rec.date) &&
    typeof rec.startTime === 'string' &&
    isValidExamTime(rec.startTime) &&
    typeof rec.location === 'string'
  );
}

export interface LoadedStoredExamsResult {
  exams: Exam[];
  repaired: boolean;
  reason?: 'malformed' | 'filtered';
}

/**
 * Loads exams from localStorage WITHOUT writing back on read:
 * - Missing key -> returns empty list untouched (repaired: false)
 * - Malformed JSON / non-array -> returns empty list (repaired: true, reason: 'malformed')
 * - Array -> drops invalid entries and deduplicates by id (keeps first valid entry)
 * - Preserves all optional R13 fields; ignores malformed optional date/time fields without dropping the entry.
 */
export function loadStoredExams(fallback: Exam[] = []): LoadedStoredExamsResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { exams: fallback, repaired: false };
    }
    const raw = window.localStorage.getItem(EXAMS_STORAGE_KEY);
    if (raw === null) {
      return { exams: fallback, repaired: false };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { exams: fallback, repaired: true, reason: 'malformed' };
    }
    const seenIds = new Set<string>();
    const valid: Exam[] = [];
    let dropped = false;
    for (const item of parsed) {
      if (!isValidExamEntry(item)) {
        dropped = true;
        continue;
      }
      const id = item.id.trim();
      if (seenIds.has(id)) {
        dropped = true;
        continue;
      }
      seenIds.add(id);

      const rec = item as unknown as Record<string, unknown>;
      const rawEndTime = cleanOptionalString(rec.endTime);
      const rawDlDate = cleanOptionalString(rec.deadlineDate);
      const rawDlTime = cleanOptionalString(rec.deadlineTime);

      const endTime = rawEndTime && isValidExamTime(rawEndTime) ? rawEndTime : undefined;
      const deadlineDate = rawDlDate && isValidIsoDate(rawDlDate) ? rawDlDate : undefined;
      const deadlineTime = rawDlTime && isValidExamTime(rawDlTime) ? rawDlTime : undefined;

      const seatNumber = cleanOptionalString(rec.seatNumber);
      const academicYear = cleanOptionalString(rec.academicYear);
      const term = cleanOptionalString(rec.term);
      const courseCode = cleanOptionalString(rec.courseCode);
      const examName = cleanOptionalString(rec.examName);
      const campus = cleanOptionalString(rec.campus);
      const note = cleanOptionalString(rec.note);
      const classInfo = cleanOptionalString(rec.classInfo);
      const college = cleanOptionalString(rec.college);
      const examMode = cleanOptionalString(rec.examMode);
      const retakeFlag = cleanOptionalString(rec.retakeFlag);

      const [type, ...tags] = getExamTypes(item);
      valid.push({
        id,
        name: item.name.trim(),
        date: item.date.trim(),
        startTime: item.startTime.trim(),
        location: item.location.trim(),
        type,
        ...(tags.length ? { tags } : {}),
        ...(endTime ? { endTime } : {}),
        ...(deadlineDate ? { deadlineDate } : {}),
        ...(deadlineTime ? { deadlineTime } : {}),
        ...(seatNumber ? { seatNumber } : {}),
        ...(academicYear ? { academicYear } : {}),
        ...(term ? { term } : {}),
        ...(courseCode ? { courseCode } : {}),
        ...(examName ? { examName } : {}),
        ...(campus ? { campus } : {}),
        ...(note ? { note } : {}),
        ...(classInfo ? { classInfo } : {}),
        ...(college ? { college } : {}),
        ...(examMode ? { examMode } : {}),
        ...(retakeFlag ? { retakeFlag } : {}),
      });
    }
    return {
      exams: valid,
      repaired: dropped,
      reason: dropped ? 'filtered' : undefined,
    };
  } catch {
    return { exams: fallback, repaired: true, reason: 'malformed' };
  }
}

export type SaveExamsResult =
  | { ok: true }
  | { ok: false; error: 'unavailable' | 'quota' | 'unknown' };

export function saveStoredExams(exams: Exam[]): SaveExamsResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'unavailable' };
    }
    window.localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(exams));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, error: isQuota ? 'quota' : 'unknown' };
  }
}
