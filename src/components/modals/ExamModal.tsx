import React, { useEffect, useState } from 'react';
import { AlertTriangle } from '../icons';
import type { Exam } from '../../data/types';
import {
  DEFAULT_EXAM_TYPE,
  addHoursToLocalDateTime,
  formatExamDateLabel,
  getExamEffectiveDeadline,
  isValidExamTime,
  isValidIsoDate,
  normalizeExamType,
  parseExamTimestamp,
} from '../../data/exams';
import { toIsoDate, addDays } from '../../data/schedule';
import { InPlaceModal } from '../motion/InPlaceModal';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { GlassSelect } from '../ui/GlassSelect';
import { GlassTimePicker } from '../ui/GlassTimePicker';

export interface ExamDraft {
  id?: string;
  name: string;
  date: string;
  startTime: string;
  location: string;
  type: string;
  deadlineDate?: string;
  deadlineTime?: string;
  seatNumber?: string;
  campus?: string;
  note?: string;
}

interface ExamModalProps {
  open: boolean;
  editingExam: Exam | null;
  examTypes: string[];
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  onClose: () => void;
  onSubmit: (draft: ExamDraft) => void;
}

export const ExamModal: React.FC<ExamModalProps> = ({
  open,
  editingExam,
  examTypes,
  anchorRect,
  sourceEl,
  onClose,
  onSubmit,
}) => {
  const defaultDate = () => toIsoDate(addDays(new Date(), 3));
  const [name, setName] = useState('');
  const [type, setType] = useState(DEFAULT_EXAM_TYPE);
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [deadlineDate, setDeadlineDate] = useState(defaultDate);
  const [deadlineTime, setDeadlineTime] = useState('11:00');
  const [deadlineTouched, setDeadlineTouched] = useState(false);
  const [location, setLocation] = useState('');
  const [seatNumber, setSeatNumber] = useState('');
  const [campus, setCampus] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const typeOptions = React.useMemo(() => {
    const base = examTypes.length > 0 ? [...examTypes] : ['半期考试', '期末考试'];
    if (type && !base.includes(type)) base.push(type);
    return base.map((t) => ({ value: t, label: t }));
  }, [examTypes, type]);

  useEffect(() => {
    if (!open) return;
    if (editingExam) {
      const effDl = getExamEffectiveDeadline(editingExam);
      setName(editingExam.name);
      setType(normalizeExamType(editingExam.type));
      setDate(editingExam.date);
      setStartTime(editingExam.startTime);
      setDeadlineDate(effDl.date || editingExam.date);
      setDeadlineTime(effDl.time || '11:00');
      setDeadlineTouched(true);
      setLocation(editingExam.location);
      setSeatNumber(editingExam.seatNumber ?? '');
      setCampus(editingExam.campus ?? '');
      setNote(editingExam.note ?? '');
    } else {
      const d = defaultDate();
      const plus2 = addHoursToLocalDateTime(d, '09:00', 2);
      setName('');
      setType(DEFAULT_EXAM_TYPE);
      setDate(d);
      setStartTime('09:00');
      setDeadlineDate(plus2.date);
      setDeadlineTime(plus2.time);
      setDeadlineTouched(false);
      setLocation('');
      setSeatNumber('');
      setCampus('');
      setNote('');
    }
    setError('');
  }, [open, editingExam]);

  const handleStartDateChange = (nextDate: string) => {
    setDate(nextDate);
    if (!deadlineTouched && isValidIsoDate(nextDate) && isValidExamTime(startTime)) {
      const plus2 = addHoursToLocalDateTime(nextDate, startTime, 2);
      setDeadlineDate(plus2.date);
      setDeadlineTime(plus2.time);
    }
    if (error) setError('');
  };

  const handleStartTimeChange = (nextTime: string) => {
    setStartTime(nextTime);
    if (!deadlineTouched && isValidIsoDate(date) && isValidExamTime(nextTime)) {
      const plus2 = addHoursToLocalDateTime(date, nextTime, 2);
      setDeadlineDate(plus2.date);
      setDeadlineTime(plus2.time);
    }
    if (error) setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanDate = date.trim();
    const cleanTime = startTime.trim();
    const cleanDlDate = deadlineDate.trim();
    const cleanDlTime = deadlineTime.trim();
    const cleanLocation = location.trim();
    const cleanSeat = seatNumber.trim();
    const cleanCampus = campus.trim();
    const cleanNote = note.trim();

    if (!cleanName) {
      setError('请填写考试科目');
      return;
    }
    if (!isValidIsoDate(cleanDate)) {
      setError('请选择合法的考试日期（YYYY-MM-DD）');
      return;
    }
    if (!isValidExamTime(cleanTime)) {
      setError('请填写合法的开始时间（HH:mm，如 09:00）');
      return;
    }

    let finalDlDate: string | undefined;
    let finalDlTime: string | undefined;
    if (cleanDlDate || cleanDlTime) {
      const resolvedDlDate = cleanDlDate || cleanDate;
      const resolvedDlTime = cleanDlTime || addHoursToLocalDateTime(cleanDate, cleanTime, 2).time;
      if (!isValidIsoDate(resolvedDlDate)) {
        setError('请选择合法的截止日期（YYYY-MM-DD）');
        return;
      }
      if (!isValidExamTime(resolvedDlTime)) {
        setError('请填写合法的截止时间（HH:mm，如 11:00）');
        return;
      }
      const startMs = parseExamTimestamp({ date: cleanDate, startTime: cleanTime });
      const endMs = parseExamTimestamp({ date: resolvedDlDate, startTime: resolvedDlTime });
      if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
        setError('考试截止时间必须晚于开始时间');
        return;
      }
      finalDlDate = resolvedDlDate;
      finalDlTime = resolvedDlTime;
    }

    onSubmit({
      id: editingExam?.id,
      name: cleanName,
      date: cleanDate,
      startTime: cleanTime,
      location: cleanLocation,
      type: normalizeExamType(type),
      deadlineDate: finalDlDate,
      deadlineTime: finalDlTime,
      seatNumber: cleanSeat || undefined,
      campus: cleanCampus || undefined,
      note: cleanNote || undefined,
    });
  };

  return (
    <InPlaceModal
      open={open}
      title={editingExam ? '编辑考试' : '添加考试'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        <div className="form-row-2">
          <label className="form-field">
            <span className="form-label">考试科目</span>
            <input
              className="form-input"
              placeholder="例如：空气动力学基础"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              autoFocus
            />
          </label>
          <div className="form-field">
            <span className="form-label">考试类型</span>
            <GlassSelect
              ariaLabel="考试类型"
              value={type}
              onChange={setType}
              options={typeOptions}
            />
          </div>
        </div>

        <div className="form-row-2">
          <div className="form-field">
            <span className="form-label">考试日期</span>
            <GlassDatePicker
              ariaLabel="选择考试日期"
              value={date}
              onChange={handleStartDateChange}
            />
          </div>

          <div className="form-field">
            <span className="form-label">开始时间</span>
            <GlassTimePicker
              ariaLabel="选择考试开始时间"
              value={startTime}
              onChange={handleStartTimeChange}
            />
          </div>
        </div>

        <div className="form-row-2">
          <div className="form-field">
            <span className="form-label">截止日期（默认同考试日期）</span>
            <GlassDatePicker
              ariaLabel="选择考试截止日期"
              value={deadlineDate}
              allowClear
              placeholder="留空按默认"
              onChange={(iso) => {
                setDeadlineTouched(true);
                setDeadlineDate(iso);
                if (error) setError('');
              }}
            />
          </div>

          <div className="form-field">
            <span className="form-label">截止时间（默认开始+2小时）</span>
            <GlassTimePicker
              ariaLabel="选择考试截止时间"
              value={deadlineTime}
              allowClear
              placeholder="留空按默认"
              onChange={(t) => {
                setDeadlineTouched(true);
                setDeadlineTime(t);
                if (error) setError('');
              }}
            />
          </div>
        </div>

        <div className="form-row-2">
          <label className="form-field">
            <span className="form-label">考试地点</span>
            <input
              className="form-input"
              placeholder="例如：南教 4-122（选填）"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                if (error) setError('');
              }}
            />
          </label>

          <label className="form-field">
            <span className="form-label">座位号（选填）</span>
            <input
              className="form-input tabular-nums"
              placeholder="例如：14"
              value={seatNumber}
              onChange={(e) => {
                setSeatNumber(e.target.value);
                if (error) setError('');
              }}
            />
          </label>
        </div>

        <label className="form-field">
          <span className="form-label">考试校区（选填）</span>
          <input
            className="form-input"
            placeholder="例如：东丽校区"
            value={campus}
            onChange={(e) => {
              setCampus(e.target.value);
              if (error) setError('');
            }}
          />
        </label>

        <label className="form-field">
          <span className="form-label">备注（选填）</span>
          <textarea
            className="form-textarea"
            style={{ minHeight: 62 }}
            placeholder="可填写开卷/闭卷、携带物品等提示"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (error) setError('');
            }}
          />
        </label>

        {error ? (
          <div className="form-error-banner" role="alert">
            <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="btn-glass" onClick={onClose}>
            <span>取消</span>
          </button>
          <button type="submit" className="btn-primary">
            <span>{editingExam ? '保存修改' : '保存考试'}</span>
          </button>
        </div>
      </form>
    </InPlaceModal>
  );
};

interface ConfirmDeleteExamModalProps {
  exam: Exam | null;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  fallbackFocusRef?: React.RefObject<HTMLElement | null>;
  onCancel: () => void;
  onConfirm: (exam: Exam) => void;
}

export const ConfirmDeleteExamModal: React.FC<ConfirmDeleteExamModalProps> = ({
  exam,
  anchorRect,
  sourceEl,
  fallbackFocusRef,
  onCancel,
  onConfirm,
}) => {
  return (
    <InPlaceModal
      open={exam !== null}
      title="删除考试"
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      fallbackFocusRef={fallbackFocusRef}
      onClose={onCancel}
    >
      {exam ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-error-banner" role="alert">
            <AlertTriangle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>
              确定删除「{exam.name}」（{formatExamDateLabel(exam.date)} {exam.startTime}）吗？
            </span>
          </div>
          <div className="modal-actions" style={{ marginTop: 4 }}>
            <button type="button" className="btn-glass" onClick={onCancel}>
              <span>取消</span>
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => onConfirm(exam)}
            >
              <span>确认删除</span>
            </button>
          </div>
        </div>
      ) : null}
    </InPlaceModal>
  );
};
