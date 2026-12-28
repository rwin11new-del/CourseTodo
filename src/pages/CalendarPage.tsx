import { usePreference } from '../data/preferences';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, CalendarDays, FileText, RotateCcw } from '../components/icons';
import type {
  CalendarJumpTarget,
  CalendarViewMode,
  CourseItem,
  Exam,
  PeriodTime,
  SemesterOption,
  SessionOverride,
  TodoItem,
} from '../data/types';
import type { ParseTimetableResult } from '../data/pdfImport';
import { PdfImportButton } from '../components/import/PdfImportControl';
import {
  COURSE_TYPE_META,
  WEEKDAY_SHORT,
  addDays,
  formatPeriodRange,
  getMondayOfWeek,
  getWeekNumber,
  parseIsoDate,
  toIsoDate,
  toMinutes,
} from '../data/schedule';
import {
  formatOverrideActionLabel,
  getEffectiveCoursesForDate,
  getOverridesTouchingDates,
} from '../data/adjustments';
import {
  type AdjustDayItem,
  type AnniversaryItem,
  type HolidayOverride,
  getAdjustDaysForDate,
  getAnniversariesForDate,
  getExamsForDate,
  getLunarInfo,
  getSemesterStatusBadge,
} from '../data/calendarExtras';
import {
  formatExamTimeRange,
  getExamEffectiveDeadline,
  getExamTypes,
  isExamEnded,
  isValidExamTime,
  isValidIsoDate,
} from '../data/exams';
import {
  assignCollisionLanes,
  timeRangeToPeriodSpan,
  type TimedGridItem,
} from '../data/calendarLayout';
import { SegmentedDroplet } from '../components/motion/SegmentedDroplet';
import { PAGE_SWITCH_TRANSITION } from '../components/motion/springs';
import { TodoDetailModal } from '../components/modals/TodoDetailModal';
import { ExamDetailModal } from '../components/modals/ExamDetailModal';

function sortTodosForCalendar(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    if (!a.allDay && !b.allDay) {
      const timeCmp = (a.startTime ?? '').localeCompare(b.startTime ?? '');
      if (timeCmp !== 0) return timeCmp;
    }
    return a.title.localeCompare(b.title, 'zh-CN');
  });
}

function formatTodoTimeCompact(t: TodoItem): string {
  return t.allDay ? '全天' : `${t.startTime ?? ''}–${t.endTime ?? ''}`;
}

function getExamEndTimeOnStartDay(exam: Exam): string {
  if (exam.endTime && isValidExamTime(exam.endTime)) {
    return toMinutes(exam.endTime) > toMinutes(exam.startTime) ? exam.endTime : '23:59';
  }
  const dl = getExamEffectiveDeadline(exam);
  if (dl.date === exam.date && isValidExamTime(dl.time) && toMinutes(dl.time) > toMinutes(exam.startTime)) {
    return dl.time;
  }
  if (dl.date && dl.date > exam.date) return '23:59';
  // Fallback +2h clamped to 23:59
  const endMin = Math.min(23 * 60 + 59, toMinutes(exam.startTime) + 120);
  const hh = String(Math.floor(endMin / 60)).padStart(2, '0');
  const mm = String(endMin % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

type WeekTimedEvent =
  | (TimedGridItem & { kind: 'course'; course: CourseItem })
  | (TimedGridItem & { kind: 'todo'; todo: TodoItem })
  | (TimedGridItem & { kind: 'exam'; exam: Exam; ended: boolean });

type UnifiedDayEvent =
  | { kind: 'todo'; id: string; sortKey: number; isAllDay: boolean; todo: TodoItem; label: string }
  | { kind: 'course'; id: string; sortKey: number; isAllDay: false; course: CourseItem; label: string }
  | { kind: 'exam'; id: string; sortKey: number; isAllDay: false; exam: Exam; ended: boolean; label: string };

const KIND_ORDER: Record<UnifiedDayEvent['kind'], number> = {
  exam: 0,
  course: 1,
  todo: 2,
};

function buildUnifiedEventsForDate(
  iso: string,
  dayCourses: CourseItem[],
  dayTodos: TodoItem[],
  dayExams: Exam[],
  periods: PeriodTime[],
  nowMs: number
): UnifiedDayEvent[] {
  const events: UnifiedDayEvent[] = [];

  for (const t of dayTodos) {
    events.push({
      kind: 'todo',
      id: `todo-${t.id}`,
      sortKey: t.allDay ? -1 : toMinutes(t.startTime ?? '00:00'),
      isAllDay: t.allDay,
      todo: t,
      label: t.title,
    });
  }

  for (const c of dayCourses) {
    const rng = formatPeriodRange(c.startPeriod, c.endPeriod, periods);
    events.push({
      kind: 'course',
      id: `course-${c.id}`,
      sortKey: rng.start === '--:--' ? 0 : toMinutes(rng.start),
      isAllDay: false,
      course: c,
      label: c.name,
    });
  }

  for (const ex of dayExams) {
    events.push({
      kind: 'exam',
      id: `exam-${ex.id}`,
      sortKey: isValidExamTime(ex.startTime) ? toMinutes(ex.startTime) : 0,
      isAllDay: false,
      exam: ex,
      ended: isExamEnded(ex, nowMs),
      label: ex.name,
    });
  }

  events.sort((a, b) => {
    if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1;
    if (a.sortKey !== b.sortKey) return a.sortKey - b.sortKey;
    if (KIND_ORDER[a.kind] !== KIND_ORDER[b.kind]) {
      return KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
    }
    return a.label.localeCompare(b.label, 'zh-CN');
  });

  // Suppress unused param warning while keeping signature self-documenting
  void iso;
  return events;
}

interface CalendarPageProps {
  semester?: SemesterOption;
  allSemesters: SemesterOption[];
  courses: CourseItem[];
  exams: Exam[];
  overrides: SessionOverride[];
  adjustDays: AdjustDayItem[];
  holidayOverrides: Record<string, HolidayOverride>;
  anniversaries: AnniversaryItem[];
  dataSource: 'empty' | 'imported';
  jumpTarget?: CalendarJumpTarget | null;
  onJumpHandled?: () => void;
  onDeleteOverride: (overrideId: string) => void;
  todos: TodoItem[];
  periods: PeriodTime[];
  onOpenCourse: (course: CourseItem, el: HTMLElement) => void;
  onEditTodo: (todo: TodoItem, el: HTMLElement | null) => void;
  onDeleteTodo: (id: string) => void;
  onEditExam: (exam: Exam, el: HTMLElement | null) => void;
  onDeleteExamConfirmed: (exam: Exam) => void;
  onPdfParsed: (result: ParseTimetableResult, triggerEl: HTMLElement | null) => void;
  onNavigateSettings: () => void;
}

export const CalendarPage: React.FC<CalendarPageProps> = ({
  semester,
  allSemesters,
  courses,
  exams,
  overrides,
  adjustDays,
  holidayOverrides,
  anniversaries,
  dataSource,
  jumpTarget,
  onJumpHandled,
  onDeleteOverride,
  todos,
  periods,
  onOpenCourse,
  onEditTodo,
  onDeleteTodo,
  onEditExam,
  onDeleteExamConfirmed,
  onPdfParsed,
  onNavigateSettings,
}) => {
  const [mode, setMode] = usePreference<CalendarViewMode>(
    'course-todo.calendar-mode.v1', 'week',
    (raw) => raw === 'day' || raw === 'month' ? raw : 'week'
  );
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedTodoId, setSelectedTodoId] = useState<string | null>(null);
  const [todoDetailAnchorRect, setTodoDetailAnchorRect] = useState<DOMRect | null>(null);
  const [todoDetailSourceEl, setTodoDetailSourceEl] = useState<HTMLElement | null>(null);

  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [examDetailAnchorRect, setExamDetailAnchorRect] = useState<DOMRect | null>(null);
  const [examDetailSourceEl, setExamDetailSourceEl] = useState<HTMLElement | null>(null);

  const [highlightedTarget, setHighlightedTarget] = useState<{
    type: 'todo' | 'exam';
    id: string;
    date: string;
  } | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  // React to cross-page "前往日历修改" jump target
  useEffect(() => {
    if (!jumpTarget) return;
    if (isValidIsoDate(jumpTarget.date)) {
      setAnchorDate(parseIsoDate(jumpTarget.date));
    }
    setMode('day');
    setHighlightedTarget({
      type: jumpTarget.type,
      id: jumpTarget.id,
      date: jumpTarget.date,
    });
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedTarget(null);
    }, 6000);
    onJumpHandled?.();
  }, [jumpTarget, onJumpHandled]);

  // Smoothly scroll highlighted entry into view after render
  useEffect(() => {
    if (!highlightedTarget) return;
    const selector =
      highlightedTarget.type === 'todo'
        ? `[data-calendar-todo-id="${highlightedTarget.id}"]`
        : `[data-calendar-exam-id="${highlightedTarget.id}"]`;
    const timer = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(selector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [highlightedTarget, mode, anchorDate]);

  const clearHighlightIfMatches = (type: 'todo' | 'exam', id: string) => {
    if (highlightedTarget && highlightedTarget.type === type && highlightedTarget.id === id) {
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      setHighlightedTarget(null);
    }
  };

  const selectedTodo = selectedTodoId
    ? todos.find((t) => t.id === selectedTodoId) ?? null
    : null;
  const selectedExam = selectedExamId
    ? exams.find((e) => e.id === selectedExamId) ?? null
    : null;

  const handleOpenTodoDetail = (todo: TodoItem, el: HTMLElement) => {
    clearHighlightIfMatches('todo', todo.id);
    setTodoDetailAnchorRect(el.getBoundingClientRect());
    setTodoDetailSourceEl(el);
    setSelectedTodoId(todo.id);
  };

  const handleOpenExamDetail = (exam: Exam, el: HTMLElement) => {
    clearHighlightIfMatches('exam', exam.id);
    setExamDetailAnchorRect(el.getBoundingClientRect());
    setExamDetailSourceEl(el);
    setSelectedExamId(exam.id);
  };

  const todosByDate = useMemo(() => {
    const map = new Map<string, TodoItem[]>();
    for (const t of todos) {
      const list = map.get(t.date);
      if (list) list.push(t);
      else map.set(t.date, [t]);
    }
    for (const [iso, list] of map.entries()) {
      map.set(iso, sortTodosForCalendar(list));
    }
    return map;
  }, [todos]);

  const hasTimetable = dataSource === 'imported' && Boolean(semester);
  const allUnscheduled = useMemo(() => courses.filter((c) => c.isUnscheduled), [courses]);

  const weekStart = getMondayOfWeek(anchorDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekDateIsos = useMemo(() => weekDays.map((d) => toIsoDate(d)), [weekStart.getTime()]);
  const weekNumberRaw = semester ? getWeekNumber(weekStart, semester.firstWeekMonday) : 0;
  const weekInSemester = Boolean(semester && weekNumberRaw >= 1 && weekNumberRaw <= semester.totalWeeks);
  const weekStatusBadge = semester
    ? getSemesterStatusBadge(toIsoDate(weekStart), semester, allSemesters, exams, holidayOverrides)
    : null;

  const weekCoursesByDate = useMemo(() => {
    const map = new Map<string, CourseItem[]>();
    if (!semester) return map;
    for (const iso of weekDateIsos) {
      map.set(iso, getEffectiveCoursesForDate(iso, semester, courses, overrides, adjustDays));
    }
    return map;
  }, [weekDateIsos, semester, courses, overrides, adjustDays]);

  const weekHasAnyCourse = useMemo(() => {
    for (const list of weekCoursesByDate.values()) {
      if (list.length > 0) return true;
    }
    return false;
  }, [weekCoursesByDate]);

  // Only ALL-DAY todos go into the top all-day strip
  const weekAllDayTodosByDate = useMemo(() => {
    const map = new Map<string, TodoItem[]>();
    for (const iso of weekDateIsos) {
      const list = (todosByDate.get(iso) ?? []).filter((t) => t.allDay);
      map.set(iso, list);
    }
    return map;
  }, [weekDateIsos, todosByDate]);

  const weekHasAnyAllDayTodo = useMemo(
    () => weekDateIsos.some((iso) => (weekAllDayTodosByDate.get(iso)?.length ?? 0) > 0),
    [weekDateIsos, weekAllDayTodosByDate]
  );

  // Unified timed events per week day column with collision lane assignment
  const weekPositionedByDate = useMemo(() => {
    const map = new Map<string, ReturnType<typeof assignCollisionLanes<WeekTimedEvent>>>();
    for (const iso of weekDateIsos) {
      const colItems: WeekTimedEvent[] = [];

      const colCourses = weekCoursesByDate.get(iso) ?? [];
      for (const c of colCourses) {
        colItems.push({
          kind: 'course',
          id: `course-${c.id}`,
          start: c.startPeriod - 1,
          end: Math.max(c.startPeriod, c.endPeriod),
          kindOrder: 1,
          course: c,
        });
      }

      const colTimedTodos = (todosByDate.get(iso) ?? []).filter(
        (t) => !t.allDay && t.startTime && t.endTime
      );
      for (const t of colTimedTodos) {
        const span = timeRangeToPeriodSpan(t.startTime!, t.endTime!, periods);
        colItems.push({
          kind: 'todo',
          id: `todo-${t.id}`,
          start: span.start,
          end: span.end,
          kindOrder: 2,
          todo: t,
        });
      }

      const colExams = getExamsForDate(iso, exams);
      for (const ex of colExams) {
        const endOnDay = getExamEndTimeOnStartDay(ex);
        const span = timeRangeToPeriodSpan(ex.startTime, endOnDay, periods);
        colItems.push({
          kind: 'exam',
          id: `exam-${ex.id}`,
          start: span.start,
          end: span.end,
          kindOrder: 0,
          exam: ex,
          ended: isExamEnded(ex, nowMs),
        });
      }

      map.set(iso, assignCollisionLanes(colItems));
    }
    return map;
  }, [weekDateIsos, weekCoursesByDate, todosByDate, exams, periods, nowMs]);

  const dayWeekRaw = semester ? getWeekNumber(anchorDate, semester.firstWeekMonday) : 0;
  const dayInSemester = Boolean(semester && dayWeekRaw >= 1 && dayWeekRaw <= semester.totalWeeks);
  const dayIso = toIsoDate(anchorDate);
  const dayStatusBadge = semester
    ? getSemesterStatusBadge(dayIso, semester, allSemesters, exams, holidayOverrides)
    : null;
  const dayLunar = getLunarInfo(dayIso);
  const dayExams = getExamsForDate(dayIso, exams);
  const dayAdjusts = getAdjustDaysForDate(dayIso, adjustDays);
  const dayAnniversaries = getAnniversariesForDate(dayIso, anniversaries);

  const activeWeekRaw = mode === 'week' ? weekNumberRaw : dayWeekRaw;
  const activeWeekInSemester = mode === 'week' ? weekInSemester : dayInSemester;

  const unscheduled = useMemo(() => {
    if (!activeWeekInSemester) return [];
    return allUnscheduled.filter(
      (c) => c.weeks.length === 0 || c.weeks.includes(activeWeekRaw)
    );
  }, [allUnscheduled, activeWeekInSemester, activeWeekRaw]);

  const dayCourses = useMemo(
    () =>
      semester
        ? getEffectiveCoursesForDate(dayIso, semester, courses, overrides, adjustDays)
        : [],
    [dayIso, semester, courses, overrides, adjustDays]
  );

  const dayTodos = todosByDate.get(dayIso) ?? [];
  const dayUnifiedEvents = useMemo(
    () => buildUnifiedEventsForDate(dayIso, dayCourses, dayTodos, dayExams, periods, nowMs),
    [dayIso, dayCourses, dayTodos, dayExams, periods, nowMs]
  );

  const todayIso = toIsoDate(new Date());

  const monthCells = useMemo(() => {
    const first = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const start = getMondayOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [anchorDate]);

  const visibleOverrides = useMemo(() => {
    const dates =
      mode === 'day'
        ? [dayIso]
        : mode === 'week'
          ? weekDateIsos
          : monthCells.map((d) => toIsoDate(d));
    return getOverridesTouchingDates(dates, courses, overrides);
  }, [mode, dayIso, weekDateIsos, monthCells, courses, overrides]);

  const shiftAnchor = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      if (mode === 'day') return addDays(prev, dir);
      if (mode === 'week') return addDays(prev, dir * 7);
      return new Date(prev.getFullYear(), prev.getMonth() + dir, 1);
    });
  };

  const headerText =
    mode === 'month'
      ? `${anchorDate.getFullYear()} 年 ${anchorDate.getMonth() + 1} 月`
      : mode === 'week'
        ? weekInSemester
          ? `第 ${weekNumberRaw} 周`
          : '未开学'
        : `${anchorDate.getMonth() + 1} 月 ${anchorDate.getDate()} 日`;

  // Empty-timetable state: keep red pill & import guidance, yet still render todos/exams & support jump highlights!
  if (!hasTimetable || !semester) {
    const sortedTodos = [...todos].sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.allDay ? -1 : 1) ||
        (a.startTime ?? '').localeCompare(b.startTime ?? '')
    );
    const sortedExams = [...exams].sort(
      (a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
    );
    const focusDateIso = highlightedTarget?.date ?? dayIso;
    const hasExtras = sortedTodos.length > 0 || sortedExams.length > 0;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="prism-glass-panel calendar-toolbar-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="calendar-header-title">课表日历</span>
              <span className="tag-pill tag-pill-unimported">未导入课表</span>
            </div>
            <PdfImportButton onParsed={onPdfParsed} compact />
          </div>
        </div>

        <section className="prism-glass-panel empty-import-card" aria-label="未导入课表空状态">
          <div className="empty-import-icon" aria-hidden="true">
            <FileText size={26} />
          </div>
          <span className="tag-pill tag-pill-unimported">未导入课表</span>
          <h2 className="empty-import-title">尚未导入课表</h2>
          <p className="empty-import-desc">
            导入教务系统 PDF 后，即可在周、月、日视图中查看全部课程、节假日、农历与调休安排。
            {hasExtras ? ' 当前已录入的待办与考试仍可在下方查看与修改。' : ''}
          </p>
          <div className="empty-import-actions">
            <PdfImportButton onParsed={onPdfParsed} />
            <button type="button" className="btn-glass pressable" onClick={onNavigateSettings}>
              前往设置
            </button>
          </div>
        </section>

        {sortedExams.length > 0 ? (
          <section className="prism-glass-panel" aria-label="未导入课表时的考试安排">
            <div className="section-head">
              <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <span className="cal-legend-swatch is-amber" aria-hidden="true" />
                考试安排
              </span>
              <span className="section-meta tabular-nums">{sortedExams.length} 场</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sortedExams.map((ex) => {
                const ended = isExamEnded(ex, nowMs);
                const isHighlighted =
                  highlightedTarget?.type === 'exam' && highlightedTarget.id === ex.id;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    data-calendar-exam-id={ex.id}
                    className={`prism-glass-panel-inner cal-exam-day-card ${ended ? 'is-past' : ''} ${isHighlighted ? 'cal-jump-highlight' : ''}`}
                    onClick={(e) => handleOpenExamDetail(ex, e.currentTarget)}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="cal-todo-card-title" style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <span>{ex.name}</span>
                        {ended ? (
                          <span className="tag-pill exam-ended-pill" style={{ height: 20, padding: '0 7px', fontSize: 11 }}>
                            已结束
                          </span>
                        ) : null}
                        {getExamTypes(ex).map((tag) => (
                          <span
                            key={tag}
                            className={`tag-pill ${ended ? 'exam-ended-pill' : 'cal-tag-amber'}`}
                            style={{ height: 20, padding: '0 7px', fontSize: 11 }}
                          >
                            {tag}
                          </span>
                        ))}
                        {ex.date === focusDateIso && highlightedTarget ? (
                          <span className="tag-pill" style={{ height: 20, padding: '0 7px', fontSize: 11, background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}>
                            当前定位日期
                          </span>
                        ) : null}
                      </div>
                      <div style={{ fontSize: 12.5, opacity: 0.86, marginTop: 2 }} className="tabular-nums">
                        {ex.date} · {[ex.campus, ex.location].filter(Boolean).join(' · ') || '地点待定'}
                        {ex.seatNumber ? ` · 座号 ${ex.seatNumber}` : ''}
                      </div>
                    </div>
                    <span className="tag-pill cal-tag-amber tabular-nums" style={{ fontSize: 12, flexShrink: 0 }}>
                      {formatExamTimeRange(ex)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {sortedTodos.length > 0 ? (
          <section className="prism-glass-panel" aria-label="未导入课表时的待办清单">
            <div className="section-head">
              <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <span className="cal-todo-dot" aria-hidden="true" />
                待办事项
              </span>
              <span className="section-meta tabular-nums">{sortedTodos.length} 条</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sortedTodos.map((t) => {
                const isHighlighted =
                  highlightedTarget?.type === 'todo' && highlightedTarget.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-calendar-todo-id={t.id}
                    className={`prism-glass-panel-inner cal-todo-card ${t.allDay ? 'is-allday' : 'is-timed'} ${t.done ? 'is-done' : ''} ${isHighlighted ? 'cal-jump-highlight' : ''}`}
                    onClick={(e) => handleOpenTodoDetail(t, e.currentTarget)}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="cal-todo-card-title">{t.title}</div>
                      <div style={{ fontSize: 12.5, opacity: 0.86, marginTop: 2 }} className="tabular-nums">
                        {t.date} · {t.group}{t.done ? ' · 已完成' : ''}
                      </div>
                    </div>
                    <span
                      className={`tag-pill tabular-nums ${t.allDay ? 'cal-todo-pill-allday' : 'cal-todo-pill'}`}
                      style={{ fontSize: 12, flexShrink: 0 }}
                    >
                      {formatTodoTimeCompact(t)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        <TodoDetailModal
          todo={selectedTodo}
          anchorRect={todoDetailAnchorRect}
          sourceEl={todoDetailSourceEl}
          onClose={() => setSelectedTodoId(null)}
          onEdit={(todo, origin) => {
            setSelectedTodoId(null);
            onEditTodo(todo, origin);
          }}
          onDelete={(id) => {
            setSelectedTodoId(null);
            onDeleteTodo(id);
          }}
        />

        <ExamDetailModal
          exam={selectedExam}
          anchorRect={examDetailAnchorRect}
          sourceEl={examDetailSourceEl}
          readOnly={false}
          onClose={() => setSelectedExamId(null)}
          onEdit={(exam, origin) => {
            setSelectedExamId(null);
            onEditExam(exam, origin);
          }}
          onDelete={(exam) => {
            setSelectedExamId(null);
            onDeleteExamConfirmed(exam);
          }}
        />
      </div>
    );
  }

  const subHeaderText =
    mode === 'week' && !weekInSemester
      ? `${weekStatusBadge?.label ?? '未开学'} · 首周周一 ${semester.firstWeekMonday}`
      : mode === 'day'
        ? `${dayInSemester ? `第 ${dayWeekRaw} 周` : '未开学'} · 农历${dayLunar.fullLabel}`
        : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Calendar toolbar */}
      <div className="prism-glass-panel calendar-toolbar-panel">
        <div className="calendar-toolbar-row">
          <div className="calendar-toolbar-nav">
            <button
              type="button"
              className="btn-icon"
              style={{ width: 34, height: 34 }}
              onClick={() => shiftAnchor(-1)}
              aria-label="上一周期"
            >
              <ChevronLeft size={17} />
            </button>
            <div className="calendar-header-label">
              <span className="tabular-nums calendar-header-title">{headerText}</span>
              {subHeaderText ? (
                <span className="tabular-nums calendar-header-sub">{subHeaderText}</span>
              ) : null}
            </div>
            <button
              type="button"
              className="btn-icon"
              style={{ width: 34, height: 34 }}
              onClick={() => shiftAnchor(1)}
              aria-label="下一周期"
            >
              <ChevronRight size={17} />
            </button>
            <button
              type="button"
              className="btn-glass"
              style={{ height: 34, padding: '0 12px' }}
              onClick={() => setAnchorDate(new Date())}
            >
              今天
            </button>
          </div>

          <div className="calendar-toolbar-actions">
            <SegmentedDroplet<CalendarViewMode>
              ariaLabel="切换日历视图"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'month', label: '月' },
                { value: 'week', label: '周' },
                { value: 'day', label: '日' },
              ]}
            />
          </div>
        </div>

        <div className="cal-legend-row" aria-label="日历颜色图例">
          <span className="cal-legend-item">
            <span className="cal-legend-swatch is-course" aria-hidden="true" />
            <span>课程</span>
          </span>
          <span className="cal-legend-item">
            <span className="cal-legend-swatch is-holiday" aria-hidden="true" />
            <span>假期 / 节假日</span>
          </span>
          <span className="cal-legend-item">
            <span className="cal-legend-swatch is-amber" aria-hidden="true" />
            <span>考试 / 加课 / 调休</span>
          </span>
          <span className="cal-legend-item">
            <span className="cal-legend-swatch is-todo" aria-hidden="true" />
            <span>待办</span>
          </span>
          <span className="cal-legend-item">
            <span className="cal-legend-swatch is-anniv" aria-hidden="true" />
            <span>纪念日</span>
          </span>
        </div>
      </div>

      {/* Main calendar canvas */}
      <AnimatePresence mode="wait">
        {mode === 'week' ? (
          <motion.section
            key="week"
            className="prism-glass-panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={PAGE_SWITCH_TRANSITION}
            style={{ overflowX: 'auto', padding: 12 }}
          >
            {!weekInSemester && !weekHasAnyCourse ? (
              <div className="calendar-week-notice cal-tag-holiday" role="status">
                <CalendarDays size={15} aria-hidden="true" />
                <span>
                  {`所选周为${weekStatusBadge?.label ?? '未开学'}（首周周一：${semester.firstWeekMonday}，共 ${semester.totalWeeks} 周），请切换至学期周次或点击「今天」。`}
                </span>
              </div>
            ) : !weekHasAnyCourse ? (
              <div className="calendar-week-notice" role="status">
                <CalendarDays size={15} aria-hidden="true" />
                <span>第 {weekNumberRaw} 周暂无固定时段课程。</span>
              </div>
            ) : null}

            <div className="calendar-week-canvas" style={{ minWidth: 780 }}>
              {/* Day headers */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(48px, 62px) repeat(7, minmax(0, 1fr))',
                  gap: 6,
                  marginBottom: 8,
                }}
              >
                <div />
                {weekDays.map((d, idx) => {
                  const iso = toIsoDate(d);
                  const isToday = iso === todayIso;
                  const colLunar = getLunarInfo(iso);
                  const colStatus = getSemesterStatusBadge(iso, semester, allSemesters, exams, holidayOverrides);
                  const colAdjusts = getAdjustDaysForDate(iso, adjustDays);
                  const colExams = getExamsForDate(iso, exams);
                  const colAnnivs = getAnniversariesForDate(iso, anniversaries);
                  const colTodos = todosByDate.get(iso) ?? [];
                  const hasRest = colAdjusts.some((a) => a.kind === 'rest');
                  const hasMakeup = colAdjusts.some((a) => a.kind === 'makeup');
                  const isHol = Boolean(colLunar.holiday) || colStatus.kind === 'vacation';
                  const isAmb = colExams.length > 0 || hasMakeup || hasRest;
                  const dateColorClass = isAmb
                    ? 'cal-date-amber'
                    : isHol
                      ? 'cal-date-holiday'
                      : isToday
                        ? 'cal-date-normal'
                        : '';
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => {
                        setAnchorDate(d);
                        setMode('day');
                      }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 2,
                        padding: '6px 4px',
                        borderRadius: 'var(--r-control)',
                        background: isToday ? 'var(--accent-soft)' : 'transparent',
                        color: isToday ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                      }}
                    >
                      <span style={{ fontSize: 11.5, fontWeight: 600 }}>周{WEEKDAY_SHORT[idx]}</span>
                      <span className={`tabular-nums ${dateColorClass}`} style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.1 }}>
                        {d.getDate()}
                      </span>
                      <span className={`cal-lunar-text ${isHol ? 'cal-date-holiday' : ''}`}>
                        {colLunar.holiday ?? colLunar.shortLabel}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', justifyContent: 'center' }}>
                        {colExams.length > 0 ? (
                          <span className="cal-holiday-label cal-tag-amber tabular-nums">
                            考 {colExams.length}
                          </span>
                        ) : null}
                        {hasMakeup ? (
                          <span className="cal-holiday-label cal-tag-amber">加课</span>
                        ) : hasRest ? (
                          <span className="cal-holiday-label cal-tag-amber">调休</span>
                        ) : null}
                        {colAnnivs.length > 0 ? (
                          <span className="cal-holiday-label cal-tag-anniv">{colAnnivs[0].name}</span>
                        ) : null}
                        {colTodos.length > 0 ? (
                          <span className="cal-holiday-label cal-todo-badge tabular-nums">
                            待 {colTodos.length}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* All-day strip: ONLY all-day todos (never timed todos or exams!) */}
              {weekHasAnyAllDayTodo ? (
                <div className="cal-todo-track-row" aria-label="本周全天待办">
                  <div className="cal-todo-track-label">全天</div>
                  {weekDays.map((d) => {
                    const iso = toIsoDate(d);
                    const colAllDayTodos = weekAllDayTodosByDate.get(iso) ?? [];
                    return (
                      <div
                        key={`allday-${iso}`}
                        className={`cal-todo-track-cell ${colAllDayTodos.length > 0 ? 'has-todos' : ''}`}
                      >
                        {colAllDayTodos.map((t) => {
                          const isHighlighted =
                            highlightedTarget?.type === 'todo' && highlightedTarget.id === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              className={`cal-todo-chip is-allday ${t.done ? 'is-done' : ''} ${isHighlighted ? 'cal-jump-highlight' : ''}`}
                              data-calendar-todo-id={t.id}
                              aria-label={`查看全天待办详情：${t.title}${t.done ? '，已完成' : ''}`}
                              title={`${t.title}（全天）${t.done ? ' · 已完成' : ''}`}
                              onClick={(e) => handleOpenTodoDetail(t, e.currentTarget)}
                            >
                              <span className="cal-todo-chip-title">{t.title}</span>
                              <span className="cal-todo-chip-time">全天</span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* Unified Period grid: courses + timed todos + exams with collision lanes */}
              <div
                style={{
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: 'minmax(48px, 62px) repeat(7, minmax(0, 1fr))',
                  gap: 6,
                }}
              >
                {/* Left period labels */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                  {periods.map((p) => (
                    <div
                      key={p.period}
                      className="tabular-nums"
                      style={{
                        height: 'var(--cal-row-h)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'flex-end',
                        paddingRight: 8,
                        color: 'var(--ink-muted)',
                        fontSize: 11.5,
                        borderTop: '1px solid var(--divider)',
                      }}
                    >
                      <span style={{ fontWeight: 600, color: 'var(--ink-secondary)' }}>{p.period}</span>
                      <span>{p.start}</span>
                    </div>
                  ))}
                </div>

                {/* 7 day columns */}
                {weekDays.map((d) => {
                  const iso = toIsoDate(d);
                  const positioned = weekPositionedByDate.get(iso) ?? [];
                  return (
                    <div
                      key={iso}
                      data-calendar-week-col={iso}
                      style={{
                        position: 'relative',
                        height: `calc(var(--cal-row-h) * ${periods.length})`,
                        borderRadius: 'var(--r-panel-inner)',
                        background: 'var(--glass-subtle-bg)',
                      }}
                    >
                      {periods.map((p) => (
                        <div
                          key={p.period}
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            top: `calc((${p.period - 1}) * var(--cal-row-h))`,
                            height: 'var(--cal-row-h)',
                            borderTop: '1px solid var(--divider)',
                          }}
                        />
                      ))}
                      {positioned.map(({ item, lane, laneCount }) => {
                        const top = `calc((${item.start.toFixed(4)}) * var(--cal-row-h) + 2px)`;
                        const height = `calc((${(item.end - item.start).toFixed(4)}) * var(--cal-row-h) - 4px)`;
                        const left =
                          laneCount === 1
                            ? '3px'
                            : `calc(${(lane / laneCount) * 100}% + 2px)`;
                        const width =
                          laneCount === 1
                            ? 'calc(100% - 6px)'
                            : `calc(${100 / laneCount}% - 4px)`;
                        const span = item.end - item.start;

                        if (item.kind === 'course') {
                          const c = item.course;
                          const meta = COURSE_TYPE_META[c.type];
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-week-event-kind="course"
                              className={`calendar-week-block ${c.overrideAction ? 'cal-tag-amber' : meta.className}`}
                              aria-label={`${c.name}，${c.location}，${c.teacher}，第 ${c.startPeriod}-${c.endPeriod} 节`}
                              onClick={(e) => onOpenCourse(c, e.currentTarget)}
                              style={{ position: 'absolute', left, width, top, height }}
                            >
                              <span className="calendar-week-block-title">
                                {c.overrideAction ? `[${c.overrideAction === 'moved' ? '调' : '补'}] ` : ''}
                                {c.name}
                              </span>
                              <span className="calendar-week-block-meta">{c.location}</span>
                              {span >= 1.6 ? (
                                <span className="calendar-week-block-meta">{c.teacher}</span>
                              ) : null}
                            </button>
                          );
                        }

                        if (item.kind === 'exam') {
                          const ex = item.exam;
                          const isHighlighted =
                            highlightedTarget?.type === 'exam' && highlightedTarget.id === ex.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-week-event-kind="exam"
                              data-calendar-exam-id={ex.id}
                              className={`calendar-week-block cal-week-exam-block ${item.ended ? 'is-past' : ''} ${isHighlighted ? 'cal-jump-highlight' : ''}`}
                              aria-label={`查看考试详情：${ex.name}，${formatExamTimeRange(ex)}`}
                              title={`考试：${ex.name}（${formatExamTimeRange(ex)}）${ex.location ? ` · ${ex.location}` : ''}`}
                              onClick={(e) => handleOpenExamDetail(ex, e.currentTarget)}
                              style={{ position: 'absolute', left, width, top, height }}
                            >
                              <span className="calendar-week-block-title">
                                考·{ex.name}
                              </span>
                              <span className="calendar-week-block-meta tabular-nums">
                                {formatExamTimeRange(ex)}
                              </span>
                              {span >= 1.5 && ex.location ? (
                                <span className="calendar-week-block-meta">{ex.location}</span>
                              ) : null}
                            </button>
                          );
                        }

                        const t = item.todo;
                        const isHighlighted =
                          highlightedTarget?.type === 'todo' && highlightedTarget.id === t.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-week-event-kind="todo"
                            data-calendar-todo-id={t.id}
                            className={`calendar-week-block cal-week-todo-block ${t.done ? 'is-done' : ''} ${isHighlighted ? 'cal-jump-highlight' : ''}`}
                            aria-label={`查看待办详情：${t.title}，${formatTodoTimeCompact(t)}${t.done ? '，已完成' : ''}`}
                            title={`待办：${t.title}（${formatTodoTimeCompact(t)}）${t.done ? ' · 已完成' : ''}`}
                            onClick={(e) => handleOpenTodoDetail(t, e.currentTarget)}
                            style={{ position: 'absolute', left, width, top, height }}
                          >
                            <span className="calendar-week-block-title">{t.title}</span>
                            <span className="calendar-week-block-meta tabular-nums">
                              {formatTodoTimeCompact(t)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.section>
        ) : mode === 'month' ? (
          <motion.section
            key="month"
            className="prism-glass-panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={PAGE_SWITCH_TRANSITION}
            style={{ padding: 12 }}
          >
            <div className="calendar-month-grid" style={{ marginBottom: 6 }}>
              {WEEKDAY_SHORT.map((w) => (
                <div
                  key={w}
                  style={{
                    textAlign: 'center',
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: 'var(--ink-muted)',
                    padding: '4px 0',
                  }}
                >
                  周{w}
                </div>
              ))}
            </div>
            <div className="calendar-month-grid">
              {monthCells.map((d) => {
                const iso = toIsoDate(d);
                const inMonth = d.getMonth() === anchorDate.getMonth();
                const isToday = iso === todayIso;
                const cellCourses = getEffectiveCoursesForDate(iso, semester, courses, overrides, adjustDays);
                const cellLunar = getLunarInfo(iso);
                const cellStatus = getSemesterStatusBadge(iso, semester, allSemesters, exams, holidayOverrides);
                const cellAdjusts = getAdjustDaysForDate(iso, adjustDays);
                const cellExams = getExamsForDate(iso, exams);
                const cellAnnivs = getAnniversariesForDate(iso, anniversaries);
                const cellTodos = todosByDate.get(iso) ?? [];
                const hasRest = cellAdjusts.some((a) => a.kind === 'rest');
                const hasMakeup = cellAdjusts.some((a) => a.kind === 'makeup');
                const isHol = Boolean(cellLunar.holiday) || cellStatus.kind === 'vacation';
                const isAmb =
                  cellExams.length > 0 ||
                  hasMakeup ||
                  hasRest ||
                  cellCourses.some((c) => c.overrideAction === 'makeup');
                const dayNumClass = isAmb
                  ? 'cal-date-amber'
                  : isHol
                    ? 'cal-date-holiday'
                    : cellCourses.length > 0
                      ? 'cal-date-normal'
                      : '';

                const unifiedEvents = buildUnifiedEventsForDate(
                  iso,
                  cellCourses,
                  cellTodos,
                  cellExams,
                  periods,
                  nowMs
                );
                const MAX_VISIBLE = 4;
                const visibleEvents = unifiedEvents.slice(0, MAX_VISIBLE);
                const overflowCount = Math.max(0, unifiedEvents.length - MAX_VISIBLE);

                return (
                  <div
                    key={iso}
                    role="button"
                    tabIndex={0}
                    className="calendar-month-cell"
                    aria-label={`${iso}，农历${cellLunar.fullLabel}，${cellCourses.length} 门课${cellTodos.length > 0 ? `，${cellTodos.length} 条待办` : ''}${cellLunar.holiday ? `，${cellLunar.holiday}` : ''}${cellExams.length > 0 ? `，${cellExams.length} 场考试` : ''}`}
                    title={[
                      `${iso} · 农历${cellLunar.fullLabel}`,
                      cellLunar.holiday,
                      ...cellAdjusts.map((a) => `${a.kind === 'rest' ? '调休' : '加课'}：${a.name}`),
                      ...cellExams.map((e) => `考试：${e.name}`),
                      ...cellAnnivs.map((a) => `纪念日：${a.name}`),
                      cellTodos.length > 0 ? `待办：${cellTodos.length} 条` : '',
                    ].filter(Boolean).join(' · ')}
                    onClick={() => {
                      setAnchorDate(d);
                      setMode('day');
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setAnchorDate(d);
                        setMode('day');
                      }
                    }}
                    style={{
                      background: isToday ? 'var(--accent-soft)' : 'var(--glass-subtle-bg)',
                      border: `1px solid ${isToday ? 'var(--accent)' : cellTodos.length > 0 ? 'var(--todo-done-border)' : 'var(--divider)'}`,
                      opacity: inMonth ? 1 : 0.42,
                    }}
                  >
                    <div className="calendar-month-cell-head" style={{ alignItems: 'center', gap: 4, width: '100%' }}>
                      <span
                        className={`tabular-nums ${dayNumClass}`}
                        style={{
                          fontSize: 13,
                          fontWeight: isToday || isAmb || isHol ? 700 : 600,
                        }}
                      >
                        {d.getDate()}
                      </span>
                      <span className={`cal-lunar-text ${cellLunar.holiday ? 'cal-date-holiday' : ''}`}>
                        {cellLunar.holiday ?? cellLunar.shortLabel}
                      </span>
                      {cellTodos.length > 0 ? (
                        <span
                          className="cal-todo-dot"
                          aria-hidden="true"
                          style={{ marginLeft: 'auto' }}
                        />
                      ) : null}
                    </div>
                    {hasRest ? (
                      <span className="cal-holiday-label cal-tag-amber">调休</span>
                    ) : null}
                    {hasMakeup ? (
                      <span className="cal-holiday-label cal-tag-amber">加课</span>
                    ) : null}
                    {cellAnnivs.slice(0, 1).map((ann) => (
                      <span key={ann.id} className="cal-holiday-label cal-tag-anniv">
                        {ann.name}
                      </span>
                    ))}

                    {visibleEvents.map((ev) => {
                      if (ev.kind === 'exam') {
                        const ex = ev.exam;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            className={`calendar-month-tag cal-month-exam-chip ${ev.ended ? 'is-past' : ''}`}
                            data-calendar-exam-id={ex.id}
                            aria-label={`查看考试详情：${ex.name}，${formatExamTimeRange(ex)}`}
                            title={`考试：${ex.name}（${formatExamTimeRange(ex)}）`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenExamDetail(ex, e.currentTarget);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
                            }}
                          >
                            <span className="cal-todo-chip-title">考·{ex.name}</span>
                            <span className="cal-todo-chip-time tabular-nums">{ex.startTime}</span>
                          </button>
                        );
                      }
                      if (ev.kind === 'todo') {
                        const t = ev.todo;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            className={`calendar-month-tag cal-todo-chip ${t.allDay ? 'is-allday' : 'is-timed'} ${t.done ? 'is-done' : ''}`}
                            data-calendar-todo-id={t.id}
                            aria-label={`查看待办详情：${t.title}，${formatTodoTimeCompact(t)}${t.done ? '，已完成' : ''}`}
                            title={`${t.title}（${formatTodoTimeCompact(t)}）${t.done ? ' · 已完成' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenTodoDetail(t, e.currentTarget);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
                            }}
                          >
                            <span className="cal-todo-chip-title">{t.title}</span>
                            <span className="cal-todo-chip-time tabular-nums">
                              {t.allDay ? '全天' : t.startTime}
                            </span>
                          </button>
                        );
                      }
                      const c = ev.course;
                      return (
                        <span
                          key={ev.id}
                          className={`calendar-month-tag ${c.overrideAction ? 'cal-tag-amber' : COURSE_TYPE_META[c.type].className}`}
                          style={{
                            width: '100%',
                            padding: '2px 5px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {c.overrideAction === 'makeup' ? '补·' : ''}
                          {c.name}
                        </span>
                      );
                    })}

                    {overflowCount > 0 ? (
                      <span className="tabular-nums" style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                        +{overflowCount} 项
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </motion.section>
        ) : (
          <motion.section
            key="day"
            className="prism-glass-panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={PAGE_SWITCH_TRANSITION}
          >
            <div className="section-head">
              <span className="section-title">当日日程</span>
              <span className="section-meta tabular-nums" data-testid="calendar-day-stats">
                {`${dayStatusBadge?.label ?? '未开学'} · 农历${dayLunar.fullLabel} · `}
                课程 {dayCourses.length} · 待办 {dayTodos.length} · 考试 {dayExams.length}
              </span>
            </div>
            {(dayLunar.holiday || dayAdjusts.length > 0 || dayAnniversaries.length > 0) ? (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 8px 10px' }}>
                {dayLunar.holiday ? (
                  <span className="tag-pill cal-tag-holiday">{dayLunar.holiday}</span>
                ) : null}
                {dayAdjusts.map((adj) => (
                  <span key={adj.id} className="tag-pill cal-tag-amber">
                    {adj.kind === 'rest' ? (adj.name && adj.name !== '调休' ? adj.name : '调休') : '加课'}
                  </span>
                ))}
                {dayAnniversaries.map((ann) => (
                  <span key={ann.id} className="tag-pill cal-tag-anniv">
                    纪念日 · {ann.name}
                  </span>
                ))}
              </div>
            ) : null}

            {/* Unified chronological timeline */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {dayUnifiedEvents.map((ev) => {
                if (ev.kind === 'course') {
                  const c = ev.course;
                  const rng = formatPeriodRange(c.startPeriod, c.endPeriod, periods);
                  const meta = COURSE_TYPE_META[c.type];
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      data-day-event-kind="course"
                      className={`prism-glass-panel-inner ${meta.className}`}
                      onClick={(e) => onOpenCourse(c, e.currentTarget)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '14px 16px',
                        border: '1px solid',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span>{c.name}</span>
                          {c.overrideAction ? (
                            <span
                              className="tag-pill"
                              style={{
                                background: 'var(--amber-soft)',
                                color: 'var(--amber-ink)',
                                fontSize: 11,
                                height: 20,
                                padding: '0 6px',
                              }}
                            >
                              {c.overrideAction === 'moved' ? '已调课' : '补课'}
                            </span>
                          ) : null}
                        </div>
                        <div style={{ fontSize: 13, opacity: 0.88, marginTop: 2 }}>
                          {c.location} · {c.teacher} · {meta.label}
                        </div>
                      </div>
                      <div className="tabular-nums" style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>
                          {rng.start}–{rng.end}
                        </div>
                        <div style={{ fontSize: 12, opacity: 0.82 }}>{rng.label}</div>
                      </div>
                    </button>
                  );
                }

                if (ev.kind === 'exam') {
                  const ex = ev.exam;
                  const isHighlighted =
                    highlightedTarget?.type === 'exam' && highlightedTarget.id === ex.id;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      data-day-event-kind="exam"
                      data-calendar-exam-id={ex.id}
                      className={`prism-glass-panel-inner cal-exam-day-card ${ev.ended ? 'is-past' : ''} ${isHighlighted ? 'cal-jump-highlight' : ''}`}
                      aria-label={`查看考试详情：${ex.name}，${formatExamTimeRange(ex)}`}
                      onClick={(e) => handleOpenExamDetail(ex, e.currentTarget)}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="cal-todo-card-title" style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <span>{ex.name}</span>
                          {ev.ended ? (
                            <span
                              className="tag-pill exam-ended-pill"
                              style={{ height: 20, padding: '0 8px', fontSize: 11.5 }}
                            >
                              已结束
                            </span>
                          ) : null}
                          {getExamTypes(ex).map((tag, idx) => (
                            <span
                              key={tag}
                              className={`tag-pill ${ev.ended ? 'exam-ended-pill' : 'cal-tag-amber'}`}
                              style={{ height: 20, padding: '0 8px', fontSize: 11.5 }}
                            >
                              {!ev.ended && idx === 0 ? `考试 · ${tag}` : tag}
                            </span>
                          ))}
                          {ex.seatNumber ? (
                            <span
                              className="tag-pill tabular-nums"
                              style={{ height: 20, padding: '0 7px', fontSize: 11, background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                            >
                              座号 {ex.seatNumber}
                            </span>
                          ) : null}
                        </div>
                        <div style={{ fontSize: 13, opacity: 0.88, marginTop: 3 }}>
                          {[ex.campus, ex.location].filter(Boolean).join(' · ') || '地点待定'}
                          {ex.examMode ? ` · ${ex.examMode}` : ''}
                          {ex.note ? ` · ${ex.note}` : ''}
                        </div>
                      </div>
                      <div className="tabular-nums" style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>{formatExamTimeRange(ex)}</div>
                        <div style={{ fontSize: 11.5, opacity: 0.82 }}>考试</div>
                      </div>
                    </button>
                  );
                }

                const t = ev.todo;
                const isHighlighted =
                  highlightedTarget?.type === 'todo' && highlightedTarget.id === t.id;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    data-day-event-kind="todo"
                    data-calendar-todo-id={t.id}
                    className={`prism-glass-panel-inner cal-todo-card ${t.allDay ? 'is-allday' : 'is-timed'} ${t.done ? 'is-done' : ''} ${isHighlighted ? 'cal-jump-highlight' : ''}`}
                    aria-label={`查看待办详情：${t.title}，${formatTodoTimeCompact(t)}${t.done ? '，已完成' : ''}`}
                    onClick={(e) => handleOpenTodoDetail(t, e.currentTarget)}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="cal-todo-card-title">{t.title}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5, opacity: 0.88, marginTop: 3 }}>
                        <span>分组：{t.group}</span>
                        {t.done ? (
                          <span>· 已完成{t.doneAt ? `（${t.doneAt}）` : ''}</span>
                        ) : (
                          <span>· 待完成</span>
                        )}
                        {t.note ? (
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 280 }}>
                            · {t.note}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <span
                      className={`tag-pill tabular-nums ${t.allDay ? 'cal-todo-pill-allday' : 'cal-todo-pill'}`}
                      style={{ fontSize: 12, flexShrink: 0 }}
                    >
                      {formatTodoTimeCompact(t)}
                    </span>
                  </button>
                );
              })}

              {dayUnifiedEvents.length === 0 ? (
                <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--ink-muted)' }}>
                  {dayInSemester ? '这一天暂无安排' : '所选日期不在本学期周次范围内，暂无课程安排'}
                </div>
              ) : null}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Adjustments affecting current view */}
      {visibleOverrides.length > 0 ? (
        <section className="prism-glass-panel" aria-label="当前周期课程调整">
          <div className="section-head">
            <span className="section-title">本周期已调整</span>
            <span className="section-meta tabular-nums">{visibleOverrides.length} 条记录</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {visibleOverrides.map((ov) => (
              <div
                key={ov.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '8px 12px',
                  borderRadius: 'var(--r-control)',
                  background: 'var(--glass-subtle-bg)',
                  border: '1px solid var(--divider)',
                  fontSize: 13,
                  flexWrap: 'wrap',
                }}
              >
                <span className="tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                  <strong style={{ color: 'var(--amber-ink)' }}>
                    {formatOverrideActionLabel(ov.action)}
                  </strong>{' '}
                  · {ov.courseName} · {ov.date}
                  {ov.action === 'moved' && ov.newDate && ov.newDate !== ov.date
                    ? ` → ${ov.newDate}`
                    : ''}
                  {(ov.action === 'moved' || ov.action === 'makeup') && ov.startPeriod && ov.endPeriod
                    ? ` · 第 ${ov.startPeriod}-${ov.endPeriod} 节`
                    : ''}
                  {ov.location ? ` · ${ov.location}` : ''}
                  {ov.note ? ` · ${ov.note}` : ''}
                </span>
                <button
                  type="button"
                  className="btn-glass"
                  style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                  onClick={() => onDeleteOverride(ov.id)}
                >
                  <RotateCcw size={12} />
                  <span>清除 / 恢复</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Unscheduled practice / online / other courses */}
      <section className="prism-glass-panel" aria-label="无固定时段课程">
        <div className="section-head">
          <span className="section-title">无固定时段课程</span>
          <span className="section-meta tabular-nums">
            {activeWeekInSemester
              ? `第 ${activeWeekRaw} 周 · 实践 / 网课 / 其他 · ${unscheduled.length} 门`
              : '非学期周 · 0 门'}
          </span>
        </div>
        {unscheduled.length > 0 ? (
          <div className="unscheduled-grid">
            {unscheduled.map((c) => {
              const meta = COURSE_TYPE_META[c.type];
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`prism-glass-panel-inner unscheduled-card ${meta.className}`}
                  onClick={(e) => onOpenCourse(c, e.currentTarget)}
                >
                  <div className="unscheduled-card-head">
                    <span className="unscheduled-card-title">{c.name}</span>
                    <span className="tag-pill unscheduled-type-pill">{meta.label}</span>
                  </div>
                  <div className="unscheduled-card-meta tabular-nums">
                    <span>{c.teacher}</span>
                    <span aria-hidden="true">·</span>
                    <span>{c.weeksText}</span>
                    <span aria-hidden="true">·</span>
                    <span>{c.location}</span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: '16px 12px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13.5 }}>
            {!activeWeekInSemester
              ? activeWeekRaw < 1
                ? '所选周尚未开学，暂无无固定时段课程'
                : '所选周已超出本学期总周数，暂无无固定时段课程'
              : allUnscheduled.length === 0
                ? '当前学期暂无无固定时段课程'
                : `第 ${activeWeekRaw} 周暂无无固定时段课程`}
          </div>
        )}
      </section>

      <TodoDetailModal
        todo={selectedTodo}
        anchorRect={todoDetailAnchorRect}
        sourceEl={todoDetailSourceEl}
        onClose={() => setSelectedTodoId(null)}
        onEdit={(todo, origin) => {
          setSelectedTodoId(null);
          onEditTodo(todo, origin);
        }}
        onDelete={(id) => {
          setSelectedTodoId(null);
          onDeleteTodo(id);
        }}
      />

      <ExamDetailModal
        exam={selectedExam}
        anchorRect={examDetailAnchorRect}
        sourceEl={examDetailSourceEl}
        readOnly={false}
        onClose={() => setSelectedExamId(null)}
        onEdit={(exam, origin) => {
          setSelectedExamId(null);
          onEditExam(exam, origin);
        }}
        onDelete={(exam) => {
          setSelectedExamId(null);
          onDeleteExamConfirmed(exam);
        }}
      />
    </div>
  );
};
