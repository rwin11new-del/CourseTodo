import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus } from '../icons';
import type { Exam } from '../../data/types';
import {
  BUILT_IN_EXAM_TYPES,
  DEFAULT_EXAM_TYPE,
  addHoursToLocalDateTime,
  formatExamDateLabel,
  getExamDedupKey,
  getExamEffectiveDeadline,
  getExamTypes,
  isValidExamTime,
  isValidIsoDate,
  normalizeExamType,
  parseExamTimestamp,
} from '../../data/exams';
import { toIsoDate, addDays } from '../../data/schedule';
import { InPlaceModal } from '../motion/InPlaceModal';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { GlassTimePicker } from '../ui/GlassTimePicker';

export interface ExamDraft {
  id?: string;
  name: string;
  date: string;
  startTime: string;
  location: string;
  type: string;
  tags?: string[];
  endTime?: string;
  deadlineDate?: string;
  deadlineTime?: string;
  seatNumber?: string;
  academicYear?: string;
  term?: string;
  courseCode?: string;
  campus?: string;
  note?: string;
}

interface ExamModalProps {
  open: boolean;
  editingExam: Exam | null;
  examTypes: string[];
  existingExams: Exam[];
  onAddExamType?: (typeName: string) => { ok: boolean; error?: string };
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  onClose: () => void;
  onSubmit: (draft: ExamDraft) => void;
}

export const ExamModal: React.FC<ExamModalProps> = ({
  open,
  editingExam,
  examTypes,
  existingExams,
  onAddExamType,
  anchorRect,
  sourceEl,
  onClose,
  onSubmit,
}) => {
  const defaultDate = () => toIsoDate(addDays(new Date(), 3));
  const [name, setName] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([DEFAULT_EXAM_TYPE]);
  const [customTypeInput, setCustomTypeInput] = useState('');
  const [customTypeError, setCustomTypeError] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [deadlineDate, setDeadlineDate] = useState(defaultDate);
  const [deadlineTime, setDeadlineTime] = useState('11:00');
  const [deadlineTouched, setDeadlineTouched] = useState(false);
  const [academicYear, setAcademicYear] = useState('');
  const [term, setTerm] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [location, setLocation] = useState('');
  const [seatNumber, setSeatNumber] = useState('');
  const [campus, setCampus] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const originalPrimary = editingExam ? normalizeExamType(editingExam.type) : null;

  const availableTypes = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    const push = (raw?: string) => {
      const t = raw?.trim();
      if (!t || seen.has(t)) return;
      seen.add(t);
      out.push(t);
    };
    for (const t of BUILT_IN_EXAM_TYPES) push(t);
    for (const t of examTypes) push(t);
    if (editingExam) {
      for (const t of getExamTypes(editingExam)) push(t);
    }
    for (const t of selectedTypes) push(t);
    return out;
  }, [examTypes, editingExam, selectedTypes]);

  useEffect(() => {
    if (!open) return;
    if (editingExam) {
      const effDl = getExamEffectiveDeadline(editingExam);
      setName(editingExam.name);
      setSelectedTypes(getExamTypes(editingExam));
      setDate(editingExam.date);
      setStartTime(editingExam.startTime);
      setDeadlineDate(effDl.date || editingExam.date);
      setDeadlineTime(effDl.time || '11:00');
      setDeadlineTouched(false);
      setAcademicYear(editingExam.academicYear ?? '');
      setTerm(editingExam.term ?? '');
      setCourseCode(editingExam.courseCode ?? '');
      setLocation(editingExam.location);
      setSeatNumber(editingExam.seatNumber ?? '');
      setCampus(editingExam.campus ?? '');
      setNote(editingExam.note ?? '');
    } else {
      const d = defaultDate();
      const plus2 = addHoursToLocalDateTime(d, '09:00', 2);
      setName('');
      setSelectedTypes([DEFAULT_EXAM_TYPE]);
      setDate(d);
      setStartTime('09:00');
      setDeadlineDate(plus2.date);
      setDeadlineTime(plus2.time);
      setDeadlineTouched(false);
      setAcademicYear('');
      setTerm('');
      setCourseCode('');
      setLocation('');
      setSeatNumber('');
      setCampus('');
      setNote('');
    }
    setCustomTypeInput('');
    setCustomTypeError('');
    setError('');
  }, [open, editingExam]);

  const handleToggleType = (typeName: string) => {
    setSelectedTypes((prev) =>
      prev.includes(typeName) ? prev.filter((t) => t !== typeName) : [...prev, typeName]
    );
    if (error) setError('');
  };

  const handleAddInlineCustomType = () => {
    const trimmed = customTypeInput.trim();
    if (!trimmed) {
      setCustomTypeError('请输入自定义类型名称');
      return;
    }
    if (!availableTypes.includes(trimmed)) {
      if (onAddExamType) {
        const res = onAddExamType(trimmed);
        if (!res.ok) {
          setCustomTypeError(res.error ?? '添加失败');
          return;
        }
      }
    }
    setSelectedTypes((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setCustomTypeInput('');
    setCustomTypeError('');
    if (error) setError('');
  };

  const handleStartDateChange = (nextDate: string) => {
    setDate(nextDate);
    if (!editingExam && !deadlineTouched && isValidIsoDate(nextDate) && isValidExamTime(startTime)) {
      const plus2 = addHoursToLocalDateTime(nextDate, startTime, 2);
      setDeadlineDate(plus2.date);
      setDeadlineTime(plus2.time);
    }
    if (error) setError('');
  };

  const handleStartTimeChange = (nextTime: string) => {
    setStartTime(nextTime);
    if (!editingExam && !deadlineTouched && isValidIsoDate(date) && isValidExamTime(nextTime)) {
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
    const cleanYear = academicYear.trim();
    const cleanTerm = term.trim();
    const cleanCourseCode = courseCode.trim();
    const cleanLocation = location.trim();
    const cleanSeat = seatNumber.trim();
    const cleanCampus = campus.trim();
    const cleanNote = note.trim();

    if (!cleanName) {
      setError('请填写考试科目');
      return;
    }
    if (selectedTypes.length === 0) {
      setError('请至少选择一种考试类型');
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

    const primaryType =
      originalPrimary && selectedTypes.includes(originalPrimary)
        ? originalPrimary
        : selectedTypes[0];
    const additionalTags = Array.from(
      new Set(selectedTypes.filter((t) => t !== primaryType))
    );

    const finalEndTime =
      finalDlDate === cleanDate && finalDlTime
        ? finalDlTime
        : editingExam && !deadlineTouched && editingExam.endTime
          ? editingExam.endTime
          : undefined;

    const candidate: Exam = {
      id: editingExam?.id ?? '__draft__',
      name: cleanName,
      date: cleanDate,
      startTime: cleanTime,
      location: cleanLocation,
      type: primaryType,
      ...(additionalTags.length > 0 ? { tags: additionalTags } : {}),
      ...(finalEndTime ? { endTime: finalEndTime } : {}),
      ...(finalDlDate ? { deadlineDate: finalDlDate } : {}),
      ...(finalDlTime ? { deadlineTime: finalDlTime } : {}),
      ...(cleanSeat ? { seatNumber: cleanSeat } : {}),
      ...(cleanYear ? { academicYear: cleanYear } : {}),
      ...(cleanTerm ? { term: cleanTerm } : {}),
      ...(cleanCourseCode ? { courseCode: cleanCourseCode } : {}),
      ...(cleanCampus ? { campus: cleanCampus } : {}),
      ...(cleanNote ? { note: cleanNote } : {}),
    };

    const candidateKey = getExamDedupKey(candidate);
    const duplicate = existingExams.find(
      (ex) => ex.id !== editingExam?.id && getExamDedupKey(ex) === candidateKey
    );
    if (duplicate) {
      setError(`已存在相同考试记录：「${duplicate.name}」（按学年、学期、课程代码、考试时间、考试类型五项去重）`);
      return;
    }

    onSubmit({
      id: editingExam?.id,
      name: cleanName,
      date: cleanDate,
      startTime: cleanTime,
      location: cleanLocation,
      type: primaryType,
      tags: additionalTags.length > 0 ? additionalTags : undefined,
      endTime: finalEndTime,
      deadlineDate: finalDlDate,
      deadlineTime: finalDlTime,
      seatNumber: cleanSeat || undefined,
      academicYear: cleanYear || undefined,
      term: cleanTerm || undefined,
      courseCode: cleanCourseCode || undefined,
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
          <span className="form-label">
            考试类型（可多选，内置半期/期末与自定义）
          </span>
          <div className="exam-type-picker" role="group" aria-label="考试类型多选">
            {availableTypes.map((t) => {
              const selected = selectedTypes.includes(t);
              const isPrimary = Boolean(originalPrimary && t === originalPrimary && selected);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={selected}
                  className={`exam-type-chip ${selected ? 'is-selected' : ''} ${isPrimary ? 'is-primary' : ''}`}
                  onClick={() => handleToggleType(t)}
                >
                  {selected ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : null}
                  <span>{t}</span>
                  {isPrimary ? <span className="exam-type-primary-dot">主</span> : null}
                </button>
              );
            })}
          </div>
          <div className="exam-type-custom-row">
            <input
              className="form-input"
              style={{ height: 34, flex: '1 1 160px', minWidth: 120, fontSize: 13 }}
              placeholder="新增自定义类型，如：随堂测 / 月考"
              aria-label="新增自定义考试类型"
              value={customTypeInput}
              onChange={(e) => {
                setCustomTypeInput(e.target.value);
                if (customTypeError) setCustomTypeError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddInlineCustomType();
                }
              }}
            />
            <button
              type="button"
              className="btn-glass"
              style={{ height: 34, padding: '0 11px', fontSize: 12.5, flexShrink: 0 }}
              onClick={handleAddInlineCustomType}
            >
              <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>添加并选中</span>
            </button>
          </div>
          {customTypeError ? (
            <span role="alert" style={{ fontSize: 12, color: 'var(--rose)', fontWeight: 500 }}>
              {customTypeError}
            </span>
          ) : null}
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

        <div className="exam-dedup-fields">
          <label className="form-field">
            <span className="form-label">学年（选填）</span>
            <input
              className="form-input tabular-nums"
              placeholder="如：2026-2027"
              value={academicYear}
              onChange={(e) => {
                setAcademicYear(e.target.value);
                if (error) setError('');
              }}
            />
          </label>

          <label className="form-field">
            <span className="form-label">学期（选填）</span>
            <input
              className="form-input tabular-nums"
              placeholder="如：1"
              value={term}
              onChange={(e) => {
                setTerm(e.target.value);
                if (error) setError('');
              }}
            />
          </label>

          <label className="form-field">
            <span className="form-label">课程代码（选填）</span>
            <input
              className="form-input tabular-nums"
              placeholder="如：AE30101"
              value={courseCode}
              onChange={(e) => {
                setCourseCode(e.target.value);
                if (error) setError('');
              }}
            />
          </label>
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
