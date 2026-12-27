import React, { useEffect, useState } from 'react';
import { AlertTriangle } from '../icons';
import type { Exam } from '../../data/types';
import { isValidExamTime, isValidIsoDate, formatExamDateLabel, DEFAULT_EXAM_TYPE, normalizeExamType } from '../../data/exams';
import { toIsoDate, addDays } from '../../data/schedule';
import { InPlaceModal } from '../motion/InPlaceModal';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { GlassSelect } from '../ui/GlassSelect';

export interface ExamDraft {
  id?: string;
  name: string;
  date: string;
  startTime: string;
  location: string;
  type: string;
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
  const [location, setLocation] = useState('');
  const [error, setError] = useState('');

  const typeOptions = React.useMemo(() => {
    const base = examTypes.length > 0 ? [...examTypes] : ['半期考试', '期末考试'];
    if (type && !base.includes(type)) base.push(type);
    return base.map((t) => ({ value: t, label: t }));
  }, [examTypes, type]);

  useEffect(() => {
    if (!open) return;
    if (editingExam) {
      setName(editingExam.name);
      setType(normalizeExamType(editingExam.type));
      setDate(editingExam.date);
      setStartTime(editingExam.startTime);
      setLocation(editingExam.location);
    } else {
      setName('');
      setType(DEFAULT_EXAM_TYPE);
      setDate(defaultDate());
      setStartTime('09:00');
      setLocation('');
    }
    setError('');
  }, [open, editingExam]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanDate = date.trim();
    const cleanTime = startTime.trim();
    const cleanLocation = location.trim();

    if (!cleanName) {
      setError('请填写考试科目');
      return;
    }
    if (!isValidIsoDate(cleanDate)) {
      setError('请选择合法的考试日期（YYYY-MM-DD）');
      return;
    }
    if (!isValidExamTime(cleanTime)) {
      setError('请填写合法的考试时间（HH:mm，如 09:00）');
      return;
    }

    onSubmit({
      id: editingExam?.id,
      name: cleanName,
      date: cleanDate,
      startTime: cleanTime,
      location: cleanLocation,
      type: normalizeExamType(type),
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
              onChange={(iso) => {
                setDate(iso);
                if (error) setError('');
              }}
            />
          </div>

          <label className="form-field">
            <span className="form-label">考试时间</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="HH:mm，如 09:00"
              className="form-input tabular-nums"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                if (error) setError('');
              }}
            />
          </label>
        </div>

        <label className="form-field">
          <span className="form-label">考试地点</span>
          <input
            className="form-input"
            placeholder="例如：北教 3-204（选填）"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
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
