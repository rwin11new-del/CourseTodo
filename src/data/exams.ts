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

/**
 * Parses local wall-clock YYYY-MM-DD + HH:mm into a timestamp (ms) without UTC drift.
 * Strictly rejects overflow calendar dates (e.g. 2026-02-30) via isValidIsoDate.
 */
export function parseExamTimestamp(exam: Pick<Exam, 'date' | 'startTime'>): number {
  const dateStr = exam.date.trim();
  const timeStr = exam.startTime.trim();
  if (!isValidIsoDate(dateStr) || !isValidExamTime(timeStr)) return Number.NaN;
  const dm = ISO_DATE_RE.exec(dateStr)!;
  const tm = TIME_RE.exec(timeStr)!;
  const y = Number(dm[1]);
  const mo = Number(dm[2]);
  const d = Number(dm[3]);
  const hh = Number(tm[1]);
  const mm = Number(tm[2]);
  return new Date(y, mo - 1, d, hh, mm, 0, 0).getTime();
}

export interface PartitionedExams {
  upcoming: Exam[];
  past: Exam[];
  nextExam: Exam | null;
}

/**
 * Splits exams relative to `nowMs`:
 * - upcoming: chronological ascending (nearest exam first as `nextExam`)
 * - past: chronological ascending (placed after upcoming, marked as ended)
 */
export function partitionAndSortExams(exams: Exam[], nowMs: number): PartitionedExams {
  const upcoming: Exam[] = [];
  const past: Exam[] = [];

  for (const exam of exams) {
    const ts = parseExamTimestamp(exam);
    if (!Number.isFinite(ts) || ts <= nowMs) {
      past.push(exam);
    } else {
      upcoming.push(exam);
    }
  }

  const byTimeAsc = (a: Exam, b: Exam) => {
    const ta = parseExamTimestamp(a);
    const tb = parseExamTimestamp(b);
    if (ta !== tb) return ta - tb;
    return a.name.localeCompare(b.name, 'zh-CN');
  };

  upcoming.sort(byTimeAsc);
  past.sort(byTimeAsc);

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
      valid.push({
        id,
        name: item.name.trim(),
        date: item.date.trim(),
        startTime: item.startTime.trim(),
        location: item.location.trim(),
        type: normalizeExamType((item as { type?: unknown }).type),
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
