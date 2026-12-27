import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, MapPin, Check, Plus, Sparkles, RotateCcw, CalendarDays, FileText } from '../components/icons';
import type { CourseItem, Exam, PeriodTime, SemesterOption, SessionOverride, TodoItem } from '../data/types';
import type { ParseTimetableResult } from '../data/pdfImport';
import { PdfImportButton } from '../components/import/PdfImportControl';
import {
  COURSE_TYPE_META,
  WEEKDAY_FULL,
  addDays,
  formatChineseDateHeader,
  formatPeriodRange,
  getIsoWeekday,
  getWeekNumber,
  toIsoDate,
  toMinutes,
} from '../data/schedule';
import {
  type AdjustDayItem,
  type AnniversaryItem,
  type HolidayOverride,
  type UpcomingHolidayItem,
  getAdjustDaysForDate,
  getAnniversariesForDate,
  getExamsForDate,
  getLunarInfo,
  getSemesterStatusBadge,
  getVacationDayProgress,
} from '../data/calendarExtras';
import { AnniversariesSection } from '../components/today/AnniversariesSection';
import { UpcomingHolidaysSection } from '../components/today/UpcomingHolidaysSection';
import { TodoDetailModal } from '../components/modals/TodoDetailModal';
import { ExamDetailModal } from '../components/modals/ExamDetailModal';
import {
  formatOverrideActionLabel,
  getEffectiveCoursesForDate,
  getOverridesTouchingDates,
} from '../data/adjustments';
import { MeniscusCup } from '../components/motion/MeniscusCup';
import { OdometerNumber } from '../components/motion/OdometerNumber';
import { burstEmeraldSparkles } from '../components/motion/SparkleBurst';
import { SPRING_SNAPPY } from '../components/motion/springs';
import { ExamsSection } from '../components/today/ExamsSection';

interface TodayPageProps {
  semester?: SemesterOption;
  allSemesters: SemesterOption[];
  courses: CourseItem[];
  overrides: SessionOverride[];
  adjustDays: AdjustDayItem[];
  holidayOverrides: Record<string, HolidayOverride>;
  hiddenHolidayIds: string[];
  onHideHolidayNotice: (holiday: UpcomingHolidayItem) => void;
  anniversaries: AnniversaryItem[];
  onOpenAdjustDays: (triggerEl: HTMLElement) => void;
  onDeleteOverride: (overrideId: string) => void;
  todos: TodoItem[];
  exams: Exam[];
  addExamBtnRef?: React.RefObject<HTMLButtonElement>;
  examStorageNotice: string | null;
  onDismissExamNotice: () => void;
  examSaveFailed: boolean;
  onRetrySaveExams: () => void;
  periods: PeriodTime[];
  dataSource: 'empty' | 'imported';
  onOpenCourse: (course: CourseItem, el: HTMLElement) => void;
  onToggleTodo: (id: string) => void;
  onOpenNewTodo: (triggerEl: HTMLElement) => void;
  onNavigateTodos: () => void;
  onNavigateExams: () => void;
  onNavigateSettings: () => void;
  onGoToCalendarItem: (target: { type: 'todo' | 'exam'; id: string; date: string }) => void;
  onAddExam: (triggerEl: HTMLElement) => void;
  onPdfParsed: (result: ParseTimetableResult, triggerEl: HTMLElement | null) => void;
}

export const TodayPage: React.FC<TodayPageProps> = ({
  semester,
  allSemesters,
  courses,
  overrides,
  adjustDays,
  holidayOverrides,
  hiddenHolidayIds,
  onHideHolidayNotice,
  anniversaries,
  onOpenAdjustDays,
  onDeleteOverride,
  todos,
  exams,
  addExamBtnRef,
  examStorageNotice,
  onDismissExamNotice,
  examSaveFailed,
  onRetrySaveExams,
  periods,
  dataSource,
  onOpenCourse,
  onToggleTodo,
  onOpenNewTodo,
  onNavigateTodos,
  onNavigateExams,
  onNavigateSettings,
  onGoToCalendarItem,
  onAddExam,
  onPdfParsed,
}) => {
  const [selectedTodoId, setSelectedTodoId] = useState<string | null>(null);
  const [todoDetailAnchorRect, setTodoDetailAnchorRect] = useState<DOMRect | null>(null);
  const [todoDetailSourceEl, setTodoDetailSourceEl] = useState<HTMLElement | null>(null);

  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [examDetailAnchorRect, setExamDetailAnchorRect] = useState<DOMRect | null>(null);
  const [examDetailSourceEl, setExamDetailSourceEl] = useState<HTMLElement | null>(null);

  const selectedTodo = selectedTodoId
    ? todos.find((t) => t.id === selectedTodoId) ?? null
    : null;
  const selectedExam = selectedExamId
    ? exams.find((e) => e.id === selectedExamId) ?? null
    : null;

  const handleOpenTodoDetail = (todo: TodoItem, el: HTMLElement) => {
    setTodoDetailAnchorRect(el.getBoundingClientRect());
    setTodoDetailSourceEl(el);
    setSelectedTodoId(todo.id);
  };

  const handleOpenExamDetail = (exam: Exam, el: HTMLElement) => {
    setExamDetailAnchorRect(el.getBoundingClientRect());
    setExamDetailSourceEl(el);
    setSelectedExamId(exam.id);
  };

  const now = new Date();
  const todayIso = toIsoDate(now);
  const hasTimetable = dataSource === 'imported' && Boolean(semester);
  const currentWeekRaw = semester ? getWeekNumber(now, semester.firstWeekMonday) : 0;
  const inSemester = Boolean(
    hasTimetable && semester && currentWeekRaw >= 1 && currentWeekRaw <= semester.totalWeeks
  );

  // Leftmost week badge: ONLY "第 N 周" (blue) or gray "未开学" (only when timetable is imported)
  const weekBadgeText = inSemester ? `第 ${currentWeekRaw} 周` : '未开学';

  const todayLunar = getLunarInfo(todayIso);
  const todayAdjusts = getAdjustDaysForDate(todayIso, adjustDays);
  const todayAnniversaries = getAnniversariesForDate(todayIso, anniversaries);
  const todayExams = getExamsForDate(todayIso, exams);
  const semBadge = semester
    ? getSemesterStatusBadge(todayIso, semester, allSemesters, exams, holidayOverrides)
    : null;
  const vacationProgress = semester
    ? getVacationDayProgress(todayIso, semester, allSemesters, exams, holidayOverrides)
    : null;

  // Unified status pill right of date · lunar:
  // makeup -> "加课" (amber, no dot/name)
  // rest -> "调休" or custom name (amber/yellow)
  // legal holiday / vacation -> holiday name (green, with small "预计" badge if estimated)
  // normal teaching week -> "学期中"
  // unavailable outside semester -> omit vacation name (show nothing extra)
  const hasMakeupToday = todayAdjusts.some((a) => a.kind === 'makeup');
  const restAdjust = todayAdjusts.find((a) => a.kind === 'rest');
  let statusPillLabel: string | null = hasTimetable && inSemester ? '学期中' : null;
  let statusPillTone: 'amber' | 'holiday' | 'neutral' = 'neutral';
  let statusPillEstimated = false;
  if (hasMakeupToday) {
    statusPillLabel = '加课';
    statusPillTone = 'amber';
  } else if (restAdjust) {
    statusPillLabel = restAdjust.name && restAdjust.name !== '调休' ? restAdjust.name : '调休';
    statusPillTone = 'amber';
  } else if (todayLunar.holiday) {
    statusPillLabel = todayLunar.holiday;
    statusPillTone = 'holiday';
  } else if (semBadge && semBadge.kind === 'vacation') {
    statusPillLabel = semBadge.label;
    statusPillTone = 'holiday';
    statusPillEstimated = Boolean(semBadge.estimated);
  }

  const todayCourses =
    hasTimetable && semester
      ? getEffectiveCoursesForDate(todayIso, semester, courses, overrides, adjustDays)
      : [];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const upcomingTodayCourses = todayCourses.filter(
    (c) => toMinutes(formatPeriodRange(c.startPeriod, c.endPeriod, periods).end) > nowMin
  );

  // Switch main course showcase to TOMORROW when today has no remaining/scheduled courses
  const showingTomorrow = hasTimetable && upcomingTodayCourses.length === 0;
  const tomorrowDate = addDays(now, 1);
  const tomorrowIso = toIsoDate(tomorrowDate);
  const tomorrowShortLabel = `明天 · ${tomorrowDate.getMonth() + 1} 月 ${tomorrowDate.getDate()} 日 ${WEEKDAY_FULL[getIsoWeekday(tomorrowDate) - 1]}`;
  const tomorrowCourses =
    showingTomorrow && semester
      ? getEffectiveCoursesForDate(tomorrowIso, semester, courses, overrides, adjustDays)
      : [];

  const displayedCourses = showingTomorrow ? tomorrowCourses : todayCourses;
  const nextCourse = showingTomorrow
    ? tomorrowCourses[0] ?? null
    : upcomingTodayCourses[0] ?? null;

  const nextRange = nextCourse
    ? formatPeriodRange(nextCourse.startPeriod, nextCourse.endPeriod, periods)
    : null;

  const relevantOverrides = hasTimetable
    ? getOverridesTouchingDates(
        showingTomorrow ? [todayIso, tomorrowIso] : [todayIso],
        courses,
        overrides
      )
    : [];

  const unscheduled = inSemester
    ? courses.filter(
        (c) =>
          c.isUnscheduled &&
          (c.weeks.length === 0 || c.weeks.includes(currentWeekRaw))
      )
    : [];
  const todayTodos = todos.filter((t) => t.date === todayIso);
  const doneCount = todayTodos.filter((t) => t.done).length;
  const remainingCount = Math.max(0, todayTodos.length - doneCount);
  const todoProgress = todayTodos.length > 0 ? Math.round((doneCount / todayTodos.length) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Hero Card (20% rule: single luminous accent card on Today view) */}
      <section className="prism-glass-card prism-hero-sky">
        <div
          className="prism-glass-inner"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
            padding: '14px 16px',
            flexWrap: 'wrap',
          }}
        >
          <div className="today-hero-copy">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {hasTimetable ? (
                <span
                  className="tag-pill tabular-nums"
                  style={
                    inSemester
                      ? {
                          background: 'var(--accent-soft)',
                          color: 'var(--accent-ink)',
                        }
                      : {
                          background: 'var(--slate-tag-soft)',
                          color: 'var(--slate-tag)',
                          border: '1px solid var(--divider)',
                        }
                  }
                >
                  {weekBadgeText}
                </span>
              ) : (
                <span className="tag-pill tag-pill-unimported">未导入课表</span>
              )}
              <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)', fontWeight: 500 }}>
                {formatChineseDateHeader(now)} · 农历{todayLunar.fullLabel}
              </span>
              {statusPillLabel ? (
                <span
                  className={`tag-pill ${
                    statusPillTone === 'amber'
                      ? 'cal-tag-amber'
                      : statusPillTone === 'holiday'
                        ? 'cal-tag-holiday'
                        : ''
                  }`}
                  style={
                    statusPillTone === 'neutral'
                      ? {
                          background: 'var(--accent-soft)',
                          color: 'var(--accent-ink)',
                        }
                      : undefined
                  }
                >
                  {statusPillLabel}
                  {statusPillEstimated ? (
                    <span style={{ fontSize: 10, opacity: 0.9, marginLeft: 4 }}>预计</span>
                  ) : null}
                </span>
              ) : null}
              {todayExams.map((ex) => (
                <span key={ex.id} className="tag-pill cal-tag-amber">
                  考试 · {ex.name}
                </span>
              ))}
              {todayAnniversaries.map((ann) => (
                <span key={ann.id} className="tag-pill cal-tag-anniv">
                  {ann.name}
                </span>
              ))}
              {vacationProgress ? (
                <span className="tag-pill cal-tag-holiday tabular-nums">
                  {vacationProgress.label}
                  {vacationProgress.estimated ? (
                    <span style={{ fontSize: 10, opacity: 0.9, marginLeft: 4 }}>预计</span>
                  ) : null}
                </span>
              ) : null}
              {hasTimetable ? (
                <span
                  className="tag-pill"
                  style={{ background: 'var(--emerald-soft)', color: 'var(--emerald-ink)' }}
                >
                  已导入课表
                </span>
              ) : null}
            </div>

            {!hasTimetable ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ fontSize: 'clamp(20px, 2.2vw, 25px)', fontWeight: 700, color: 'var(--ink-primary)', lineHeight: 1.25 }}>
                  尚未导入课表
                </div>
                <div style={{ fontSize: 14, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                  导入教务系统 PDF 后即可查看今日课程、周/月/日课表与学习统计。
                </div>
              </div>
            ) : nextCourse && nextRange ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {showingTomorrow ? (
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent-ink)' }}>
                    {tomorrowShortLabel}
                  </span>
                ) : null}
                <div style={{ fontSize: 'clamp(21px, 2.2vw, 26px)', fontWeight: 700, color: 'var(--ink-primary)', lineHeight: 1.2 }}>
                  {nextCourse.name}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px 14px',
                    flexWrap: 'wrap',
                    fontSize: 14,
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }} className="tabular-nums">
                    <Clock size={14} />
                    {nextRange.start}–{nextRange.end}（{nextRange.label}）
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={14} />
                    {nextCourse.location}
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-muted)' }}>
                  {tomorrowShortLabel}
                </span>
                <div style={{ fontSize: 'clamp(20px, 2vw, 24px)', fontWeight: 700, color: 'var(--ink-primary)' }}>
                  {todayCourses.length > 0 ? '今日课程已结束，明天无固定课程' : '明天没有固定课程'}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
              {!hasTimetable ? (
                <>
                  <PdfImportButton onParsed={onPdfParsed} />
                  <button
                    type="button"
                    className="btn-glass pressable"
                    onClick={onNavigateSettings}
                  >
                    前往设置
                  </button>
                  <button
                    type="button"
                    className="btn-glass pressable"
                    onClick={(e) => onOpenAdjustDays(e.currentTarget)}
                  >
                    <CalendarDays size={14} />
                    <span>设置调休</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn-glass pressable"
                    onClick={(e) => onOpenAdjustDays(e.currentTarget)}
                  >
                    <CalendarDays size={14} />
                    <span>设置调休</span>
                  </button>
                  {nextCourse ? (
                    <button
                      type="button"
                      className="btn-primary pressable"
                      onClick={(e) => onOpenCourse(nextCourse, e.currentTarget)}
                    >
                      <span>查看课程</span>
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(12px, 1.8vw, 20px)', minWidth: 0, flexWrap: 'wrap' }}>
            {hasTimetable ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 500 }}>
                  {showingTomorrow ? '明日课程' : '今日课程'}
                </span>
                <OdometerNumber
                  value={displayedCourses.length}
                  suffix="门"
                  style={{ fontSize: 'clamp(28px, 2.8vw, 34px)', fontWeight: 700, color: 'var(--ink-primary)' }}
                />
              </div>
            ) : null}
            <MeniscusCup
              progress={todoProgress}
              label="今日待办"
              valueText={`${doneCount}/${todayTodos.length}`}
              tone="emerald"
              size={104}
            />
          </div>
        </div>
      </section>

      {/* Exams overview & countdown (read-only on Home) */}
      <ExamsSection
        exams={exams}
        addExamBtnRef={addExamBtnRef}
        storageNotice={examStorageNotice}
        onDismissNotice={onDismissExamNotice}
        saveFailed={examSaveFailed}
        onRetrySave={onRetrySaveExams}
        onAddExam={onAddExam}
        onViewExam={handleOpenExamDetail}
        onNavigateExams={onNavigateExams}
      />

      {/* Anniversaries elapsed / countdown */}
      <AnniversariesSection
        anniversaries={anniversaries}
        onNavigateSettings={onNavigateSettings}
      />

      {/* Upcoming holidays countdown & list */}
      <UpcomingHolidaysSection
        allSemesters={allSemesters}
        exams={exams}
        holidayOverrides={holidayOverrides}
        hiddenHolidayIds={hiddenHolidayIds}
        onHideHolidayNotice={onHideHolidayNotice}
        onNavigateSettings={onNavigateSettings}
      />

      {/* Main two-column workspace (80% neutral clear glass) */}
      <div className="today-grid">
        {/* Left: Today's or Tomorrow's Schedule */}
        <section className="prism-glass-panel">
          <div className="section-head">
            <span className="section-title">
              {showingTomorrow ? `明日课程` : '今日课程'}
              {showingTomorrow ? (
                <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-muted)', marginLeft: 8 }}>
                  {tomorrowShortLabel}
                </span>
              ) : null}
            </span>
            <span className="section-meta tabular-nums">{displayedCourses.length} 个时段</span>
          </div>

          {!hasTimetable ? (
            <div
              className="prism-glass-panel-inner empty-import-card"
              style={{ padding: '28px 16px' }}
            >
              <div className="empty-import-icon" aria-hidden="true">
                <FileText size={24} />
              </div>
              <span className="tag-pill tag-pill-unimported">未导入课表</span>
              <p className="empty-import-desc" style={{ fontSize: 13.5 }}>
                尚未导入课表，导入教务系统 PDF 后这里将显示今日或明日课程。
              </p>
              <div className="empty-import-actions">
                <PdfImportButton onParsed={onPdfParsed} compact />
                <button
                  type="button"
                  className="btn-glass"
                  style={{ height: 34, padding: '0 12px', fontSize: 13 }}
                  onClick={onNavigateSettings}
                >
                  前往设置
                </button>
              </div>
            </div>
          ) : displayedCourses.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {displayedCourses.map((course) => {
                const rng = formatPeriodRange(course.startPeriod, course.endPeriod, periods);
                const meta = COURSE_TYPE_META[course.type];
                return (
                  <motion.button
                    key={course.id}
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    transition={SPRING_SNAPPY}
                    className={`prism-glass-panel-inner today-course-row ${meta.className}`}
                    onClick={(e) => onOpenCourse(course, e.currentTarget)}
                  >
                    <div className="tabular-nums" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: 14.5, fontWeight: 700 }}>{rng.start}</span>
                      <span style={{ fontSize: 12, opacity: 0.78 }}>{rng.end}</span>
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 15.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {course.name}
                        </span>
                        {course.overrideAction ? (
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
                            {course.overrideAction === 'moved' ? '已调课' : '补课'}
                          </span>
                        ) : null}
                      </div>
                      <div style={{ fontSize: 13, opacity: 0.88, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span>{course.location}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.teacher}</span>
                        <span aria-hidden="true">·</span>
                        <span>{meta.label}</span>
                      </div>
                    </div>

                    <span
                      className="tag-pill"
                      style={{
                        background: 'rgba(255,255,255,0.45)',
                        color: 'inherit',
                        fontSize: 12,
                      }}
                    >
                      {rng.label}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          ) : (
            <div
              className="prism-glass-panel-inner"
              style={{
                padding: '32px 16px',
                textAlign: 'center',
                color: 'var(--ink-muted)',
                fontSize: 14,
              }}
            >
              {showingTomorrow
                ? todayCourses.length > 0
                  ? `今日课程已全部结束；${tomorrowShortLabel}暂无固定课程。`
                  : `${tomorrowShortLabel}暂无固定课程。`
                : `第 ${currentWeekRaw} 周今天暂无排课，适合推进待办或复习。`}
            </div>
          )}

          {relevantOverrides.length > 0 ? (
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--divider)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                课程调整记录（{relevantOverrides.length}）
              </span>
              {relevantOverrides.map((ov) => (
                <div
                  key={ov.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 'var(--r-control)',
                    background: 'var(--glass-subtle-bg)',
                    border: '1px solid var(--divider)',
                    fontSize: 12.5,
                  }}
                >
                  <span className="tabular-nums" style={{ color: 'var(--ink-secondary)', minWidth: 0 }}>
                    <strong>{formatOverrideActionLabel(ov.action)}</strong> · {ov.courseName} · {ov.date}
                    {ov.action === 'moved' && ov.newDate && ov.newDate !== ov.date
                      ? ` → ${ov.newDate}`
                      : ''}
                    {ov.note ? ` · ${ov.note}` : ''}
                  </span>
                  <button
                    type="button"
                    className="btn-glass"
                    style={{ height: 26, padding: '0 8px', fontSize: 11.5, flexShrink: 0 }}
                    onClick={() => onDeleteOverride(ov.id)}
                  >
                    <RotateCcw size={11} />
                    <span>恢复</span>
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {unscheduled.length > 0 ? (
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--divider)' }}>
              <div className="section-head" style={{ paddingTop: 0, paddingBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                  实践 / 其他课程
                </span>
                <span className="section-meta tabular-nums">{unscheduled.length} 门</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '0 4px 4px' }}>
                {unscheduled.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`tag-pill ${COURSE_TYPE_META[c.type].className}`}
                    style={{ border: '1px solid', height: 28, padding: '0 11px' }}
                    onClick={(e) => onOpenCourse(c, e.currentTarget)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* Right: Today Todos */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="prism-glass-panel">
            <div className="section-head">
              <div>
                <span className="section-title">今日待办</span>
                <div className="section-meta tabular-nums" style={{ marginTop: 2 }}>
                  全部 {todayTodos.length} · 已完成 {doneCount} · 剩余 {remainingCount}
                </div>
              </div>
              <button
                type="button"
                className="btn-glass"
                style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                onClick={(e) => onOpenNewTodo(e.currentTarget)}
              >
                <Plus size={13} strokeWidth={2.2} />
                <span>添加</span>
              </button>
            </div>

            {todayTodos.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {todayTodos.map((todo) => (
                  <div key={todo.id} className={`task-row task-row-clickable ${todo.done ? 'is-done' : ''}`}>
                    <button
                      type="button"
                      className={`task-check ${todo.done ? 'is-done' : ''}`}
                      aria-label={todo.done ? `取消完成 ${todo.title}` : `完成 ${todo.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!todo.done) burstEmeraldSparkles(e.currentTarget);
                        onToggleTodo(todo.id);
                      }}
                    >
                      {todo.done ? <Check size={13} strokeWidth={2.8} /> : null}
                    </button>

                    <button
                      type="button"
                      className="task-row-trigger"
                      aria-label={`查看待办详情：${todo.title}`}
                      onClick={(e) => handleOpenTodoDetail(todo, e.currentTarget)}
                    >
                      <div className="task-title">{todo.title}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12, color: 'var(--ink-muted)' }} className="tabular-nums">
                          {todo.allDay ? '全天' : `${todo.startTime}–${todo.endTime}`}
                        </span>
                        {todo.done && todo.doneAt ? (
                          <span className="done-stamp-pill">
                            <Sparkles size={11} />
                            完成于 {todo.doneAt}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '20px 12px', textAlign: 'center', fontSize: 13.5, color: 'var(--ink-muted)' }}>
                今日待办已清空
              </div>
            )}

            <div style={{ padding: '8px 6px 2px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-ink)' }}
                onClick={onNavigateTodos}
              >
                查看全部待办
              </button>
            </div>
          </section>
        </div>
      </div>

      <TodoDetailModal
        todo={selectedTodo}
        anchorRect={todoDetailAnchorRect}
        sourceEl={todoDetailSourceEl}
        readOnly
        onClose={() => setSelectedTodoId(null)}
        onGoToCalendar={(todo) => {
          onGoToCalendarItem({ type: 'todo', id: todo.id, date: todo.date });
        }}
      />

      <ExamDetailModal
        exam={selectedExam}
        anchorRect={examDetailAnchorRect}
        sourceEl={examDetailSourceEl}
        readOnly
        onClose={() => setSelectedExamId(null)}
        onGoToCalendar={(exam) => {
          onGoToCalendarItem({ type: 'exam', id: exam.id, date: exam.date });
        }}
      />
    </div>
  );
};
