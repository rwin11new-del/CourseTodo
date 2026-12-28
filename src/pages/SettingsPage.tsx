import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bell, BookOpen, CalendarDays, Clock, Edit3, FileText, Layers, MapPin, Plus, RotateCcw, Trash2, X } from '../components/icons';
import type {
  CourseItem,
  Exam,
  PeriodTime,
  ReminderSettings,
  SemesterOption,
  ThemePreference,
} from '../data/types';
import {
  type AnniversaryItem,
  type HiddenHolidayNotice,
  type HolidayOverride,
  createAnniversaryId,
  isValidAnniversaryDate,
  resolveVacationForSemester,
} from '../data/calendarExtras';
import {
  BUILT_IN_EXAM_TYPES,
  formatExamCountdownForExam,
  formatExamDateLabel,
  formatExamDeadlineLabel,
  formatExamTimeRange,
  getExamEffectiveDeadline,
  getExamTypes,
  hasExamStage,
  isExamOngoing,
  isValidIsoDate,
  partitionAndSortExams,
} from '../data/exams';
import { isMondayIso, snapToMondayIso } from '../data/timetable';
import type { ParseTimetableResult } from '../data/pdfImport';
import type { ExcelExamImportSummary } from '../data/excelExams';
import { PdfImportButton } from '../components/import/PdfImportControl';
import { ExamXlsxImportButton } from '../components/import/ExamXlsxImportButton';
import { SegmentedDroplet } from '../components/motion/SegmentedDroplet';
import { GlassDatePicker } from '../components/ui/GlassDatePicker';
import { GlassTimePicker } from '../components/ui/GlassTimePicker';
import { GlassSelect } from '../components/ui/GlassSelect';
import { APP_DISPLAY_VERSION, APP_EDITION_LABEL, APP_NAME } from '../data/appInfo';

interface SettingsPageProps {
  themePreference: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
  semesters: SemesterOption[];
  courses: CourseItem[];
  activeSemesterId: string;
  activeCourseCount: number;
  onChangeSemester: (id: string) => void;
  onUpdateSemesterStart: (id: string, firstWeekMonday: string) => void;
  onUpdateSemesterInfo: (id: string, patch: { label: string; firstWeekMonday: string; totalWeeks: number }) => void;
  onRequestDeleteSemester: (semester: SemesterOption, triggerEl: HTMLElement) => void;
  onRequestClearAllData: (triggerEl: HTMLElement) => void;
  onPdfParsed: (result: ParseTimetableResult, triggerEl: HTMLElement | null) => void;
  periods: PeriodTime[];
  onUpdatePeriod: (period: number, field: 'start' | 'end', value: string) => void;
  onResetPeriods: () => void;
  exams: Exam[];
  todoCount: number;
  overrideCount: number;
  customExamTypes: string[];
  onAddExamType: (typeName: string) => { ok: boolean; error?: string };
  onDeleteExamType: (typeName: string) => void;
  lastExamImportSummary: ExcelExamImportSummary | null;
  examImportError: string | null;
  onDismissExamImportSummary: () => void;
  onDismissExamImportError: () => void;
  onImportExamsComplete: (summary: ExcelExamImportSummary) => void;
  onImportExamsError: (message: string) => void;
  onAddExam: (triggerEl: HTMLElement) => void;
  onEditExam: (exam: Exam, triggerEl: HTMLElement | null) => void;
  onRequestDeleteExam: (exam: Exam, triggerEl: HTMLElement) => void;
  onOpenExamStageModal: () => void;
  holidayOverrides: Record<string, HolidayOverride>;
  onSaveHolidayOverride: (semesterId: string, override: HolidayOverride) => void;
  onClearHolidayOverride: (semesterId: string) => void;
  hiddenHolidayNotices: HiddenHolidayNotice[];
  onRestoreHolidayNotice: (id: string) => void;
  onRestoreAllHolidayNotices: () => void;
  anniversaries: AnniversaryItem[];
  onAddAnniversary: (item: AnniversaryItem) => void;
  onDeleteAnniversary: (id: string) => void;
  reminders: ReminderSettings;
  onChangeReminders: (next: ReminderSettings) => void;
  onCheckRemindersNow?: () => void;
  onReplaySplash: () => void;
  dataSource: 'empty' | 'imported';
}

const GlassSwitch: React.FC<{ checked: boolean; label: string; onToggle: () => void }> = ({
  checked,
  label,
  onToggle,
}) => (
  <button
    type="button"
    role="switch"
    aria-label={label}
    aria-checked={checked}
    className={`glass-switch ${checked ? 'is-on' : ''}`}
    onClick={onToggle}
  >
    <span
      className="glass-switch-thumb"
      style={{
        transform: checked ? 'translateX(18px)' : 'translateX(0)',
        transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    />
  </button>
);

export const SettingsPage: React.FC<SettingsPageProps> = ({
  themePreference,
  onChangeTheme,
  semesters,
  courses,
  activeSemesterId,
  activeCourseCount,
  onChangeSemester,
  onUpdateSemesterStart,
  onUpdateSemesterInfo,
  onRequestDeleteSemester,
  onRequestClearAllData,
  onPdfParsed,
  periods,
  onUpdatePeriod,
  onResetPeriods,
  exams,
  todoCount,
  overrideCount,
  customExamTypes,
  onAddExamType,
  onDeleteExamType,
  lastExamImportSummary,
  examImportError,
  onDismissExamImportSummary,
  onDismissExamImportError,
  onImportExamsComplete,
  onImportExamsError,
  onAddExam,
  onEditExam,
  onRequestDeleteExam,
  onOpenExamStageModal,
  holidayOverrides,
  onSaveHolidayOverride,
  onClearHolidayOverride,
  hiddenHolidayNotices,
  onRestoreHolidayNotice,
  onRestoreAllHolidayNotices,
  anniversaries,
  onAddAnniversary,
  onDeleteAnniversary,
  reminders,
  onChangeReminders,
  onCheckRemindersNow,
  onReplaySplash,
  dataSource,
}) => {
  const activeSemester = semesters.find((s) => s.id === activeSemesterId) ?? semesters[0];
  const resolvedVacation = activeSemester
    ? resolveVacationForSemester(
        activeSemester,
        semesters,
        exams,
        holidayOverrides[activeSemester.id]
      )
    : null;

  const currentOverride = activeSemester ? holidayOverrides[activeSemester.id] : undefined;
  const [vacName, setVacName] = useState(currentOverride?.name ?? '');
  const [vacStart, setVacStart] = useState(currentOverride?.startDate ?? '');
  const [vacEnd, setVacEnd] = useState(currentOverride?.endDate ?? '');
  const [vacStartTime, setVacStartTime] = useState(currentOverride?.startTime ?? '');
  const [vacError, setVacError] = useState('');

  useEffect(() => {
    setVacName(currentOverride?.name ?? '');
    setVacStart(currentOverride?.startDate ?? '');
    setVacEnd(currentOverride?.endDate ?? '');
    setVacStartTime(currentOverride?.startTime ?? '');
    setVacError('');
  }, [
    activeSemester?.id,
    currentOverride?.name,
    currentOverride?.startDate,
    currentOverride?.endDate,
    currentOverride?.startTime,
  ]);

  const [annName, setAnnName] = useState('');
  const [annDate, setAnnDate] = useState('01-01');
  const [annRepeat, setAnnRepeat] = useState(true);
  const [annError, setAnnError] = useState('');

  const [newExamType, setNewExamType] = useState('');
  const [examTypeError, setExamTypeError] = useState('');

  const [semLabelDraft, setSemLabelDraft] = useState(activeSemester?.label ?? '');
  const [semWeeksDraft, setSemWeeksDraft] = useState(String(activeSemester?.totalWeeks ?? 18));
  const [semMondayDraft, setSemMondayDraft] = useState(activeSemester?.firstWeekMonday ?? '');
  const [semInfoError, setSemInfoError] = useState('');

  useEffect(() => {
    setSemLabelDraft(activeSemester?.label ?? '');
    setSemWeeksDraft(String(activeSemester?.totalWeeks ?? 18));
    setSemMondayDraft(activeSemester?.firstWeekMonday ?? '');
    setSemInfoError('');
  }, [activeSemester?.id, activeSemester?.label, activeSemester?.totalWeeks, activeSemester?.firstWeekMonday]);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [startDateError, setStartDateError] = useState<{
    message: string;
    suggestedMonday?: string;
  } | null>(null);

  useEffect(() => {
    setStartDateError(null);
  }, [activeSemester?.id]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const { upcoming: upcomingExams, past: pastExams, nextExam } = useMemo(
    () => partitionAndSortExams(exams, nowMs),
    [exams, nowMs]
  );
  const orderedExams = useMemo(
    () => [...upcomingExams, ...pastExams],
    [upcomingExams, pastExams]
  );
  const missingStageCount = useMemo(
    () => exams.filter((exam) => !hasExamStage(exam)).length,
    [exams]
  );

  const handleSemesterStartChange = (iso: string) => {
    if (!activeSemester) return;
    if (!isValidIsoDate(iso)) {
      setStartDateError({
        message: `日期格式无效，已保留原日期 ${activeSemester.firstWeekMonday}`,
      });
      return;
    }
    if (!isMondayIso(iso)) {
      const monday = snapToMondayIso(iso);
      setStartDateError({
        message: `首周周一必须是星期一（所选 ${iso} 非周一，已保留原日期 ${activeSemester.firstWeekMonday}）`,
        suggestedMonday: monday,
      });
      return;
    }
    setStartDateError(null);
    onUpdateSemesterStart(activeSemester.id, iso);
  };
  const sourceLabel =
    dataSource === 'imported' ? '已导入课表（本地存储）' : '尚未导入课表';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Timetable PDF import */}
      <section className="prism-glass-panel" aria-label="课表导入">
        <div className="section-head">
          <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <FileText size={16} aria-hidden="true" />
            课表导入
          </span>
          <span className="section-meta tabular-nums">
            共 {semesters.length} 个学期 · 当前 {activeCourseCount} 门课程
          </span>
        </div>

        <div className="settings-import-box">
          <div className="settings-import-info">
            <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
              从教务系统 PDF 导入新学期课表
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              导入后先进入预览确认页，可编辑单门课程、核对周次与首周周一日期，确认后再写入本地存储。
            </div>
          </div>
          <PdfImportButton onParsed={onPdfParsed} />
        </div>

        {semesters.length > 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1px solid var(--divider)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                已导入学期（{semesters.length}）
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {semesters.map((sem) => {
                const count = courses.filter((c) => c.semesterId === sem.id).length;
                const isActive = sem.id === activeSemester?.id;
                return (
                  <div
                    key={sem.id}
                    className="prism-glass-panel-inner"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '9px 12px',
                      background: 'var(--glass-subtle-bg)',
                      border: `1px solid ${isActive ? 'var(--accent)' : 'var(--divider)'}`,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                      <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-primary)' }}>
                        {sem.label || sem.termCode}
                      </span>
                      {isActive ? (
                        <span
                          className="tag-pill"
                          style={{
                            height: 20,
                            padding: '0 7px',
                            fontSize: 11,
                            background: 'var(--accent-soft)',
                            color: 'var(--accent-ink)',
                          }}
                        >
                          当前
                        </span>
                      ) : null}
                      <span className="tabular-nums" style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        {count} 门课程 · {sem.firstWeekMonday} 起 · {sem.totalWeeks} 周
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {!isActive ? (
                        <button
                          type="button"
                          className="btn-glass"
                          style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                          onClick={() => onChangeSemester(sem.id)}
                        >
                          <span>切换</span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="btn-danger"
                        style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                        aria-label={`删除 ${sem.label || sem.termCode} 课表`}
                        onClick={(e) => onRequestDeleteSemester(sem, e.currentTarget)}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                        <span>删除课表</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </section>

      {/* Appearance & term */}
      <section className="prism-glass-panel">
        <div className="section-head">
          <span className="section-title">外观与学期</span>
          <span className="section-meta">数据源：{sourceLabel}</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 8px 8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink-primary)' }}>主题模式</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>默认跟随系统深浅色</div>
            </div>
            <SegmentedDroplet<ThemePreference>
              ariaLabel="选择主题模式"
              value={themePreference}
              onChange={onChangeTheme}
              options={[
                { value: 'system', label: '自动' },
                { value: 'light', label: '日光' },
                { value: 'dark', label: '暗夜' },
              ]}
            />
          </div>

          {activeSemester ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                paddingTop: 12,
                borderTop: '1px solid var(--divider)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
                    切换当前学期
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    全部学期切换与课表编辑已统一收口至此处
                  </div>
                </div>
                <div style={{ width: 'min(260px, 100%)' }}>
                  <GlassSelect
                    ariaLabel="切换当前学期"
                    value={activeSemester.id}
                    onChange={onChangeSemester}
                    options={semesters.map((s) => ({
                      value: s.id,
                      label: s.label || s.termCode,
                    }))}
                  />
                </div>
              </div>

              <div className="form-row-2" style={{ paddingTop: 4 }}>
                <label className="form-field">
                  <span className="form-label">学期名称</span>
                  <input
                    className="form-input"
                    style={{ height: 38 }}
                    value={semLabelDraft}
                    onChange={(e) => {
                      setSemLabelDraft(e.target.value);
                      if (semInfoError) setSemInfoError('');
                    }}
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">总周数</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    className="form-input tabular-nums"
                    style={{ height: 38 }}
                    value={semWeeksDraft}
                    onChange={(e) => {
                      setSemWeeksDraft(e.target.value);
                      if (semInfoError) setSemInfoError('');
                    }}
                  />
                </label>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
                    当前学期首周周一
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    {activeSemester.label}
                  </div>
                </div>
                <GlassDatePicker
                  ariaLabel="当前学期首周周一"
                  style={{ width: 'min(180px, 100%)', height: 38 }}
                  value={semMondayDraft}
                  onChange={(iso) => {
                    setSemMondayDraft(iso);
                    handleSemesterStartChange(iso);
                  }}
                />
              </div>

              {semInfoError ? (
                <p role="alert" style={{ fontSize: 12.5, color: 'var(--rose)', fontWeight: 500 }}>
                  {semInfoError}
                </p>
              ) : null}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-danger"
                  style={{ height: 34, padding: '0 14px', fontSize: 13 }}
                  onClick={(e) => onRequestDeleteSemester(activeSemester, e.currentTarget)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>删除当前课表</span>
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ height: 34, padding: '0 14px', fontSize: 13 }}
                  onClick={() => {
                    const trimmedLabel = semLabelDraft.trim();
                    const parsedWeeks = Math.round(Number(semWeeksDraft));
                    if (!trimmedLabel) {
                      setSemInfoError('学期名称不能为空');
                      return;
                    }
                    if (!Number.isFinite(parsedWeeks) || parsedWeeks < 1 || parsedWeeks > 30) {
                      setSemInfoError('总周数须在 1 到 30 之间');
                      return;
                    }
                    if (!isMondayIso(semMondayDraft)) {
                      setSemInfoError('首周周一必须是星期一');
                      return;
                    }
                    setSemInfoError('');
                    onUpdateSemesterInfo(activeSemester.id, {
                      label: trimmedLabel,
                      firstWeekMonday: semMondayDraft,
                      totalWeeks: parsedWeeks,
                    });
                  }}
                >
                  <span>保存学期信息</span>
                </button>
              </div>

              {startDateError ? (
                <div className="form-error-banner import-date-error" role="alert">
                  <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span className="import-date-error-text">{startDateError.message}</span>
                  {startDateError.suggestedMonday ? (
                    <button
                      type="button"
                      className="btn-glass exams-retry-btn"
                      onClick={() => {
                        const snapped = startDateError.suggestedMonday!;
                        setSemMondayDraft(snapped);
                        handleSemesterStartChange(snapped);
                      }}
                    >
                      <span>设为该周周一（{startDateError.suggestedMonday}）</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                paddingTop: 12,
                borderTop: '1px solid var(--divider)',
                fontSize: 13.5,
                color: 'var(--ink-muted)',
                flexWrap: 'wrap',
              }}
            >
              <span className="tag-pill tag-pill-unimported">未导入课表</span>
              <span>尚未导入课表，导入 PDF 后在这里管理学期。</span>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              paddingTop: 12,
              borderTop: '1px solid var(--divider)',
            }}
          >
            <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
              重播开屏动画
            </div>
            <button type="button" className="btn-glass" onClick={onReplaySplash}>
              <RotateCcw size={14} />
              <span>重播</span>
            </button>
          </div>
        </div>
      </section>

      {/* Notifications & desktop integration */}
      <section className="prism-glass-panel">
        <div className="section-head">
          <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Bell size={16} />
            提醒与桌面常驻
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 8px 8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ fontSize: 14.5, fontWeight: 500 }}>开启课前 / 待办提醒</span>
            <GlassSwitch
              checked={reminders.enabled}
              label="开启提醒"
              onToggle={() => onChangeReminders({ ...reminders, enabled: !reminders.enabled })}
            />
          </div>

          {reminders.enabled ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 4 }}>
              <div className="form-row-2">
                <label className="form-field">
                  <span className="form-label">课前提前（分钟）</span>
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    className="form-input tabular-nums"
                    style={{ height: 38 }}
                    value={reminders.courseLeadMinutes}
                    onChange={(e) =>
                      onChangeReminders({
                        ...reminders,
                        courseLeadMinutes: Math.max(0, Math.min(1440, Number(e.target.value) || 0)),
                      })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">待办提前（分钟）</span>
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    className="form-input tabular-nums"
                    style={{ height: 38 }}
                    value={reminders.todoLeadMinutes}
                    onChange={(e) =>
                      onChangeReminders({
                        ...reminders,
                        todoLeadMinutes: Math.max(0, Math.min(1440, Number(e.target.value) || 0)),
                      })
                    }
                  />
                </label>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  每 30 秒检查今日课程与待办（全天按 09:00），同项同日仅提醒一次。
                  {notifPerm !== 'unsupported'
                    ? `系统通知：${
                        notifPerm === 'granted'
                          ? '已授权'
                          : notifPerm === 'denied'
                            ? '已拒绝'
                            : '未授权'
                      }`
                    : '当前环境不支持系统通知，仅显示应用内提醒'}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {notifPerm === 'default' ? (
                    <button
                      type="button"
                      className="btn-glass"
                      style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                      onClick={async () => {
                        if (typeof window !== 'undefined' && 'Notification' in window) {
                          const res = await Notification.requestPermission();
                          setNotifPerm(res);
                        }
                      }}
                    >
                      <span>授权系统通知</span>
                    </button>
                  ) : null}
                  {onCheckRemindersNow ? (
                    <button
                      type="button"
                      className="btn-glass"
                      style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                      onClick={onCheckRemindersNow}
                    >
                      <span>立即检查提醒</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: 12,
              borderTop: '1px solid var(--divider)',
            }}
          >
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 500 }}>最小化到系统托盘</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>桌面端原生生效（托盘常驻/开机自启）</div>
            </div>
            <GlassSwitch
              checked={reminders.trayResident}
              label="系统托盘常驻"
              onToggle={() => onChangeReminders({ ...reminders, trayResident: !reminders.trayResident })}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 500 }}>开机自启动</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>桌面端原生生效（托盘常驻/开机自启）</div>
            </div>
            <GlassSwitch
              checked={reminders.autoStart}
              label="开机自启动"
              onToggle={() => onChangeReminders({ ...reminders, autoStart: !reminders.autoStart })}
            />
          </div>
        </div>
      </section>

      {/* Unified data cleanup entry */}
      <section className="prism-glass-panel" aria-label="数据清理">
        <div className="section-head">
          <span className="section-title">数据清理</span>
          <span className="section-meta tabular-nums">
            课表 {semesters.length} 学期（{courses.length} 课） · 待办 {todoCount} 条 · 考试 {exams.length} 场
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            padding: '4px 8px 8px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 13, color: 'var(--ink-muted)', lineHeight: 1.55, flex: '1 1 240px' }}>
            统一在此清空全部课表（含 {overrideCount} 条调课记录）、待办或考试数据；弹窗内切换版块并经二次确认后执行。单个学期课表仍可在上方按学期删除。
          </div>
          <button
            type="button"
            className="btn-danger"
            style={{ height: 36, padding: '0 14px', fontSize: 13, flexShrink: 0 }}
            onClick={(e) => onRequestClearAllData(e.currentTarget)}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>清空 / 删除全部数据</span>
          </button>
        </div>
      </section>

      {/* Exam management & import (mirrors Exams tab entry) */}
      <section className="prism-glass-panel" aria-label="考试管理">
        <div className="section-head">
          <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <BookOpen size={16} aria-hidden="true" />
            考试管理
          </span>
          <span className="section-meta tabular-nums">
            共 {exams.length} 场 · {upcomingExams.length} 场待考 · {pastExams.length} 场已结束
          </span>
        </div>

        <div className="settings-import-box">
          <div className="settings-import-info">
            <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
              添加考试或导入 Excel 考试安排
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              与「考试」栏同步，支持手填与 .xlsx / .xls 导入，按「学年 + 学期 + 课程代码 + 考试时间 + 考试类型」五项自动去重。
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <ExamXlsxImportButton
              existingExams={exams}
              customExamTypes={customExamTypes}
              onImportComplete={onImportExamsComplete}
              onError={onImportExamsError}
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

        {examImportError ? (
          <div className="form-error-banner" role="alert" style={{ marginTop: 10 }}>
            <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span className="exams-notice-text">{examImportError}</span>
            <button
              type="button"
              className="btn-icon exams-notice-close"
              aria-label="关闭导入错误提示"
              onClick={onDismissExamImportError}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {lastExamImportSummary ? (
          <div className="prism-glass-panel-inner exam-import-summary" role="status" style={{ marginTop: 10 }}>
            <div className="exam-import-summary-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  className="tag-pill"
                  style={{
                    background: 'var(--emerald-soft)',
                    color: 'var(--emerald-ink)',
                    height: 22,
                    padding: '0 9px',
                    fontSize: 11.5,
                  }}
                >
                  导入完成
                </span>
                <strong style={{ fontSize: 13.5, color: 'var(--ink-primary)' }}>
                  {lastExamImportSummary.fileName}
                </strong>
                <span className="tabular-nums" style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  新增 <strong>{lastExamImportSummary.added.length}</strong> 条 / 跳过{' '}
                  <strong>{lastExamImportSummary.skipped}</strong> 条 / 无效{' '}
                  <strong>{lastExamImportSummary.invalid}</strong> 条
                </span>
              </div>
              <button
                type="button"
                className="btn-icon exams-notice-close"
                aria-label="关闭导入摘要"
                onClick={onDismissExamImportSummary}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
            {lastExamImportSummary.newCustomTypes.length > 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                已自动新增考试类型：{lastExamImportSummary.newCustomTypes.join('、')}
              </div>
            ) : null}
          </div>
        ) : null}

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            marginTop: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--divider)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                全部考试记录（{exams.length}）
              </span>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                与考试页、主页、日历实时同步，点击记录可编辑及设置多标签
              </span>
            </div>
            {missingStageCount > 0 ? (
              <button
                type="button"
                className="btn-glass"
                style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                onClick={onOpenExamStageModal}
              >
                <Layers size={12} aria-hidden="true" />
                <span>补充阶段标签（{missingStageCount}）</span>
              </button>
            ) : null}
          </div>

          {orderedExams.length === 0 ? (
            <div style={{ padding: '10px 4px', fontSize: 13, color: 'var(--ink-muted)' }}>
              暂无考试记录，可通过上方按钮导入 Excel 或手动添加考试。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }} data-testid="settings-exams-list">
              {orderedExams.map((exam, idx) => {
                const ended = idx >= upcomingExams.length;
                const isNext = !ended && nextExam?.id === exam.id;
                const state: 'next' | 'upcoming' | 'past' = ended ? 'past' : isNext ? 'next' : 'upcoming';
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
                    className={`prism-glass-panel-inner exam-manage-row ${ended ? 'is-past' : ''} ${isNext ? 'is-next' : ''}`}
                    data-exam-id={exam.id}
                    data-exam-state={state}
                  >
                    <button
                      type="button"
                      className="exam-manage-main"
                      aria-label={`编辑考试及标签：${exam.name}`}
                      title="编辑考试与标签"
                      onClick={(e) => onEditExam(exam, e.currentTarget)}
                    >
                      <div className="exam-row-title-line">
                        <span className="exam-row-name">{exam.name}</span>
                        {isNext ? (
                          <span
                            className={`tag-pill ${ongoing ? 'cal-tag-amber' : 'exam-next-tag'}`}
                            style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}
                          >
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
                        title="编辑考试与标签"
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
            </div>
          )}
        </div>
      </section>

      {/* Exam types management */}
      <section className="prism-glass-panel" aria-label="考试类型管理">
        <div className="section-head">
          <span className="section-title">考试类型管理</span>
          <span className="section-meta tabular-nums">
            内置 {BUILT_IN_EXAM_TYPES.length} · 自定义 {customExamTypes.length}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 8px 8px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {BUILT_IN_EXAM_TYPES.map((t) => (
              <span
                key={t}
                className="tag-pill"
                style={{
                  height: 30,
                  padding: '0 12px',
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-ink)',
                }}
              >
                {t}（内置）
              </span>
            ))}
            {customExamTypes.map((t) => (
              <span
                key={t}
                className="tag-pill cal-tag-amber"
                style={{ height: 30, padding: '0 6px 0 12px', gap: 6 }}
              >
                <span>{t}</span>
                <button
                  type="button"
                  aria-label={`删除考试类型 ${t}`}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, borderRadius: 999 }}
                  onClick={() => onDeleteExamType(t)}
                >
                  <Trash2 size={12} />
                </button>
              </span>
            ))}
          </div>

          <form
            style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
            onSubmit={(e) => {
              e.preventDefault();
              const res = onAddExamType(newExamType);
              if (!res.ok) {
                setExamTypeError(res.error ?? '添加失败');
                return;
              }
              setNewExamType('');
              setExamTypeError('');
            }}
          >
            <input
              className="form-input"
              style={{ height: 36, flex: '1 1 180px', minWidth: 140 }}
              placeholder="输入自定义考试类型，如：月考 / 随堂测"
              aria-label="自定义考试类型名称"
              value={newExamType}
              onChange={(e) => {
                setNewExamType(e.target.value);
                if (examTypeError) setExamTypeError('');
              }}
            />
            <button type="submit" className="btn-primary" style={{ height: 36, padding: '0 14px', fontSize: 13 }}>
              <Plus size={14} strokeWidth={2.2} />
              <span>添加类型</span>
            </button>
          </form>

          {examTypeError ? (
            <p role="alert" style={{ fontSize: 12.5, color: 'var(--rose)', fontWeight: 500 }}>
              {examTypeError}
            </p>
          ) : null}

          <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
            内置「半期考试」（期中）与「期末考试」，支持多选与自定义；添加或导入后可为未标注阶段的考试批量补充标签。默认假期开始时间仅按包含「期末考试」的最后一场考试结束估算（+2 小时）。
          </div>
        </div>
      </section>

      {/* Vacation settings (per semester) */}
      <section className="prism-glass-panel" aria-label="寒暑假设置">
        <div className="section-head">
          <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <CalendarDays size={16} aria-hidden="true" />
            寒暑假设置
          </span>
          {activeSemester && resolvedVacation ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {resolvedVacation.estimated ? (
                <span className="tag-pill cal-tag-amber">预计</span>
              ) : !resolvedVacation.available ? (
                <span
                  className="tag-pill"
                  style={{ background: 'var(--slate-tag-soft)', color: 'var(--slate-tag)' }}
                >
                  待完善信息
                </span>
              ) : resolvedVacation.activeResolution ? (
                <span className="tag-pill cal-tag-holiday">
                  已按{resolvedVacation.activeResolution === 'exam-end' ? '考试结束' : '下学期开学'}确认
                </span>
              ) : resolvedVacation.isOverridden ? (
                <span className="tag-pill cal-tag-holiday">已确认</span>
              ) : (
                <span className="tag-pill cal-tag-holiday">按系统基准</span>
              )}
              {resolvedVacation.isOverridden ? (
                <button
                  type="button"
                  className="btn-glass"
                  style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                  onClick={() => onClearHolidayOverride(activeSemester.id)}
                >
                  <RotateCcw size={12} />
                  <span>恢复默认</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {activeSemester && resolvedVacation ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 8px 8px' }}>
            <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', lineHeight: 1.55 }}>
              <div>当前学期：{activeSemester.label}</div>
              <div>开始基准：{resolvedVacation.startBasis}</div>
              <div>结束基准：{resolvedVacation.endBasis}</div>
            </div>

            <div className="form-row-2">
              <label className="form-field">
                <span className="form-label">假期名称（选填）</span>
                <input
                  className="form-input"
                  style={{ height: 38 }}
                  placeholder={`默认自动推断：${resolvedVacation.defaultName}`}
                  value={vacName}
                  onChange={(e) => {
                    setVacName(e.target.value);
                    if (vacError) setVacError('');
                  }}
                />
              </label>
              <div className="form-field">
                <span className="form-label">开始时间（选填）</span>
                <GlassTimePicker
                  ariaLabel="假期开始时间"
                  value={vacStartTime}
                  placeholder="可选"
                  allowClear
                  style={{ height: 38 }}
                  onChange={setVacStartTime}
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <span className="form-label">寒暑假预计开始日期（选填）</span>
                <GlassDatePicker
                  ariaLabel="寒暑假预计开始日期"
                  value={vacStart}
                  placeholder="留空按期末考试"
                  allowClear
                  onChange={(v) => {
                    setVacStart(v);
                    if (vacError) setVacError('');
                  }}
                />
              </div>
              <div className="form-field">
                <span className="form-label">寒暑假预计结束日期（选填）</span>
                <GlassDatePicker
                  ariaLabel="寒暑假预计结束日期"
                  value={vacEnd}
                  placeholder="留空按下学期开学"
                  allowClear
                  onChange={(v) => {
                    setVacEnd(v);
                    if (vacError) setVacError('');
                  }}
                />
              </div>
            </div>

            {vacError ? (
              <p role="alert" style={{ fontSize: 12.5, color: 'var(--rose)', fontWeight: 500 }}>
                {vacError}
              </p>
            ) : null}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn-primary"
                style={{ height: 34, padding: '0 14px', fontSize: 13 }}
                onClick={() => {
                  const cleanName = vacName.trim();
                  const cleanStart = vacStart.trim();
                  const cleanEnd = vacEnd.trim();
                  const cleanTime = vacStartTime.trim();

                  if (!cleanName && !cleanStart && !cleanEnd && !cleanTime) {
                    setVacError('');
                    onClearHolidayOverride(activeSemester.id);
                    return;
                  }
                  if (cleanStart && !isValidIsoDate(cleanStart)) {
                    setVacError('预计开始日期格式不正确');
                    return;
                  }
                  if (cleanEnd && !isValidIsoDate(cleanEnd)) {
                    setVacError('预计结束日期格式不正确');
                    return;
                  }
                  if (cleanStart && cleanEnd && cleanEnd < cleanStart) {
                    setVacError('预计结束日期不能早于预计开始日期');
                    return;
                  }
                  setVacError('');
                  onSaveHolidayOverride(activeSemester.id, {
                    ...(cleanName ? { name: cleanName } : {}),
                    ...(cleanStart ? { startDate: cleanStart } : {}),
                    ...(cleanEnd ? { endDate: cleanEnd } : {}),
                    ...(cleanTime ? { startTime: cleanTime } : {}),
                  });
                }}
              >
                <span>保存假期设置</span>
              </button>
            </div>
          </div>
        ) : (
          <div style={{ padding: '12px 8px 8px', fontSize: 13.5, color: 'var(--ink-muted)' }}>
            导入课表后可设置寒暑假。
          </div>
        )}
      </section>

      {/* Hidden holiday notices management */}
      <section className="prism-glass-panel" aria-label="已隐藏的假期通知">
        <div className="section-head">
          <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <CalendarDays size={16} aria-hidden="true" />
            已隐藏的假期通知
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="section-meta tabular-nums">{hiddenHolidayNotices.length} 条</span>
            {hiddenHolidayNotices.length > 0 ? (
              <button
                type="button"
                className="btn-glass"
                style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                onClick={onRestoreAllHolidayNotices}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>恢复全部</span>
              </button>
            ) : null}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '4px 8px 8px' }}>
          {hiddenHolidayNotices.length > 0 ? (
            hiddenHolidayNotices.map((item) => {
              const rangeText = !item.endDate
                ? `${item.startDate.replace(/-/g, '/')} 起（结束日期待定）`
                : item.startDate === item.endDate
                  ? item.startDate.replace(/-/g, '/')
                  : `${item.startDate.replace(/-/g, '/')} – ${item.endDate.replace(/-/g, '/')}`;
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 11px',
                    borderRadius: 'var(--r-control)',
                    background: 'var(--glass-subtle-bg)',
                    border: '1px solid var(--divider)',
                    fontSize: 13,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                    <span
                      className="tag-pill cal-tag-holiday"
                      style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}
                    >
                      {item.source === 'vacation' ? '寒暑假' : '法定节假日'}
                    </span>
                    {item.estimated ? (
                      <span
                        className="tag-pill cal-tag-amber"
                        style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}
                      >
                        预计
                      </span>
                    ) : null}
                    <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{item.name}</span>
                    <span className="tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                      {rangeText}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-glass"
                    style={{ height: 30, padding: '0 10px', fontSize: 12, flexShrink: 0 }}
                    aria-label={`恢复假期通知 ${item.name}`}
                    onClick={() => onRestoreHolidayNotice(item.id)}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    <span>恢复</span>
                  </button>
                </div>
              );
            })
          ) : (
            <div style={{ padding: '10px 4px', fontSize: 13, color: 'var(--ink-muted)' }}>
              暂无已隐藏的假期通知。点击主页「假期倒计时」中的假期条目即可查看详情或隐藏该通知。
            </div>
          )}
        </div>
      </section>

      {/* Anniversary management */}
      <section className="prism-glass-panel" aria-label="纪念日管理">
        <div className="section-head">
          <span className="section-title">纪念日管理</span>
          <span className="section-meta tabular-nums">{anniversaries.length} 条</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 8px 8px' }}>
          <form
            style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!annName.trim()) {
                setAnnError('请填写纪念日名称');
                return;
              }
              if (!isValidAnniversaryDate(annDate)) {
                setAnnError('日期格式须为 YYYY-MM-DD 或 MM-DD');
                return;
              }
              onAddAnniversary({
                id: createAnniversaryId(),
                name: annName.trim(),
                date: annDate.trim(),
                repeatYearly: annRepeat,
              });
              setAnnName('');
              setAnnError('');
            }}
          >
            <label className="form-field" style={{ flex: '1 1 160px', minWidth: 140 }}>
              <span className="form-label">名称</span>
              <input
                className="form-input"
                style={{ height: 36 }}
                placeholder="例如：生日 / 校庆"
                value={annName}
                onChange={(e) => {
                  setAnnName(e.target.value);
                  if (annError) setAnnError('');
                }}
              />
            </label>
            <label className="form-field" style={{ flex: '0 1 178px', minWidth: 148 }}>
              <span className="form-label">日期</span>
              <input
                className="form-input tabular-nums"
                style={{ height: 36 }}
                placeholder="YYYY-MM-DD 或 MM-DD"
                value={annDate}
                onChange={(e) => {
                  setAnnDate(e.target.value);
                  if (annError) setAnnError('');
                }}
              />
            </label>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 36,
                fontSize: 13,
                color: 'var(--ink-secondary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={annRepeat}
                onChange={(e) => setAnnRepeat(e.target.checked)}
              />
              <span>每年重复</span>
            </label>
            <button type="submit" className="btn-primary" style={{ height: 36, padding: '0 13px', fontSize: 13 }}>
              <Plus size={14} strokeWidth={2.2} />
              <span>添加纪念日</span>
            </button>
          </form>

          {annError ? (
            <p role="alert" style={{ fontSize: 12.5, color: 'var(--rose)', fontWeight: 500 }}>
              {annError}
            </p>
          ) : null}

          {anniversaries.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {anniversaries.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 'var(--r-control)',
                    background: 'var(--glass-subtle-bg)',
                    border: '1px solid var(--divider)',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="tag-pill cal-tag-anniv" style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}>
                      纪念日
                    </span>
                    <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{item.name}</span>
                    <span className="tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{item.date}</span>
                    {item.repeatYearly ? (
                      <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>每年重复</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 30, height: 30 }}
                    aria-label={`删除纪念日 ${item.name}`}
                    onClick={() => onDeleteAnniversary(item.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '10px 4px', fontSize: 13, color: 'var(--ink-muted)' }}>
              暂未添加纪念日，添加后将在日历对应日期显示标记。
            </div>
          )}
        </div>
      </section>

      {/* Editable 12-period bell schedule */}
      <section className="prism-glass-panel">
        <div className="section-head">
          <span className="section-title">12 节作息时间</span>
          <button type="button" className="btn-glass" style={{ height: 32, padding: '0 12px', fontSize: 12.5 }} onClick={onResetPeriods}>
            <RotateCcw size={13} />
            <span>恢复默认</span>
          </button>
        </div>

        <div className="period-grid">
          {periods.map((p) => (
            <div
              key={p.period}
              className="prism-glass-panel-inner"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 10px',
                background: 'var(--glass-subtle-bg)',
                border: '1px solid var(--divider)',
                minWidth: 0,
              }}
            >
              <span
                className="tabular-nums"
                style={{ width: 24, flexShrink: 0, fontSize: 13, fontWeight: 700, color: 'var(--ink-secondary)' }}
              >
                {String(p.period).padStart(2, '0')}
              </span>
              <GlassTimePicker
                ariaLabel={`第 ${p.period} 节开始时间`}
                className="period-time-input"
                value={p.start}
                onChange={(v) => onUpdatePeriod(p.period, 'start', v)}
              />
              <span style={{ color: 'var(--ink-muted)', flexShrink: 0 }}>–</span>
              <GlassTimePicker
                ariaLabel={`第 ${p.period} 节结束时间`}
                className="period-time-input"
                value={p.end}
                onChange={(v) => onUpdatePeriod(p.period, 'end', v)}
              />
            </div>
          ))}
        </div>
      </section>

      {/* About & version */}
      <section className="prism-glass-panel" aria-label="关于与版本">
        <div className="section-head">
          <span className="section-title">关于与版本</span>
          <span
            className="tag-pill tabular-nums"
            data-app-version={APP_DISPLAY_VERSION}
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent-ink)',
              border: '1px solid var(--course-theory-border)',
            }}
          >
            v{APP_DISPLAY_VERSION}
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '4px 8px 8px',
            flexWrap: 'wrap',
            fontSize: 13.5,
            color: 'var(--ink-secondary)',
          }}
        >
          <span>
            {APP_NAME} · {APP_EDITION_LABEL}（本地离线版）
          </span>
          <span className="tabular-nums" style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
            创作者：rwin11new-del
          </span>
        </div>
      </section>
    </div>
  );
};
