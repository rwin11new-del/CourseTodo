import * as XLSX from 'xlsx';
import type { Exam } from './types';
import {
  BUILT_IN_EXAM_TYPES,
  createExamId,
  getExamDedupKey,
  isValidExamTime,
  isValidIsoDate,
} from './exams';
import { toMinutes } from './schedule';

export interface ExcelExamInvalidRow {
  rowNumber: number; // 1-based Excel row number
  courseName?: string;
  reason: string;
}

export interface ExcelExamImportSummary {
  fileName: string;
  totalRows: number;
  added: Exam[];
  skipped: number;
  invalid: number;
  invalidRows: ExcelExamInvalidRow[];
  newCustomTypes: string[];
  error?: string;
}

const REQUIRED_HEADERS = ['学年', '学期', '课程代码', '课程名称', '考试时间'] as const;

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return Number.isInteger(val) ? String(val) : String(val).trim();
  }
  if (typeof val === 'boolean') return val ? '是' : '否';
  return String(val).trim();
}

function normalizeSeatNumber(val: unknown): string | undefined {
  const s = cellToString(val);
  if (!s) return undefined;
  return s.replace(/\.0+$/, '');
}

/**
 * Parses Chinese university exam time strings such as:
 *   `第19周,周5,(2027-01-08),13:00-15:00`
 *   `第19周，周5，（2027-01-08），09:00–11:00`
 */
export function parseExcelExamTime(raw: string): {
  date: string;
  startTime: string;
  endTime: string;
} | null {
  const normalized = raw
    .trim()
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/[–—~～]/g, '-')
    .replace(/：/g, ':');

  if (!normalized) return null;

  const dateMatch = /\((\d{4})[-/](\d{1,2})[-/](\d{1,2})\)/.exec(normalized);
  if (!dateMatch) return null;
  const date = `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`;
  if (!isValidIsoDate(date)) return null;

  const timeMatch = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(normalized);
  if (!timeMatch) return null;
  const startTime = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;
  const endTime = `${timeMatch[3].padStart(2, '0')}:${timeMatch[4]}`;
  if (!isValidExamTime(startTime) || !isValidExamTime(endTime)) return null;

  if (toMinutes(endTime) <= toMinutes(startTime)) return null;

  return { date, startTime, endTime };
}

/**
 * Maps raw Excel `考试名称` (e.g. `2026-2027-1集中考试`) to app exam type category.
 */
export function mapExcelExamType(rawExamName: string): string {
  const clean = rawExamName.trim();
  if (!clean) return '期末考试';
  if (clean.includes('期中')) return '半期考试';
  if (clean.includes('集中')) return '集中考试';
  if (clean.includes('分散')) return '分散考试';
  if (clean.includes('期末')) return '期末考试';
  if (clean.includes('半期')) return '半期考试';

  // Strip common academic-year/term prefixes like "2026-2027-1", "2026-2027学年第一学期"
  const stripped = clean
    .replace(/^\d{4}\s*[-–~]\s*\d{4}(?:\s*[-–~]\s*\d+|\s*学年(?:第[一二12]学期)?)?\s*/g, '')
    .trim();
  return stripped || '期末考试';
}

function buildClassInfo(className: string, composition: string): string | undefined {
  const parts = [className.trim(), composition.trim()].filter(Boolean);
  if (parts.length === 0) return undefined;
  return parts.join(' · ');
}

function isRowEmpty(row: unknown[]): boolean {
  return row.every((cell) => cellToString(cell) === '');
}

/**
 * Parses an Excel workbook buffer (first sheet) and merges against existing exams.
 * Deduplicates by `academicYear|term|courseCode` both against existing exams and within the file.
 */
export function parseAndMergeExcelExams(
  buffer: ArrayBuffer,
  fileName: string,
  existingExams: Exam[],
  existingCustomTypes: string[]
): ExcelExamImportSummary {
  const emptyResult = (error: string): ExcelExamImportSummary => ({
    fileName,
    totalRows: 0,
    added: [],
    skipped: 0,
    invalid: 0,
    invalidRows: [],
    newCustomTypes: [],
    error,
  });

  if (!buffer || buffer.byteLength === 0) {
    return emptyResult('文件内容为空，请选择有效的 Excel（.xlsx / .xls）文件。');
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array' });
  } catch {
    return emptyResult('无法解析该文件，请确认是有效的 .xlsx 或 .xls 考试安排文件。');
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return emptyResult('Excel 文件中没有可读取的工作表。');
  }

  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) {
    return emptyResult('未能读取 Excel 第一个工作表的内容。');
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });

  // Find first non-empty row as header
  const headerIdx = rows.findIndex((r) => Array.isArray(r) && !isRowEmpty(r));
  if (headerIdx === -1) {
    return emptyResult('工作表为空，未找到表头和数据行。');
  }

  const headerRow = rows[headerIdx] as unknown[];
  const colIndexByName = new Map<string, number>();
  headerRow.forEach((cell, idx) => {
    const key = cellToString(cell);
    if (key && !colIndexByName.has(key)) {
      colIndexByName.set(key, idx);
    }
  });

  const missingHeaders = REQUIRED_HEADERS.filter((h) => !colIndexByName.has(h));
  if (missingHeaders.length > 0) {
    return emptyResult(`缺少必需列：${missingHeaders.join('、')}，请检查模板表头。`);
  }

  const getCell = (row: unknown[], colName: string): unknown => {
    const idx = colIndexByName.get(colName);
    if (idx === undefined) return '';
    return row[idx];
  };

  const existingKeys = new Set<string>();
  for (const exam of existingExams) {
    const key = getExamDedupKey(exam);
    if (key) existingKeys.add(key);
  }

  const knownTypes = new Set<string>([...BUILT_IN_EXAM_TYPES, ...existingCustomTypes]);
  const newCustomTypes: string[] = [];
  const batchKeys = new Set<string>();
  const added: Exam[] = [];
  const invalidRows: ExcelExamInvalidRow[] = [];
  let skipped = 0;
  let totalRows = 0;

  for (let i = headerIdx + 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row) || isRowEmpty(row)) continue;

    totalRows += 1;
    const excelRowNum = i + 1;

    const academicYear = cellToString(getCell(row, '学年'));
    const term = cellToString(getCell(row, '学期'));
    const courseCode = cellToString(getCell(row, '课程代码'));
    const courseName = cellToString(getCell(row, '课程名称'));
    const rawTime = cellToString(getCell(row, '考试时间'));

    const missingFields: string[] = [];
    if (!academicYear) missingFields.push('学年');
    if (!term) missingFields.push('学期');
    if (!courseCode) missingFields.push('课程代码');
    if (!courseName) missingFields.push('课程名称');
    if (!rawTime) missingFields.push('考试时间');

    if (missingFields.length > 0) {
      invalidRows.push({
        rowNumber: excelRowNum,
        courseName: courseName || undefined,
        reason: `缺少必填项：${missingFields.join('、')}`,
      });
      continue;
    }

    const parsedTime = parseExcelExamTime(rawTime);
    if (!parsedTime) {
      invalidRows.push({
        rowNumber: excelRowNum,
        courseName,
        reason: `考试时间格式无效：「${rawTime}」`,
      });
      continue;
    }

    const dedupKey = `${academicYear}|${term}|${courseCode}`;
    if (existingKeys.has(dedupKey) || batchKeys.has(dedupKey)) {
      skipped += 1;
      continue;
    }
    batchKeys.add(dedupKey);

    const rawExamName = cellToString(getCell(row, '考试名称'));
    const mappedType = mapExcelExamType(rawExamName);
    if (!knownTypes.has(mappedType)) {
      knownTypes.add(mappedType);
      newCustomTypes.push(mappedType);
    }

    const location = cellToString(getCell(row, '考试地点'));
    const campus = cellToString(getCell(row, '考试校区')) || cellToString(getCell(row, '校区'));
    const seatNumber = normalizeSeatNumber(getCell(row, '考试座号'));
    const note = cellToString(getCell(row, '备注'));
    const classInfo = buildClassInfo(
      cellToString(getCell(row, '教学班名称')),
      cellToString(getCell(row, '教学班组成'))
    );
    const college = cellToString(getCell(row, '开课学院'));
    const examMode = cellToString(getCell(row, '考试方式'));
    const retakeFlag = cellToString(getCell(row, '重修标记'));

    const exam: Exam = {
      id: createExamId(),
      name: courseName,
      date: parsedTime.date,
      startTime: parsedTime.startTime,
      endTime: parsedTime.endTime,
      deadlineDate: parsedTime.date,
      deadlineTime: parsedTime.endTime,
      location,
      type: mappedType,
      academicYear,
      term,
      courseCode,
      ...(rawExamName ? { examName: rawExamName } : {}),
      ...(campus ? { campus } : {}),
      ...(seatNumber ? { seatNumber } : {}),
      ...(note ? { note } : {}),
      ...(classInfo ? { classInfo } : {}),
      ...(college ? { college } : {}),
      ...(examMode ? { examMode } : {}),
      ...(retakeFlag ? { retakeFlag } : {}),
    };

    added.push(exam);
  }

  return {
    fileName,
    totalRows,
    added,
    skipped,
    invalid: invalidRows.length,
    invalidRows,
    newCustomTypes,
  };
}
