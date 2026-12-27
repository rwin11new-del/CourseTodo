import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Clock, MapPin, Plus, X } from '../icons';
import type { Exam } from '../../data/types';
import {
  formatExamCountdownForExam,
  formatExamDateLabel,
  formatExamTimeRange,
  getExamTypes,
  isExamOngoing,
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
  onViewExam: (exam: Exam, triggerEl: HTMLElement) => void;
  onNavigateExams?: () => void;
}

export const ExamsSection: React.FC<ExamsSectionProps> = ({
  exams,
  addExamBtnRef,
  storageNotice,
  onDismissNotice,
  saveFailed,
  onRetrySave,
  onAddExam,
  onViewExam,
  onNavigateExams,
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

  const otherUpcoming = upcoming.slice(1, 4);
  const visiblePast = past.slice(Math.max(0, past.length - (3 - otherUpcoming.length)));
  const allEnded = exams.length > 0 && upcoming.length === 0 && past.length > 0;
  const nextCountdown = nextExam ? formatExamCountdownForExam(nextExam, nowMs) : '';
  const nextOngoing = nextExam ? isExamOngoing(nextExam, nowMs) : false;

  return (
    <section className="prism-glass-panel exams-panel" aria-label="考试信息">
      <div className="section-head exams-head">
        <div className="exams-head-left">
          <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <BookOpen size={16} aria-hidden="true" />
            考试信息
          </span>
          <span className="section-meta tabular-nums">
            {upcoming.length} 场未结束
          </span>
        </div>

        <div className="exams-head-actions">
          {onNavigateExams ? (
            <button
              type="button"
              className="btn-glass exams-ghost-btn pressable"
              onClick={onNavigateExams}
            >
              <span>查看所有考试</span>
            </button>
          ) : null}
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
      ) : allEnded ? (
        <div className="prism-glass-panel-inner exams-empty" data-testid="exams-all-ended">
          <p>所有考试均已结束，历史记录可在「考试」栏查看。</p>
        </div>
      ) : (
        <div className="exams-layout">
          {nextExam ? (
            <button
              key={nextExam.id}
              type="button"
              className="prism-glass-panel-inner exam-hero-card exam-clickable"
              data-exam-id={nextExam.id}
              data-exam-state="next"
              aria-label={`查看考试详情：${nextExam.name}`}
              onClick={(e) => onViewExam(nextExam, e.currentTarget)}
            >
              <div className="exam-hero-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className={`tag-pill ${nextOngoing ? 'cal-tag-amber' : 'exam-next-tag'}`}>
                    {nextOngoing ? '进行中' : '最近一场'}
                  </span>
                  {getExamTypes(nextExam).map((tag) => (
                    <span key={tag} className="tag-pill cal-tag-amber">{tag}</span>
                  ))}
                  {nextExam.seatNumber ? (
                    <span
                      className="tag-pill tabular-nums"
                      style={{
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      座号 {nextExam.seatNumber}
                    </span>
                  ) : null}
                </div>
              </div>

              <h3 className="exam-hero-name">{nextExam.name}</h3>

              <div className="exam-hero-countdown tabular-nums" aria-live="polite">
                {nextCountdown}
              </div>

              <div className="exam-hero-meta tabular-nums">
                <span className="exam-meta-item">
                  <Clock size={14} aria-hidden="true" />
                  {formatExamDateLabel(nextExam.date)} {formatExamTimeRange(nextExam)}
                </span>
                <span className="exam-meta-item">
                  <MapPin size={14} aria-hidden="true" />
                  {[nextExam.campus, nextExam.location].filter(Boolean).join(' · ') || '地点待定'}
                </span>
              </div>
            </button>
          ) : null}

          {otherUpcoming.length > 0 || visiblePast.length > 0 ? (
            <div className="exams-side-list">
              {otherUpcoming.map((exam) => {
                const cd = formatExamCountdownForExam(exam, nowMs);
                const ongoing = isExamOngoing(exam, nowMs);
                return (
                  <button
                    key={exam.id}
                    type="button"
                    className="prism-glass-panel-inner exam-row exam-clickable"
                    data-exam-id={exam.id}
                    data-exam-state="upcoming"
                    aria-label={`查看考试详情：${exam.name}`}
                    onClick={(e) => onViewExam(exam, e.currentTarget)}
                  >
                    <div className="exam-row-main">
                      <div className="exam-row-title-line">
                        <span className="exam-row-name">{exam.name}</span>
                        {getExamTypes(exam).map((tag) => (
                          <span key={tag} className="tag-pill cal-tag-amber" style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}>
                            {tag}
                          </span>
                        ))}
                        <span className={`tag-pill tabular-nums ${ongoing ? 'cal-tag-amber' : 'exam-countdown-pill'}`} style={{ height: 22, fontSize: 11.5 }}>
                          {cd}
                        </span>
                        {exam.seatNumber ? (
                          <span className="tag-pill tabular-nums" style={{ height: 22, padding: '0 8px', fontSize: 11.5, background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}>
                            座号 {exam.seatNumber}
                          </span>
                        ) : null}
                      </div>
                      <div className="exam-row-meta tabular-nums">
                        <span>{formatExamDateLabel(exam.date)} {formatExamTimeRange(exam)}</span>
                        <span className="exam-meta-dot" aria-hidden="true">·</span>
                        <span>{[exam.campus, exam.location].filter(Boolean).join(' · ') || '地点待定'}</span>
                      </div>
                    </div>
                  </button>
                );
              })}

              {visiblePast.map((exam) => (
                <button
                  key={exam.id}
                  type="button"
                  className="prism-glass-panel-inner exam-row is-past exam-clickable"
                  data-exam-id={exam.id}
                  data-exam-state="past"
                  aria-label={`查看已结束考试详情：${exam.name}`}
                  onClick={(e) => onViewExam(exam, e.currentTarget)}
                >
                  <div className="exam-row-main">
                    <div className="exam-row-title-line">
                      <span className="exam-row-name">{exam.name}</span>
                      {getExamTypes(exam).map((tag) => (
                        <span key={tag} className="tag-pill" style={{ background: 'var(--slate-tag-soft)', color: 'var(--slate-tag)', height: 22, padding: '0 8px', fontSize: 11.5 }}>
                          {tag}
                        </span>
                      ))}
                      <span className="tag-pill exam-ended-pill">已结束</span>
                    </div>
                    <div className="exam-row-meta tabular-nums">
                      <span>{formatExamDateLabel(exam.date)} {formatExamTimeRange(exam)}</span>
                      <span className="exam-meta-dot" aria-hidden="true">·</span>
                      <span>{[exam.campus, exam.location].filter(Boolean).join(' · ') || '地点待定'}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
};
