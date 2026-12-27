import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays } from '../icons';
import type { Exam, SemesterOption } from '../../data/types';
import { type HolidayOverride, getUpcomingHolidays } from '../../data/calendarExtras';

interface UpcomingHolidaysSectionProps {
  allSemesters: SemesterOption[];
  exams: Exam[];
  holidayOverrides: Record<string, HolidayOverride>;
  onNavigateSettings: () => void;
}

export const UpcomingHolidaysSection: React.FC<UpcomingHolidaysSectionProps> = ({
  allSemesters,
  exams,
  holidayOverrides,
  onNavigateSettings,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const holidays = useMemo(
    () => getUpcomingHolidays(new Date(nowMs), allSemesters, exams, holidayOverrides),
    [nowMs, allSemesters, exams, holidayOverrides]
  );

  const nextHoliday = holidays[0] ?? null;
  const restHolidays = nextHoliday ? holidays.slice(1) : [];

  return (
    <section className="prism-glass-panel" aria-label="即将到来的假期">
      <div className="section-head">
        <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <CalendarDays size={15} aria-hidden="true" />
          假期倒计时
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="section-meta tabular-nums">{holidays.length} 个</span>
          <button
            type="button"
            className="btn-glass"
            style={{ height: 30, padding: '0 10px', fontSize: 12 }}
            onClick={onNavigateSettings}
          >
            <span>设置</span>
          </button>
        </div>
      </div>

      {nextHoliday ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              restHolidays.length > 0 ? 'minmax(min(260px, 100%), 0.92fr) 1.38fr' : '1fr',
            gap: 12,
            padding: '2px 4px 4px',
            alignItems: 'stretch',
          }}
          className="upcoming-holidays-layout"
        >
          <article
            className="prism-glass-panel-inner"
            data-holiday-state="next"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 10,
              padding: '14px 16px',
              background: 'var(--emerald-soft)',
              border: '1px solid var(--emerald-border, rgba(16, 185, 129, 0.28))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="tag-pill cal-tag-holiday" style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}>
                {nextHoliday.inProgress ? '进行中' : '下一个假期'}
              </span>
              {nextHoliday.estimated ? (
                <span className="tag-pill cal-tag-amber" style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}>
                  预计
                </span>
              ) : null}
              <span
                className="tag-pill"
                style={{
                  height: 22,
                  padding: '0 8px',
                  fontSize: 11.5,
                  background: 'var(--glass-subtle-bg)',
                  color: 'var(--ink-secondary)',
                  border: '1px solid var(--divider)',
                }}
              >
                {nextHoliday.source === 'vacation' ? '寒暑假' : '法定节假日'}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink-primary)', lineHeight: 1.25 }}>
                {nextHoliday.name}
              </div>
              <div
                className="tabular-nums"
                style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--emerald-ink)' }}
              >
                {nextHoliday.countdownLabel}
              </div>
            </div>

            <div
              className="tabular-nums"
              style={{ fontSize: 12.5, color: 'var(--ink-secondary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <CalendarDays size={13} aria-hidden="true" />
              <span>{nextHoliday.dateRangeLabel}</span>
            </div>
          </article>

          {restHolidays.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(210px, 100%), 1fr))',
                gap: 8,
                alignContent: 'start',
              }}
            >
              {restHolidays.map((item) => (
                <div
                  key={item.id}
                  className="prism-glass-panel-inner"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    padding: '10px 12px',
                    background: 'var(--glass-subtle-bg)',
                    border: '1px solid var(--divider)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-primary)', display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      {item.name}
                      {item.estimated ? (
                        <span className="tag-pill cal-tag-amber" style={{ height: 18, padding: '0 6px', fontSize: 10.5 }}>
                          预计
                        </span>
                      ) : null}
                    </span>
                    <span
                      className="tag-pill cal-tag-holiday"
                      style={{ height: 20, padding: '0 7px', fontSize: 11, flexShrink: 0 }}
                    >
                      {item.inProgress ? '进行中' : item.source === 'vacation' ? '寒暑假' : '节假日'}
                    </span>
                  </div>
                  <div
                    className="tabular-nums"
                    style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--emerald-ink)' }}
                  >
                    {item.countdownLabel}
                  </div>
                  <div className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                    {item.dateRangeLabel}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div
          style={{
            padding: '18px 12px',
            textAlign: 'center',
            fontSize: 13.5,
            color: 'var(--ink-muted)',
          }}
        >
          近期没有即将到来的假期
        </div>
      )}
    </section>
  );
};
