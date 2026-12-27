import React, { useEffect, useState } from 'react';
import { AlertTriangle, CalendarDays, Clock, Edit3, Sparkles, Trash2 } from '../icons';
import type { TodoItem } from '../../data/types';
import { InPlaceModal } from '../motion/InPlaceModal';

interface TodoDetailModalProps {
  todo: TodoItem | null;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  readOnly?: boolean;
  onClose: () => void;
  onGoToCalendar?: (todo: TodoItem) => void;
  onEdit?: (todo: TodoItem, sourceEl: HTMLElement | null) => void;
  onDelete?: (id: string) => void;
}

export const TodoDetailModal: React.FC<TodoDetailModalProps> = ({
  todo,
  anchorRect,
  sourceEl,
  readOnly = false,
  onClose,
  onGoToCalendar,
  onEdit,
  onDelete,
}) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    setConfirmingDelete(false);
  }, [todo?.id]);

  const handleClose = () => {
    setConfirmingDelete(false);
    onClose();
  };

  return (
    <InPlaceModal
      open={todo !== null}
      title={confirmingDelete ? '确认删除待办' : '待办详情'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={handleClose}
    >
      {todo ? (
        confirmingDelete && !readOnly && onDelete ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-error-banner" role="alert" style={{ alignItems: 'flex-start' }}>
              <AlertTriangle
                size={17}
                aria-hidden="true"
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, lineHeight: 1.55 }}>
                <span>
                  确认删除待办「<strong>{todo.title}</strong>」？
                </span>
                <span>删除后不可恢复，将从今日待办、待办页与日历同步移除。</span>
              </div>
            </div>

            <div className="modal-actions" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn-glass"
                onClick={() => setConfirmingDelete(false)}
              >
                <span>取消</span>
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  const id = todo.id;
                  setConfirmingDelete(false);
                  onDelete(id);
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>确认删除</span>
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  fontSize: 19,
                  fontWeight: 700,
                  color: 'var(--ink-primary)',
                  lineHeight: 1.35,
                  wordBreak: 'break-word',
                  opacity: todo.done ? 0.65 : 1,
                }}
              >
                {todo.title}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span
                  className="tag-pill cal-todo-pill"
                  style={{ height: 24, padding: '0 10px', fontSize: 12 }}
                >
                  待办 · {todo.group}
                </span>
                <span
                  className={`tag-pill ${todo.allDay ? 'cal-todo-pill-allday' : 'cal-todo-pill'}`}
                  style={{ height: 24, padding: '0 10px', fontSize: 12 }}
                >
                  {todo.allDay ? '全天' : '时段待办'}
                </span>
                {todo.done ? (
                  <span className="done-stamp-pill" style={{ height: 24, padding: '0 10px', fontSize: 12 }}>
                    <Sparkles size={12} aria-hidden="true" />
                    已完成{todo.doneAt ? ` · ${todo.doneAt}` : ''}
                  </span>
                ) : (
                  <span
                    className="tag-pill"
                    style={{
                      height: 24,
                      padding: '0 10px',
                      fontSize: 12,
                      background: 'var(--slate-tag-soft)',
                      color: 'var(--slate-tag)',
                    }}
                  >
                    待完成
                  </span>
                )}
              </div>
            </div>

            <div
              className="tabular-nums"
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(74px, auto) minmax(0, 1fr)',
                gap: '10px 14px',
                padding: '12px 14px',
                borderRadius: 'var(--r-control)',
                background: 'var(--glass-subtle-bg)',
                border: '1px solid var(--divider)',
                fontSize: 13.5,
                lineHeight: 1.5,
              }}
            >
              <span style={{ color: 'var(--ink-muted)' }}>所属分组</span>
              <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{todo.group}</span>

              <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CalendarDays size={13} aria-hidden="true" />
                日期
              </span>
              <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{todo.date}</span>

              <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Clock size={13} aria-hidden="true" />
                时间
              </span>
              <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                {todo.allDay ? '全天' : `${todo.startTime}–${todo.endTime}`}
              </span>

              <span style={{ color: 'var(--ink-muted)' }}>备注</span>
              <span
                className="selectable-body"
                style={{
                  color: todo.note ? 'var(--ink-primary)' : 'var(--ink-muted)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {todo.note || '暂无备注'}
              </span>

              <span style={{ color: 'var(--ink-muted)' }}>状态</span>
              <span style={{ color: todo.done ? 'var(--emerald-ink)' : 'var(--ink-primary)', fontWeight: 600 }}>
                {todo.done ? (todo.doneAt ? `已完成（完成于 ${todo.doneAt}）` : '已完成') : '待完成'}
              </span>
            </div>

            {readOnly ? (
              <div className="modal-actions" style={{ marginTop: 4 }}>
                <button type="button" className="btn-glass" onClick={handleClose}>
                  <span>关闭</span>
                </button>
                {onGoToCalendar ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      const target = todo;
                      handleClose();
                      onGoToCalendar(target);
                    }}
                  >
                    <CalendarDays size={14} aria-hidden="true" />
                    <span>前往日历修改</span>
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="modal-actions" style={{ marginTop: 4, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                {onDelete ? (
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>删除待办</span>
                  </button>
                ) : (
                  <span />
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {onEdit ? (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        const target = todo;
                        const origin = sourceEl;
                        setConfirmingDelete(false);
                        onEdit(target, origin);
                      }}
                    >
                      <Edit3 size={14} aria-hidden="true" />
                      <span>编辑待办</span>
                    </button>
                  ) : null}
                  <button type="button" className="btn-glass" onClick={handleClose}>
                    <span>关闭</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      ) : null}
    </InPlaceModal>
  );
};
