import React, { useMemo } from 'react';
import type { CourseItem, CourseType, SemesterOption } from '../data/types';
import { COURSE_TYPE_META, getWeekNumber } from '../data/schedule';
import { MeniscusCup } from '../components/motion/MeniscusCup';
import { OdometerNumber } from '../components/motion/OdometerNumber';

interface StatsPageProps {
  semester: SemesterOption;
  courses: CourseItem[];
}

const ORDERED_TYPES: CourseType[] = ['theory', 'lab', 'computer', 'practice', 'online'];

export const StatsPage: React.FC<StatsPageProps> = ({ semester, courses }) => {
  const rawWeek = getWeekNumber(new Date(), semester.firstWeekMonday);
  const currentWeek = Math.max(1, Math.min(semester.totalWeeks, rawWeek));
  const termPct = Math.round((currentWeek / Math.max(1, semester.totalWeeks)) * 100);

  const summary = useMemo(() => {
    const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
    const totalHours = courses.reduce((sum, c) => sum + c.hours, 0);
    const weekClasses = courses.filter((c) => !c.isUnscheduled && c.weeks.includes(currentWeek)).length;

    const byType = ORDERED_TYPES.map((t) => {
      const subset = courses.filter((c) => c.type === t);
      return {
        type: t,
        count: subset.length,
        credits: subset.reduce((s, c) => s + c.credits, 0),
        hours: subset.reduce((s, c) => s + c.hours, 0),
      };
    }).filter((row) => row.count > 0);

    const maxHours = Math.max(1, ...byType.map((r) => r.hours));

    return { totalCredits, totalHours, weekClasses, byType, maxHours };
  }, [courses, currentWeek]);

  return (
    <div className="stats-grid">
      {/* Hero Card (20% rule: single luminous emerald card on Stats view) */}
      <section className="prism-glass-card prism-hero-emerald stats-span-12">
        <div
          className="prism-glass-inner"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 24,
            padding: '16px 20px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 36, alignItems: 'flex-end' }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)', fontWeight: 500, marginBottom: 4 }}>
                本周课程
              </div>
              <OdometerNumber
                value={summary.weekClasses}
                suffix="门"
                style={{ fontSize: 38, fontWeight: 700, color: 'var(--ink-primary)' }}
              />
            </div>

            <div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)', fontWeight: 500, marginBottom: 4 }}>
                学期总学分
              </div>
              <OdometerNumber
                value={summary.totalCredits}
                decimals={1}
                suffix="分"
                style={{ fontSize: 38, fontWeight: 700, color: 'var(--ink-primary)' }}
              />
            </div>

            <div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)', fontWeight: 500, marginBottom: 4 }}>
                总学时
              </div>
              <OdometerNumber
                value={summary.totalHours}
                suffix="h"
                style={{ fontSize: 38, fontWeight: 700, color: 'var(--ink-primary)' }}
              />
            </div>
          </div>

          <MeniscusCup
            progress={termPct}
            label={`第 ${currentWeek}/${semester.totalWeeks} 周`}
            valueText={`${termPct}%`}
            tone="emerald"
            size={112}
          />
        </div>
      </section>

      {/* Hours & credits by type */}
      <section className="prism-glass-panel stats-span-5">
        <div className="section-head">
          <span className="section-title">按类型汇总</span>
          <span className="section-meta">{semester.termCode}</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 8px 10px' }}>
          {summary.byType.map((row) => {
            const meta = COURSE_TYPE_META[row.type];
            const barWidth = Math.max(8, Math.round((row.hours / summary.maxHours) * 100));
            const barColor =
              row.type === 'lab'
                ? 'var(--emerald)'
                : row.type === 'computer'
                  ? 'var(--indigo)'
                  : row.type === 'practice'
                    ? 'var(--amber)'
                    : row.type === 'online'
                      ? 'var(--slate-tag)'
                      : 'var(--accent)';
            return (
              <div key={row.type} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-primary)', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: barColor,
                        display: 'inline-block',
                      }}
                    />
                    {meta.label}
                  </span>
                  <span className="tabular-nums" style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                    {row.credits.toFixed(1)} 学分 · {row.hours} 学时
                  </span>
                </div>
                <div
                  style={{
                    height: 9,
                    borderRadius: 999,
                    background: 'var(--surface-segment)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${barWidth}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: barColor,
                      transition: 'width 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Per-course progress */}
      <section className="prism-glass-panel stats-span-7">
        <div className="section-head">
          <span className="section-title">各课程进度</span>
          <span className="section-meta tabular-nums">{courses.length} 门</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {courses.map((c) => {
            const total = Math.max(1, c.weeks.length);
            const attended = c.weeks.filter((w) => w < currentWeek).length;
            const remaining = Math.max(0, total - attended);
            const pct = Math.round((attended / total) * 100);
            return (
              <div
                key={c.id}
                className="prism-glass-panel-inner"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) 120px 88px',
                  alignItems: 'center',
                  gap: 14,
                  padding: '11px 12px',
                  background: 'var(--glass-subtle-bg)',
                  border: '1px solid var(--divider)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 14.5,
                      fontWeight: 600,
                      color: 'var(--ink-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {c.name}
                  </div>
                  <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                    {c.credits.toFixed(1)} 学分 · {c.hours} 学时
                  </div>
                </div>

                <div
                  style={{
                    height: 8,
                    borderRadius: 999,
                    background: 'var(--surface-segment)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: c.type === 'lab' ? 'var(--emerald)' : 'var(--accent)',
                    }}
                  />
                </div>

                <div className="tabular-nums" style={{ textAlign: 'right', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  {attended} / 剩 {remaining}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
