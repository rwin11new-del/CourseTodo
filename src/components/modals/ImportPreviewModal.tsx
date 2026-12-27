import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  FileText,
  Trash2,
  Undo2,
  X,
} from '../icons';
import type {
  CourseItem,
  CourseType,
  ParsedCourse,
  ParsedTimetable,
  SemesterOption,
} from '../../data/types';
import { COURSE_TYPE_META, WEEKDAY_FULL } from '../../data/schedule';
import { isValidIsoDate } from '../../data/exams';
import {
  findMatchingSemester,
  isMondayIso,
  snapToMondayIso,
} from '../../data/timetable';
import {
  deriveFirstWeekMonday,
  deriveTotalWeeks,
  parseWeeksInput,
} from '../../data/pdfImport';
import { InPlaceModal } from '../motion/InPlaceModal';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { GlassSelect } from '../ui/GlassSelect';

interface DraftEntry {
  uid: string;
  course: ParsedCourse;
}

interface EditDraft {
  name: string;
  type: CourseType;
  teacher: string;
  location: string;
  campus: string;
  isUnscheduled: boolean;
  dayOfWeek: number;
  startPeriod: string;
  endPeriod: string;
  weeksText: string;
  credits: string;
  hours: string;
}

interface ImportPreviewModalProps {
  open: boolean;
  parsed: ParsedTimetable | null;
  parserSource: 'domain-pdf' | 'fallback-sample';
  existingSemesters: SemesterOption[];
  existingCourses: CourseItem[];
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  onCancel: () => void;
  onConfirm: (payload: {
    semesterName: string;
    firstWeekMonday: string;
    totalWeeks: number;
    courses: ParsedCourse[];
  }) => void;
}

const COURSE_TYPE_OPTIONS: Array<{ value: CourseType; label: string }> = [
  { value: 'theory', label: '理论' },
  { value: 'lab', label: '实验' },
  { value: 'computer', label: '上机' },
  { value: 'practice', label: '实践' },
  { value: 'online', label: '网课' },
  { value: 'other', label: '其他' },
];

const WEEKDAY_OPTIONS = WEEKDAY_FULL.map((label, idx) => ({
  value: String(idx + 1),
  label,
}));

function formatWeeksPreview(weeks: number[]): string {
  if (weeks.length === 0) return '';
  if (weeks.length <= 12) return `已解析 ${weeks.length} 周：${weeks.join(', ')}`;
  return `已解析 ${weeks.length} 周：${weeks.slice(0, 10).join(', ')} … ${weeks[weeks.length - 1]}`;
}

function toEditDraft(course: ParsedCourse): EditDraft {
  return {
    name: course.name,
    type: course.type,
    teacher: course.teacher,
    location: course.location,
    campus: course.campus,
    isUnscheduled: course.isUnscheduled,
    dayOfWeek: course.dayOfWeek >= 1 && course.dayOfWeek <= 7 ? course.dayOfWeek : 1,
    startPeriod: String(course.startPeriod >= 1 ? course.startPeriod : 1),
    endPeriod: String(course.endPeriod >= 1 ? course.endPeriod : 2),
    weeksText: course.weeksText,
    credits: String(course.credits),
    hours: String(course.hours),
  };
}

export const ImportPreviewModal: React.FC<ImportPreviewModalProps> = ({
  open,
  parsed,
  parserSource,
  existingSemesters,
  existingCourses,
  anchorRect,
  sourceEl,
  onCancel,
  onConfirm,
}) => {
  const [semesterName, setSemesterName] = useState('');
  const [firstWeekMonday, setFirstWeekMonday] = useState('2026-09-07');
  const [userEditedDate, setUserEditedDate] = useState(false);
  const [totalWeeksText, setTotalWeeksText] = useState('20');
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [editError, setEditError] = useState('');

  const [removedEntry, setRemovedEntry] = useState<{ entry: DraftEntry; index: number } | null>(null);
  const [submitError, setSubmitError] = useState('');

  const editNameInputRef = useRef<HTMLInputElement>(null);
  const editButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const undoBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || !parsed) return;
    const initialName = parsed.semesterName.trim() || '2026-2027-1';
    setSemesterName(initialName);
    setFirstWeekMonday(deriveFirstWeekMonday(initialName));
    setUserEditedDate(false);
    setTotalWeeksText(String(deriveTotalWeeks(parsed.courses)));
    setEntries(
      parsed.courses.map((course, idx) => ({
        uid: `draft-${idx}-${Date.now().toString(36)}`,
        course: { ...course, weeks: [...course.weeks] },
      }))
    );
    setWarnings([...parsed.warnings]);
    setEditingUid(null);
    setEditDraft(null);
    setEditError('');
    setRemovedEntry(null);
    setSubmitError('');
  }, [open, parsed]);

  useEffect(() => {
    if (editingUid) {
      requestAnimationFrame(() => editNameInputRef.current?.focus());
    }
  }, [editingUid]);

  const scheduledEntries = useMemo(
    () =>
      entries
        .filter((e) => !e.course.isUnscheduled)
        .sort((a, b) => {
          if (a.course.dayOfWeek !== b.course.dayOfWeek) return a.course.dayOfWeek - b.course.dayOfWeek;
          if (a.course.startPeriod !== b.course.startPeriod) return a.course.startPeriod - b.course.startPeriod;
          return a.course.name.localeCompare(b.course.name, 'zh-CN');
        }),
    [entries]
  );

  const unscheduledEntries = useMemo(
    () => entries.filter((e) => e.course.isUnscheduled),
    [entries]
  );

  const liveWeeksPreview = useMemo(() => {
    if (!editDraft) return null;
    return parseWeeksInput(editDraft.weeksText);
  }, [editDraft?.weeksText]);

  const isStartDateValid = useMemo(() => isValidIsoDate(firstWeekMonday), [firstWeekMonday]);
  const isStartDateMonday = useMemo(
    () => isStartDateValid && isMondayIso(firstWeekMonday),
    [isStartDateValid, firstWeekMonday]
  );
  const suggestedMonday = useMemo(
    () => (isStartDateValid && !isStartDateMonday ? snapToMondayIso(firstWeekMonday) : null),
    [isStartDateValid, isStartDateMonday, firstWeekMonday]
  );

  const matchingSemester = useMemo(
    () => findMatchingSemester(existingSemesters, semesterName),
    [existingSemesters, semesterName]
  );
  const existingCourseCount = useMemo(() => {
    if (!matchingSemester) return 0;
    const normalized = semesterName.trim().replace(/\s+/g, ' ').toLowerCase();
    const matchedIds = new Set(
      existingSemesters
        .filter((s) => {
          const codeKey = s.termCode.trim().replace(/\s+/g, ' ').toLowerCase();
          const labelKey = s.label.trim().replace(/\s+/g, ' ').toLowerCase();
          const strippedKey = s.label
            .trim()
            .replace(/[（(]\s*导入(?:\s+\d+)?\s*[）)]\s*$/, '')
            .trim()
            .replace(/\s+/g, ' ')
            .toLowerCase();
          return (
            s.id === matchingSemester.id ||
            codeKey === normalized ||
            labelKey === normalized ||
            strippedKey === normalized
          );
        })
        .map((s) => s.id)
    );
    return existingCourses.filter((c) => matchedIds.has(c.semesterId)).length;
  }, [existingCourses, existingSemesters, matchingSemester, semesterName]);

  const handleSemesterNameChange = (next: string) => {
    setSemesterName(next);
    if (submitError) setSubmitError('');
    if (!userEditedDate) {
      const derived = deriveFirstWeekMonday(next);
      if (isValidIsoDate(derived)) {
        setFirstWeekMonday(derived);
      }
    }
  };

  const startEdit = (entry: DraftEntry) => {
    setEditingUid(entry.uid);
    setEditDraft(toEditDraft(entry.course));
    setEditError('');
    setSubmitError('');
  };

  const cancelEdit = () => {
    const uid = editingUid;
    setEditingUid(null);
    setEditDraft(null);
    setEditError('');
    if (uid) {
      requestAnimationFrame(() => editButtonRefs.current[uid]?.focus());
    }
  };

  const saveEdit = () => {
    if (!editingUid || !editDraft) return;
    const cleanName = editDraft.name.trim();
    if (!cleanName) {
      setEditError('请填写课程名称');
      return;
    }

    const weeksRes = parseWeeksInput(editDraft.weeksText);
    if (weeksRes.error || weeksRes.weeks.length === 0) {
      setEditError(weeksRes.error || '请填写合法周次');
      return;
    }

    let dayOfWeek = 0;
    let startPeriod = 0;
    let endPeriod = 0;

    if (!editDraft.isUnscheduled) {
      dayOfWeek = Math.round(Number(editDraft.dayOfWeek));
      startPeriod = Number(editDraft.startPeriod);
      endPeriod = Number(editDraft.endPeriod);
      if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
        setEditError('请选择星期（星期一至星期日）');
        return;
      }
      if (!Number.isInteger(startPeriod) || startPeriod < 1 || startPeriod > 12) {
        setEditError('起始节次必须为 1–12 的整数');
        return;
      }
      if (!Number.isInteger(endPeriod) || endPeriod < startPeriod || endPeriod > 12) {
        setEditError('结束节次必须为不小于起始节次且不超过 12 的整数');
        return;
      }
    }

    const credits = Number(editDraft.credits);
    const hours = Number(editDraft.hours);
    if (!Number.isFinite(credits) || credits < 0) {
      setEditError('学分必须为不小于 0 的数字');
      return;
    }
    if (!Number.isFinite(hours) || hours < 0) {
      setEditError('学时必须为不小于 0 的数字');
      return;
    }

    const uid = editingUid;
    setEntries((prev) =>
      prev.map((item) =>
        item.uid === uid
          ? {
              ...item,
              course: {
                ...item.course,
                name: cleanName,
                type: editDraft.type,
                teacher: editDraft.teacher.trim() || '待定',
                location:
                  editDraft.location.trim() ||
                  (editDraft.isUnscheduled ? '线上 / 实践场地' : '场地待定'),
                campus:
                  editDraft.campus.trim() ||
                  (editDraft.type === 'online' ? '线上' : '东丽校区'),
                isUnscheduled: editDraft.isUnscheduled,
                dayOfWeek,
                startPeriod,
                endPeriod,
                weeksText: editDraft.weeksText.trim(),
                weeks: weeksRes.weeks,
                credits,
                hours,
              },
            }
          : item
      )
    );
    setEditingUid(null);
    setEditDraft(null);
    setEditError('');
    requestAnimationFrame(() => editButtonRefs.current[uid]?.focus());
  };

  const removeEntry = (uid: string) => {
    const idx = entries.findIndex((e) => e.uid === uid);
    if (idx === -1) return;
    const target = entries[idx];
    setRemovedEntry({ entry: target, index: idx });
    setEntries((prev) => prev.filter((e) => e.uid !== uid));
    if (editingUid === uid) {
      setEditingUid(null);
      setEditDraft(null);
      setEditError('');
    }
    requestAnimationFrame(() => undoBtnRef.current?.focus());
  };

  const undoRemove = () => {
    if (!removedEntry) return;
    const { entry, index } = removedEntry;
    setEntries((prev) => {
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, entry);
      return next;
    });
    setRemovedEntry(null);
    requestAnimationFrame(() => editButtonRefs.current[entry.uid]?.focus());
  };

  const handleConfirm = () => {
    if (editingUid) {
      setSubmitError('尚有课程正在编辑，请先保存或取消编辑后再确认导入');
      return;
    }
    const cleanName = semesterName.trim();
    if (!cleanName) {
      setSubmitError('请填写学期名称（例如 2026-2027-1）');
      return;
    }
    if (!isValidIsoDate(firstWeekMonday)) {
      setSubmitError('请选择合法的首周周一日期');
      return;
    }
    if (!isMondayIso(firstWeekMonday)) {
      setSubmitError('首周周一必须是星期一');
      return;
    }
    const totalWeeks = Number(totalWeeksText);
    if (!Number.isInteger(totalWeeks) || totalWeeks < 1 || totalWeeks > 30) {
      setSubmitError('总周数必须为 1–30 之间的整数');
      return;
    }
    if (entries.length === 0) {
      setSubmitError('至少保留 1 门课程才能确认导入');
      return;
    }

    setSubmitError('');
    onConfirm({
      semesterName: cleanName,
      firstWeekMonday,
      totalWeeks,
      courses: entries.map((e) => e.course),
    });
  };

  const renderEntry = (entry: DraftEntry) => {
    const { course, uid } = entry;
    const isEditing = editingUid === uid && editDraft !== null;
    const meta = COURSE_TYPE_META[course.type];

    if (isEditing && editDraft) {
      return (
        <div
          key={uid}
          className="prism-glass-panel-inner import-edit-card"
          data-edit-course-uid={uid}
        >
          <div className="import-edit-grid">
            <label className="form-field import-edit-span-2">
              <span className="form-label">课程名称</span>
              <input
                ref={editNameInputRef}
                className="form-input"
                value={editDraft.name}
                onChange={(e) => {
                  setEditDraft({ ...editDraft, name: e.target.value });
                  if (editError) setEditError('');
                }}
              />
            </label>

            <div className="form-field">
              <span className="form-label">课程类型</span>
              <GlassSelect
                ariaLabel="课程类型"
                value={editDraft.type}
                onChange={(next) =>
                  setEditDraft({ ...editDraft, type: next as CourseType })
                }
                options={COURSE_TYPE_OPTIONS}
              />
            </div>

            <label className="form-field">
              <span className="form-label">教师</span>
              <input
                className="form-input"
                value={editDraft.teacher}
                onChange={(e) => setEditDraft({ ...editDraft, teacher: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span className="form-label">地点 / 平台</span>
              <input
                className="form-input"
                value={editDraft.location}
                onChange={(e) => setEditDraft({ ...editDraft, location: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span className="form-label">校区</span>
              <input
                className="form-input"
                value={editDraft.campus}
                onChange={(e) => setEditDraft({ ...editDraft, campus: e.target.value })}
              />
            </label>
          </div>

          <div className="import-edit-toggle-row">
            <label className="import-checkbox-label">
              <input
                type="checkbox"
                checked={editDraft.isUnscheduled}
                onChange={(e) => {
                  setEditDraft({ ...editDraft, isUnscheduled: e.target.checked });
                  if (editError) setEditError('');
                }}
              />
              <span>无固定时段课程（实践 / 网课 / 其他）</span>
            </label>
          </div>

          {!editDraft.isUnscheduled ? (
            <div className="import-edit-schedule-row">
              <div className="form-field">
                <span className="form-label">星期</span>
                <GlassSelect
                  ariaLabel="上课星期"
                  value={String(editDraft.dayOfWeek)}
                  onChange={(next) =>
                    setEditDraft({ ...editDraft, dayOfWeek: Number(next) })
                  }
                  options={WEEKDAY_OPTIONS}
                />
              </div>
              <label className="form-field">
                <span className="form-label">起始节次</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className="form-input tabular-nums"
                  value={editDraft.startPeriod}
                  onChange={(e) => {
                    setEditDraft({ ...editDraft, startPeriod: e.target.value });
                    if (editError) setEditError('');
                  }}
                />
              </label>
              <label className="form-field">
                <span className="form-label">结束节次</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className="form-input tabular-nums"
                  value={editDraft.endPeriod}
                  onChange={(e) => {
                    setEditDraft({ ...editDraft, endPeriod: e.target.value });
                    if (editError) setEditError('');
                  }}
                />
              </label>
            </div>
          ) : null}

          <div className="import-edit-grid">
            <label className="form-field import-edit-span-2">
              <span className="form-label">周次（支持单双周与多段逗号分隔）</span>
              <input
                className="form-input tabular-nums"
                placeholder="例如：1-8周,10-17周 或 3-15周(单)"
                value={editDraft.weeksText}
                onChange={(e) => {
                  setEditDraft({ ...editDraft, weeksText: e.target.value });
                  if (editError) setEditError('');
                }}
              />
              {liveWeeksPreview ? (
                liveWeeksPreview.error ? (
                  <span className="import-weeks-error" role="alert">
                    <AlertTriangle size={13} aria-hidden="true" />
                    {liveWeeksPreview.error}
                  </span>
                ) : (
                  <span className="import-weeks-ok tabular-nums">
                    <Check size={13} aria-hidden="true" />
                    {formatWeeksPreview(liveWeeksPreview.weeks)}
                  </span>
                )
              ) : null}
            </label>

            <label className="form-field">
              <span className="form-label">学分</span>
              <input
                type="number"
                min={0}
                step={0.5}
                className="form-input tabular-nums"
                value={editDraft.credits}
                onChange={(e) => {
                  setEditDraft({ ...editDraft, credits: e.target.value });
                  if (editError) setEditError('');
                }}
              />
            </label>

            <label className="form-field">
              <span className="form-label">学时</span>
              <input
                type="number"
                min={0}
                step={1}
                className="form-input tabular-nums"
                value={editDraft.hours}
                onChange={(e) => {
                  setEditDraft({ ...editDraft, hours: e.target.value });
                  if (editError) setEditError('');
                }}
              />
            </label>
          </div>

          {editError ? (
            <div className="form-error-banner" role="alert">
              <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{editError}</span>
            </div>
          ) : null}

          <div className="import-edit-actions">
            <button type="button" className="btn-glass" style={{ height: 34 }} onClick={cancelEdit}>
              <span>取消</span>
            </button>
            <button type="button" className="btn-primary" style={{ height: 34 }} onClick={saveEdit}>
              <span>保存课程</span>
            </button>
          </div>
        </div>
      );
    }

    const timeLabel = course.isUnscheduled
      ? '无固定时段'
      : `${WEEKDAY_FULL[course.dayOfWeek - 1] ?? '未知'} · 第 ${course.startPeriod}-${course.endPeriod} 节`;

    return (
      <article
        key={uid}
        className="prism-glass-panel-inner import-course-row"
        data-import-course={course.name}
      >
        <div className="import-course-main">
          <div className="import-course-title-line">
            <span className="import-course-name">{course.name}</span>
            <span className={`tag-pill ${meta.className}`} style={{ border: '1px solid' }}>
              {meta.label}
            </span>
          </div>
          <div className="import-course-meta tabular-nums">
            <span>{timeLabel}</span>
            <span className="exam-meta-dot" aria-hidden="true">·</span>
            <span>{course.weeksText}</span>
            <span className="exam-meta-dot" aria-hidden="true">·</span>
            <span>{course.teacher}</span>
            <span className="exam-meta-dot" aria-hidden="true">·</span>
            <span>
              {course.campus} / {course.location}
            </span>
            <span className="exam-meta-dot" aria-hidden="true">·</span>
            <span>
              {course.credits.toFixed(1)} 学分 · {course.hours} 学时
            </span>
          </div>
        </div>

        <div className="import-course-actions">
          <button
            ref={(el) => {
              editButtonRefs.current[uid] = el;
            }}
            type="button"
            className="btn-glass import-row-btn"
            aria-label={`编辑 ${course.name}`}
            onClick={() => startEdit(entry)}
          >
            <Edit3 size={13} aria-hidden="true" />
            <span>编辑</span>
          </button>
          <button
            type="button"
            className="btn-icon exam-action-btn exam-delete-btn"
            aria-label={`剔除 ${course.name}`}
            title="剔除此课程"
            onClick={() => removeEntry(uid)}
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      </article>
    );
  };

  return (
    <InPlaceModal
      open={open}
      title="导入课表预览确认"
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      wide
      className="modal-sheet-preview"
      onClose={onCancel}
    >
      <div className="import-preview-body">
        {/* Source badge */}
        <div className="import-source-row">
          <span className="tag-pill import-source-pill">
            <FileText size={13} aria-hidden="true" />
            {parserSource === 'domain-pdf' ? '真实 PDF 解析结果' : '示例解析结果（待合并后端解析器）'}
          </span>
          <span className="section-meta">
            核对或编辑单门课程后，点击「{matchingSemester ? '覆盖导入' : '确认导入'}」保存到本地并切换为当前学期。
          </span>
        </div>

        {/* Overwrite notice when semester already exists */}
        {matchingSemester ? (
          <div className="import-warnings-box" role="status" aria-live="polite">
            <div className="import-warnings-title">
              <AlertTriangle size={15} aria-hidden="true" />
              <span>
                该学期已存在，将覆盖更新其课程（{matchingSemester.termCode}：原 {existingCourseCount} 门 → 本次 {entries.length} 门）
              </span>
            </div>
          </div>
        ) : null}

        {/* Semester settings */}
        <section className="prism-glass-panel-inner import-settings-card" aria-label="学期设置">
          <div className="import-settings-grid">
            <label className="form-field">
              <span className="form-label">学期名称</span>
              <input
                className="form-input tabular-nums"
                placeholder="例如：2026-2027-1"
                value={semesterName}
                onChange={(e) => handleSemesterNameChange(e.target.value)}
              />
            </label>

            <div className="form-field">
              <span className="form-label">首周周一日期</span>
              <GlassDatePicker
                ariaLabel="导入学期首周周一"
                value={firstWeekMonday}
                onChange={(iso) => {
                  setFirstWeekMonday(iso);
                  setUserEditedDate(true);
                  if (submitError) setSubmitError('');
                }}
              />
              {!isStartDateValid ? (
                <div className="form-error-banner import-date-error" role="alert">
                  <AlertTriangle size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>请选择合法的首周周一日期</span>
                </div>
              ) : !isStartDateMonday ? (
                <div className="form-error-banner import-date-error" role="alert">
                  <AlertTriangle size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span className="import-date-error-text">首周周一必须是星期一</span>
                  {suggestedMonday ? (
                    <button
                      type="button"
                      className="btn-glass exams-retry-btn"
                      onClick={() => {
                        setFirstWeekMonday(suggestedMonday);
                        setUserEditedDate(true);
                        setSubmitError('');
                      }}
                    >
                      <span>设为该周周一</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            <label className="form-field">
              <span className="form-label">总周数（1–30）</span>
              <input
                type="number"
                min={1}
                max={30}
                className="form-input tabular-nums"
                value={totalWeeksText}
                onChange={(e) => {
                  setTotalWeeksText(e.target.value);
                  if (submitError) setSubmitError('');
                }}
              />
            </label>
          </div>
        </section>

        {/* Summary strip */}
        <div className="import-summary-strip" aria-label="解析摘要">
          <div className="import-stat-chip">
            <span className="import-stat-label">课程总数</span>
            <span className="import-stat-value tabular-nums">{entries.length}</span>
          </div>
          <div className="import-stat-chip">
            <span className="import-stat-label">固定时段</span>
            <span className="import-stat-value tabular-nums">{scheduledEntries.length}</span>
          </div>
          <div className="import-stat-chip">
            <span className="import-stat-label">无固定时段</span>
            <span className="import-stat-value tabular-nums">{unscheduledEntries.length}</span>
          </div>
          <div className={`import-stat-chip ${warnings.length > 0 ? 'has-warning' : ''}`}>
            <span className="import-stat-label">解析提示</span>
            <span className="import-stat-value tabular-nums">{warnings.length}</span>
          </div>
        </div>

        {/* Warnings */}
        {warnings.length > 0 ? (
          <div className="import-warnings-box" role="status" aria-label="解析警告">
            <div className="import-warnings-title">
              <AlertTriangle size={15} aria-hidden="true" />
              <span>解析提示（{warnings.length} 条）</span>
            </div>
            <ul className="import-warnings-list">
              {warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Undo bar after removing a course */}
        {removedEntry ? (
          <div className="exams-notice-banner" role="status">
            <span className="exams-notice-text">
              已剔除「{removedEntry.entry.course.name}」
            </span>
            <button
              ref={undoBtnRef}
              type="button"
              className="btn-glass exams-retry-btn"
              onClick={undoRemove}
            >
              <Undo2 size={13} aria-hidden="true" />
              <span>撤销</span>
            </button>
            <button
              type="button"
              className="btn-icon exams-notice-close"
              aria-label="关闭剔除提示"
              onClick={() => setRemovedEntry(null)}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Course Groups */}
        <div className="import-groups-wrap">
          <section className="import-group" aria-label="固定时段课程">
            <div className="import-group-head">
              <h3 className="import-group-title">固定时段课程</h3>
              <span className="section-meta tabular-nums">{scheduledEntries.length} 门</span>
            </div>
            {scheduledEntries.length > 0 ? (
              <div className="import-course-list">{scheduledEntries.map(renderEntry)}</div>
            ) : (
              <div className="import-empty-box">暂无固定时段课程</div>
            )}
          </section>

          <section className="import-group" aria-label="无固定时段课程">
            <div className="import-group-head">
              <h3 className="import-group-title">无固定时段课程（实践 / 网课 / 其他）</h3>
              <span className="section-meta tabular-nums">{unscheduledEntries.length} 门</span>
            </div>
            {unscheduledEntries.length > 0 ? (
              <div className="import-course-list">{unscheduledEntries.map(renderEntry)}</div>
            ) : (
              <div className="import-empty-box">暂无无固定时段课程</div>
            )}
          </section>
        </div>

        {/* Footer */}
        {submitError ? (
          <div className="form-error-banner" role="alert">
            <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{submitError}</span>
          </div>
        ) : null}

        <div className="modal-actions import-preview-footer">
          <button type="button" className="btn-glass" onClick={onCancel}>
            <span>取消</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={!isStartDateValid || !isStartDateMonday}
            aria-disabled={!isStartDateValid || !isStartDateMonday}
            onClick={handleConfirm}
          >
            <span>
              {matchingSemester
                ? `覆盖导入（${entries.length} 门）`
                : `确认导入（${entries.length} 门）`}
            </span>
          </button>
        </div>
      </div>
    </InPlaceModal>
  );
};
