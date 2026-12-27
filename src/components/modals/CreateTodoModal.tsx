import React, { useEffect, useState } from 'react';
import { InPlaceModal } from '../motion/InPlaceModal';
import { GlassSelect } from '../ui/GlassSelect';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { toIsoDate } from '../../data/schedule';
import type { TodoItem } from '../../data/types';

export interface TodoDraft {
  id?: string;
  title: string;
  group: string;
  date: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  note?: string;
}

interface CreateTodoModalProps {
  open: boolean;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  groups: string[];
  defaultDate?: string;
  defaultGroup?: string;
  editingTodo?: TodoItem | null;
  initialDraft?: TodoDraft | null;
  onClose: () => void;
  onSubmit: (draft: TodoDraft) => void;
}

export const CreateTodoModal: React.FC<CreateTodoModalProps> = ({
  open,
  anchorRect,
  sourceEl,
  groups,
  defaultDate,
  defaultGroup,
  editingTodo,
  initialDraft,
  onClose,
  onSubmit,
}) => {
  const usableGroups = groups.filter((g) => g !== '全部');
  const fallbackGroup =
    (defaultGroup && usableGroups.includes(defaultGroup) ? defaultGroup : usableGroups[0]) ?? '未分组';
  const [title, setTitle] = useState('');
  const [group, setGroup] = useState(fallbackGroup);
  const [date, setDate] = useState(defaultDate ?? toIsoDate(new Date()));
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:30');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialDraft) {
      setTitle(initialDraft.title);
      setGroup(
        usableGroups.includes(initialDraft.group) ? initialDraft.group : fallbackGroup
      );
      setDate(initialDraft.date);
      setAllDay(initialDraft.allDay);
      setStartTime(initialDraft.startTime ?? '08:30');
      setEndTime(initialDraft.endTime ?? '09:30');
      setNote(initialDraft.note ?? '');
      setError('');
      return;
    }
    if (editingTodo) {
      setTitle(editingTodo.title);
      setGroup(
        usableGroups.includes(editingTodo.group) ? editingTodo.group : fallbackGroup
      );
      setDate(editingTodo.date);
      setAllDay(editingTodo.allDay);
      setStartTime(editingTodo.startTime ?? '08:30');
      setEndTime(editingTodo.endTime ?? '09:30');
      setNote(editingTodo.note ?? '');
      setError('');
      return;
    }
    setTitle('');
    setGroup(fallbackGroup);
    setDate(defaultDate ?? toIsoDate(new Date()));
    setAllDay(false);
    setStartTime('08:30');
    setEndTime('09:30');
    setNote('');
    setError('');
  }, [open, editingTodo, initialDraft, defaultDate, fallbackGroup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('请填写待办名称');
      return;
    }
    if (!allDay && endTime <= startTime) {
      setError('结束时间需晚于开始时间');
      return;
    }
    const targetId = initialDraft?.id ?? editingTodo?.id;
    onSubmit({
      ...(targetId ? { id: targetId } : {}),
      title: title.trim(),
      group,
      date,
      allDay,
      startTime: allDay ? undefined : startTime,
      endTime: allDay ? undefined : endTime,
      note: note.trim() || undefined,
    });
  };

  const isEditing = Boolean(initialDraft?.id ?? editingTodo?.id);

  return (
    <InPlaceModal
      open={open}
      title={isEditing ? '编辑待办' : '新建待办'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="form-field">
          <span className="form-label">名称</span>
          <input
            className="form-input"
            placeholder="例如：提交实验报告"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            autoFocus
          />
        </label>

        <div className="form-row-2">
          <div className="form-field">
            <span className="form-label">分组</span>
            <GlassSelect
              ariaLabel="待办分组"
              value={group}
              onChange={setGroup}
              options={usableGroups.map((g) => ({ value: g, label: g }))}
            />
          </div>

          <div className="form-field">
            <span className="form-label">日期</span>
            <GlassDatePicker
              ariaLabel="选择日期"
              value={date}
              onChange={setDate}
            />
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            borderRadius: 'var(--r-control)',
            background: 'var(--glass-subtle-bg)',
            border: '1px solid var(--divider)',
          }}
        >
          <span
            id="todo-all-day-label"
            className="form-label"
            style={{ color: 'var(--ink-primary)' }}
          >
            全天事项
          </span>
          <button
            type="button"
            role="switch"
            aria-labelledby="todo-all-day-label"
            aria-checked={allDay}
            className={`glass-switch ${allDay ? 'is-on' : ''}`}
            onClick={() => setAllDay((v) => !v)}
          >
            <span
              className="glass-switch-thumb"
              style={{
                transform: allDay ? 'translateX(18px)' : 'translateX(0)',
                transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          </button>
        </div>

        {!allDay ? (
          <div className="form-row-2">
            <label className="form-field">
              <span className="form-label">开始时间</span>
              <input
                type="time"
                className="form-input tabular-nums"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  if (error) setError('');
                }}
              />
            </label>
            <label className="form-field">
              <span className="form-label">结束时间</span>
              <input
                type="time"
                className="form-input tabular-nums"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  if (error) setError('');
                }}
              />
            </label>
          </div>
        ) : null}

        <label className="form-field">
          <span className="form-label">备注</span>
          <textarea
            className="form-textarea"
            placeholder="选填"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {error ? (
          <p style={{ fontSize: 13, color: 'var(--rose)', fontWeight: 500 }} role="alert">
            {error}
          </p>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="btn-glass" onClick={onClose}>
            <span>取消</span>
          </button>
          <button type="submit" className="btn-primary">
            <span>{isEditing ? '保存修改' : '保存待办'}</span>
          </button>
        </div>
      </form>
    </InPlaceModal>
  );
};
