import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { CourseType, ParsedCourse, ParsedTimetable } from './types';
import { getMondayOfWeek, toIsoDate } from './schedule';

/**
 * Backend integration contract:
 *   src/domain/pdfParser.ts exports:
 *     - parseTimetablePdf(data, options?: { filename?: string; workerSrc?: string }): Promise<ParsedTimetable>
 *     - parseWeeks(text: string): number[]
 *     - expandSessions(...)
 */
type BackendParserModule = {
  parseTimetablePdf?: (
    data: ArrayBuffer | Uint8Array,
    options?: { filename?: string; workerSrc?: string }
  ) => Promise<ParsedTimetable>;
  parseWeeks?: (text: string) => number[];
};

const parserModules = import.meta.glob<BackendParserModule>('../domain/pdfParser.ts', {
  eager: true,
});

const KNOWN_FIRST_WEEK_MONDAYS: Record<string, string> = {
  '2025-2026-2': '2026-03-02',
  '2026-2027-1': '2026-09-07',
  '2026-2027-2': '2027-03-01',
};

const VALID_COURSE_TYPES = new Set<CourseType>([
  'theory',
  'lab',
  'computer',
  'practice',
  'online',
  'other',
]);

function getBackendParser(): BackendParserModule | undefined {
  return parserModules['../domain/pdfParser.ts'];
}

export function hasBackendPdfParser(): boolean {
  return typeof getBackendParser()?.parseTimetablePdf === 'function';
}

/** First Monday on or after the 1st of the given 1-indexed month */
function firstMondayOfMonth(year: number, month1: number): string {
  const d = new Date(year, month1 - 1, 1);
  const day = d.getDay(); // 0 Sun .. 6 Sat
  const offset = day === 0 ? 1 : day === 1 ? 0 : 8 - day;
  d.setDate(1 + offset);
  return toIsoDate(d);
}

/** Derive a reasonable default first-week Monday from semester name like "2026-2027-1" */
export function deriveFirstWeekMonday(semesterName: string): string {
  const clean = semesterName.trim();
  if (KNOWN_FIRST_WEEK_MONDAYS[clean]) {
    return KNOWN_FIRST_WEEK_MONDAYS[clean];
  }
  const m = /^(\d{4})-(\d{4})-([12])$/.exec(clean);
  if (m) {
    const startYear = Number(m[1]);
    const endYear = Number(m[2]);
    const term = m[3];
    if (term === '1') {
      // Fall term typically starts on the first Monday of September
      return firstMondayOfMonth(startYear, 9);
    }
    // Spring term typically starts on the first Monday of March
    return firstMondayOfMonth(endYear, 3);
  }
  return toIsoDate(getMondayOfWeek(new Date()));
}

/** Human-readable label derived from term code like "2026-2027-1" */
export function deriveSemesterLabel(semesterName: string): string {
  const clean = semesterName.trim();
  const m = /^(\d{4}-\d{4})-([12])$/.exec(clean);
  if (m) {
    return `${m[1]} 学年第 ${m[2]} 学期`;
  }
  return clean;
}

/** Derive total weeks from parsed courses, capped at 30, defaulting to 20 */
export function deriveTotalWeeks(courses: ParsedCourse[]): number {
  let maxWeek = 0;
  for (const c of courses) {
    for (const w of c.weeks) {
      if (Number.isFinite(w) && w > maxWeek) maxWeek = w;
    }
  }
  if (maxWeek > 20) return Math.min(30, Math.round(maxWeek));
  return 20;
}

/**
 * Fallback weeks parser matching CAUC formats:
 *   "3-16周", "第1周", "1-8周,10-17周", "11-13周,16周",
 *   "2-4周(双),8-16周(双)", "3-15周(单)"
 */
export function parseWeeksFallback(text: string): number[] {
  const normalized = text
    .replace(/，/g, ',')
    .replace(/、/g, ',')
    .replace(/；/g, ',')
    .replace(/;/g, ',')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/[–—~～]/g, '-')
    .replace(/\s+/g, '');

  if (!normalized) return [];

  const result = new Set<number>();
  const parts = normalized.split(',').filter(Boolean);

  for (const rawPart of parts) {
    let parity: 'all' | 'odd' | 'even' = 'all';
    if (/\(单\)|单周/.test(rawPart)) parity = 'odd';
    else if (/\(双\)|双周/.test(rawPart)) parity = 'even';

    const cleaned = rawPart
      .replace(/\(单\)|\(双\)|单周|双周/g, '')
      .replace(/^第/, '')
      .replace(/周$/g, '');

    const rangeMatch = /^(\d{1,2})-(\d{1,2})$/.exec(cleaned);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < start || end > 30) {
        return [];
      }
      for (let w = start; w <= end; w += 1) {
        if (parity === 'odd' && w % 2 === 0) continue;
        if (parity === 'even' && w % 2 === 1) continue;
        result.add(w);
      }
      continue;
    }

    const singleMatch = /^(\d{1,2})$/.exec(cleaned);
    if (singleMatch) {
      const w = Number(singleMatch[1]);
      if (w < 1 || w > 30) return [];
      if (parity === 'odd' && w % 2 === 0) continue;
      if (parity === 'even' && w % 2 === 1) continue;
      result.add(w);
      continue;
    }

    return [];
  }

  return Array.from(result).sort((a, b) => a - b);
}

export function parseWeeksInput(text: string): { weeks: number[]; error?: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { weeks: [], error: '请填写周次（例如 1-16周 或 3-15周(单)）' };
  }
  const backendParse = getBackendParser()?.parseWeeks;
  let weeks: number[];
  try {
    if (typeof backendParse === 'function') {
      weeks = backendParse(trimmed)
        .filter((w) => Number.isInteger(w) && w >= 1 && w <= 30);
      weeks = Array.from(new Set(weeks)).sort((a, b) => a - b);
    } else {
      weeks = parseWeeksFallback(trimmed);
    }
  } catch {
    weeks = [];
  }
  if (weeks.length === 0) {
    return {
      weeks: [],
      error: '周次格式无法识别（例如：3-16周、1-8周,10-17周、3-15周(单)）',
    };
  }
  return { weeks };
}

function inferSemesterFromFilename(filename?: string): string {
  if (!filename) return '2026-2027-1';
  const m = /(\d{4}-\d{4}-[12])/.exec(filename);
  return m ? m[1] : '2026-2027-1';
}

function normalizeParsedCourse(raw: ParsedCourse): ParsedCourse {
  const type: CourseType = VALID_COURSE_TYPES.has(raw.type) ? raw.type : 'other';
  const isUnscheduled =
    raw.isUnscheduled === true || raw.dayOfWeek === 0 || raw.startPeriod === 0;
  const dayOfWeek = isUnscheduled ? 0 : Math.max(1, Math.min(7, Math.round(raw.dayOfWeek || 1)));
  const startPeriod = isUnscheduled ? 0 : Math.max(1, Math.min(12, Math.round(raw.startPeriod || 1)));
  const endPeriod = isUnscheduled
    ? 0
    : Math.max(startPeriod, Math.min(12, Math.round(raw.endPeriod || startPeriod)));
  const weeks = Array.isArray(raw.weeks)
    ? Array.from(
        new Set(raw.weeks.filter((w) => Number.isInteger(w) && w >= 1 && w <= 30))
      ).sort((a, b) => a - b)
    : [];

  return {
    name: String(raw.name ?? '').trim(),
    type,
    teacher: String(raw.teacher ?? '').trim() || '待定',
    location: String(raw.location ?? '').trim() || (isUnscheduled ? '线上 / 实践场地' : '场地待定'),
    campus: String(raw.campus ?? '').trim() || (type === 'online' ? '线上' : '东丽校区'),
    dayOfWeek,
    startPeriod,
    endPeriod,
    weeksText: String(raw.weeksText ?? '').trim() || '1-16周',
    weeks,
    credits: Number.isFinite(raw.credits) ? Math.max(0, raw.credits) : 0,
    hours: Number.isFinite(raw.hours) ? Math.max(0, raw.hours) : 0,
    teachingClass: raw.teachingClass ? String(raw.teachingClass).trim() : undefined,
    note: raw.note ? String(raw.note).trim() : undefined,
    isUnscheduled,
  };
}

export interface ParseTimetableResult {
  parsed: ParsedTimetable;
  parserSource: 'domain-pdf';
}

export function formatPdfImportError(err: unknown): string {
  const raw = err instanceof Error ? err.message.trim() : String(err ?? '').trim();
  const name = err instanceof Error ? err.name : '';
  const combined = `${name} ${raw}`.toLowerCase();

  if (!raw) {
    return '解析课表 PDF 失败，请确认文件未损坏后重试。';
  }
  if (/invalidpdfexception|invalid pdf|not a pdf|missing pdf header|formaterror/.test(combined)) {
    return '无法解析该 PDF：文件格式异常或已损坏，请确认是教务系统导出的课表 PDF。';
  }
  if (/passwordexception|password|encrypted/.test(combined)) {
    return '该 PDF 已加密或受密码保护，请先解除密码后再导入。';
  }
  if (/missingpdfexception|unexpectedresponseexception|network|fetch/.test(combined)) {
    return '读取 PDF 文件失败，请重新选择本地文件后再试。';
  }
  if (/worker|setting up fake worker|pdfjs/.test(combined)) {
    return 'PDF 解析引擎初始化失败，请刷新页面后重试。';
  }
  // If already contains Chinese characters, preserve the readable message directly
  if (/[\u4e00-\u9fff]/.test(raw)) {
    return raw;
  }
  return '解析课表 PDF 时出现异常，请确认文件为教务系统导出的课表 PDF 后重试。';
}

export async function parseTimetableFile(file: File): Promise<ParseTimetableResult> {
  const isPdfType = file.type === 'application/pdf';
  const isPdfExt = file.name.toLowerCase().endsWith('.pdf');
  if (!isPdfType && !isPdfExt) {
    throw new Error('仅支持导入 PDF 格式的课表文件（.pdf）。');
  }
  if (file.size === 0) {
    throw new Error('文件内容为空，请选择有效的教务系统课表 PDF。');
  }

  const buffer = await file.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error('无法读取文件内容，请重新选择 PDF 文件。');
  }

  const backend = getBackendParser();
  if (backend?.parseTimetablePdf) {
    try {
      const raw = await backend.parseTimetablePdf(buffer, {
        filename: file.name,
        workerSrc: pdfWorkerUrl,
      });
      return {
        parsed: {
          semesterName: raw.semesterName?.trim() || inferSemesterFromFilename(file.name),
          courses: Array.isArray(raw.courses) ? raw.courses.map(normalizeParsedCourse) : [],
          warnings: Array.isArray(raw.warnings) ? raw.warnings.map((w) => String(w)) : [],
        },
        parserSource: 'domain-pdf',
      };
    } catch (err) {
      console.warn('[课迹] PDF 解析失败详情：', err);
      throw new Error(formatPdfImportError(err));
    }
  }

  throw new Error('PDF 解析模块不可用，无法导入课表，请刷新页面或重新安装应用后重试。');
}
