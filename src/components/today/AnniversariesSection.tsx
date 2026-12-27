import React, { useEffect, useState } from 'react';
import { CalendarDays, Sparkles } from '../icons';
import { type AnniversaryItem, getAnniversaryTiming } from '../../data/calendarExtras';

interface AnniversariesSectionProps {
  anniversaries: AnniversaryItem[];
  onNavigateSettings: () => void;
}

export const AnniversariesSection: React.FC<AnniversariesSectionProps> = ({
  anniversaries,
  onNavigateSettings,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section className="prism-glass-panel" aria-label="纪念日">
      <div className="section-head home-centered-head">
        <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <Sparkles size={15} aria-hidden="true" />
          纪念日
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="section-meta tabular-nums">{anniversaries.length} 个</span>
          <button
            type="button"
            className="btn-glass"
            style={{ height: 30, padding: '0 10px', fontSize: 12 }}
            onClick={onNavigateSettings}
          >
            <span>管理</span>
          </button>
        </div>
      </div>

      {anniversaries.length > 0 ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))',
            gap: 10,
            padding: '2px 4px 4px',
          }}
        >
          {anniversaries.map((item) => {
            const timing = getAnniversaryTiming(item, now);
            return (
              <div
                key={item.id}
                className="prism-glass-panel-inner"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 6,
                  padding: '12px 14px',
                  background: 'var(--glass-subtle-bg)',
                  border: '1px solid var(--divider)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink-primary)' }}>
                    {item.name}
                  </span>
                  <span
                    className={`tag-pill ${timing.isToday ? 'cal-tag-amber' : 'cal-tag-anniv'}`}
                    style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}
                  >
                    {timing.isToday ? '就是今天' : timing.repeatLabel}
                  </span>
                </div>

                <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <CalendarDays size={12} aria-hidden="true" />
                  <span>{timing.displayDate}</span>
                </div>

                <div
                  className="tabular-nums"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center', flexWrap: 'wrap',
                    gap: 8,
                    marginTop: 2,
                    fontSize: 12.5,
                  }}
                >
                  <span style={{ color: 'var(--ink-secondary)' }}>{timing.prevLabel}</span>
                  <span
                    style={{
                      fontWeight: 700,
                      color: timing.isToday ? 'var(--amber-ink)' : 'var(--accent-ink)',
                    }}
                  >
                    {timing.nextLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: '18px 12px',
            fontSize: 13.5,
            color: 'var(--ink-muted)',
            flexWrap: 'wrap',
          }}
        >
          <span>还没有纪念日 · 可在设置中添加</span>
          <button
            type="button"
            className="btn-glass"
            style={{ height: 28, padding: '0 10px', fontSize: 12 }}
            onClick={onNavigateSettings}
          >
            <span>前往设置</span>
          </button>
        </div>
      )}
    </section>
  );
};
