import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Edit3,
  MapPin,
  Trash2,
} from '../icons';
import type { Exam } from '../../data/types';
import {
  formatExamCountdownForExam,
  formatExamDateLabel,
  formatExamDeadlineLabel,
  formatExamTimeRange,
  getExamTypes,
  isExamEnded,
  isExamOngoing,
} from '../../data/exams';
import { InPlaceModal } from '../motion/InPlaceModal';

interface ExamDetailModalProps {
  exam: Exam | null;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  readOnly?: boolean;
  onClose: () => void;
  onGoToCalendar?: (exam: Exam) => void;
  onEdit?: (exam: Exam, sourceEl: HTMLElement | null) => void;
  onDelete?: (exam: Exam) => void;
}

export const ExamDetailModal: React.FC<ExamDetailModalProps> = ({
  exam,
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
  }, [exam?.id]);

  const handleClose = () => {
    setConfirmingDelete(false);
    onClose();
  };

  const nowMs = Date.now();
  const ended = exam ? isExamEnded(exam, nowMs) : false;
  const ongoing = exam ? isExamOngoing(exam, nowMs) : false;
  const statusText = exam ? formatExamCountdownForExam(exam, nowMs) : '';

  const locationDisplay = exam
    ? [exam.campus, exam.location].filter(Boolean).join(' · ') || '地点待定'
    : '';
  const termDisplay =
    exam && (exam.academicYear || exam.term)
      ? [exam.academicYear, exam.term ? `第 ${exam.term} 学期` : ''].filter(Boolean).join(' ')
      : '';

  return (
    <InPlaceModal
      smoothExpand
      open={exam !== null}
      title={confirmingDelete ? '确认删除考试' : '考试详情'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={handleClose}
    >
      {exam ? (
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
                  确认删除考试「<strong>{exam.name}</strong>」（{formatExamDateLabel(exam.date)}{' '}
                  {formatExamTimeRange(exam)}）？
                </span>
                <span>删除后不可恢复，将从考试栏、主页与日历同步移除。</span>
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
                  const target = exam;
                  setConfirmingDelete(false);
                  onDelete(target);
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
                  opacity: ended ? 0.72 : 1,
                }}
              >
                {exam.name}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                {getExamTypes(exam).map((tag) => (
                  <span
                    key={tag}
                    className={`tag-pill ${ended ? '' : 'cal-tag-amber'}`}
                    style={{
                      height: 24,
                      padding: '0 10px',
                      fontSize: 12,
                      ...(ended
                        ? { background: 'var(--slate-tag-soft)', color: 'var(--slate-tag)' }
                        : {}),
                    }}
                  >
                    {tag}
                  </span>
                ))}
                <span
                  className={`tag-pill tabular-nums ${
                    ended
                      ? 'exam-ended-pill'
                      : ongoing
                        ? 'cal-tag-amber'
                        : 'exam-countdown-pill'
                  }`}
                  style={{ height: 24, padding: '0 10px', fontSize: 12 }}
                >
                  {statusText}
                </span>
                {exam.seatNumber ? (
                  <span
                    className="tag-pill tabular-nums"
                    style={{
                      height: 24,
                      padding: '0 10px',
                      fontSize: 12,
                      background: 'var(--accent-soft)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    座位号 {exam.seatNumber}
                  </span>
                ) : null}
              </div>
            </div>

            <div
              className="tabular-nums"
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(82px, auto) minmax(0, 1fr)',
                gap: '9px 14px',
                padding: '12px 14px',
                borderRadius: 'var(--r-control)',
                background: 'var(--glass-subtle-bg)',
                border: '1px solid var(--divider)',
                fontSize: 13.5,
                lineHeight: 1.5,
              }}
            >
              {exam.examName ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>考试名称</span>
                  <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{exam.examName}</span>
                </>
              ) : null}

              {termDisplay ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>学年学期</span>
                  <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{termDisplay}</span>
                </>
              ) : null}

              {exam.courseCode ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>课程代码</span>
                  <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{exam.courseCode}</span>
                </>
              ) : null}

              <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CalendarDays size={13} aria-hidden="true" />
                考试日期
              </span>
              <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                {formatExamDateLabel(exam.date)}
              </span>

              <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Clock size={13} aria-hidden="true" />
                考试时间
              </span>
              <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                {formatExamTimeRange(exam)}
              </span>

              <span style={{ color: 'var(--ink-muted)' }}>截止时间</span>
              <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                {formatExamDeadlineLabel(exam)}
              </span>

              <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <MapPin size={13} aria-hidden="true" />
                地点 / 校区
              </span>
              <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                {locationDisplay}
              </span>

              {exam.seatNumber ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>座位号</span>
                  <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                    {exam.seatNumber}
                  </span>
                </>
              ) : null}

              {exam.examMode ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>考试方式</span>
                  <span style={{ color: 'var(--ink-primary)' }}>{exam.examMode}</span>
                </>
              ) : null}

              {exam.retakeFlag ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>重修标记</span>
                  <span style={{ color: 'var(--ink-primary)' }}>{exam.retakeFlag}</span>
                </>
              ) : null}

              {exam.college ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>开课学院</span>
                  <span style={{ color: 'var(--ink-primary)' }}>{exam.college}</span>
                </>
              ) : null}

              {exam.classInfo ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>教学班</span>
                  <span style={{ color: 'var(--ink-primary)', wordBreak: 'break-word' }}>
                    {exam.classInfo}
                  </span>
                </>
              ) : null}

              {exam.note ? (
                <>
                  <span style={{ color: 'var(--ink-muted)' }}>备注</span>
                  <span
                    className="selectable-body"
                    style={{
                      color: 'var(--ink-primary)',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {exam.note}
                  </span>
                </>
              ) : null}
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
                      const target = exam;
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
              <div
                className="modal-actions"
                style={{ marginTop: 4, justifyContent: 'space-between', flexWrap: 'wrap' }}
              >
                {onDelete ? (
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>删除考试</span>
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
                        const target = exam;
                        const origin = sourceEl;
                        setConfirmingDelete(false);
                        onEdit(target, origin);
                      }}
                    >
                      <Edit3 size={14} aria-hidden="true" />
                      <span>编辑考试</span>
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
