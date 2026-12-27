import React, { useEffect, useMemo, useState } from 'react';
import { InPlaceModal } from '../motion/InPlaceModal';
import { SegmentedDroplet } from '../motion/SegmentedDroplet';
import { GlassSelect } from '../ui/GlassSelect';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { WEEKDAY_SHORT, toIsoDate } from '../../data/schedule';
import {
  type BatchWeekParity,
  MAX_BATCH_TODOS,
  generateBatchTodoDates,
} from '../../data/todos';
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

export interface TodoBatchDraft {
  title: string;
  group: string;
  startDate: string;
  endDate: string;
  parity: BatchWeekParity;
  weekdays: number[];
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  note?: string;
  dates: string[];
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
  initialBatchDraft?: TodoBatchDraft | null;
  onClose: () => void;
  onSubmit: (draft: TodoDraft) => void;
  onSubmitBatch?: (draft: TodoBatchDraft) => void;
}

const MODE_OPTIONS: Array<{ value: 'single' | 'batch'; label: string }> = [
  { value: 'single', label: '普通' },
  { value: 'batch', label: '批量' },
];

const PARITY_OPTIONS: Array<{ value: BatchWeekParity; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'odd', label: '单周' },
  { value: 'even', label: '双周' },
];

export const CreateTodoModal: React.FC<CreateTodoModalProps> = ({
  open,
  anchorRect,
  sourceEl,
  groups,
  defaultDate,
  defaultGroup,
  editingTodo,
  initialDraft,
  initialBatchDraft,
  onClose,
  onSubmit,
  onSubmitBatch,
}) => {
  const usableGroups = groups.filter((g) => g !== '全部');
  const fallbackGroup =
    (defaultGroup && usableGroups.includes(defaultGroup) ? defaultGroup : usableGroups[0]) ?? '未分组';
  const todayIso = toIsoDate(new Date());

  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [title, setTitle] = useState('');
  const [group, setGroup] = useState(fallbackGroup);
  const [date, setDate] = useState(defaultDate ?? todayIso);
  const [startDate, setStartDate] = useState(defaultDate ?? todayIso);
  const [endDate, setEndDate] = useState(defaultDate ?? todayIso);
  const [parity, setParity] = useState<BatchWeekParity>('all');
  const [weekdays, setWeekdays] = useState<number[]>([3]);
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:30');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const isEditing = Boolean(initialDraft?.id ?? editingTodo?.id);

  useEffect(() => {
    if (!open) return;
    if (initialBatchDraft && !editingTodo) {
      setMode('batch');
      setTitle(initialBatchDraft.title);
      setGroup(
        usableGroups.includes(initialBatchDraft.group) ? initialBatchDraft.group : fallbackGroup
      );
      setStartDate(initialBatchDraft.startDate);
      setEndDate(initialBatchDraft.endDate);
      setParity(initialBatchDraft.parity);
      setWeekdays(initialBatchDraft.weekdays);
      setAllDay(initialBatchDraft.allDay);
      setStartTime(initialBatchDraft.startTime ?? '13:00');
      setEndTime(initialBatchDraft.endTime ?? '15:00');
      setNote(initialBatchDraft.note ?? '');
      setError('');
      return;
    }
    if (initialDraft) {
      setMode('single');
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
      setMode('single');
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
    setMode('single');
    setTitle('');
    setGroup(fallbackGroup);
    setDate(defaultDate ?? todayIso);
    setStartDate(defaultDate ?? todayIso);
    setEndDate(defaultDate ?? todayIso);
    setParity('all');
    setWeekdays([3]);
    setAllDay(false);
    setStartTime('08:30');
    setEndTime('09:30');
    setNote('');
    setError('');
  }, [open, editingTodo, initialDraft, initialBatchDraft, defaultDate, fallbackGroup]);

  const previewDates = useMemo(() => {
    if (isEditing || mode !== 'batch') return [];
    return generateBatchTodoDates({ startDate, endDate, parity, weekdays });
  }, [isEditing, mode, startDate, endDate, parity, weekdays]);

  const batchTooLarge = previewDates.length > MAX_BATCH_TODOS;
  const batchRangeInvalid = !isEditing && mode === 'batch' && endDate < startDate;

  const toggleWeekday = (wd: number) => {
    setWeekdays((prev) =>
      prev.includes(wd) ? prev.filter((x) => x !== wd) : [...prev, wd].sort((a, b) => a - b)
    );
    if (error) setError('');
  };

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

    if (!isEditing && mode === 'batch') {
      if (batchRangeInvalid) {
        setError('结束日期不能早于开始日期');
        return;
      }
      if (weekdays.length === 0) {
        setError('请至少选择一个星期');
        return;
      }
      if (previewDates.length === 0) {
        setError('当前条件下可生成 0 条待办，请调整区间或星期');
        return;
      }
      if (batchTooLarge) {
        setError(`单次批量创建最多 ${MAX_BATCH_TODOS} 条，请缩小日期范围`);
        return;
      }
      onSubmitBatch?.({
        title: title.trim(),
        group,
        startDate,
        endDate,
        parity,
        weekdays,
        allDay,
        startTime: allDay ? undefined : startTime,
        endTime: allDay ? undefined : endTime,
        note: note.trim() || undefined,
        dates: previewDates,
      });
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

  const submitDisabled =
    !isEditing &&
    mode === 'batch' &&
    (batchRangeInvalid || previewDates.length === 0 || batchTooLarge);

  return (
    <InPlaceModal
      open={open}
      title={isEditing ? '编辑待办' : '新建待办'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={handleSubmit}>
        {!isEditing ? (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <SegmentedDroplet<'single' | 'batch'>
              ariaLabel="新建待办模式"
              value={mode}
              onChange={(next) => {
                setMode(next);
                if (error) setError('');
              }}
              options={MODE_OPTIONS}
            />
          </div>
        ) : null}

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

        {!isEditing && mode === 'batch' ? (
          <>
            <div className="form-field">
              <span className="form-label">分组</span>
              <GlassSelect
                ariaLabel="待办分组"
                value={group}
                onChange={setGroup}
                options={usableGroups.map((g) => ({ value: g, label: g }))}
              />
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <span className="form-label">开始日期</span>
                <GlassDatePicker
                  ariaLabel="批量开始日期"
                  value={startDate}
                  onChange={(v) => {
                    setStartDate(v);
                    if (error) setError('');
                  }}
                />
              </div>
              <div className="form-field">
                <span className="form-label">结束日期</span>
                <GlassDatePicker
                  ariaLabel="批量结束日期"
                  value={endDate}
                  onChange={(v) => {
                    setEndDate(v);
                    if (error) setError('');
                  }}
                />
              </div>
            </div>

            <div className="form-field">
              <span className="form-label">单双周（开始日所在自然周为第 1 周 / 单周）</span>
              <div style={{ display: 'flex' }}>
                <SegmentedDroplet<BatchWeekParity>
                  ariaLabel="单双周"
                  value={parity}
                  onChange={setParity}
                  options={PARITY_OPTIONS}
                />
              </div>
            </div>

            <div className="form-field">
              <span className="form-label">每周几</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {WEEKDAY_SHORT.map((label, idx) => {
                  const wd = idx + 1;
                  const active = weekdays.includes(wd);
                  return (
                    <button
                      key={wd}
                      type="button"
                      aria-pressed={active}
                      aria-label={`周${label}`}
                      className={active ? 'btn-primary' : 'btn-glass'}
                      style={{
                        width: 36,
                        height: 36,
                        padding: 0,
                        borderRadius: 999,
                        fontSize: 13,
                      }}
                      onClick={() => toggleWeekday(wd)}
                    >
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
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
        )}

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

        {!isEditing && mode === 'batch' ? (
          <div
            role="status"
            aria-live="polite"
            className={`tag-pill tabular-nums ${
              batchRangeInvalid || batchTooLarge || previewDates.length === 0
                ? 'cal-tag-amber'
                : 'cal-tag-holiday'
            }`}
            style={{ alignSelf: 'flex-start', height: 28, padding: '0 12px', fontSize: 13 }}
          >
            {batchRangeInvalid
              ? '结束日期不能早于开始日期'
              : batchTooLarge
                ? `超出上限（最多 ${MAX_BATCH_TODOS} 条），请缩小范围`
                : `将生成 ${previewDates.length} 条待办`}
          </div>
        ) : null}

        {error ? (
          <p style={{ fontSize: 13, color: 'var(--rose)', fontWeight: 500 }} role="alert">
            {error}
          </p>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="btn-glass" onClick={onClose}>
            <span>取消</span>
          </button>
          <button type="submit" className="btn-primary" disabled={submitDisabled}>
            <span>
              {isEditing
                ? '保存修改'
                : mode === 'batch'
                  ? `批量创建（${batchTooLarge ? MAX_BATCH_TODOS + '+' : previewDates.length} 条）`
                  : '保存待办'}
            </span>
          </button>
        </div>
      </form>
    </InPlaceModal>
  );
};
