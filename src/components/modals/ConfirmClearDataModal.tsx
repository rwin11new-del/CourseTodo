import React from 'react';
import { AlertTriangle } from '../icons';
import { InPlaceModal } from '../motion/InPlaceModal';

export type ClearDataKind = 'todos' | 'exams';

export interface ClearDataTarget {
  kind: ClearDataKind;
  count: number;
}

interface ConfirmClearDataModalProps {
  target: ClearDataTarget | null;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  onCancel: () => void;
  onConfirm: (target: ClearDataTarget) => void;
}

export const ConfirmClearDataModal: React.FC<ConfirmClearDataModalProps> = ({
  target,
  anchorRect,
  sourceEl,
  onCancel,
  onConfirm,
}) => {
  const isTodos = target?.kind === 'todos';
  const title = isTodos ? '删除所有待办' : '删除所有考试';

  return (
    <InPlaceModal
      open={target !== null}
      title={title}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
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
              {isTodos ? (
                <span>
                  确定清空全部 <strong>{target.count} 条待办</strong>吗？
                  将永久删除各分组内及批量生成的全部待办，此操作不可撤销。
                </span>
              ) : (
                <span>
                  确定清空全部 <strong>{target.count} 场考试</strong>记录吗？
                  将永久删除所有已添加的考试信息，此操作不可撤销。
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
            {isTodos
              ? '将保留待办分组名称；课表、考试、考试类型、纪念日、假期设置、调休、提醒设置等其他数据不受影响。'
              : '将保留考试类型设置（内置与自定义）；课表、待办、纪念日、假期设置、调休、提醒设置等其他数据不受影响。'}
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
              <span>{isTodos ? '确认清空待办' : '确认清空考试'}</span>
            </button>
          </div>
        </div>
      ) : null}
    </InPlaceModal>
  );
};
