import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Clock, Edit3, MapPin, Plus, RotateCcw, Trash2, X } from '../icons';
import type { Exam } from '../../data/types';
import {
  formatExamCountdown,
  formatExamDateLabel,
  normalizeExamType,
  parseExamTimestamp,
  partitionAndSortExams,
} from '../../data/exams';

interface ExamsSectionProps {
  exams: Exam[];
  addExamBtnRef?: React.RefObject<HTMLButtonElement>;
  storageNotice: string | null;
  onDismissNotice: () => void;
  saveFailed: boolean;
  onRetrySave: () => void;
  onAddExam: (triggerEl: HTMLElement) => void;
  onEditExam: (exam: Exam, triggerEl: HTMLElement) => void;
  onRequestDeleteExam: (exam: Exam, triggerEl: HTMLElement) => void;
  onResetSampleExams: () => void;
}

export const ExamsSection: React.FC<ExamsSectionProps> = ({
  exams,
  addExamBtnRef,
  storageNotice,
  onDismissNotice,
  saveFailed,
  onRetrySave,
  onAddExam,
  onEditExam,
  onRequestDeleteExam,
  onResetSampleExams,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const { upcoming, past, nextExam } = useMemo(
    () => partitionAndSortExams(exams, nowMs),
    [exams, nowMs]
  );

  const otherUpcoming = nextExam ? upcoming.slice(1) : [];
  const nextTs = nextExam ? parseExamTimestamp(nextExam) : Number.NaN;
  const nextCountdown = nextExam ? formatExamCountdown(nextTs, nowMs) : '';

  return (
    <section className="prism-glass-panel exams-panel" aria-label="考试信息">
      <div className="section-head exams-head">
        <div className="exams-head-left">
          <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <BookOpen size={16} aria-hidden="true" />
            考试信息
          </span>
          <span className="section-meta tabular-nums">
            共 {exams.length} 场 · {upcoming.length} 场待考
          </span>
        </div>

        <div className="exams-head-actions">
          <button
            type="button"
            className="btn-glass exams-ghost-btn"
            onClick={onResetSampleExams}
            aria-label="恢复示例考试"
            title="恢复示例考试"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>恢复示例</span>
          </button>
          <button
            ref={addExamBtnRef}
            type="button"
            className="btn-glass exams-add-btn pressable"
            onClick={(e) => onAddExam(e.currentTarget)}
          >
            <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>添加考试</span>
          </button>
        </div>
      </div>

      {storageNotice ? (
        <div className="exams-notice-banner" role="status">
          <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span className="exams-notice-text">{storageNotice}</span>
          <button
            type="button"
            className="btn-icon exams-notice-close"
            aria-label="关闭数据修复提示"
            onClick={onDismissNotice}
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {saveFailed ? (
        <div className="form-error-banner exams-save-warning" role="alert">
          <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span className="exams-notice-text">已加入本次会话，但未能保存到本地，刷新后可能丢失</span>
          <button
            type="button"
            className="btn-glass exams-retry-btn"
            onClick={onRetrySave}
          >
            <span>重试保存</span>
          </button>
        </div>
      ) : null}

      {exams.length === 0 ? (
        <div className="prism-glass-panel-inner exams-empty">
          <p>暂无考试安排，点击右上角「添加考试」开始倒计时。</p>
        </div>
      ) : (
        <div className="exams-layout">
          {nextExam ? (
            <article
              key={nextExam.id}
              className="prism-glass-panel-inner exam-hero-card"
              data-exam-id={nextExam.id}
              data-exam-state="next"
            >
              <div className="exam-hero-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="tag-pill exam-next-tag">最近一场</span>
                  <span className="tag-pill cal-tag-amber">{normalizeExamType(nextExam.type)}</span>
                </div>
                <div className="exam-row-actions">
                  <button
                    type="button"
                    className="btn-icon exam-action-btn"
                    aria-label={`编辑 ${nextExam.name}`}
                    title="编辑考试"
                    onClick={(e) => onEditExam(nextExam, e.currentTarget)}
                  >
                    <Edit3 size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn-icon exam-action-btn exam-delete-btn"
                    aria-label={`删除 ${nextExam.name}`}
                    title="删除考试"
                    onClick={(e) => onRequestDeleteExam(nextExam, e.currentTarget)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <h3 className="exam-hero-name">{nextExam.name}</h3>

              <div className="exam-hero-countdown tabular-nums" aria-live="polite">
                {nextCountdown}
              </div>

              <div className="exam-hero-meta tabular-nums">
                <span className="exam-meta-item">
                  <Clock size={14} aria-hidden="true" />
                  {formatExamDateLabel(nextExam.date)} {nextExam.startTime}
                </span>
                <span className="exam-meta-item">
                  <MapPin size={14} aria-hidden="true" />
                  {nextExam.location || '地点待定'}
                </span>
              </div>
            </article>
          ) : null}

          {otherUpcoming.length > 0 || past.length > 0 ? (
            <div className="exams-side-list">
              {otherUpcoming.map((exam) => {
                const cd = formatExamCountdown(parseExamTimestamp(exam), nowMs);
                return (
                  <article
                    key={exam.id}
                    className="prism-glass-panel-inner exam-row"
                    data-exam-id={exam.id}
                    data-exam-state="upcoming"
                  >
                    <div className="exam-row-main">
                      <div className="exam-row-title-line">
                        <span className="exam-row-name">{exam.name}</span>
                        <span className="tag-pill cal-tag-amber" style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}>
                          {normalizeExamType(exam.type)}
                        </span>
                        <span className="tag-pill exam-countdown-pill tabular-nums">{cd}</span>
                      </div>
                      <div className="exam-row-meta tabular-nums">
                        <span>{formatExamDateLabel(exam.date)} {exam.startTime}</span>
                        <span className="exam-meta-dot" aria-hidden="true">·</span>
                        <span>{exam.location || '地点待定'}</span>
                      </div>
                    </div>
                    <div className="exam-row-actions">
                      <button
                        type="button"
                        className="btn-icon exam-action-btn"
                        aria-label={`编辑 ${exam.name}`}
                        title="编辑考试"
                        onClick={(e) => onEditExam(exam, e.currentTarget)}
                      >
                        <Edit3 size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn-icon exam-action-btn exam-delete-btn"
                        aria-label={`删除 ${exam.name}`}
                        title="删除考试"
                        onClick={(e) => onRequestDeleteExam(exam, e.currentTarget)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}

              {past.map((exam) => (
                <article
                  key={exam.id}
                  className="prism-glass-panel-inner exam-row is-past"
                  data-exam-id={exam.id}
                  data-exam-state="past"
                >
                  <div className="exam-row-main">
                    <div className="exam-row-title-line">
                      <span className="exam-row-name">{exam.name}</span>
                      <span className="tag-pill" style={{ background: 'var(--slate-tag-soft)', color: 'var(--slate-tag)', height: 22, padding: '0 8px', fontSize: 11.5 }}>
                        {normalizeExamType(exam.type)}
                      </span>
                      <span className="tag-pill exam-ended-pill">已结束</span>
                    </div>
                    <div className="exam-row-meta tabular-nums">
                      <span>{formatExamDateLabel(exam.date)} {exam.startTime}</span>
                      <span className="exam-meta-dot" aria-hidden="true">·</span>
                      <span>{exam.location || '地点待定'}</span>
                    </div>
                  </div>
                  <div className="exam-row-actions">
                    <button
                      type="button"
                      className="btn-icon exam-action-btn"
                      aria-label={`编辑 ${exam.name}`}
                      title="编辑考试"
                      onClick={(e) => onEditExam(exam, e.currentTarget)}
                    >
                      <Edit3 size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn-icon exam-action-btn exam-delete-btn"
                      aria-label={`删除 ${exam.name}`}
                      title="删除考试"
                      onClick={(e) => onRequestDeleteExam(exam, e.currentTarget)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
};
