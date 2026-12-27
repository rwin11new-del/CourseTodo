import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from '../components/icons';
import type { CalendarViewMode, CourseItem, PeriodTime, SemesterOption, TodoItem } from '../data/types';
import {
  COURSE_TYPE_META,
  WEEKDAY_SHORT,
  addDays,
  formatPeriodRange,
  getIsoWeekday,
  getMondayOfWeek,
  getWeekNumber,
  mergeConsecutiveCourses,
  toIsoDate,
} from '../data/schedule';
import { SegmentedDroplet } from '../components/motion/SegmentedDroplet';
import { PAGE_SWITCH_TRANSITION } from '../components/motion/springs';

interface CalendarPageProps {
  semester: SemesterOption;
  courses: CourseItem[];
  todos: TodoItem[];
  periods: PeriodTime[];
  onOpenCourse: (course: CourseItem, el: HTMLElement) => void;
}

export const CalendarPage: React.FC<CalendarPageProps> = ({
  semester,
  courses,
  todos,
  periods,
  onOpenCourse,
}) => {
  const [mode, setMode] = useState<CalendarViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const mergedCourses = useMemo(() => mergeConsecutiveCourses(courses), [courses]);
  const unscheduled = useMemo(() => courses.filter((c) => c.isUnscheduled), [courses]);

  const currentWeekRaw = getWeekNumber(anchorDate, semester.firstWeekMonday);
  const displayWeek = Math.max(1, Math.min(semester.totalWeeks, currentWeekRaw));
  const todayIso = toIsoDate(new Date());

  const shiftAnchor = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      if (mode === 'day') return addDays(prev, dir);
      if (mode === 'week') return addDays(prev, dir * 7);
      return new Date(prev.getFullYear(), prev.getMonth() + dir, 1);
    });
  };

  const weekStart = getMondayOfWeek(anchorDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const monthCells = useMemo(() => {
    const first = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const start = getMondayOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [anchorDate]);

  const headerText =
    mode === 'month'
      ? `${anchorDate.getFullYear()} 年 ${anchorDate.getMonth() + 1} 月`
      : mode === 'week'
        ? `第 ${displayWeek} 周`
        : `${anchorDate.getMonth() + 1} 月 ${anchorDate.getDate()} 日`;

  const dayWeekday = getIsoWeekday(anchorDate);
  const dayIso = toIsoDate(anchorDate);
  const dayCourses = mergedCourses.filter((c) => c.dayOfWeek === dayWeekday);
  const dayTodos = todos.filter((t) => t.date === dayIso);

  const rowHeight = 46;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Calendar toolbar */}
      <div
        className="prism-glass-panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '10px 14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 34, height: 34 }}
            onClick={() => shiftAnchor(-1)}
            aria-label="上一周期"
          >
            <ChevronLeft size={17} />
          </button>
          <span
            className="tabular-nums"
            style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink-primary)', minWidth: 96, textAlign: 'center' }}
          >
            {headerText}
          </span>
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
            <div style={{ minWidth: 700 }}>
              {/* Day headers */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '62px repeat(7, minmax(0, 1fr))',
                  gap: 6,
                  marginBottom: 8,
                }}
              >
                <div />
                {weekDays.map((d, idx) => {
                  const iso = toIsoDate(d);
                  const isToday = iso === todayIso;
                  return (
                    <div
                      key={iso}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        padding: '6px 4px',
                        borderRadius: 'var(--r-control)',
                        background: isToday ? 'var(--accent-soft)' : 'transparent',
                        color: isToday ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 600 }}>周{WEEKDAY_SHORT[idx]}</span>
                      <span className="tabular-nums" style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>
                        {d.getDate()}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Period grid */}
              <div
                style={{
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: '62px repeat(7, minmax(0, 1fr))',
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
                        height: rowHeight,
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
                {weekDays.map((d, idx) => {
                  const wd = idx + 1;
                  const iso = toIsoDate(d);
                  const colCourses = mergedCourses.filter((c) => c.dayOfWeek === wd);
                  return (
                    <div
                      key={iso}
                      style={{
                        position: 'relative',
                        height: rowHeight * periods.length,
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
                            top: (p.period - 1) * rowHeight,
                            height: rowHeight,
                            borderTop: '1px solid var(--divider)',
                          }}
                        />
                      ))}
                      {colCourses.map((c) => {
                        const top = (c.startPeriod - 1) * rowHeight + 2;
                        const height = (c.endPeriod - c.startPeriod + 1) * rowHeight - 4;
                        const meta = COURSE_TYPE_META[c.type];
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className={meta.className}
                            onClick={(e) => onOpenCourse(c, e.currentTarget)}
                            style={{
                              position: 'absolute',
                              left: 3,
                              right: 3,
                              top,
                              height,
                              borderRadius: 10,
                              border: '1px solid',
                              padding: '6px 7px',
                              textAlign: 'left',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'flex-start',
                              gap: 2,
                              overflow: 'hidden',
                              transition: 'transform 140ms var(--ease-spring)',
                            }}
                          >
                            <span
                              style={{
                                fontSize: 12.5,
                                fontWeight: 700,
                                lineHeight: 1.25,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {c.name}
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                opacity: 0.85,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {c.location}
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, marginBottom: 6 }}>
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
              {monthCells.map((d) => {
                const iso = toIsoDate(d);
                const inMonth = d.getMonth() === anchorDate.getMonth();
                const isToday = iso === todayIso;
                const wd = getIsoWeekday(d);
                const cellCourses = mergedCourses.filter((c) => c.dayOfWeek === wd);
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setAnchorDate(d);
                      setMode('day');
                    }}
                    style={{
                      minHeight: 86,
                      padding: 8,
                      borderRadius: 'var(--r-panel-inner)',
                      background: isToday ? 'var(--accent-soft)' : 'var(--glass-subtle-bg)',
                      border: `1px solid ${isToday ? 'var(--accent)' : 'var(--divider)'}`,
                      opacity: inMonth ? 1 : 0.42,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: 4,
                      textAlign: 'left',
                    }}
                  >
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: 13,
                        fontWeight: isToday ? 700 : 600,
                        color: isToday ? 'var(--accent-ink)' : 'var(--ink-primary)',
                      }}
                    >
                      {d.getDate()}
                    </span>
                    {cellCourses.slice(0, 2).map((c) => (
                      <span
                        key={c.id}
                        className={COURSE_TYPE_META[c.type].className}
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
                        {c.name}
                      </span>
                    ))}
                    {cellCourses.length > 2 ? (
                      <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        +{cellCourses.length - 2} 门
                      </span>
                    ) : null}
                  </button>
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
              <span className="section-meta tabular-nums">
                {dayCourses.length} 门课程 · {dayTodos.length} 条待办
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {dayCourses.map((c) => {
                const rng = formatPeriodRange(c.startPeriod, c.endPeriod, periods);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`prism-glass-panel-inner ${COURSE_TYPE_META[c.type].className}`}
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
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>{c.name}</div>
                      <div style={{ fontSize: 13, opacity: 0.85, marginTop: 2 }}>
                        {c.location} · {c.teacher}
                      </div>
                    </div>
                    <div className="tabular-nums" style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>
                        {rng.start}–{rng.end}
                      </div>
                      <div style={{ fontSize: 12, opacity: 0.8 }}>{rng.label}</div>
                    </div>
                  </button>
                );
              })}

              {dayTodos.map((t) => (
                <div
                  key={t.id}
                  className="prism-glass-panel-inner"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    background: 'var(--glass-subtle-bg)',
                    border: '1px solid var(--divider)',
                  }}
                >
                  <span style={{ fontSize: 14.5, fontWeight: 500, opacity: t.done ? 0.56 : 1 }}>
                    {t.title}
                  </span>
                  <span className="tag-pill tabular-nums" style={{ background: 'var(--emerald-soft)', color: 'var(--emerald-ink)' }}>
                    {t.allDay ? '全天' : `${t.startTime}–${t.endTime}`}
                  </span>
                </div>
              ))}

              {dayCourses.length === 0 && dayTodos.length === 0 ? (
                <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--ink-muted)' }}>
                  这一天暂无安排
                </div>
              ) : null}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Unscheduled practice / online courses */}
      {unscheduled.length > 0 ? (
        <section className="prism-glass-panel">
          <div className="section-head">
            <span className="section-title">实践课程 / 其他课程</span>
            <span className="section-meta">无固定时段</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '0 6px 6px' }}>
            {unscheduled.map((c) => {
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`prism-glass-panel-inner ${COURSE_TYPE_META[c.type].className}`}
                  onClick={(e) => onOpenCourse(c, e.currentTarget)}
                  style={{
                    padding: '10px 14px',
                    border: '1px solid',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 700 }}>
                    {c.name}
                  </span>
                  <span style={{ fontSize: 12.5, opacity: 0.85 }}>
                    {c.teacher} · {c.weeksText}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
};
