import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays } from '../icons';
import type { Exam, SemesterOption } from '../../data/types';
import {
  type HolidayOverride,
  type UpcomingHolidayItem,
  getUpcomingHolidays,
} from '../../data/calendarExtras';
import { HolidayDetailModal } from '../modals/HolidayDetailModal';

interface UpcomingHolidaysSectionProps {
  allSemesters: SemesterOption[];
  exams: Exam[];
  holidayOverrides: Record<string, HolidayOverride>;
  hiddenHolidayIds: string[];
  onHideHolidayNotice: (holiday: UpcomingHolidayItem) => void;
  onNavigateSettings: () => void;
}

export const UpcomingHolidaysSection: React.FC<UpcomingHolidaysSectionProps> = ({
  allSemesters,
  exams,
  holidayOverrides,
  hiddenHolidayIds,
  onHideHolidayNotice,
  onNavigateSettings,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedHoliday, setSelectedHoliday] = useState<UpcomingHolidayItem | null>(null);
  const [detailAnchorRect, setDetailAnchorRect] = useState<DOMRect | null>(null);
  const [detailSourceEl, setDetailSourceEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const holidays = useMemo(
    () =>
      getUpcomingHolidays(
        new Date(nowMs),
        allSemesters,
        exams,
        holidayOverrides,
        365,
        hiddenHolidayIds
      ),
    [nowMs, allSemesters, exams, holidayOverrides, hiddenHolidayIds]
  );

  // Keep detail modal in sync if the holiday list refreshes or the item gets hidden externally
  useEffect(() => {
    if (!selectedHoliday) return;
    const match = holidays.find((h) => h.id === selectedHoliday.id);
    if (!match) {
      setSelectedHoliday(null);
      return;
    }
    if (
      match.countdownLabel !== selectedHoliday.countdownLabel ||
      match.inProgress !== selectedHoliday.inProgress ||
      match.estimated !== selectedHoliday.estimated ||
      match.endDate !== selectedHoliday.endDate
    ) {
      setSelectedHoliday(match);
    }
  }, [holidays, selectedHoliday]);

  const handleOpenDetail = (item: UpcomingHolidayItem, el: HTMLElement) => {
    setDetailAnchorRect(el.getBoundingClientRect());
    setDetailSourceEl(el);
    setSelectedHoliday(item);
  };

  const handleHideFromModal = (item: UpcomingHolidayItem) => {
    setSelectedHoliday(null);
    onHideHolidayNotice(item);
  };

  const nextHoliday = holidays[0] ?? null;
  const restHolidays = nextHoliday ? holidays.slice(1) : [];

  return (
    <>
    <section className="prism-glass-panel" aria-label="即将到来的假期">
      <div className="section-head home-centered-head">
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
          <button
            type="button"
            className="prism-glass-panel-inner holiday-card-btn holiday-card-hero"
            data-holiday-state="next"
            data-holiday-id={nextHoliday.id}
            aria-label={`查看 ${nextHoliday.name} 假期详情，${nextHoliday.countdownLabel}`}
            onClick={(e) => handleOpenDetail(nextHoliday, e.currentTarget)}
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
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: 'var(--ink-muted)',
                }}
              >
                {nextHoliday.source === 'vacation' ? '寒暑假' : '法定节假日'}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink-primary)', lineHeight: 1.25 }}>
                {nextHoliday.name}
              </div>
              <div
                className="tabular-nums"
                style={{ fontSize: 15, fontWeight: 600, color: 'var(--emerald-ink)' }}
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
          </button>

          {restHolidays.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))',
                gap: 8,
                gridAutoRows: '1fr',
              }}
            >
              {restHolidays.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="prism-glass-panel-inner holiday-card-btn holiday-card-compact"
                  data-holiday-id={item.id}
                  aria-label={`查看 ${item.name} 假期详情，${item.countdownLabel}`}
                  onClick={(e) => handleOpenDetail(item, e.currentTarget)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6, width: '100%' }}>
                    <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-primary)', display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {item.name}
                      {item.estimated ? (
                        <span className="tag-pill cal-tag-amber" style={{ height: 18, padding: '0 6px', fontSize: 11 }}>
                          预计
                        </span>
                      ) : null}
                    </span>
                    {item.inProgress ? (
                      <span
                        className="tag-pill cal-tag-holiday"
                        style={{ height: 20, padding: '0 6px', fontSize: 11, flexShrink: 0 }}
                      >
                        进行中
                      </span>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--ink-muted)', flexShrink: 0 }}>
                        {item.source === 'vacation' ? '寒暑假' : '节假日'}
                      </span>
                    )}
                  </div>
                  <div
                    className="tabular-nums"
                    style={{ fontSize: 13, fontWeight: 600, color: 'var(--emerald-ink)' }}
                  >
                    {item.countdownLabel}
                  </div>
                  <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    {item.dateRangeLabel}
                  </div>
                </button>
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
          {hiddenHolidayIds.length > 0
            ? '当前所有即将到来的假期通知均已隐藏，可在设置中恢复。'
            : '近期没有即将到来的假期'}
        </div>
      )}

    </section>

      <HolidayDetailModal
        holiday={selectedHoliday}
        anchorRect={detailAnchorRect}
        sourceEl={detailSourceEl}
        onClose={() => setSelectedHoliday(null)}
        onHideNotice={handleHideFromModal}
      />
    </>
  );
};
