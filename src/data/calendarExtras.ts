import { Solar } from 'lunar-typescript';
import type { Exam, SemesterOption } from './types';
import { isValidIsoDate } from './exams';
import { addDays, getWeekNumber, parseIsoDate, toIsoDate, toMinutes } from './schedule';

export const CALENDAR_EXTRAS_STORAGE_KEY = 'course-todo.calendar-extras.v1';

export type HolidayResolution = 'exam-end' | 'next-semester';

export interface HolidayOverride {
  name?: string;
  startDate?: string; // optional user estimated start YYYY-MM-DD
  endDate?: string;   // optional user estimated end YYYY-MM-DD
  startTime?: string; // optional HH:mm
  resolution?: HolidayResolution;
  resolutionSignature?: string;
}

export interface AnniversaryItem {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD or MM-DD
  repeatYearly: boolean;
}

export type AdjustDayKind = 'rest' | 'makeup';

export interface AdjustDayItem {
  id: string;
  date: string; // YYYY-MM-DD
  kind: AdjustDayKind;
  name: string;
  /** Optional 1 (Mon) .. 7 (Sun): for 'makeup', follow that weekday's courses */
  followWeekday?: number;
}

export interface HiddenHolidayNotice {
  id: string;
  name: string;
  source: 'vacation' | 'legal';
  startDate: string;      // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD or null
  startTime?: string;     // optional HH:mm
  estimated?: boolean;
  hiddenAt?: string;      // optional ISO timestamp
}

export interface CalendarExtrasState {
  version: 1;
  holidayOverrides: Record<string, HolidayOverride>;
  anniversaries: AnniversaryItem[];
  adjustDays: AdjustDayItem[];
  hiddenHolidayNotices: HiddenHolidayNotice[];
}

export interface LoadedCalendarExtrasResult {
  state: CalendarExtrasState;
  storageUnavailable: boolean;
  repaired: boolean;
  notice?: string;
}

export const EMPTY_CALENDAR_EXTRAS: CalendarExtrasState = {
  version: 1,
  holidayOverrides: {},
  anniversaries: [],
  adjustDays: [],
  hiddenHolidayNotices: [],
};

const MM_DD_RE = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createAnniversaryId(): string {
  return makeId('ann');
}

export function createAdjustDayId(): string {
  return makeId('adj');
}

export function isValidAnniversaryDate(value: string): boolean {
  const trimmed = value.trim();
  return isValidIsoDate(trimmed) || MM_DD_RE.test(trimmed);
}

export function loadStoredCalendarExtras(): LoadedCalendarExtrasResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        state: EMPTY_CALENDAR_EXTRAS,
        storageUnavailable: true,
        repaired: false,
        notice: '浏览器本地存储不可用，假期/纪念日/调休更改仅保留在本次会话',
      };
    }
    const raw = window.localStorage.getItem(CALENDAR_EXTRAS_STORAGE_KEY);
    if (raw === null) {
      return { state: EMPTY_CALENDAR_EXTRAS, storageUnavailable: false, repaired: false };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        state: EMPTY_CALENDAR_EXTRAS,
        storageUnavailable: false,
        repaired: true,
        notice: '日历扩展数据格式异常，已重置',
      };
    }
    const obj = parsed as Partial<CalendarExtrasState>;
    let repaired = false;

    const holidayOverrides: Record<string, HolidayOverride> = {};
    if (obj.holidayOverrides && typeof obj.holidayOverrides === 'object') {
      for (const [semId, val] of Object.entries(obj.holidayOverrides)) {
        if (val && typeof val === 'object') {
          const cleanName = typeof val.name === 'string' && val.name.trim() ? val.name.trim() : undefined;
          const cleanStart =
            typeof val.startDate === 'string' && val.startDate.trim() && isValidIsoDate(val.startDate)
              ? val.startDate.trim()
              : undefined;
          const cleanEnd =
            typeof val.endDate === 'string' && val.endDate.trim() && isValidIsoDate(val.endDate)
              ? val.endDate.trim()
              : undefined;
          const cleanTime =
            typeof val.startTime === 'string' && val.startTime.trim()
              ? val.startTime.trim()
              : undefined;
          const cleanRes: HolidayResolution | undefined =
            val.resolution === 'exam-end' || val.resolution === 'next-semester'
              ? val.resolution
              : undefined;
          const cleanSig =
            typeof val.resolutionSignature === 'string' && val.resolutionSignature.length > 0
              ? val.resolutionSignature
              : undefined;

          if (cleanStart && cleanEnd && cleanEnd < cleanStart) {
            repaired = true;
            continue;
          }
          if (val.startDate && !cleanStart) repaired = true;
          if (val.endDate && !cleanEnd) repaired = true;

          if (cleanName || cleanStart || cleanEnd || cleanTime) {
            holidayOverrides[semId] = {
              ...(cleanName ? { name: cleanName } : {}),
              ...(cleanStart ? { startDate: cleanStart } : {}),
              ...(cleanEnd ? { endDate: cleanEnd } : {}),
              ...(cleanTime ? { startTime: cleanTime } : {}),
              ...(cleanRes ? { resolution: cleanRes } : {}),
              ...(cleanSig ? { resolutionSignature: cleanSig } : {}),
            };
          } else {
            repaired = true;
          }
        } else {
          repaired = true;
        }
      }
    }

    const anniversaries: AnniversaryItem[] = [];
    if (Array.isArray(obj.anniversaries)) {
      for (const item of obj.anniversaries) {
        if (
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          item.id.trim() &&
          typeof item.name === 'string' &&
          item.name.trim() &&
          typeof item.date === 'string' &&
          isValidAnniversaryDate(item.date)
        ) {
          anniversaries.push({
            id: item.id.trim(),
            name: item.name.trim(),
            date: item.date.trim(),
            repeatYearly: Boolean(item.repeatYearly),
          });
        } else {
          repaired = true;
        }
      }
    }

    const adjustDays: AdjustDayItem[] = [];
    if (Array.isArray(obj.adjustDays)) {
      for (const item of obj.adjustDays) {
        if (
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          item.id.trim() &&
          typeof item.date === 'string' &&
          isValidIsoDate(item.date) &&
          (item.kind === 'rest' || item.kind === 'makeup') &&
          typeof item.name === 'string' &&
          item.name.trim()
        ) {
          const fw =
            typeof item.followWeekday === 'number' &&
            Number.isInteger(item.followWeekday) &&
            item.followWeekday >= 1 &&
            item.followWeekday <= 7
              ? item.followWeekday
              : undefined;
          adjustDays.push({
            id: item.id.trim(),
            date: item.date.trim(),
            kind: item.kind,
            name: item.name.trim(),
            ...(fw ? { followWeekday: fw } : {}),
          });
        } else {
          repaired = true;
        }
      }
    }

    const hiddenHolidayNotices: HiddenHolidayNotice[] = [];
    const seenHiddenIds = new Set<string>();
    if (Array.isArray(obj.hiddenHolidayNotices)) {
      for (const item of obj.hiddenHolidayNotices) {
        if (
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          item.id.trim() &&
          typeof item.name === 'string' &&
          item.name.trim() &&
          (item.source === 'vacation' || item.source === 'legal') &&
          typeof item.startDate === 'string' &&
          isValidIsoDate(item.startDate)
        ) {
          const id = item.id.trim();
          if (seenHiddenIds.has(id)) {
            repaired = true;
            continue;
          }
          const cleanEnd =
            typeof item.endDate === 'string' && item.endDate.trim() && isValidIsoDate(item.endDate)
              ? item.endDate.trim()
              : null;
          if (item.endDate && item.endDate !== null && !cleanEnd) {
            repaired = true;
          }
          seenHiddenIds.add(id);
          hiddenHolidayNotices.push({
            id,
            name: item.name.trim(),
            source: item.source,
            startDate: item.startDate.trim(),
            endDate: cleanEnd,
            ...(typeof item.startTime === 'string' && item.startTime.trim()
              ? { startTime: item.startTime.trim() }
              : {}),
            ...(typeof item.estimated === 'boolean' ? { estimated: item.estimated } : {}),
            ...(typeof item.hiddenAt === 'string' && item.hiddenAt.trim()
              ? { hiddenAt: item.hiddenAt.trim() }
              : {}),
          });
        } else {
          repaired = true;
        }
      }
    }

    return {
      state: { version: 1, holidayOverrides, anniversaries, adjustDays, hiddenHolidayNotices },
      storageUnavailable: false,
      repaired,
      notice: repaired ? '部分无效日历扩展记录已自动清理' : undefined,
    };
  } catch {
    return {
      state: EMPTY_CALENDAR_EXTRAS,
      storageUnavailable: false,
      repaired: true,
      notice: '日历扩展数据读取失败，已重置',
    };
  }
}

export function saveStoredCalendarExtras(
  state: CalendarExtrasState
): { ok: true } | { ok: false; error: 'unavailable' | 'quota' | 'unknown' } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'unavailable' };
    }
    window.localStorage.setItem(
      CALENDAR_EXTRAS_STORAGE_KEY,
      JSON.stringify({ ...state, version: 1 })
    );
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, error: isQuota ? 'quota' : 'unknown' };
  }
}

export interface LunarDayInfo {
  shortLabel: string; // e.g. "正月" on 初一, else "初二"
  fullLabel: string;  // e.g. "冬月十九"
  holiday: string | null; // e.g. "元旦" | "除夕" | "春节" | "清明节" | "劳动节" | "端午节" | "中秋节" | "国庆节"
}

const KNOWN_SOLAR_HOLIDAYS: Record<string, string> = {
  '01-01': '元旦',
  '05-01': '劳动节',
  '10-01': '国庆节',
};

const KNOWN_LUNAR_HOLIDAYS = new Set(['除夕', '春节', '端午节', '中秋节']);

const lunarCache = new Map<string, LunarDayInfo>();

export function getLunarInfo(iso: string): LunarDayInfo {
  const cached = lunarCache.get(iso);
  if (cached) return cached;

  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) {
    return { shortLabel: '', fullLabel: '', holiday: null };
  }

  try {
    const solar = Solar.fromYmd(y, m, d);
    const lunar = solar.getLunar();
    const monthCn = lunar.getMonthInChinese();
    const dayCn = lunar.getDayInChinese();
    const shortLabel = dayCn === '初一' ? `${monthCn}月` : dayCn;
    const fullLabel = `${monthCn}月${dayCn}`;

    let holiday: string | null = null;
    const mmdd = `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (KNOWN_SOLAR_HOLIDAYS[mmdd]) {
      holiday = KNOWN_SOLAR_HOLIDAYS[mmdd];
    } else {
      const jieqi = lunar.getJieQi();
      if (jieqi === '清明') {
        holiday = '清明节';
      } else {
        const lunarFests = lunar.getFestivals();
        const found = lunarFests.find((f) => KNOWN_LUNAR_HOLIDAYS.has(f));
        if (found) holiday = found;
      }
    }

    const info: LunarDayInfo = { shortLabel, fullLabel, holiday };
    lunarCache.set(iso, info);
    return info;
  } catch {
    return { shortLabel: '', fullLabel: '', holiday: null };
  }
}

export interface VacationExamAnchor {
  date: string;         // YYYY-MM-DD
  startTime: string;    // HH:mm (+2h estimated end)
  examName: string;
  examStartTime: string;
}

export interface VacationNextSemesterAnchor {
  date: string;         // YYYY-MM-DD (firstWeekMonday)
  semesterLabel: string;
}

export interface VacationResolutionOption {
  startDate: string | null;
  startTime?: string;
  endDate: string | null;
}

export interface ResolvedVacation {
  available: boolean;
  name: string;
  defaultName: string;
  startDate: string | null; // YYYY-MM-DD or null
  endDate: string | null;   // YYYY-MM-DD or null (never guessed!)
  startTime?: string;       // HH:mm
  isOverridden: boolean;
  estimated: boolean;
  estimatedStart: boolean;
  estimatedEnd: boolean;
  needsResolution: boolean;
  resolutionSignature: string;
  activeResolution: HolidayResolution | null;
  examAnchor: VacationExamAnchor | null;
  nextSemesterStart: VacationNextSemesterAnchor | null;
  userStartDate: string | null;
  userEndDate: string | null;
  startBasis: string;
  endBasis: string;
  conflictOptions?: {
    examEnd: VacationResolutionOption;
    nextSemester: VacationResolutionOption;
  };
}

function addTwoHoursHHMM(startTime: string): string {
  const total = Math.min(23 * 60 + 59, toMinutes(startTime) + 120);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function inferVacationNameFromSemester(semester: SemesterOption): string {
  const label = `${semester.label} ${semester.termCode}`;
  if (label.includes('春') || label.endsWith('-2')) return '寒假';
  if (label.includes('秋') || label.endsWith('-1')) return '暑假';
  const month = parseIsoDate(semester.firstWeekMonday).getMonth() + 1;
  if (month >= 1 && month <= 4) return '寒假';
  if (month >= 7 && month <= 10) return '暑假';
  return '寒假';
}

export function resolveVacationForSemester(
  semester: SemesterOption,
  allSemesters: SemesterOption[],
  exams: Exam[],
  override?: HolidayOverride
): ResolvedVacation {
  const sortedSemesters = [...allSemesters].sort((a, b) =>
    a.firstWeekMonday.localeCompare(b.firstWeekMonday)
  );
  const nextSem = sortedSemesters.find(
    (s) => s.id !== semester.id && s.firstWeekMonday > semester.firstWeekMonday
  );
  const nextSemesterStart: VacationNextSemesterAnchor | null = nextSem
    ? { date: nextSem.firstWeekMonday, semesterLabel: nextSem.label }
    : null;

  // Exam anchor: latest final exam ('期末考试', or missing type treated as '期末考试') + 2h
  const finalExams = [...exams]
    .filter(
      (e) =>
        isValidIsoDate(e.date) &&
        (!e.type || e.type.trim() === '' || e.type.trim() === '期末考试')
    )
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  const lastExam = finalExams[finalExams.length - 1];
  const examAnchor: VacationExamAnchor | null = lastExam
    ? {
        date: lastExam.date,
        startTime: addTwoHoursHHMM(lastExam.startTime || '09:00'),
        examName: lastExam.name,
        examStartTime: lastExam.startTime || '09:00',
      }
    : null;

  const predStart =
    override?.startDate && isValidIsoDate(override.startDate) ? override.startDate.trim() : null;
  const predEnd =
    override?.endDate && isValidIsoDate(override.endDate) ? override.endDate.trim() : null;
  const customName = override?.name?.trim() || null;
  const customStartTime = override?.startTime?.trim() || undefined;

  const resolutionSignature = `${predStart ?? ''}|${predEnd ?? ''}|${examAnchor?.date ?? ''}|${nextSemesterStart?.date ?? ''}`;

  // Infer holiday name from next semester, exam anchor month, or current semester fallback
  let defaultName: string;
  if (nextSem) {
    defaultName = inferVacationNameFromSemester(nextSem);
  } else if (examAnchor) {
    const startMonth = parseIsoDate(examAnchor.date).getMonth() + 1;
    defaultName = startMonth >= 6 && startMonth <= 9 ? '暑假' : '寒假';
  } else {
    defaultName = inferVacationNameFromSemester(semester);
  }
  const name = customName || defaultName;
  const isOverridden = Boolean(customName || predStart || predEnd || customStartTime);

  // Rule 1: No examAnchor AND no user-provided estimated dates -> unavailable (no guessing!)
  if (!examAnchor && !predStart && !predEnd) {
    return {
      available: false,
      name,
      defaultName,
      startDate: null,
      endDate: null,
      startTime: undefined,
      isOverridden,
      estimated: false,
      estimatedStart: false,
      estimatedEnd: false,
      needsResolution: false,
      resolutionSignature,
      activeResolution: null,
      examAnchor: null,
      nextSemesterStart,
      userStartDate: null,
      userEndDate: null,
      startBasis: '未录入期末考试（请在考试信息中添加期末考试，或填写预计开始日期）',
      endBasis: nextSemesterStart
        ? `下一学期「${nextSemesterStart.semesterLabel}」首周周一（${nextSemesterStart.date}）`
        : '未录入下一学期课表/开学时间，结束日期暂不显示',
    };
  }

  // Rule 4 & 5: Compare YYYY-MM-DD only between user estimated dates and existing anchors
  const startConflicts = Boolean(predStart && examAnchor && predStart !== examAnchor.date);
  const endConflicts = Boolean(predEnd && nextSemesterStart && predEnd !== nextSemesterStart.date);
  const hasConflict = startConflicts || endConflicts;
  const hasMatchedResolution = Boolean(
    hasConflict &&
      (override?.resolution === 'exam-end' || override?.resolution === 'next-semester') &&
      override.resolutionSignature === resolutionSignature
  );
  const needsResolution = hasConflict && !hasMatchedResolution;

  const examEndOption: VacationResolutionOption = {
    startDate: examAnchor?.date ?? predStart ?? null,
    startTime: examAnchor?.startTime ?? customStartTime,
    endDate: predEnd ?? nextSemesterStart?.date ?? null,
  };
  const nextSemesterOption: VacationResolutionOption = {
    startDate: predStart ?? examAnchor?.date ?? null,
    startTime:
      customStartTime ??
      ((predStart ?? examAnchor?.date) === examAnchor?.date ? examAnchor?.startTime : undefined),
    endDate: nextSemesterStart?.date ?? predEnd ?? null,
  };

  let startDate: string | null;
  let startTime: string | undefined;
  let endDate: string | null;
  let estimatedStart = false;
  let estimatedEnd = false;
  let activeResolution: HolidayResolution | null = null;

  if (hasMatchedResolution && override?.resolution) {
    activeResolution = override.resolution;
    const chosen = override.resolution === 'exam-end' ? examEndOption : nextSemesterOption;
    startDate = chosen.startDate;
    startTime = chosen.startTime;
    endDate = chosen.endDate;
    estimatedStart = false;
    estimatedEnd = false;
  } else {
    startDate = predStart ?? examAnchor?.date ?? null;
    startTime =
      customStartTime ??
      (startDate && examAnchor && startDate === examAnchor.date ? examAnchor.startTime : undefined);
    endDate = predEnd ?? nextSemesterStart?.date ?? null;

    // Estimated iff user entered a date that is NOT confirmed equal to its existing anchor
    estimatedStart = Boolean(predStart && (!examAnchor || predStart !== examAnchor.date));
    estimatedEnd = Boolean(predEnd && (!nextSemesterStart || predEnd !== nextSemesterStart.date));
  }

  const startBasis =
    activeResolution === 'exam-end' && examAnchor
      ? `已确认以期末考试「${examAnchor.examName}」结束为准（${examAnchor.date} ${examAnchor.startTime}）`
      : predStart
        ? examAnchor && predStart === examAnchor.date
          ? `预计开始日期与期末考试「${examAnchor.examName}」同日，已确认`
          : `使用用户填写的预计开始日期（${predStart}）`
        : examAnchor
          ? `按最后一场期末考试「${examAnchor.examName}」结束估算（${examAnchor.date} ${examAnchor.examStartTime} + 2 小时）`
          : '未录入期末考试（请添加期末考试或填写预计开始日期）';

  const endBasis =
    activeResolution === 'next-semester' && nextSemesterStart
      ? `已确认以下一学期「${nextSemesterStart.semesterLabel}」开学为准（${nextSemesterStart.date}）`
      : predEnd
        ? nextSemesterStart && predEnd === nextSemesterStart.date
          ? `预计结束日期与下一学期「${nextSemesterStart.semesterLabel}」开学同日，已确认`
          : `使用用户填写的预计结束日期（${predEnd}）`
        : nextSemesterStart
          ? `下一学期「${nextSemesterStart.semesterLabel}」首周周一（${nextSemesterStart.date}）`
          : '未录入下一学期课表/开学时间，结束日期暂不显示';

  return {
    available: true,
    name,
    defaultName,
    startDate,
    endDate,
    startTime,
    isOverridden,
    estimated: estimatedStart || estimatedEnd,
    estimatedStart,
    estimatedEnd,
    needsResolution,
    resolutionSignature,
    activeResolution,
    examAnchor,
    nextSemesterStart,
    userStartDate: predStart,
    userEndDate: predEnd,
    startBasis,
    endBasis,
    ...(hasConflict
      ? {
          conflictOptions: {
            examEnd: examEndOption,
            nextSemester: nextSemesterOption,
          },
        }
      : {}),
  };
}

export interface SemesterDayBadge {
  kind: 'week' | 'vacation' | 'outside';
  label: string;
  weekNumber: number;
  inSemester: boolean;
  estimated?: boolean;
}

export function getSemesterStatusBadge(
  dateIso: string,
  semester: SemesterOption,
  allSemesters: SemesterOption[],
  exams: Exam[],
  holidayOverrides: Record<string, HolidayOverride>
): SemesterDayBadge {
  const dateObj = parseIsoDate(dateIso);
  const weekNum = getWeekNumber(dateObj, semester.firstWeekMonday);
  const inSemester = weekNum >= 1 && weekNum <= semester.totalWeeks;
  const override = holidayOverrides[semester.id];
  const resolved = resolveVacationForSemester(semester, allSemesters, exams, override);
  const hasExplicitRange = Boolean(
    override?.startDate || override?.endDate || resolved.activeResolution
  );

  // Explicit user override / resolved range takes priority (even during active weeks)
  if (
    hasExplicitRange &&
    resolved.available &&
    resolved.startDate &&
    dateIso >= resolved.startDate &&
    (!resolved.endDate || dateIso <= resolved.endDate)
  ) {
    // When no end date is specified, only mark days outside teaching weeks as vacation
    if (resolved.endDate || !inSemester) {
      return {
        kind: 'vacation',
        label: resolved.name,
        weekNumber: weekNum,
        inSemester: false,
        estimated: resolved.estimated,
      };
    }
  }

  // Before semester first week Monday
  if (weekNum < 1) {
    if (resolved.available && (!resolved.startDate || dateIso >= resolved.startDate)) {
      if (!resolved.endDate || dateIso <= resolved.endDate) {
        return {
          kind: 'vacation',
          label: resolved.name,
          weekNumber: weekNum,
          inSemester: false,
          estimated: resolved.estimated,
        };
      }
    }
    return {
      kind: 'outside',
      label: '未开学',
      weekNumber: weekNum,
      inSemester: false,
    };
  }

  // After semester total weeks
  if (weekNum > semester.totalWeeks) {
    if (
      resolved.available &&
      resolved.startDate &&
      dateIso >= resolved.startDate &&
      (!resolved.endDate || dateIso <= resolved.endDate)
    ) {
      return {
        kind: 'vacation',
        label: resolved.name,
        weekNumber: weekNum,
        inSemester: false,
        estimated: resolved.estimated,
      };
    }
    return {
      kind: 'outside',
      label: '未开学',
      weekNumber: weekNum,
      inSemester: false,
    };
  }

  return {
    kind: 'week',
    label: `第 ${weekNum} 周`,
    weekNumber: weekNum,
    inSemester,
  };
}

export interface VacationProgress {
  name: string;
  startDate: string;
  endDate: string | null;
  elapsedDays: number;
  remainingDays: number | null;
  estimated: boolean;
  label: string;
}

/**
 * Returns vacation day progress when `dateIso` falls inside the resolved/overridden
 * vacation range; returns null when unavailable, before startDate, or after endDate.
 * When endDate is null (no next semester & no estimated end), omits remaining days!
 */
export function getVacationDayProgress(
  dateIso: string,
  semester: SemesterOption,
  allSemesters: SemesterOption[],
  exams: Exam[],
  holidayOverrides: Record<string, HolidayOverride>
): VacationProgress | null {
  const override = holidayOverrides[semester.id];
  const dateObj = parseIsoDate(dateIso);
  const weekNum = getWeekNumber(dateObj, semester.firstWeekMonday);
  const inSemester = weekNum >= 1 && weekNum <= semester.totalWeeks;

  const resolved = resolveVacationForSemester(semester, allSemesters, exams, override);
  if (!resolved.available || !resolved.startDate) {
    return null;
  }

  const hasExplicitRange = Boolean(
    override?.startDate || override?.endDate || resolved.activeResolution
  );
  if (inSemester && (!hasExplicitRange || !resolved.endDate)) {
    return null;
  }

  if (resolved.endDate && resolved.endDate < resolved.startDate) {
    return null;
  }
  if (dateIso < resolved.startDate) {
    return null;
  }
  if (resolved.endDate && dateIso > resolved.endDate) {
    return null;
  }

  const cur = parseIsoDate(dateIso);
  const start = parseIsoDate(resolved.startDate);
  const elapsedDays = Math.max(0, daysBetweenCivil(start, cur));

  if (!resolved.endDate) {
    const label =
      elapsedDays === 0
        ? `${resolved.name} · 今天开始`
        : `${resolved.name} · 已放假 ${elapsedDays} 天`;
    return {
      name: resolved.name,
      startDate: resolved.startDate,
      endDate: null,
      elapsedDays,
      remainingDays: null,
      estimated: resolved.estimated,
      label,
    };
  }

  const end = parseIsoDate(resolved.endDate);
  const remainingDays = Math.max(0, daysBetweenCivil(cur, end));

  let label: string;
  if (elapsedDays === 0 && remainingDays === 0) {
    label = `${resolved.name} · 今天`;
  } else if (elapsedDays === 0) {
    label = `${resolved.name} · 今天开始 · 还剩 ${remainingDays} 天`;
  } else if (remainingDays === 0) {
    label = `${resolved.name} · 已放假 ${elapsedDays} 天 · 最后一天`;
  } else {
    label = `${resolved.name} · 已放假 ${elapsedDays} 天 · 还剩 ${remainingDays} 天`;
  }

  return {
    name: resolved.name,
    startDate: resolved.startDate,
    endDate: resolved.endDate,
    elapsedDays,
    remainingDays,
    estimated: resolved.estimated,
    label,
  };
}

export function getAnniversariesForDate(
  dateIso: string,
  anniversaries: AnniversaryItem[]
): AnniversaryItem[] {
  const mmdd = dateIso.slice(5, 10);
  return anniversaries.filter((a) => {
    if (a.repeatYearly) {
      return a.date.length === 5 ? a.date === mmdd : a.date.slice(5, 10) === mmdd;
    }
    return a.date === dateIso;
  });
}

export function getAdjustDaysForDate(
  dateIso: string,
  adjustDays: AdjustDayItem[]
): AdjustDayItem[] {
  return adjustDays.filter((a) => a.date === dateIso);
}

export function getExamsForDate(dateIso: string, exams: Exam[]): Exam[] {
  return exams.filter((e) => e.date === dateIso);
}

export function isDateInVacation(
  dateIso: string,
  semester: SemesterOption,
  allSemesters: SemesterOption[],
  exams: Exam[],
  holidayOverrides: Record<string, HolidayOverride>
): { inVacation: boolean; name: string } {
  const badge = getSemesterStatusBadge(dateIso, semester, allSemesters, exams, holidayOverrides);
  return { inVacation: badge.kind === 'vacation', name: badge.label };
}

export interface StatusDisplayInfo {
  kind: 'week' | 'short-holiday' | 'vacation';
  label: string;
  weekNumber: number;
  holidayName: string | null;
  inSemester: boolean;
}

/**
 * Shared status pill formatter for TodayPage & CalendarPage:
 * - Normal teaching week -> "第 N 周"
 * - Teaching week + legal holiday or rest adjustDay -> "第 N 周 · 国庆节" / "第 N 周 · 调休"
 * - Winter/summer/custom vacation -> concrete vacation name (e.g. "寒假" / "暑假")
 */
export function getStatusDisplay(
  dateIso: string,
  semester: SemesterOption,
  allSemesters: SemesterOption[],
  exams: Exam[],
  holidayOverrides: Record<string, HolidayOverride>,
  adjustDays: AdjustDayItem[] = []
): StatusDisplayInfo {
  const base = getSemesterStatusBadge(
    dateIso,
    semester,
    allSemesters,
    exams,
    holidayOverrides
  );
  if (base.kind === 'vacation') {
    return {
      kind: 'vacation',
      label: base.label,
      weekNumber: base.weekNumber,
      holidayName: base.label,
      inSemester: base.inSemester,
    };
  }

  const lunarHoliday = getLunarInfo(dateIso).holiday;
  const restAdjust = adjustDays.find((a) => a.date === dateIso && a.kind === 'rest');
  const shortHoliday = lunarHoliday ?? (restAdjust ? restAdjust.name || '调休' : null);

  if (shortHoliday) {
    return {
      kind: 'short-holiday',
      label: `第 ${base.weekNumber} 周 · ${shortHoliday}`,
      weekNumber: base.weekNumber,
      holidayName: shortHoliday,
      inSemester: base.inSemester,
    };
  }

  return {
    kind: 'week',
    label: base.label,
    weekNumber: base.weekNumber,
    holidayName: null,
    inSemester: base.inSemester,
  };
}

function daysBetweenCivil(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86_400_000);
}

function buildClampedDate(year: number, month1: number, day1: number): Date {
  const lastDayOfMonth = new Date(year, month1, 0).getDate();
  return new Date(year, month1 - 1, Math.min(day1, lastDayOfMonth));
}

export function formatFriendlyDays(days: number): string {
  const abs = Math.abs(days);
  if (abs === 0) return '今天';
  if (abs < 365) return `${abs} 天`;
  const years = Math.floor(abs / 365);
  const rem = abs % 365;
  if (rem === 0) return `${years} 年`;
  if (rem >= 30) {
    const months = Math.floor(rem / 30);
    return `${years} 年 ${months} 个月`;
  }
  return `${years} 年 ${rem} 天`;
}

export interface AnniversaryTiming {
  isToday: boolean;
  prevLabel: string;
  nextLabel: string;
  displayDate: string;
  repeatLabel: string;
}

export function getAnniversaryTiming(
  item: AnniversaryItem,
  now: Date
): AnniversaryTiming {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isMmDd = item.date.length === 5;

  if (item.repeatYearly) {
    const parts = (isMmDd ? item.date : item.date.slice(5, 10)).split('-').map((n) => parseInt(n, 10));
    const m = parts[0] || 1;
    const d = parts[1] || 1;
    const thisYear = buildClampedDate(today.getFullYear(), m, d);
    const diff = daysBetweenCivil(today, thisYear);

    if (diff === 0) {
      const prevYear = buildClampedDate(today.getFullYear() - 1, m, d);
      const passed = Math.abs(daysBetweenCivil(prevYear, today));
      return {
        isToday: true,
        prevLabel: `距上次已过 ${formatFriendlyDays(passed)}`,
        nextLabel: '就是今天',
        displayDate: `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        repeatLabel: '每年重复',
      };
    }

    const prevDate = diff < 0 ? thisYear : buildClampedDate(today.getFullYear() - 1, m, d);
    const nextDate = diff > 0 ? thisYear : buildClampedDate(today.getFullYear() + 1, m, d);
    const passedDays = Math.abs(daysBetweenCivil(prevDate, today));
    const leftDays = Math.abs(daysBetweenCivil(today, nextDate));

    return {
      isToday: false,
      prevLabel: `已过 ${formatFriendlyDays(passedDays)}`,
      nextLabel: `还剩 ${formatFriendlyDays(leftDays)}`,
      displayDate: `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      repeatLabel: '每年重复',
    };
  }

  const target = parseIsoDate(item.date);
  const diff = daysBetweenCivil(today, target);
  if (diff === 0) {
    return {
      isToday: true,
      prevLabel: '已到达',
      nextLabel: '就是今天',
      displayDate: item.date,
      repeatLabel: '一次性',
    };
  }
  if (diff < 0) {
    return {
      isToday: false,
      prevLabel: `已过 ${formatFriendlyDays(diff)}`,
      nextLabel: '已过日期',
      displayDate: item.date,
      repeatLabel: '一次性',
    };
  }
  return {
    isToday: false,
    prevLabel: '尚未到来',
    nextLabel: `还剩 ${formatFriendlyDays(diff)}`,
    displayDate: item.date,
    repeatLabel: '一次性',
  };
}

export interface UpcomingHolidayItem {
  id: string;
  name: string;
  source: 'vacation' | 'legal';
  startDate: string;      // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD or null (unknown end date)
  startTime?: string;     // HH:mm (optional, e.g. vacation start after final exam)
  inProgress: boolean;
  estimated: boolean;
  countdownLabel: string;
  dateRangeLabel: string;
}

function formatSlashDate(iso: string): string {
  return iso.replace(/-/g, '/');
}

function parseLocalDateTimeMs(dateIso: string, hhmm: string): number {
  const d = parseIsoDate(dateIso);
  const [hStr, mStr] = hhmm.split(':');
  const h = Number.parseInt(hStr ?? '0', 10) || 0;
  const m = Number.parseInt(mStr ?? '0', 10) || 0;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0).getTime();
}

function formatHolidayStartCountdown(targetMs: number, nowMs: number): string {
  const diffMs = targetMs - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) return '即将开始';
  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60_000));
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  const remMinutes = totalMinutes % 60;
  if (days >= 1) return `还剩 ${days} 天 ${remHours} 小时`;
  if (totalHours >= 1) return `还剩 ${totalHours} 小时 ${remMinutes} 分钟`;
  return `还剩 ${totalMinutes} 分钟`;
}

/**
 * Collects ongoing and upcoming holidays from:
 * 1) All semesters' vacations (user override takes priority over default final-exam calculation)
 * 2) Legal holidays within the next `horizonDays` days (default 365), merging consecutive same-name days
 *
 * Filters to endDate >= todayIso; sorts ongoing first, then startDate ascending, then name.
 */
export function getUpcomingHolidays(
  now: Date,
  allSemesters: SemesterOption[],
  exams: Exam[],
  holidayOverrides: Record<string, HolidayOverride>,
  horizonDays = 365,
  hiddenHolidayIds?: ReadonlySet<string> | readonly string[]
): UpcomingHolidayItem[] {
  const hiddenSet = hiddenHolidayIds
    ? hiddenHolidayIds instanceof Set
      ? hiddenHolidayIds
      : new Set(hiddenHolidayIds)
    : null;
  const nowMs = now.getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayIso = toIsoDate(today);

  interface RawHoliday {
    id: string;
    name: string;
    source: 'vacation' | 'legal';
    startDate: string;
    endDate: string | null;
    startTime?: string;
    estimated: boolean;
  }

  const raw: RawHoliday[] = [];
  const seenKeys = new Set<string>();
  const vacByNameStart = new Map<string, number>();

  const pushUnique = (item: RawHoliday) => {
    if (!item.name || !item.startDate) return;
    if (item.endDate && item.endDate < item.startDate) return;
    if (item.endDate && item.endDate < todayIso) return;
    if (item.source === 'vacation') {
      const vacKey = `${item.name}|${item.startDate}`;
      const existingIdx = vacByNameStart.get(vacKey);
      if (existingIdx !== undefined) {
        const existing = raw[existingIdx];
        // Prefer bounded/confirmed vacation over open-ended/duplicate entry from another semester
        const replace =
          (!existing.endDate && Boolean(item.endDate)) ||
          (Boolean(existing.endDate) === Boolean(item.endDate) &&
            existing.estimated &&
            !item.estimated);
        if (replace) raw[existingIdx] = item;
        return;
      }
      vacByNameStart.set(vacKey, raw.length);
      raw.push(item);
      return;
    }
    const key = `${item.source}|${item.name}|${item.startDate}|${item.endDate ?? 'open'}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    raw.push(item);
  };

  // 1) All semesters' vacations (skip unavailable ones — Rule 1!)
  for (const sem of allSemesters) {
    const resolved = resolveVacationForSemester(
      sem,
      allSemesters,
      exams,
      holidayOverrides[sem.id]
    );
    if (!resolved.available || !resolved.startDate) continue;
    pushUnique({
      id: `vac-${sem.id}-${resolved.startDate}`,
      name: resolved.name,
      source: 'vacation',
      startDate: resolved.startDate,
      endDate: resolved.endDate,
      startTime: resolved.startTime,
      estimated: resolved.estimated,
    });
  }

  // 2) Legal holidays over the next horizonDays (merge consecutive same-name days)
  let currentLegal: { name: string; startDate: string; endDate: string } | null = null;
  const maxDays = Math.max(0, Math.floor(horizonDays));
  for (let i = 0; i <= maxDays; i += 1) {
    const iso = toIsoDate(addDays(today, i));
    const hName = getLunarInfo(iso).holiday;
    if (hName) {
      if (currentLegal && currentLegal.name === hName) {
        currentLegal.endDate = iso;
      } else {
        if (currentLegal) {
          pushUnique({
            id: `legal-${currentLegal.name}-${currentLegal.startDate}`,
            name: currentLegal.name,
            source: 'legal',
            startDate: currentLegal.startDate,
            endDate: currentLegal.endDate,
            estimated: false,
          });
        }
        currentLegal = { name: hName, startDate: iso, endDate: iso };
      }
    } else if (currentLegal) {
      pushUnique({
        id: `legal-${currentLegal.name}-${currentLegal.startDate}`,
        name: currentLegal.name,
        source: 'legal',
        startDate: currentLegal.startDate,
        endDate: currentLegal.endDate,
        estimated: false,
      });
      currentLegal = null;
    }
  }
  if (currentLegal) {
    pushUnique({
      id: `legal-${currentLegal.name}-${currentLegal.startDate}`,
      name: currentLegal.name,
      source: 'legal',
      startDate: currentLegal.startDate,
      endDate: currentLegal.endDate,
      estimated: false,
    });
  }

  const enriched: Array<UpcomingHolidayItem & { sortStartMs: number }> = raw.map((item) => {
    const startMs = parseLocalDateTimeMs(item.startDate, item.startTime || '00:00');
    const inProgress =
      startMs <= nowMs && (!item.endDate || item.endDate >= todayIso);
    let countdownLabel: string;
    if (inProgress) {
      if (!item.endDate) {
        countdownLabel = '进行中';
      } else if (item.endDate === todayIso) {
        countdownLabel = '进行中 · 最后一天';
      } else {
        const remDays = Math.max(0, daysBetweenCivil(today, parseIsoDate(item.endDate)));
        countdownLabel = `进行中 · 还剩 ${remDays} 天`;
      }
    } else {
      countdownLabel = formatHolidayStartCountdown(startMs, nowMs);
    }

    const dateRangeLabel = !item.endDate
      ? `${formatSlashDate(item.startDate)} 起`
      : item.startDate === item.endDate
        ? formatSlashDate(item.startDate)
        : `${formatSlashDate(item.startDate)} – ${formatSlashDate(item.endDate)}`;

    return {
      id: item.id,
      name: item.name,
      source: item.source,
      startDate: item.startDate,
      endDate: item.endDate,
      startTime: item.startTime,
      inProgress,
      estimated: item.estimated,
      countdownLabel,
      dateRangeLabel,
      sortStartMs: startMs,
    };
  });

  enriched.sort((a, b) => {
    if (a.inProgress !== b.inProgress) return a.inProgress ? -1 : 1;
    if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
    if (a.sortStartMs !== b.sortStartMs) return a.sortStartMs - b.sortStartMs;
    return a.name.localeCompare(b.name, 'zh-CN');
  });

  return enriched
    .filter((item) => !hiddenSet || !hiddenSet.has(item.id))
    .map(({ sortStartMs: _ignored, ...rest }) => rest);
}
