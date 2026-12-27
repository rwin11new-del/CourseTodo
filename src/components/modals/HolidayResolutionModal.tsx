import React from 'react';
import { AlertTriangle, CalendarDays } from '../icons';
import type { HolidayResolution, ResolvedVacation } from '../../data/calendarExtras';
import { InPlaceModal } from '../motion/InPlaceModal';

interface HolidayResolutionModalProps {
  open: boolean;
  semesterLabel: string;
  resolved: ResolvedVacation | null;
  anchorRect?: DOMRect | null;
  sourceEl?: HTMLElement | null;
  onResolve: (choice: HolidayResolution) => void;
  onClose: () => void;
}

function fmtOptRange(start: string | null, startTime: string | undefined, end: string | null): string {
  const s = start ? `${start.replace(/-/g, '/')}${startTime ? ` ${startTime}` : ''}` : '待定';
  const e = end ? end.replace(/-/g, '/') : '结束日期待定';
  return `开始：${s} · 结束：${e}`;
}

export const HolidayResolutionModal: React.FC<HolidayResolutionModalProps> = ({
  open,
  semesterLabel,
  resolved,
  anchorRect = null,
  sourceEl = null,
  onResolve,
  onClose,
}) => {
  if (!resolved || !resolved.conflictOptions) {
    return (
      <InPlaceModal
        open={false}
        title="确认假期时间"
        anchorRect={anchorRect}
        sourceEl={sourceEl}
        onClose={onClose}
      >
        <div />
      </InPlaceModal>
    );
  }

  const { examAnchor, nextSemesterStart, userStartDate, userEndDate, conflictOptions } = resolved;

  return (
    <InPlaceModal
      open={open}
      title="假期日期存在差异，请选择以哪项为准"
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={onClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-error-banner" role="alert">
          <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span style={{ lineHeight: 1.5 }}>
            学期「{semesterLabel}」填写的预计日期与系统记录不一致（仅比较年月日）。请选择要采用的基准，确认后将移除「预计」标记并保存。
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: '10px 12px',
            borderRadius: 'var(--r-control)',
            background: 'var(--glass-subtle-bg)',
            border: '1px solid var(--divider)',
            fontSize: 12.5,
            color: 'var(--ink-secondary)',
          }}
          className="tabular-nums"
        >
          <div>
            预计日期：开始 {userStartDate ? userStartDate.replace(/-/g, '/') : '未填'} · 结束{' '}
            {userEndDate ? userEndDate.replace(/-/g, '/') : '未填'}
          </div>
          {examAnchor ? (
            <div>
              期末考试结束：{examAnchor.date.replace(/-/g, '/')} {examAnchor.startTime}（{examAnchor.examName}）
            </div>
          ) : null}
          {nextSemesterStart ? (
            <div>
              下一学期开学：{nextSemesterStart.date.replace(/-/g, '/')}（{nextSemesterStart.semesterLabel}）
            </div>
          ) : null}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="btn-glass pressable"
            style={{
              height: 'auto',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 4,
              textAlign: 'left',
            }}
            onClick={() => onResolve('exam-end')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14.5, fontWeight: 700, color: 'var(--ink-primary)' }}>
              <CalendarDays size={15} aria-hidden="true" />
              以考试结束时间为准
            </span>
            <span className="tabular-nums" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              {fmtOptRange(
                conflictOptions.examEnd.startDate,
                conflictOptions.examEnd.startTime,
                conflictOptions.examEnd.endDate
              )}
            </span>
          </button>

          <button
            type="button"
            className="btn-glass pressable"
            style={{
              height: 'auto',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 4,
              textAlign: 'left',
            }}
            onClick={() => onResolve('next-semester')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14.5, fontWeight: 700, color: 'var(--ink-primary)' }}>
              <CalendarDays size={15} aria-hidden="true" />
              以下一学期开学时间为准
            </span>
            <span className="tabular-nums" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              {fmtOptRange(
                conflictOptions.nextSemester.startDate,
                conflictOptions.nextSemester.startTime,
                conflictOptions.nextSemester.endDate
              )}
            </span>
          </button>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-glass" onClick={onClose}>
            <span>稍后决定</span>
          </button>
        </div>
      </div>
    </InPlaceModal>
  );
};
