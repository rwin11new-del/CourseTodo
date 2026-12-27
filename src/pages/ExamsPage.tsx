import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Clock,
  Edit3,
  MapPin,
  Plus,
  Trash2,
  X,
} from '../components/icons';
import type { Exam } from '../data/types';
import {
  formatExamCountdownForExam,
  formatExamDateLabel,
  formatExamDeadlineLabel,
  formatExamTimeRange,
  getExamEffectiveDeadline,
  getExamTypes,
  isExamOngoing,
  partitionAndSortExams,
} from '../data/exams';
import type { ExcelExamImportSummary } from '../data/excelExams';
import { ExamXlsxImportButton } from '../components/import/ExamXlsxImportButton';
import { ExamDetailModal } from '../components/modals/ExamDetailModal';

interface ExamsPageProps {
  exams: Exam[];
  customExamTypes: string[];
  storageNotice: string | null;
  onDismissNotice: () => void;
  saveFailed: boolean;
  onRetrySave: () => void;
  lastImportSummary: ExcelExamImportSummary | null;
  importError: string | null;
  onDismissImportSummary: () => void;
  onDismissImportError: () => void;
  onImportComplete: (summary: ExcelExamImportSummary) => void;
  onImportError: (message: string) => void;
  onAddExam: (triggerEl: HTMLElement) => void;
  onEditExam: (exam: Exam, triggerEl: HTMLElement | null) => void;
  onRequestDeleteExam: (exam: Exam, triggerEl: HTMLElement) => void;
  onDeleteExamConfirmed: (exam: Exam) => void;
}

export const ExamsPage: React.FC<ExamsPageProps> = ({
  exams,
  customExamTypes,
  storageNotice,
  onDismissNotice,
  saveFailed,
  onRetrySave,
  lastImportSummary,
  importError,
  onDismissImportSummary,
  onDismissImportError,
  onImportComplete,
  onImportError,
  onAddExam,
  onEditExam,
  onRequestDeleteExam,
  onDeleteExamConfirmed,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [detailAnchorRect, setDetailAnchorRect] = useState<DOMRect | null>(null);
  const [detailSourceEl, setDetailSourceEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const { upcoming, past, nextExam } = useMemo(
    () => partitionAndSortExams(exams, nowMs),
    [exams, nowMs]
  );

  const selectedExam = selectedExamId
    ? exams.find((e) => e.id === selectedExamId) ?? null
    : null;

  const openDetail = (exam: Exam, el: HTMLElement) => {
    setDetailAnchorRect(el.getBoundingClientRect());
    setDetailSourceEl(el);
    setSelectedExamId(exam.id);
  };

  const renderExamCard = (exam: Exam, state: 'next' | 'upcoming' | 'past') => {
    const ended = state === 'past';
    const ongoing = !ended && isExamOngoing(exam, nowMs);
    const statusText = formatExamCountdownForExam(exam, nowMs);
    const timeRange = formatExamTimeRange(exam);
    const dl = getExamEffectiveDeadline(exam);
    const showSeparateDeadline =
      dl.date !== exam.date || (Boolean(exam.deadlineTime) && dl.time !== exam.endTime);
    const locationText = [exam.campus, exam.location].filter(Boolean).join(' · ') || '地点待定';
    const termTag =
      exam.academicYear && exam.term ? `${exam.academicYear}-${exam.term}` : '';

    return (
      <article
        key={exam.id}
        className={`prism-glass-panel-inner exam-manage-row ${ended ? 'is-past' : ''} ${state === 'next' ? 'is-next' : ''}`}
        data-exam-id={exam.id}
        data-exam-state={state}
      >
        <button
          type="button"
          className="exam-manage-main"
          aria-label={`查看考试详情：${exam.name}`}
          onClick={(e) => openDetail(exam, e.currentTarget)}
        >
          <div className="exam-row-title-line">
            <span className="exam-row-name">{exam.name}</span>
            {state === 'next' ? (
              <span className={`tag-pill ${ongoing ? 'cal-tag-amber' : 'exam-next-tag'}`} style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}>
                {ongoing ? '进行中' : '最近一场'}
              </span>
            ) : null}
            {getExamTypes(exam).map((tag) => (
              <span
                key={tag}
                className={`tag-pill ${ended ? '' : 'cal-tag-amber'}`}
                style={{
                  height: 22,
                  padding: '0 8px',
                  fontSize: 11.5,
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
            >
              {statusText}
            </span>
            {exam.seatNumber ? (
              <span
                className="tag-pill tabular-nums"
                style={{
                  height: 22,
                  padding: '0 8px',
                  fontSize: 11.5,
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-ink)',
                }}
              >
                座号 {exam.seatNumber}
              </span>
            ) : null}
          </div>

          <div className="exam-row-meta tabular-nums">
            <span className="exam-meta-item">
              <Clock size={13} aria-hidden="true" />
              {formatExamDateLabel(exam.date)} {timeRange}
            </span>
            <span className="exam-meta-dot" aria-hidden="true">·</span>
            <span className="exam-meta-item">
              <MapPin size={13} aria-hidden="true" />
              {locationText}
            </span>
            {showSeparateDeadline ? (
              <>
                <span className="exam-meta-dot" aria-hidden="true">·</span>
                <span>截止：{formatExamDeadlineLabel(exam)}</span>
              </>
            ) : null}
            {termTag || exam.courseCode ? (
              <>
                <span className="exam-meta-dot" aria-hidden="true">·</span>
                <span>
                  {[termTag, exam.courseCode].filter(Boolean).join(' · ')}
                </span>
              </>
            ) : null}
          </div>
        </button>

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
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header panel */}
      <section className="prism-glass-panel" aria-label="考试管理">
        <div className="section-head exams-head">
          <div className="exams-head-left">
            <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <BookOpen size={17} aria-hidden="true" />
              考试安排
            </span>
            <span className="section-meta tabular-nums" data-testid="exams-page-stats">
              共 {exams.length} 场 · {upcoming.length} 场待考 · {past.length} 场已结束
            </span>
          </div>

          <div className="exams-head-actions">
            <ExamXlsxImportButton
              existingExams={exams}
              customExamTypes={customExamTypes}
              onImportComplete={onImportComplete}
              onError={onImportError}
              compact
            />
            <button
              type="button"
              className="btn-primary pressable"
              style={{ height: 36, padding: '0 13px', fontSize: 13 }}
              onClick={(e) => onAddExam(e.currentTarget)}
            >
              <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>添加考试</span>
            </button>
          </div>
        </div>

        {storageNotice ? (
          <div className="exams-notice-banner" role="status" style={{ marginTop: 6 }}>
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
          <div className="form-error-banner exams-save-warning" role="alert" style={{ marginTop: 6 }}>
            <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span className="exams-notice-text">已加入本次会话，但未能保存到本地，刷新后可能丢失</span>
            <button type="button" className="btn-glass exams-retry-btn" onClick={onRetrySave}>
              <span>重试保存</span>
            </button>
          </div>
        ) : null}

        {importError ? (
          <div className="form-error-banner" role="alert" style={{ marginTop: 8 }}>
            <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span className="exams-notice-text">{importError}</span>
            <button
              type="button"
              className="btn-icon exams-notice-close"
              aria-label="关闭导入错误提示"
              onClick={onDismissImportError}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {lastImportSummary ? (
          <div
            className="prism-glass-panel-inner exam-import-summary"
            role="status"
            data-testid="exam-import-summary"
          >
            <div className="exam-import-summary-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="tag-pill" style={{ background: 'var(--emerald-soft)', color: 'var(--emerald-ink)', height: 22, padding: '0 9px', fontSize: 11.5 }}>
                  导入完成
                </span>
                <strong style={{ fontSize: 13.5, color: 'var(--ink-primary)' }}>
                  {lastImportSummary.fileName}
                </strong>
                <span className="tabular-nums" style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  新增 <strong>{lastImportSummary.added.length}</strong> 条 / 跳过{' '}
                  <strong>{lastImportSummary.skipped}</strong> 条 / 无效{' '}
                  <strong>{lastImportSummary.invalid}</strong> 条
                </span>
              </div>
              <button
                type="button"
                className="btn-icon exams-notice-close"
                aria-label="关闭导入摘要"
                onClick={onDismissImportSummary}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>

            {lastImportSummary.newCustomTypes.length > 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                已自动新增考试类型：{lastImportSummary.newCustomTypes.join('、')}
              </div>
            ) : null}

            {lastImportSummary.invalidRows.length > 0 ? (
              <ul className="import-warnings-list" style={{ color: 'var(--amber-ink)' }}>
                {lastImportSummary.invalidRows.slice(0, 8).map((row) => (
                  <li key={`${row.rowNumber}-${row.reason}`}>
                    第 {row.rowNumber} 行{row.courseName ? `（${row.courseName}）` : ''}：{row.reason}
                  </li>
                ))}
                {lastImportSummary.invalidRows.length > 8 ? (
                  <li>其余 {lastImportSummary.invalidRows.length - 8} 条无效记录已略去</li>
                ) : null}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Exam list */}
      {exams.length === 0 ? (
        <section className="prism-glass-panel empty-import-card" aria-label="暂无考试">
          <div className="empty-import-icon" aria-hidden="true">
            <BookOpen size={26} />
          </div>
          <h2 className="empty-import-title">暂无考试记录</h2>
          <p className="empty-import-desc">
            支持上传教务系统导出的 Excel（.xlsx / .xls）考试安排表，也可手动添加考试。导入和手动添加均按「学年 + 学期 + 课程代码 + 考试时间 + 考试类型」五项自动去重。
          </p>
          <div className="empty-import-actions">
            <ExamXlsxImportButton
              existingExams={exams}
              customExamTypes={customExamTypes}
              onImportComplete={onImportComplete}
              onError={onImportError}
            />
            <button
              type="button"
              className="btn-primary pressable"
              onClick={(e) => onAddExam(e.currentTarget)}
            >
              <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>添加考试</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {upcoming.length > 0 ? (
            <section className="prism-glass-panel" aria-label="待考与进行中">
              <div className="section-head">
                <span className="section-title">待考与进行中</span>
                <span className="section-meta tabular-nums">{upcoming.length} 场</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {upcoming.map((exam) =>
                  renderExamCard(exam, nextExam && exam.id === nextExam.id ? 'next' : 'upcoming')
                )}
              </div>
            </section>
          ) : null}

          {past.length > 0 ? (
            <section className="prism-glass-panel" aria-label="已结束考试">
              <div className="section-head">
                <span className="section-title" style={{ color: 'var(--ink-secondary)' }}>
                  已结束（历史记录）
                </span>
                <span className="section-meta tabular-nums">{past.length} 场</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {past.map((exam) => renderExamCard(exam, 'past'))}
              </div>
            </section>
          ) : null}
        </>
      )}

      <ExamDetailModal
        exam={selectedExam}
        anchorRect={detailAnchorRect}
        sourceEl={detailSourceEl}
        readOnly={false}
        onClose={() => setSelectedExamId(null)}
        onEdit={(exam, origin) => {
          setSelectedExamId(null);
          onEditExam(exam, origin);
        }}
        onDelete={(exam) => {
          setSelectedExamId(null);
          onDeleteExamConfirmed(exam);
        }}
      />
    </div>
  );
};
