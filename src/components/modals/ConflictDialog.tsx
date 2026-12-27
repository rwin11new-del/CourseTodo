import React from 'react';
import { AlertTriangle } from '../icons';
import type { ConflictItem } from '../../data/types';
import { InPlaceModal } from '../motion/InPlaceModal';

interface ConflictDialogProps {
  open: boolean;
  conflicts: ConflictItem[];
  pendingTitle: string;
  mode?: 'create' | 'edit';
  batchCount?: number;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConflictDialog: React.FC<ConflictDialogProps> = ({
  open,
  conflicts,
  pendingTitle,
  mode = 'create',
  batchCount,
  onCancel,
  onConfirm,
}) => {
  const isEdit = mode === 'edit';
  const isBatch = typeof batchCount === 'number' && batchCount > 1;
  return (
    <InPlaceModal open={open} title="发现时间冲突" onClose={onCancel}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 'var(--r-control)',
            background: 'var(--amber-soft)',
            color: 'var(--amber-ink)',
            fontSize: 13.5,
            fontWeight: 500,
          }}
        >
          <AlertTriangle size={17} style={{ flexShrink: 0 }} />
          <span>
            「{pendingTitle}」与以下安排重叠（共 {conflicts.length} 项），确认后仍会
            {isBatch ? `创建全部 ${batchCount} 条` : isEdit ? '保存' : '创建'}。
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
          {conflicts.map((item) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 'var(--r-panel-inner)',
                background: 'var(--glass-subtle-bg)',
                border: '1px solid var(--divider)',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-primary)' }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                  {item.detail}
                </div>
              </div>
              <span
                className="tag-pill tabular-nums"
                style={{
                  background: item.kind === 'course' ? 'var(--accent-soft)' : 'var(--emerald-soft)',
                  color: item.kind === 'course' ? 'var(--accent-ink)' : 'var(--emerald-ink)',
                }}
              >
                {item.timeRange}
              </span>
            </div>
          ))}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-glass" onClick={onCancel}>
            <span>返回修改</span>
          </button>
          <button type="button" className="btn-primary" onClick={onConfirm}>
            <span>{isBatch ? `仍要创建（${batchCount} 条）` : isEdit ? '仍要保存' : '仍要创建'}</span>
          </button>
        </div>
      </div>
    </InPlaceModal>
  );
};
