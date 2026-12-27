import React, { useEffect, useState } from 'react';
import { AlertTriangle, Bell, FileText, RotateCcw } from '../components/icons';
import type {
  PeriodTime,
  ReminderSettings,
  SemesterOption,
  ThemePreference,
} from '../data/types';
import { isValidIsoDate } from '../data/exams';
import { isMondayIso, snapToMondayIso } from '../data/timetable';
import type { ParseTimetableResult } from '../data/pdfImport';
import { PdfImportButton } from '../components/import/PdfImportControl';
import { SegmentedDroplet } from '../components/motion/SegmentedDroplet';
import { GlassDatePicker } from '../components/ui/GlassDatePicker';

interface SettingsPageProps {
  themePreference: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
  semesters: SemesterOption[];
  activeSemesterId: string;
  activeCourseCount: number;
  onUpdateSemesterStart: (id: string, firstWeekMonday: string) => void;
  onPdfParsed: (result: ParseTimetableResult, triggerEl: HTMLElement | null) => void;
  periods: PeriodTime[];
  onUpdatePeriod: (period: number, field: 'start' | 'end', value: string) => void;
  onResetPeriods: () => void;
  reminders: ReminderSettings;
  onChangeReminders: (next: ReminderSettings) => void;
  onCheckRemindersNow?: () => void;
  onReplaySplash: () => void;
  dataSource: 'domain-mock' | 'local-fallback' | 'imported';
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
  activeSemesterId,
  activeCourseCount,
  onUpdateSemesterStart,
  onPdfParsed,
  periods,
  onUpdatePeriod,
  onResetPeriods,
  reminders,
  onChangeReminders,
  onCheckRemindersNow,
  onReplaySplash,
  dataSource,
}) => {
  const activeSemester = semesters.find((s) => s.id === activeSemesterId) ?? semesters[0];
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
  }, [activeSemester.id]);

  const handleSemesterStartChange = (iso: string) => {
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
    dataSource === 'imported'
      ? '已导入课表（本地存储）'
      : dataSource === 'domain-mock'
        ? 'src/domain/mock.ts'
        : '本地预览回退';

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

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              paddingTop: 12,
              borderTop: '1px solid var(--divider)',
            }}
          >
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
                value={activeSemester.firstWeekMonday}
                onChange={handleSemesterStartChange}
              />
            </div>

            {startDateError ? (
              <div className="form-error-banner import-date-error" role="alert">
                <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span className="import-date-error-text">{startDateError.message}</span>
                {startDateError.suggestedMonday ? (
                  <button
                    type="button"
                    className="btn-glass exams-retry-btn"
                    onClick={() => handleSemesterStartChange(startDateError.suggestedMonday!)}
                  >
                    <span>设为该周周一（{startDateError.suggestedMonday}）</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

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

      {/* Editable 12-period bell schedule */}
      <section className="prism-glass-panel">
        <div className="section-head">
          <span className="section-title">12 节作息时间</span>
          <button type="button" className="btn-glass" style={{ height: 32, padding: '0 12px', fontSize: 12.5 }} onClick={onResetPeriods}>
            <RotateCcw size={13} />
            <span>恢复默认</span>
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))',
            gap: 8,
            padding: '2px 4px 6px',
          }}
        >
          {periods.map((p) => (
            <div
              key={p.period}
              className="prism-glass-panel-inner"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 10px',
                background: 'var(--glass-subtle-bg)',
                border: '1px solid var(--divider)',
                minWidth: 0,
              }}
            >
              <span
                className="tabular-nums"
                style={{ width: 28, flexShrink: 0, fontSize: 13, fontWeight: 700, color: 'var(--ink-secondary)' }}
              >
                {String(p.period).padStart(2, '0')}
              </span>
              <input
                type="time"
                aria-label={`第 ${p.period} 节开始时间`}
                className="form-input tabular-nums"
                style={{ height: 34, padding: '0 6px', fontSize: 13, flex: 1, minWidth: 0 }}
                value={p.start}
                onChange={(e) => onUpdatePeriod(p.period, 'start', e.target.value)}
              />
              <span style={{ color: 'var(--ink-muted)', flexShrink: 0 }}>–</span>
              <input
                type="time"
                aria-label={`第 ${p.period} 节结束时间`}
                className="form-input tabular-nums"
                style={{ height: 34, padding: '0 6px', fontSize: 13, flex: 1, minWidth: 0 }}
                value={p.end}
                onChange={(e) => onUpdatePeriod(p.period, 'end', e.target.value)}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
