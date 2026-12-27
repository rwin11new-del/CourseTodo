import React from 'react';
import { AlertTriangle } from '../icons';
import type { SemesterOption } from '../../data/types';
import { InPlaceModal } from '../motion/InPlaceModal';

export type DeleteTimetableTarget =
  | {
      mode: 'single';
      semester: SemesterOption;
      courseCount: number;
      overrideCount: number;
    }
  | {
      mode: 'all';
      semesterCount: number;
      courseCount: number;
      overrideCount: number;
    };

interface ConfirmDeleteTimetableModalProps {
  target: DeleteTimetableTarget | null;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  fallbackFocusRef?: React.RefObject<HTMLElement | null>;
  onCancel: () => void;
  onConfirm: (target: DeleteTimetableTarget) => void;
}

export const ConfirmDeleteTimetableModal: React.FC<ConfirmDeleteTimetableModalProps> = ({
  target,
  anchorRect,
  sourceEl,
  fallbackFocusRef,
  onCancel,
  onConfirm,
}) => {
  const isAll = target?.mode === 'all';
  const title = isAll ? '删除全部课表' : '删除课表';

  return (
    <InPlaceModal
      open={target !== null}
      title={title}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      fallbackFocusRef={fallbackFocusRef}
      onClose={onCancel}
    >
      {target ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-error-banner" role="alert" style={{ alignItems: 'flex-start' }}>
            <AlertTriangle
              size={17}
              aria-hidden="true"
              style={{ flexShrink: 0, marginTop: 2 }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, lineHeight: 1.55 }}>
              {target.mode === 'all' ? (
                <span>
                  确定删除<strong>全部 {target.semesterCount} 个学期</strong>的课表吗？
                  将永久移除共 <strong>{target.courseCount} 门课程</strong>
                  以及 <strong>{target.overrideCount} 条</strong>关联的调课、停课、补课记录。
                  此操作不可撤销。
                </span>
              ) : (
                <span>
                  确定删除学期「<strong>{target.semester.label || target.semester.termCode}</strong>」的课表吗？
                  将永久移除该学期的 <strong>{target.courseCount} 门课程</strong>
                  以及 <strong>{target.overrideCount} 条</strong>关联的调课、停课、补课记录。
                  此操作不可撤销。
                </span>
              )}
            </div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--r-control)',
              background: 'var(--glass-subtle-bg)',
              border: '1px solid var(--divider)',
              fontSize: 13,
              color: 'var(--ink-secondary)',
              lineHeight: 1.55,
            }}
          >
            纪念日、假期设置、调休、待办、考试、提醒等其他数据不受影响，将继续保留。
          </div>

          <div className="modal-actions" style={{ marginTop: 4 }}>
            <button type="button" className="btn-glass" onClick={onCancel}>
              <span>取消</span>
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => onConfirm(target)}
            >
              <span>{isAll ? '确认删除全部' : '确认删除'}</span>
            </button>
          </div>
        </div>
      ) : null}
    </InPlaceModal>
  );
};
