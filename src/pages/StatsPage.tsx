import React, { useMemo } from 'react';
import { FileText } from '../components/icons';
import type { CourseItem, CourseType, SemesterOption } from '../data/types';
import type { ParseTimetableResult } from '../data/pdfImport';
import { PdfImportButton } from '../components/import/PdfImportControl';
import { COURSE_TYPE_META, getWeekNumber } from '../data/schedule';
import { MeniscusCup } from '../components/motion/MeniscusCup';
import { OdometerNumber } from '../components/motion/OdometerNumber';

interface StatsPageProps {
  semester?: SemesterOption;
  courses: CourseItem[];
  dataSource: 'empty' | 'imported';
  onPdfParsed: (result: ParseTimetableResult, triggerEl: HTMLElement | null) => void;
  onNavigateSettings: () => void;
}

const ORDERED_TYPES: CourseType[] = ['theory', 'lab', 'computer', 'practice', 'online', 'other'];

export const StatsPage: React.FC<StatsPageProps> = ({
  semester,
  courses,
  dataSource,
  onPdfParsed,
  onNavigateSettings,
}) => {
  const hasTimetable = dataSource === 'imported' && Boolean(semester);
  const rawWeek = semester ? getWeekNumber(new Date(), semester.firstWeekMonday) : 0;
  const inSemester = Boolean(semester && rawWeek >= 1 && rawWeek <= semester.totalWeeks);
  const totalWeeksSafe = Math.max(1, semester?.totalWeeks ?? 1);
  const termPct = !semester
    ? 0
    : rawWeek < 1
      ? 0
      : rawWeek > semester.totalWeeks
        ? 100
        : Math.round((rawWeek / totalWeeksSafe) * 100);
  const termLabel = !semester
    ? '未导入'
    : rawWeek < 1
      ? '未开学'
      : rawWeek > semester.totalWeeks
        ? '已结课'
        : `第 ${rawWeek}/${semester.totalWeeks} 周`;

  const summary = useMemo(() => {
    const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
    const totalHours = courses.reduce((sum, c) => sum + c.hours, 0);
    const weekClasses = inSemester
      ? courses.filter((c) => !c.isUnscheduled && c.weeks.includes(rawWeek)).length
      : 0;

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
  }, [courses, rawWeek, inSemester]);

  if (!hasTimetable || !semester) {
    return (
      <section className="prism-glass-panel empty-import-card" aria-label="未导入课表统计空状态">
        <div className="empty-import-icon" aria-hidden="true">
          <FileText size={26} />
        </div>
        <span className="tag-pill tag-pill-unimported">未导入课表</span>
        <h2 className="empty-import-title">尚未导入课表</h2>
        <p className="empty-import-desc">
          导入教务系统 PDF 后，即可查看本周课程、学期总学分、学时类型分布与各课程进度。
        </p>
        <div className="empty-import-actions">
          <PdfImportButton onParsed={onPdfParsed} />
          <button type="button" className="btn-glass pressable" onClick={onNavigateSettings}>
            前往设置
          </button>
        </div>
      </section>
    );
  }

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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'clamp(18px, 3vw, 40px)', alignItems: 'flex-end', minWidth: 0 }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)', fontWeight: 500, marginBottom: 4 }}>
                本周课程
              </div>
              <OdometerNumber
                value={summary.weekClasses}
                suffix="门"
                style={{ fontSize: 'clamp(28px, 3vw, 40px)', fontWeight: 700, color: 'var(--ink-primary)' }}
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
                style={{ fontSize: 'clamp(28px, 3vw, 40px)', fontWeight: 700, color: 'var(--ink-primary)' }}
              />
            </div>

            <div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)', fontWeight: 500, marginBottom: 4 }}>
                总学时
              </div>
              <OdometerNumber
                value={summary.totalHours}
                suffix="h"
                style={{ fontSize: 'clamp(28px, 3vw, 40px)', fontWeight: 700, color: 'var(--ink-primary)' }}
              />
            </div>
          </div>

          <MeniscusCup
            progress={termPct}
            label={termLabel}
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

        {summary.byType.length > 0 ? (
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
                      : row.type === 'online' || row.type === 'other'
                        ? 'var(--slate-tag)'
                        : 'var(--accent)';
              return (
                <div key={row.type} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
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
                      <span className="tabular-nums" style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 500 }}>
                        ({row.count})
                      </span>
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
        ) : (
          <div style={{ padding: '28px 12px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13.5 }}>
            当前学期暂无课程统计数据
          </div>
        )}
      </section>

      {/* Per-course progress */}
      <section className="prism-glass-panel stats-span-7">
        <div className="section-head">
          <span className="section-title">各课程进度</span>
          <span className="section-meta tabular-nums">{courses.length} 门</span>
        </div>

        {courses.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {courses.map((c) => {
              const total = c.weeks.length;
              const attended =
                rawWeek < 1
                  ? 0
                  : rawWeek > semester.totalWeeks
                    ? total
                    : c.weeks.filter((w) => w < rawWeek).length;
              const remaining = Math.max(0, total - attended);
              const pct = total > 0 ? Math.round((attended / total) * 100) : 0;
              const meta = COURSE_TYPE_META[c.type];
              return (
                <div
                  key={c.id}
                  className="prism-glass-panel-inner stats-course-row"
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
                      {meta.label} · {c.credits.toFixed(1)} 学分 · {c.hours} 学时
                    </div>
                  </div>

                  <div
                    className="stats-course-bar"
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
                    {total > 0 ? `${attended} / 剩 ${remaining} 周` : '无周次'}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: 14 }}>
            当前学期暂无课程，前往日历页或设置页导入课表 PDF 后即可查看统计。
          </div>
        )}
      </section>
    </div>
  );
};
