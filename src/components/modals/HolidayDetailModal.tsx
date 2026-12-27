import React from 'react';
import { CalendarDays, Clock, Trash2 } from '../icons';
import type { UpcomingHolidayItem } from '../../data/calendarExtras';
import { InPlaceModal } from '../motion/InPlaceModal';

interface HolidayDetailModalProps {
  holiday: UpcomingHolidayItem | null;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  onClose: () => void;
  onHideNotice: (holiday: UpcomingHolidayItem) => void;
}

export const HolidayDetailModal: React.FC<HolidayDetailModalProps> = ({
  holiday,
  anchorRect,
  sourceEl,
  onClose,
  onHideNotice,
}) => {
  const sourceLabel = holiday?.source === 'vacation' ? '寒暑假' : '法定节假日';
  const certaintyLabel = holiday?.estimated
    ? '预计'
    : holiday?.source === 'legal'
      ? '已确定（法定节假日）'
      : '已确定';

  return (
    <InPlaceModal
      smoothExpand
      open={holiday !== null}
      title={holiday?.name ?? '假期详情'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={onClose}
    >
      {holiday ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <span className="tag-pill cal-tag-holiday" style={{ height: 24, padding: '0 10px', fontSize: 12 }}>
              {holiday.inProgress ? '进行中' : '未开始'}
            </span>
            <span
              className={`tag-pill ${holiday.estimated ? 'cal-tag-amber' : 'cal-tag-holiday'}`}
              style={{ height: 24, padding: '0 10px', fontSize: 12 }}
            >
              {certaintyLabel}
            </span>
            <span
              className="tag-pill"
              style={{
                height: 24,
                padding: '0 10px',
                fontSize: 12,
                background: 'var(--glass-subtle-bg)',
                color: 'var(--ink-secondary)',
                border: '1px solid var(--divider)',
              }}
            >
              {sourceLabel}
            </span>
          </div>

          <div
            className="tabular-nums"
            style={{
              padding: '12px 14px',
              borderRadius: 'var(--r-control)',
              background: 'var(--emerald-soft)',
              border: '1px solid rgba(16, 185, 129, 0.26)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--emerald-ink)' }}>
              {holiday.inProgress ? '当前假期状态' : '距离开始'}
            </span>
            <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--emerald-ink)' }}>
              {holiday.countdownLabel}
            </span>
          </div>

          <div
            className="tabular-nums"
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(86px, auto) minmax(0, 1fr)',
              gap: '10px 14px',
              padding: '12px 14px',
              borderRadius: 'var(--r-control)',
              background: 'var(--glass-subtle-bg)',
              border: '1px solid var(--divider)',
              fontSize: 13.5,
              lineHeight: 1.5,
            }}
          >
            <span style={{ color: 'var(--ink-muted)' }}>来源类型</span>
            <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{sourceLabel}</span>

            <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <CalendarDays size={13} aria-hidden="true" />
              开始日期
            </span>
            <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
              {holiday.startDate.replace(/-/g, '/')}
              {holiday.startTime ? ` ${holiday.startTime}` : ''}
            </span>

            <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <CalendarDays size={13} aria-hidden="true" />
              结束日期
            </span>
            <span style={{ fontWeight: 600, color: holiday.endDate ? 'var(--ink-primary)' : 'var(--ink-muted)' }}>
              {holiday.endDate ? holiday.endDate.replace(/-/g, '/') : '结束日期待定'}
            </span>

            <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Clock size={13} aria-hidden="true" />
              日期范围
            </span>
            <span style={{ color: 'var(--ink-primary)' }}>{holiday.dateRangeLabel}</span>

            <span style={{ color: 'var(--ink-muted)' }}>确认状态</span>
            <span style={{ color: 'var(--ink-primary)' }}>
              {holiday.estimated
                ? '预计（尚未与系统锚点确认一致）'
                : holiday.source === 'legal'
                  ? '已确定（法定节假日）'
                  : '已确定'}
            </span>
          </div>

          <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', lineHeight: 1.55 }}>
            删除本假期通知仅在主页「假期倒计时」列表中隐藏此条目，不会影响日历节假日显示、假期设置、纪念日或调休。你随时可以在「设置 → 已隐藏的假期通知」中恢复显示。
          </div>

          <div className="modal-actions" style={{ marginTop: 4, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-danger"
              onClick={() => onHideNotice(holiday)}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>删除本假期通知</span>
            </button>
            <button type="button" className="btn-glass" onClick={onClose}>
              <span>关闭</span>
            </button>
          </div>
        </div>
      ) : null}
    </InPlaceModal>
  );
};
