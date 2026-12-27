import React, { useEffect, useState } from 'react';
import { Clock, MapPin, User, BookOpen } from '../icons';
import type { CourseItem, PeriodTime, SessionOverride } from '../../data/types';
import { COURSE_TYPE_META, WEEKDAY_FULL, formatPeriodRange } from '../../data/schedule';
import { InPlaceModal } from '../motion/InPlaceModal';

interface CourseDetailModalProps {
  course: CourseItem | null;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  periods: PeriodTime[];
  onClose: () => void;
  onSaveOverride: (override: Omit<SessionOverride, 'id'>) => void;
}

export const CourseDetailModal: React.FC<CourseDetailModalProps> = ({
  course,
  anchorRect,
  sourceEl,
  periods,
  onClose,
  onSaveOverride,
}) => {
  const [action, setAction] = useState<'moved' | 'cancelled' | 'makeup'>('moved');
  const [note, setNote] = useState('');

  useEffect(() => {
    setAction('moved');
    setNote('');
  }, [course?.id]);

  const typeMeta = course ? COURSE_TYPE_META[course.type] : COURSE_TYPE_META.theory;
  const timeInfo =
    course && !course.isUnscheduled
      ? formatPeriodRange(course.startPeriod, course.endPeriod, periods)
      : null;

  return (
    <InPlaceModal
      open={course !== null}
      title={course?.name ?? '课程详情'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={onClose}
    >
      {course ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span className={`tag-pill ${typeMeta.className}`} style={{ border: '1px solid' }}>
              {typeMeta.label}
            </span>
            <span
              className="tag-pill"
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
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              fontSize: 14,
              color: 'var(--ink-primary)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Clock size={16} color="var(--ink-muted)" />
              <span className="tabular-nums">
                {timeInfo
                  ? `${WEEKDAY_FULL[course.dayOfWeek - 1]} · ${timeInfo.label}（${timeInfo.start}–${timeInfo.end}）`
                  : '无固定时段'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <MapPin size={16} color="var(--ink-muted)" />
              <span>
                {course.campus} · {course.location}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <User size={16} color="var(--ink-muted)" />
              <span>{course.teacher}</span>
            </div>
            {course.teachingClass ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <BookOpen size={16} color="var(--ink-muted)" />
                <span>{course.teachingClass}</span>
              </div>
            ) : null}
          </div>

          {/* Single session adjustment preview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="form-label">单次课程调整（预览）</span>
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
                  onClick={() => setAction(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              className="form-input"
              placeholder="备注说明（选填）"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-glass" onClick={onClose}>
              关闭
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onSaveOverride({
                  courseId: course.id,
                  date: new Date().toISOString().slice(0, 10),
                  action,
                  note: note.trim() || `${action === 'moved' ? '调课' : action === 'cancelled' ? '停课' : '补课'}标记`,
                });
                onClose();
              }}
            >
              记录调整
            </button>
          </div>
        </div>
      ) : null}
    </InPlaceModal>
  );
};
