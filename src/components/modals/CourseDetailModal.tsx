import React, { useEffect, useMemo, useState } from 'react';
import { Clock, MapPin, User, BookOpen, RotateCcw } from '../icons';
import type { CourseItem, PeriodTime, SessionOverride } from '../../data/types';
import { COURSE_TYPE_META, WEEKDAY_FULL, formatPeriodRange, toIsoDate } from '../../data/schedule';
import { formatOverrideActionLabel, getCourseAllBaseIds, getCourseBaseId } from '../../data/adjustments';
import { InPlaceModal } from '../motion/InPlaceModal';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { GlassSelect } from '../ui/GlassSelect';

interface CourseDetailModalProps {
  course: CourseItem | null;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  periods: PeriodTime[];
  overrides: SessionOverride[];
  onClose: () => void;
  onSaveOverride: (override: Omit<SessionOverride, 'id'>, existingId?: string) => void;
  onDeleteOverride: (overrideId: string) => void;
}

export const CourseDetailModal: React.FC<CourseDetailModalProps> = ({
  course,
  anchorRect,
  sourceEl,
  periods,
  overrides,
  onClose,
  onSaveOverride,
  onDeleteOverride,
}) => {
  const baseCourseId = course ? getCourseBaseId(course) : '';
  const occurrenceDate = course?.occurrenceDate ?? toIsoDate(new Date());
  const activeOverride = useMemo(() => {
    if (!course) return null;
    if (course.overrideId) {
      return overrides.find((o) => o.id === course.overrideId) ?? null;
    }
    return (
      overrides.find(
        (o) =>
          o.courseId === baseCourseId &&
          o.date === occurrenceDate &&
          (o.action === 'cancelled' || o.action === 'moved')
      ) ?? null
    );
  }, [course, overrides, baseCourseId, occurrenceDate]);

  const courseOverrides = useMemo(
    () => (course ? overrides.filter((o) => o.courseId === baseCourseId) : []),
    [course, overrides, baseCourseId]
  );

  const [action, setAction] = useState<'moved' | 'cancelled' | 'makeup'>('moved');
  const [sourceDate, setSourceDate] = useState(occurrenceDate);
  const [targetDate, setTargetDate] = useState(occurrenceDate);
  const [startPeriod, setStartPeriod] = useState(1);
  const [endPeriod, setEndPeriod] = useState(2);
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!course) return;
    const defaultStart = course.startPeriod >= 1 ? course.startPeriod : 1;
    const defaultEnd = course.endPeriod >= defaultStart ? course.endPeriod : defaultStart;

    if (activeOverride) {
      setAction(activeOverride.action);
      setSourceDate(activeOverride.date);
      setTargetDate(activeOverride.newDate ?? activeOverride.date);
      setStartPeriod(activeOverride.startPeriod ?? defaultStart);
      setEndPeriod(activeOverride.endPeriod ?? defaultEnd);
      setLocation(activeOverride.location ?? course.location);
      setNote(activeOverride.note ?? '');
    } else {
      setAction('moved');
      setSourceDate(occurrenceDate);
      setTargetDate(occurrenceDate);
      setStartPeriod(defaultStart);
      setEndPeriod(defaultEnd);
      setLocation(course.location);
      setNote('');
    }
    setError('');
  }, [course?.id, course?.overrideId, occurrenceDate, activeOverride]);

  const startPeriodOptions = useMemo(
    () =>
      periods.map((p) => ({
        value: String(p.period),
        label: `第 ${p.period} 节 (${p.start})`,
      })),
    [periods]
  );

  const endPeriodOptions = useMemo(
    () =>
      periods.map((p) => ({
        value: String(p.period),
        label: `第 ${p.period} 节 (${p.end})`,
      })),
    [periods]
  );

  const typeMeta = course ? COURSE_TYPE_META[course.type] : COURSE_TYPE_META.theory;
  const timeInfo =
    course && !course.isUnscheduled
      ? formatPeriodRange(course.startPeriod, course.endPeriod, periods)
      : null;

  const handleSave = () => {
    if (!course) return;
    if ((action === 'moved' || action === 'makeup') && endPeriod < startPeriod) {
      setError('结束节次不能早于开始节次');
      return;
    }
    const existingIdToReplace =
      action === 'makeup'
        ? activeOverride?.action === 'makeup'
          ? activeOverride.id
          : undefined
        : activeOverride && activeOverride.action !== 'makeup'
          ? activeOverride.id
          : undefined;

    const extraCourseIds = getCourseAllBaseIds(course).filter((id) => id !== baseCourseId);

    onSaveOverride(
      {
        courseId: baseCourseId,
        ...(action !== 'makeup' && extraCourseIds.length > 0 ? { extraCourseIds } : {}),
        date: sourceDate,
        action,
        ...(action === 'moved' ? { newDate: targetDate } : {}),
        ...(action === 'moved' || action === 'makeup'
          ? {
              startPeriod,
              endPeriod,
              location: location.trim() || undefined,
            }
          : {}),
        note: note.trim(),
      },
      existingIdToReplace
    );
    onClose();
  };

  return (
    <InPlaceModal
      open={course !== null}
      title={course?.name ?? '课程详情'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={onClose}
    >
      {course ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span className={`tag-pill ${typeMeta.className}`} style={{ border: '1px solid' }}>
              {typeMeta.label}
            </span>
            {course.overrideAction ? (
              <span
                className="tag-pill"
                style={{ background: 'var(--amber-soft)', color: 'var(--amber-ink)' }}
              >
                {course.overrideAction === 'moved' ? '已调课' : '补课'}
              </span>
            ) : null}
            <span
              className="tag-pill tabular-nums"
              style={{ background: 'var(--glass-subtle-bg)', color: 'var(--ink-secondary)' }}
            >
              {course.credits.toFixed(1)} 学分 · {course.hours} 学时
            </span>
            <span
              className="tag-pill"
              style={{ background: 'var(--glass-subtle-bg)', color: 'var(--ink-secondary)' }}
            >
              {course.weeksText}
            </span>
          </div>

          <div
            className="prism-glass-panel-inner"
            style={{
              background: 'var(--glass-subtle-bg)',
              border: '1px solid var(--divider)',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              fontSize: 13.5,
              color: 'var(--ink-primary)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Clock size={15} color="var(--ink-muted)" />
              <span className="tabular-nums">
                {timeInfo
                  ? `${occurrenceDate} · ${WEEKDAY_FULL[course.dayOfWeek - 1]} · ${timeInfo.label}（${timeInfo.start}–${timeInfo.end}）`
                  : '无固定时段'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <MapPin size={15} color="var(--ink-muted)" />
              <span>
                {course.campus} · {course.location}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <User size={15} color="var(--ink-muted)" />
              <span>{course.teacher}</span>
            </div>
            {course.teachingClass ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <BookOpen size={15} color="var(--ink-muted)" />
                <span>{course.teachingClass}</span>
              </div>
            ) : null}
          </div>

          {/* Single session adjustment form */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span className="form-label">单次课程调整</span>
              {activeOverride ? (
                <button
                  type="button"
                  className="btn-glass"
                  style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                  onClick={() => {
                    onDeleteOverride(activeOverride.id);
                    onClose();
                  }}
                >
                  <RotateCcw size={12} />
                  <span>清除本次调整</span>
                </button>
              ) : null}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {(
                [
                  { id: 'moved', label: '调课' },
                  { id: 'cancelled', label: '停课' },
                  { id: 'makeup', label: '补课' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={action === opt.id ? 'btn-primary' : 'btn-glass'}
                  style={{ height: 34, padding: '0 14px', fontSize: 13 }}
                  onClick={() => {
                    setAction(opt.id);
                    setError('');
                  }}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            {action === 'moved' ? (
              <div className="form-row-2">
                <div className="form-field">
                  <span className="form-label">原课次日期</span>
                  <GlassDatePicker
                    ariaLabel="原课次日期"
                    value={sourceDate}
                    onChange={setSourceDate}
                  />
                </div>
                <div className="form-field">
                  <span className="form-label">调至日期</span>
                  <GlassDatePicker
                    ariaLabel="调至日期"
                    value={targetDate}
                    onChange={setTargetDate}
                  />
                </div>
              </div>
            ) : (
              <div className="form-field">
                <span className="form-label">{action === 'cancelled' ? '停课日期' : '补课日期'}</span>
                <GlassDatePicker
                  ariaLabel={action === 'cancelled' ? '停课日期' : '补课日期'}
                  value={sourceDate}
                  onChange={setSourceDate}
                />
              </div>
            )}

            {action === 'moved' || action === 'makeup' ? (
              <>
                <div className="form-row-2">
                  <div className="form-field">
                    <span className="form-label">开始节次</span>
                    <GlassSelect
                      ariaLabel="开始节次"
                      value={String(startPeriod)}
                      onChange={(v) => {
                        const n = Number(v);
                        setStartPeriod(n);
                        if (endPeriod < n) setEndPeriod(n);
                        setError('');
                      }}
                      options={startPeriodOptions}
                    />
                  </div>
                  <div className="form-field">
                    <span className="form-label">结束节次</span>
                    <GlassSelect
                      ariaLabel="结束节次"
                      value={String(endPeriod)}
                      onChange={(v) => {
                        setEndPeriod(Number(v));
                        setError('');
                      }}
                      options={endPeriodOptions}
                    />
                  </div>
                </div>
                <label className="form-field">
                  <span className="form-label">地点</span>
                  <input
                    className="form-input"
                    placeholder="留空则沿用原教室"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </label>
              </>
            ) : null}

            <label className="form-field">
              <span className="form-label">备注</span>
              <input
                className="form-input"
                placeholder="备注说明（选填）"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>

            {error ? (
              <p role="alert" style={{ fontSize: 13, color: 'var(--rose)', fontWeight: 500 }}>
                {error}
              </p>
            ) : null}
          </div>

          {courseOverrides.length > 0 ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                paddingTop: 10,
                borderTop: '1px solid var(--divider)',
              }}
            >
              <span className="form-label">本课已有调整（{courseOverrides.length} 条）</span>
              {courseOverrides.map((ov) => (
                <div
                  key={ov.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 'var(--r-control)',
                    background: 'var(--glass-subtle-bg)',
                    border: '1px solid var(--divider)',
                    fontSize: 12.5,
                  }}
                >
                  <span className="tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                    <strong>{formatOverrideActionLabel(ov.action)}</strong> · {ov.date}
                    {ov.action === 'moved' && ov.newDate && ov.newDate !== ov.date
                      ? ` → ${ov.newDate}`
                      : ''}
                    {(ov.action === 'moved' || ov.action === 'makeup') && ov.startPeriod && ov.endPeriod
                      ? ` · ${ov.startPeriod}-${ov.endPeriod}节`
                      : ''}
                    {ov.note ? ` · ${ov.note}` : ''}
                  </span>
                  <button
                    type="button"
                    className="btn-glass"
                    style={{ height: 26, padding: '0 8px', fontSize: 11.5, flexShrink: 0 }}
                    onClick={() => onDeleteOverride(ov.id)}
                  >
                    <span>恢复</span>
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="modal-actions">
            <button type="button" className="btn-glass" onClick={onClose}>
              <span>关闭</span>
            </button>
            <button type="button" className="btn-primary" onClick={handleSave}>
              <span>保存调整</span>
            </button>
          </div>
        </div>
      ) : null}
    </InPlaceModal>
  );
};
