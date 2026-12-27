import React, { useEffect, useState } from 'react';
import { InPlaceModal } from '../motion/InPlaceModal';
import { toIsoDate } from '../../data/schedule';

export interface TodoDraft {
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
  onClose: () => void;
  onSubmit: (draft: TodoDraft) => void;
}

export const CreateTodoModal: React.FC<CreateTodoModalProps> = ({
  open,
  anchorRect,
  sourceEl,
  groups,
  defaultDate,
  onClose,
  onSubmit,
}) => {
  const usableGroups = groups.filter((g) => g !== '全部');
  const [title, setTitle] = useState('');
  const [group, setGroup] = useState(usableGroups[0] ?? '课程作业');
  const [date, setDate] = useState(defaultDate ?? toIsoDate(new Date()));
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:30');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTitle('');
      setGroup(usableGroups[0] ?? '课程作业');
      setDate(defaultDate ?? toIsoDate(new Date()));
      setAllDay(false);
      setStartTime('08:30');
      setEndTime('09:30');
      setNote('');
      setError('');
    }
  }, [open, defaultDate]);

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
    onSubmit({
      title: title.trim(),
      group,
      date,
      allDay,
      startTime: allDay ? undefined : startTime,
      endTime: allDay ? undefined : endTime,
      note: note.trim() || undefined,
    });
  };

  return (
    <InPlaceModal
      open={open}
      title="新建待办"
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
          <label className="form-field">
            <span className="form-label">分组</span>
            <select
              className="form-input"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            >
              {usableGroups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span className="form-label">日期</span>
            <input
              type="date"
              className="form-input tabular-nums"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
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
          <span className="form-label" style={{ color: 'var(--ink-primary)' }}>
            全天事项
          </span>
          <button
            type="button"
            role="switch"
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
                onChange={(e) => setStartTime(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span className="form-label">结束时间</span>
              <input
                type="time"
                className="form-input tabular-nums"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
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
            取消
          </button>
          <button type="submit" className="btn-primary">
            保存待办
          </button>
        </div>
      </form>
    </InPlaceModal>
  );
};
