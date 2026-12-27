import { readPeriods, usePreference } from './data/preferences';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import type {
  CalendarJumpTarget,
  ConflictItem,
  CourseItem,
  Exam,
  NavTab,
  ParsedCourse,
  ParsedTimetable,
  PeriodTime,
  ReminderSettings,
  SemesterOption,
  SessionOverride,
  ThemePreference,
  TodoItem,
} from './data/types';
import {
  DEFAULT_PERIOD_SCHEDULE,
  detectTodoConflicts,
  formatPeriodRange,
  formatShortTimeNow,
  toIsoDate,
  toMinutes,
} from './data/schedule';
import {
  BUILT_IN_EXAM_TYPES,
  createExamId,
  getExamDedupKey,
  hasExamStage,
  loadStoredExamTypes,
  loadStoredExams,
  normalizeExamType,
  saveStoredExamTypes,
  saveStoredExams,
} from './data/exams';
import type { ExcelExamImportSummary } from './data/excelExams';
import {
  DEFAULT_FALLBACK_GROUP,
  createTodoId,
  loadStoredTodos,
  saveStoredTodos,
} from './data/todos';
import {
  createOverrideId,
  formatOverrideActionLabel,
  getEffectiveCoursesForDate,
  loadStoredAdjustments,
  partitionOverridesByDeletedCourses,
  saveStoredAdjustments,
} from './data/adjustments';
import { loadStoredReminders, saveStoredReminders } from './data/reminders';
import {
  isTauriRuntime,
  sendDesktopNotification,
  syncAutostartNative,
  syncTrayResidentNative,
} from './data/native';
import {
  type AdjustDayItem,
  type AnniversaryItem,
  type CalendarExtrasState,
  type HiddenHolidayNotice,
  type HolidayOverride,
  type HolidayResolution,
  type UpcomingHolidayItem,
  loadStoredCalendarExtras,
  resolveVacationForSemester,
  saveStoredCalendarExtras,
} from './data/calendarExtras';
import { HolidayResolutionModal } from './components/modals/HolidayResolutionModal';
import type { ParseTimetableResult } from './data/pdfImport';
import {
  applyImportedTimetable,
  isMondayIso,
  loadStoredTimetable,
  saveStoredTimetable,
} from './data/timetable';
import { AppShell } from './components/layout/AppShell';
import { ToastSnackbar, type ToastMessage } from './components/layout/ToastSnackbar';
import { PrismSplash } from './components/motion/PrismSplash';
import { SakuraTrail } from './components/motion/SakuraTrail';
import { PAGE_SWITCH_TRANSITION } from './components/motion/springs';
import { CourseDetailModal } from './components/modals/CourseDetailModal';
import { CreateTodoModal, type TodoBatchDraft, type TodoDraft } from './components/modals/CreateTodoModal';
import { ConflictDialog } from './components/modals/ConflictDialog';
import { ConfirmDeleteExamModal, ExamModal, type ExamDraft } from './components/modals/ExamModal';
import { ExamStageModal } from './components/modals/ExamStageModal';
import {
  ConfirmDeleteTimetableModal,
  type DeleteTimetableTarget,
} from './components/modals/ConfirmDeleteTimetableModal';
import {
  ClearAllDataModal,
  type ClearAllSection,
} from './components/modals/ClearAllDataModal';
import { ImportPreviewModal } from './components/modals/ImportPreviewModal';
import { AdjustDaysModal } from './components/modals/AdjustDaysModal';
import { TodayPage } from './pages/TodayPage';
import { CalendarPage } from './pages/CalendarPage';
import { TodosPage } from './pages/TodosPage';
import { ExamsPage } from './pages/ExamsPage';
import { StatsPage } from './pages/StatsPage';
import { SettingsPage } from './pages/SettingsPage';

function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export const App: React.FC = () => {
  const [initialTimetable] = useState(() => loadStoredTimetable([], []));

  const [showSplash, setShowSplash] = useState(true);

  const [activeTab, setActiveTab] = usePreference<NavTab>(
    'course-todo.active-tab.v1', 'today',
    (raw) => ['today', 'calendar', 'todos', 'exams', 'stats', 'settings'].includes(raw)
      ? raw as NavTab : 'today'
  );
  const [themePref, setThemePref] = usePreference<ThemePreference>(
    'coursetodo.theme', 'system',
    (raw) => raw === 'light' || raw === 'dark' ? raw : 'system'
  );

  const [semesters, setSemesters] = useState<SemesterOption[]>(initialTimetable.semesters);
  const [courses, setCourses] = useState<CourseItem[]>(initialTimetable.courses);
  const [activeSemesterId, setActiveSemesterId] = useState<string>(
    initialTimetable.activeSemesterId
  );
  const [timetableNotice, setTimetableNotice] = useState<string | null>(
    initialTimetable.notice ?? null
  );
  const [periods, setPeriods] = usePreference<PeriodTime[]>(
    'course-todo.periods.v1', DEFAULT_PERIOD_SCHEDULE,
    (raw) => readPeriods(raw, DEFAULT_PERIOD_SCHEDULE)
  );
  const [initialTodosLoad] = useState(() => loadStoredTodos());
  const [todoGroups, setTodoGroups] = useState<string[]>(initialTodosLoad.groups);
  const [todos, setTodos] = useState<TodoItem[]>(initialTodosLoad.todos);
  const [todoStorageNotice, setTodoStorageNotice] = useState<string | null>(
    initialTodosLoad.notice ?? null
  );
  const [initialExamLoad] = useState(() => loadStoredExams([]));
  const [exams, setExams] = useState<Exam[]>(initialExamLoad.exams);
  const [customExamTypes, setCustomExamTypes] = useState<string[]>(() => loadStoredExamTypes());
  const allExamTypes = useMemo(
    () => [...BUILT_IN_EXAM_TYPES, ...customExamTypes],
    [customExamTypes]
  );
  const [examStorageNotice, setExamStorageNotice] = useState<string | null>(() =>
    initialExamLoad.reason === 'malformed'
      ? '本地考试数据格式异常，已重置为空'
      : initialExamLoad.repaired
        ? '本地考试数据已修复，部分无效或重复记录已忽略'
        : null
  );
  const [examSaveFailed, setExamSaveFailed] = useState(false);
  const [lastExamImportSummary, setLastExamImportSummary] = useState<ExcelExamImportSummary | null>(null);
  const [examImportError, setExamImportError] = useState<string | null>(null);
  const examsRef = useRef<Exam[]>(initialExamLoad.exams);
  const customExamTypesRef = useRef<string[]>(customExamTypes);
  const addExamBtnRef = useRef<HTMLButtonElement>(null);
  const [calendarJumpTarget, setCalendarJumpTarget] = useState<CalendarJumpTarget | null>(null);
  const jumpNonceRef = useRef(0);
  const [initialAdjustmentsLoad] = useState(() => loadStoredAdjustments());
  const [overrides, setOverrides] = useState<SessionOverride[]>(
    initialAdjustmentsLoad.overrides
  );
  const [initialRemindersLoad] = useState(() => loadStoredReminders(toIsoDate(new Date())));
  const [reminders, setReminders] = useState<ReminderSettings>(initialRemindersLoad.settings);
  const [initialCalendarExtras] = useState(() => loadStoredCalendarExtras());
  const [calendarExtras, setCalendarExtras] = useState<CalendarExtrasState>(
    initialCalendarExtras.state
  );
  const [adjustDaysOpen, setAdjustDaysOpen] = useState(false);
  const [adjustDaysAnchorRect, setAdjustDaysAnchorRect] = useState<DOMRect | null>(null);
  const [adjustDaysSourceEl, setAdjustDaysSourceEl] = useState<HTMLElement | null>(null);
  const [holidayResModalSemId, setHolidayResModalSemId] = useState<string | null>(null);
  const dismissedHolidaySigsRef = useRef<Set<string>>(new Set());
  const firedDateRef = useRef<string>(initialRemindersLoad.firedDate);
  const firedKeysRef = useRef<Set<string>>(new Set(initialRemindersLoad.firedKeys));

  // In-place modal state (Rule 6)
  const [selectedCourse, setSelectedCourse] = useState<CourseItem | null>(null);
  const [courseAnchorRect, setCourseAnchorRect] = useState<DOMRect | null>(null);
  const [courseSourceEl, setCourseSourceEl] = useState<HTMLElement | null>(null);

  const [newTodoOpen, setNewTodoOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);
  const [todoInitialDraft, setTodoInitialDraft] = useState<TodoDraft | null>(null);
  const [todoInitialBatchDraft, setTodoInitialBatchDraft] = useState<TodoBatchDraft | null>(null);
  const [todoDefaultGroup, setTodoDefaultGroup] = useState<string | undefined>(undefined);
  const [todoAnchorRect, setTodoAnchorRect] = useState<DOMRect | null>(null);
  const [todoSourceEl, setTodoSourceEl] = useState<HTMLElement | null>(null);

  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examAnchorRect, setExamAnchorRect] = useState<DOMRect | null>(null);
  const [examSourceEl, setExamSourceEl] = useState<HTMLElement | null>(null);
  const [stagePromptExams, setStagePromptExams] = useState<Exam[] | null>(null);

  const [deletingExam, setDeletingExam] = useState<Exam | null>(null);
  const [deleteExamAnchorRect, setDeleteExamAnchorRect] = useState<DOMRect | null>(null);
  const [deleteExamSourceEl, setDeleteExamSourceEl] = useState<HTMLElement | null>(null);

  const [deleteTimetableTarget, setDeleteTimetableTarget] = useState<DeleteTimetableTarget | null>(
    null
  );
  const [deleteTimetableAnchorRect, setDeleteTimetableAnchorRect] = useState<DOMRect | null>(null);
  const [deleteTimetableSourceEl, setDeleteTimetableSourceEl] = useState<HTMLElement | null>(null);

  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [clearAllAnchorRect, setClearAllAnchorRect] = useState<DOMRect | null>(null);
  const [clearAllSourceEl, setClearAllSourceEl] = useState<HTMLElement | null>(null);

  // PDF import preview state
  const [importPreviewOpen, setImportPreviewOpen] = useState(false);
  const [importParsed, setImportParsed] = useState<ParsedTimetable | null>(null);
  const [importParserSource, setImportParserSource] = useState<'domain-pdf'>('domain-pdf');
  const [importAnchorRect, setImportAnchorRect] = useState<DOMRect | null>(null);
  const [importSourceEl, setImportSourceEl] = useState<HTMLElement | null>(null);

  // Conflict confirmation state
  const [pendingDraft, setPendingDraft] = useState<TodoDraft | null>(null);
  const [pendingBatchDraft, setPendingBatchDraft] = useState<TodoBatchDraft | null>(null);
  const [pendingConflicts, setPendingConflicts] = useState<ConflictItem[]>([]);

  // Snackbar toast
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (
      text: string,
      actionLabel?: string,
      onAction?: () => void,
      kind: 'default' | 'reminder' = 'default'
    ) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), text, kind, actionLabel, onAction });
      toastTimerRef.current = window.setTimeout(
        () => setToast(null),
        kind === 'reminder' ? 5600 : 3400
      );
    },
    []
  );

  useEffect(() => {
    const warn = () => showToast('偏好设置未能写入本地存储，仅本次会话生效');
    window.addEventListener('coursetodo-preference-error', warn);
    return () => window.removeEventListener('coursetodo-preference-error', warn);
  }, [showToast]);

  // Theme application
  useEffect(() => {
    const apply = () => {
      const resolved = resolveTheme(themePref);
      document.documentElement.setAttribute('data-theme', resolved);
      document.documentElement.style.colorScheme = resolved;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', resolved === 'dark' ? '#181D25' : '#F2F3F6');
      const csMeta = document.querySelector('meta[name="color-scheme"]');
      if (csMeta) csMeta.setAttribute('content', resolved);
    };
    apply();
    if (themePref === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [themePref]);

  const activeSemester = useMemo(
    () => semesters.find((s) => s.id === activeSemesterId) ?? semesters[0],
    [semesters, activeSemesterId]
  );

  const semesterCourses = useMemo(
    () => (activeSemester ? courses.filter((c) => c.semesterId === activeSemester.id) : []),
    [courses, activeSemester]
  );

  const dataSource: 'empty' | 'imported' =
    activeSemester && courses.length > 0 ? 'imported' : 'empty';

  const persistTimetable = useCallback(
    (nextSemesters: SemesterOption[], nextCourses: CourseItem[], nextActiveId: string) => {
      const res = saveStoredTimetable({
        semesters: nextSemesters,
        courses: nextCourses,
        activeSemesterId: nextActiveId,
      });
      if (!res.ok) {
        setTimetableNotice(
          res.error === 'quota'
            ? '本地存储空间已满，当前更改仅保存在本次会话'
            : '浏览器本地存储不可用，已降级为内存态运行（刷新后导入数据会丢失）'
        );
      } else {
        setTimetableNotice(null);
      }
      return res.ok;
    },
    []
  );

  const handleChangeSemester = (nextId: string) => {
    setActiveSemesterId(nextId);
    const ok = persistTimetable(semesters, courses, nextId);
    showToast(ok ? '已切换当前学期' : '已切换当前学期（未能写入本地存储）');
  };

  const handlePdfParsed = (result: ParseTimetableResult, triggerEl: HTMLElement | null) => {
    setImportParsed(result.parsed);
    setImportParserSource(result.parserSource);
    setImportAnchorRect(triggerEl ? triggerEl.getBoundingClientRect() : null);
    setImportSourceEl(triggerEl);
    setImportPreviewOpen(true);
  };

  const handleConfirmImport = (payload: {
    semesterName: string;
    firstWeekMonday: string;
    totalWeeks: number;
    courses: ParsedCourse[];
  }) => {
    if (!isMondayIso(payload.firstWeekMonday)) {
      showToast('首周周一必须是星期一，未能导入');
      return;
    }
    const result = applyImportedTimetable(semesters, courses, payload);
    const nextActiveId = result.semester.id;

    setSemesters(result.semesters);
    setCourses(result.courses);
    setActiveSemesterId(nextActiveId);
    setImportPreviewOpen(false);
    setImportParsed(null);

    const saved = persistTimetable(result.semesters, result.courses, nextActiveId);
    const verb = result.overwritten ? '已覆盖导入' : '已导入';
    showToast(
      saved
        ? `${verb} ${result.importedCourses.length} 门课程`
        : `${verb} ${result.importedCourses.length} 门课程（当前为内存态，刷新可能丢失）`
    );
  };

  const handleRequestDeleteSemester = (semester: SemesterOption, el: HTMLElement) => {
    const deletedCourseIds = new Set(
      courses.filter((c) => c.semesterId === semester.id).map((c) => c.id)
    );
    const { removedCount } = partitionOverridesByDeletedCourses(overrides, deletedCourseIds);
    setDeleteTimetableAnchorRect(el.getBoundingClientRect());
    setDeleteTimetableSourceEl(el);
    setDeleteTimetableTarget({
      mode: 'single',
      semester,
      courseCount: deletedCourseIds.size,
      overrideCount: removedCount,
    });
  };

  const handleConfirmDeleteTimetable = (target: DeleteTimetableTarget) => {
    setDeleteTimetableTarget(null);

    const delSemId = target.semester.id;
    const deletedCourseIds = new Set(
      courses.filter((c) => c.semesterId === delSemId).map((c) => c.id)
    );
    const nextSemesters = semesters.filter((s) => s.id !== delSemId);
    const nextCourses = courses.filter((c) => c.semesterId !== delSemId);
    const nextActiveId =
      activeSemesterId === delSemId
        ? nextSemesters[0]?.id ?? ''
        : nextSemesters.some((s) => s.id === activeSemesterId)
          ? activeSemesterId
          : nextSemesters[0]?.id ?? '';
    const { kept: nextOverrides } = partitionOverridesByDeletedCourses(
      overrides,
      deletedCourseIds
    );

    if (selectedCourse && deletedCourseIds.has(selectedCourse.sourceCourseId ?? selectedCourse.id)) {
      setSelectedCourse(null);
    }
    if (holidayResModalSemId === delSemId) {
      setHolidayResModalSemId(null);
    }

    setSemesters(nextSemesters);
    setCourses(nextCourses);
    setActiveSemesterId(nextActiveId);
    setOverrides(nextOverrides);

    const timetableOk = persistTimetable(nextSemesters, nextCourses, nextActiveId);
    const adjRes = saveStoredAdjustments(nextOverrides);
    const label = target.semester.label || target.semester.termCode;
    if (!timetableOk || !adjRes.ok) {
      showToast(`已删除「${label}」课表，但未能写入本地存储`);
    } else {
      showToast(`已删除「${label}」课表`);
    }
  };

  const handleOpenCourse = (course: CourseItem, el: HTMLElement) => {
    setCourseAnchorRect(el.getBoundingClientRect());
    setCourseSourceEl(el);
    setSelectedCourse(course);
  };

  useEffect(() => {
    examsRef.current = exams;
  }, [exams]);

  useEffect(() => {
    customExamTypesRef.current = customExamTypes;
  }, [customExamTypes]);

  const retrySaveExams = useCallback(() => {
    const res = saveStoredExams(examsRef.current);
    if (res.ok) {
      setExamSaveFailed(false);
      showToast('考试数据已保存到本地');
    } else {
      setExamSaveFailed(true);
      showToast('已加入本次会话，但未能保存到本地，刷新后可能丢失', '重试保存', retrySaveExams);
    }
  }, [showToast]);

  const persistExams = useCallback(
    (next: Exam[], successText: string) => {
      examsRef.current = next;
      setExams(next);
      const res = saveStoredExams(next);
      if (res.ok) {
        setExamSaveFailed(false);
        showToast(successText);
      } else {
        setExamSaveFailed(true);
        showToast('已加入本次会话，但未能保存到本地，刷新后可能丢失', '重试保存', retrySaveExams);
      }
    },
    [retrySaveExams, showToast]
  );

  const persistTodos = useCallback(
    (nextGroups: string[], nextTodos: TodoItem[]) => {
      const res = saveStoredTodos({ groups: nextGroups, todos: nextTodos });
      if (!res.ok) {
        setTodoStorageNotice(
          res.error === 'quota'
            ? '本地存储空间已满，待办更改仅保留在本次会话'
            : '浏览器本地存储不可用，待办更改仅保留在本次会话'
        );
      } else {
        setTodoStorageNotice(null);
      }
      return res.ok;
    },
    []
  );

  const persistAdjustments = useCallback(
    (nextOverrides: SessionOverride[]) => {
      const res = saveStoredAdjustments(nextOverrides);
      if (!res.ok) {
        showToast('调整已应用到本次会话，但未能写入本地存储');
      }
      return res.ok;
    },
    [showToast]
  );

  const handleChangeReminders = useCallback(
    (next: ReminderSettings) => {
      const prev = reminders;
      setReminders(next);
      const res = saveStoredReminders(
        next,
        firedDateRef.current,
        Array.from(firedKeysRef.current)
      );
      if (!res.ok) {
        showToast('提醒设置未能保存到本地存储，仅本次会话生效');
      }
      if (isTauriRuntime()) {
        if (next.autoStart !== prev.autoStart) {
          void syncAutostartNative(next.autoStart).then((ok) => {
            if (!ok) showToast('开机自启状态已保存，但原生同步失败');
          });
        }
        if (next.trayResident !== prev.trayResident) {
          void syncTrayResidentNative(next.trayResident).then((ok) => {
            if (!ok) showToast('托盘常驻状态已保存，但原生同步失败');
          });
        }
      }
    },
    [reminders, showToast]
  );

  // Sync persisted desktop integration settings to Tauri runtime once on startup
  useEffect(() => {
    if (!isTauriRuntime()) return;
    void syncAutostartNative(initialRemindersLoad.settings.autoStart);
    void syncTrayResidentNative(initialRemindersLoad.settings.trayResident);
  }, [initialRemindersLoad.settings.autoStart, initialRemindersLoad.settings.trayResident]);

  const persistCalendarExtras = useCallback(
    (next: CalendarExtrasState) => {
      setCalendarExtras(next);
      const res = saveStoredCalendarExtras(next);
      if (!res.ok) {
        showToast('假期/纪念日/调休更改未能写入本地存储，仅本次会话生效');
      }
      return res.ok;
    },
    [showToast]
  );

  const handleSaveHolidayOverride = (semesterId: string, override: HolidayOverride) => {
    const sem = semesters.find((s) => s.id === semesterId);
    const nextOverride: HolidayOverride = { ...override };
    const next: CalendarExtrasState = {
      ...calendarExtras,
      holidayOverrides: {
        ...calendarExtras.holidayOverrides,
        [semesterId]: nextOverride,
      },
    };
    if (!persistCalendarExtras(next)) return;

    if (sem) {
      const resolved = resolveVacationForSemester(sem, semesters, exams, nextOverride);
      if (resolved.needsResolution) {
        dismissedHolidaySigsRef.current.delete(`${semesterId}|${resolved.resolutionSignature}`);
        setHolidayResModalSemId(semesterId);
        return;
      }
      if (!resolved.estimated && resolved.available) {
        showToast(`已保存并确认「${resolved.name}」日期`);
        return;
      }
      showToast(`已保存「${resolved.name}」设置`);
    } else {
      showToast('已保存假期设置');
    }
  };

  const handleResolveHolidayConflict = (semesterId: string, choice: HolidayResolution) => {
    const sem = semesters.find((s) => s.id === semesterId);
    const current = calendarExtras.holidayOverrides[semesterId];
    if (!sem || !current) {
      setHolidayResModalSemId(null);
      return;
    }
    const resolved = resolveVacationForSemester(sem, semesters, exams, current);
    const updated: HolidayOverride = {
      ...current,
      resolution: choice,
      resolutionSignature: resolved.resolutionSignature,
    };
    const next: CalendarExtrasState = {
      ...calendarExtras,
      holidayOverrides: {
        ...calendarExtras.holidayOverrides,
        [semesterId]: updated,
      },
    };
    if (!persistCalendarExtras(next)) return;
    setHolidayResModalSemId(null);
    showToast(
      choice === 'exam-end'
        ? '已按期末考试结束时间确认假期'
        : '已按下一学期开学时间确认假期'
    );
  };

  // Auto-open resolution dialog after splash finishes if persisted override conflicts with anchors
  useEffect(() => {
    if (showSplash || holidayResModalSemId !== null) return;
    for (const sem of semesters) {
      const ov = calendarExtras.holidayOverrides[sem.id];
      if (!ov || (!ov.startDate && !ov.endDate)) continue;
      const resolved = resolveVacationForSemester(sem, semesters, exams, ov);
      const sigKey = `${sem.id}|${resolved.resolutionSignature}`;
      if (resolved.needsResolution && !dismissedHolidaySigsRef.current.has(sigKey)) {
        setHolidayResModalSemId(sem.id);
        break;
      }
    }
  }, [showSplash, semesters, exams, calendarExtras.holidayOverrides, holidayResModalSemId]);

  const handleClearHolidayOverride = (semesterId: string) => {
    const rest = { ...calendarExtras.holidayOverrides };
    delete rest[semesterId];
    if (holidayResModalSemId === semesterId) setHolidayResModalSemId(null);
    if (!persistCalendarExtras({ ...calendarExtras, holidayOverrides: rest })) return;
    showToast('已恢复默认假期设置');
  };

  const handleAddAnniversary = (item: AnniversaryItem) => {
    if (!persistCalendarExtras({
      ...calendarExtras,
      anniversaries: [...calendarExtras.anniversaries, item],
    })) return;
    showToast(`已添加纪念日「${item.name}」`);
  };

  const handleDeleteAnniversary = (id: string) => {
    if (!persistCalendarExtras({
      ...calendarExtras,
      anniversaries: calendarExtras.anniversaries.filter((a) => a.id !== id),
    })) return;
    showToast('已删除纪念日');
  };

  const handleAddExamType = (raw: string): { ok: boolean; error?: string } => {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: false, error: '请输入考试类型名称' };
    if (allExamTypes.includes(trimmed)) return { ok: false, error: '该考试类型已存在' };
    const next = [...customExamTypes, trimmed];
    setCustomExamTypes(next);
    const ok = saveStoredExamTypes(next);
    showToast(ok ? `已添加考试类型「${trimmed}」` : `已添加「${trimmed}」（未能写入本地存储）`);
    return { ok: true };
  };

  const handleDeleteExamType = (name: string) => {
    if ((BUILT_IN_EXAM_TYPES as readonly string[]).includes(name)) return;
    const next = customExamTypes.filter((t) => t !== name);
    setCustomExamTypes(next);
    if (!saveStoredExamTypes(next)) return showToast('考试类型删除未能写入本地存储');
    showToast(`已删除考试类型「${name}」`);
  };

  const handleAddAdjustDays = (items: AdjustDayItem[]) => {
    if (!persistCalendarExtras({
      ...calendarExtras,
      adjustDays: [...calendarExtras.adjustDays, ...items],
    })) return;
    showToast(
      items.length > 1
        ? `已批量添加 ${items.length} 条调休/加课记录`
        : `已添加${items[0]?.kind === 'rest' ? '调休' : '加课'}「${items[0]?.name ?? ''}」`
    );
  };

  const handleUpdateAdjustDay = (item: AdjustDayItem) => {
    if (!persistCalendarExtras({
      ...calendarExtras,
      adjustDays: calendarExtras.adjustDays.map((a) => (a.id === item.id ? item : a)),
    })) return;
    showToast(`已保存「${item.name}」`);
  };

  const handleDeleteAdjustDay = (id: string) => {
    if (!persistCalendarExtras({
      ...calendarExtras,
      adjustDays: calendarExtras.adjustDays.filter((a) => a.id !== id),
    })) return;
    showToast('已删除调休/加课记录');
  };

  const hiddenHolidayIds = useMemo(
    () => calendarExtras.hiddenHolidayNotices.map((h) => h.id),
    [calendarExtras.hiddenHolidayNotices]
  );

  const handleHideHolidayNotice = useCallback(
    (holiday: UpcomingHolidayItem) => {
      const notice: HiddenHolidayNotice = {
        id: holiday.id,
        name: holiday.name,
        source: holiday.source,
        startDate: holiday.startDate,
        endDate: holiday.endDate,
        ...(holiday.startTime ? { startTime: holiday.startTime } : {}),
        ...(holiday.estimated ? { estimated: holiday.estimated } : {}),
        hiddenAt: new Date().toISOString(),
      };
      setCalendarExtras((prev) => {
        if (prev.hiddenHolidayNotices.some((h) => h.id === notice.id)) return prev;
        const next: CalendarExtrasState = {
          ...prev,
          hiddenHolidayNotices: [notice, ...prev.hiddenHolidayNotices],
        };
        const res = saveStoredCalendarExtras(next);
        if (!res.ok) {
          showToast('假期通知已隐藏，但未能写入本地存储');
        }
        return next;
      });
      showToast(`已隐藏「${holiday.name}」假期通知`, '撤销', () => {
        setCalendarExtras((prev) => {
          const next: CalendarExtrasState = {
            ...prev,
            hiddenHolidayNotices: prev.hiddenHolidayNotices.filter((h) => h.id !== notice.id),
          };
          saveStoredCalendarExtras(next);
          return next;
        });
      });
    },
    [showToast]
  );

  const handleRestoreHolidayNotice = useCallback(
    (id: string) => {
      const target = calendarExtras.hiddenHolidayNotices.find((h) => h.id === id);
      setCalendarExtras((prev) => {
        const next: CalendarExtrasState = {
          ...prev,
          hiddenHolidayNotices: prev.hiddenHolidayNotices.filter((h) => h.id !== id),
        };
        const res = saveStoredCalendarExtras(next);
        if (!res.ok) {
          showToast('已恢复假期通知，但未能写入本地存储');
        }
        return next;
      });
      showToast(target ? `已恢复「${target.name}」假期通知` : '已恢复假期通知');
    },
    [calendarExtras.hiddenHolidayNotices, showToast]
  );

  const handleRestoreAllHolidayNotices = useCallback(() => {
    const count = calendarExtras.hiddenHolidayNotices.length;
    if (count === 0) return;
    setCalendarExtras((prev) => {
      const next: CalendarExtrasState = {
        ...prev,
        hiddenHolidayNotices: [],
      };
      const res = saveStoredCalendarExtras(next);
      if (!res.ok) {
        showToast('已恢复全部假期通知，但未能写入本地存储');
      }
      return next;
    });
    showToast(`已恢复全部 ${count} 条假期通知`);
  }, [calendarExtras.hiddenHolidayNotices.length, showToast]);

  const checkReminders = useCallback(
    (manual = false) => {
      if (!reminders.enabled) {
        if (manual) showToast('提醒开关已关闭');
        return;
      }
      const now = new Date();
      const todayIso = toIsoDate(now);
      if (firedDateRef.current !== todayIso) {
        firedDateRef.current = todayIso;
        firedKeysRef.current = new Set();
      }
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const effectiveCourses = activeSemester
        ? getEffectiveCoursesForDate(
            todayIso,
            activeSemester,
            semesterCourses,
            overrides,
            calendarExtras.adjustDays
          )
        : [];

      const triggeredMessages: string[] = [];

      for (const course of effectiveCourses) {
        const rng = formatPeriodRange(course.startPeriod, course.endPeriod, periods);
        if (rng.start === '--:--') continue;
        const diff = toMinutes(rng.start) - nowMin;
        if (diff >= 0 && diff <= reminders.courseLeadMinutes) {
          const key = `${todayIso}|course|${course.id}|${rng.start}`;
          if (!firedKeysRef.current.has(key)) {
            firedKeysRef.current.add(key);
            triggeredMessages.push(
              diff === 0 ? `《${course.name}》即将开始` : `《${course.name}》${diff} 分钟后开始`
            );
          }
        }
      }

      for (const todo of todos) {
        if (todo.done || todo.date !== todayIso) continue;
        const plannedStart = todo.allDay ? '09:00' : todo.startTime;
        if (!plannedStart) continue;
        const diff = toMinutes(plannedStart) - nowMin;
        if (diff >= 0 && diff <= reminders.todoLeadMinutes) {
          const key = `${todayIso}|todo|${todo.id}|${plannedStart}`;
          if (!firedKeysRef.current.has(key)) {
            firedKeysRef.current.add(key);
            const label = todo.allDay ? `全天待办「${todo.title}」` : `待办「${todo.title}」`;
            triggeredMessages.push(
              diff === 0 ? `${label}即将开始` : `${label}${diff} 分钟后开始`
            );
          }
        }
      }

      if (triggeredMessages.length > 0) {
        saveStoredReminders(
          reminders,
          firedDateRef.current,
          Array.from(firedKeysRef.current)
        );
        const message = triggeredMessages.join('；');
        showToast(message, undefined, undefined, 'reminder');
        void sendDesktopNotification('课迹提醒', message);
      } else if (manual) {
        showToast('当前提前窗口内没有待提醒的课程或待办');
      }
    },
    [reminders, activeSemester, semesterCourses, overrides, calendarExtras.adjustDays, periods, todos, showToast]
  );

  // 30s frontend reminder scheduler (cleaned up on unmount / disable)
  useEffect(() => {
    if (!reminders.enabled) return;
    checkReminders(false);
    const id = window.setInterval(() => checkReminders(false), 30_000);
    return () => window.clearInterval(id);
  }, [reminders.enabled, checkReminders]);

  const handleOpenNewTodo = (el: HTMLElement, defaultGroup?: string) => {
    setEditingTodo(null);
    setTodoInitialDraft(null);
    setTodoInitialBatchDraft(null);
    setTodoDefaultGroup(defaultGroup);
    setTodoAnchorRect(el.getBoundingClientRect());
    setTodoSourceEl(el);
    setNewTodoOpen(true);
  };

  const handleOpenEditTodo = (todo: TodoItem, el: HTMLElement | null) => {
    setEditingTodo(todo);
    setTodoInitialDraft(null);
    setTodoInitialBatchDraft(null);
    setTodoDefaultGroup(undefined);
    setTodoAnchorRect(el ? el.getBoundingClientRect() : null);
    setTodoSourceEl(el);
    setNewTodoOpen(true);
  };

  const handleAddGroup = (name: string): { ok: boolean; error?: string } => {
    const trimmed = name.trim();
    if (!trimmed) return { ok: false, error: '请输入分组名称' };
    if (trimmed === '全部') return { ok: false, error: '分组名称不能为「全部」' };
    if (todoGroups.includes(trimmed)) return { ok: false, error: '该分组已存在' };
    const nextGroups = [...todoGroups, trimmed];
    setTodoGroups(nextGroups);
    persistTodos(nextGroups, todos);
    showToast(`已新建分组「${trimmed}」`);
    return { ok: true };
  };

  const handleRenameGroup = (oldName: string, newName: string): { ok: boolean; error?: string } => {
    const trimmed = newName.trim();
    if (!trimmed) return { ok: false, error: '请输入分组名称' };
    if (trimmed === '全部') return { ok: false, error: '分组名称不能为「全部」' };
    if (trimmed === oldName) return { ok: true };
    if (todoGroups.includes(trimmed)) return { ok: false, error: '目标分组已存在' };
    const nextGroups = todoGroups.map((g) => (g === oldName ? trimmed : g));
    const nextTodos = todos.map((t) => (t.group === oldName ? { ...t, group: trimmed } : t));
    setTodoGroups(nextGroups);
    setTodos(nextTodos);
    persistTodos(nextGroups, nextTodos);
    showToast(`已重命名分组为「${trimmed}」`);
    return { ok: true };
  };

  const handleDeleteGroup = (name: string) => {
    const remaining = todoGroups.filter((g) => g !== name);
    const affected = todos.filter((t) => t.group === name);
    let fallbackGroup = DEFAULT_FALLBACK_GROUP;
    let nextGroups = remaining;
    if (affected.length > 0) {
      if (name === DEFAULT_FALLBACK_GROUP) {
        fallbackGroup = remaining[0] ?? DEFAULT_FALLBACK_GROUP;
        if (!nextGroups.includes(fallbackGroup)) nextGroups = [fallbackGroup, ...nextGroups];
      } else if (!nextGroups.includes(DEFAULT_FALLBACK_GROUP)) {
        nextGroups = [...nextGroups, DEFAULT_FALLBACK_GROUP];
      }
    } else if (nextGroups.length === 0) {
      nextGroups = [DEFAULT_FALLBACK_GROUP];
    }
    const nextTodos =
      affected.length > 0
        ? todos.map((t) => (t.group === name ? { ...t, group: fallbackGroup } : t))
        : todos;
    setTodoGroups(nextGroups);
    setTodos(nextTodos);
    persistTodos(nextGroups, nextTodos);
    showToast(
      affected.length > 0
        ? `已删除「${name}」，${affected.length} 条待办归入「${fallbackGroup}」`
        : `已删除分组「${name}」`
    );
  };

  const handleAddExam = (el: HTMLElement) => {
    setEditingExam(null);
    setExamAnchorRect(el.getBoundingClientRect());
    setExamSourceEl(el);
    setExamModalOpen(true);
  };

  const handleEditExam = (exam: Exam, el: HTMLElement | null) => {
    setEditingExam(exam);
    setExamAnchorRect(el ? el.getBoundingClientRect() : null);
    setExamSourceEl(el);
    setExamModalOpen(true);
  };

  const promptForMissingExamStages = useCallback(() => {
    const missing = examsRef.current.filter(exam => !hasExamStage(exam));
    setStagePromptExams(missing.length ? missing : null);
  }, []);

  const handleSubmitExam = (draft: ExamDraft) => {
    const cleanTags = Array.from(
      new Set((draft.tags ?? []).map((t) => t.trim()).filter((t) => t && t !== draft.type))
    );

    if (draft.id) {
      const existing = examsRef.current.find((item) => item.id === draft.id);
      if (!existing) return;
      const updated: Exam = {
        ...existing,
        name: draft.name,
        date: draft.date,
        startTime: draft.startTime,
        location: draft.location,
        type: draft.type,
      };
      if (cleanTags.length > 0) updated.tags = cleanTags;
      else delete updated.tags;
      if (draft.endTime) updated.endTime = draft.endTime;
      else delete updated.endTime;
      if (draft.deadlineDate) updated.deadlineDate = draft.deadlineDate;
      else delete updated.deadlineDate;
      if (draft.deadlineTime) updated.deadlineTime = draft.deadlineTime;
      else delete updated.deadlineTime;
      if (draft.seatNumber) updated.seatNumber = draft.seatNumber;
      else delete updated.seatNumber;
      if (draft.academicYear) updated.academicYear = draft.academicYear;
      else delete updated.academicYear;
      if (draft.term) updated.term = draft.term;
      else delete updated.term;
      if (draft.courseCode) updated.courseCode = draft.courseCode;
      else delete updated.courseCode;
      if (draft.campus) updated.campus = draft.campus;
      else delete updated.campus;
      if (draft.note) updated.note = draft.note;
      else delete updated.note;

      const updatedKey = getExamDedupKey(updated);
      const dup = examsRef.current.find(
        (item) => item.id !== draft.id && getExamDedupKey(item) === updatedKey
      );
      if (dup) {
        showToast(`已存在相同考试「${dup.name}」，请修改后重试`);
        return;
      }

      const nextList = examsRef.current.map((item) => (item.id === draft.id ? updated : item));
      persistExams(nextList, `已更新「${draft.name}」`);
      setExamModalOpen(false);
      setEditingExam(null);
      return;
    }

    const next: Exam = {
      id: createExamId(),
      name: draft.name,
      date: draft.date,
      startTime: draft.startTime,
      location: draft.location,
      type: draft.type,
      ...(cleanTags.length > 0 ? { tags: cleanTags } : {}),
      ...(draft.endTime ? { endTime: draft.endTime } : {}),
      ...(draft.deadlineDate ? { deadlineDate: draft.deadlineDate } : {}),
      ...(draft.deadlineTime ? { deadlineTime: draft.deadlineTime } : {}),
      ...(draft.seatNumber ? { seatNumber: draft.seatNumber } : {}),
      ...(draft.academicYear ? { academicYear: draft.academicYear } : {}),
      ...(draft.term ? { term: draft.term } : {}),
      ...(draft.courseCode ? { courseCode: draft.courseCode } : {}),
      ...(draft.campus ? { campus: draft.campus } : {}),
      ...(draft.note ? { note: draft.note } : {}),
    };

    const nextKey = getExamDedupKey(next);
    const dup = examsRef.current.find((item) => getExamDedupKey(item) === nextKey);
    if (dup) {
      showToast(`已存在相同考试「${dup.name}」，未重复添加`);
      return;
    }

    persistExams([...examsRef.current, next], `已添加「${draft.name}」`);
    setExamModalOpen(false);
    setEditingExam(null);
    promptForMissingExamStages();
  };

  const handleApplyExamStageTags = useCallback(
    (updates: Record<string, string[]>) => {
      const targetIds = Object.keys(updates).filter((id) => updates[id].length > 0);
      setStagePromptExams(null);
      if (targetIds.length === 0) return;

      let updatedCount = 0;
      const nextList = examsRef.current.map((exam) => {
        const extra = updates[exam.id];
        if (!extra || extra.length === 0) return exam;
        const primary = normalizeExamType(exam.type);
        const mergedSet = new Set<string>(exam.tags ?? []);
        let changed = false;
        for (const tag of extra) {
          const clean = tag.trim();
          if (!clean || clean === primary || mergedSet.has(clean)) continue;
          mergedSet.add(clean);
          changed = true;
        }
        if (!changed) return exam;
        updatedCount += 1;
        return {
          ...exam,
          tags: Array.from(mergedSet),
        };
      });

      if (updatedCount > 0) {
        persistExams(nextList, `已为 ${updatedCount} 门考试补充阶段标签`);
      }
    },
    [persistExams]
  );

  const handleExcelExamsImported = useCallback(
    (summary: ExcelExamImportSummary) => {
      setExamImportError(null);
      setLastExamImportSummary(summary);

      if (summary.newCustomTypes.length > 0) {
        const seen = new Set<string>([...BUILT_IN_EXAM_TYPES, ...customExamTypesRef.current]);
        const mergedTypes = [...customExamTypesRef.current];
        for (const t of summary.newCustomTypes) {
          if (!seen.has(t)) {
            seen.add(t);
            mergedTypes.push(t);
          }
        }
        customExamTypesRef.current = mergedTypes;
        setCustomExamTypes(mergedTypes);
        saveStoredExamTypes(mergedTypes);
      }

      const summaryText = `新增 ${summary.added.length} 条 / 跳过 ${summary.skipped} 条 / 无效 ${summary.invalid} 条`;
      if (summary.added.length > 0) {
        const nextList = [...examsRef.current, ...summary.added];
        persistExams(nextList, `Excel 导入完成：${summaryText}`);
      } else {
        showToast(`Excel 导入完成：${summaryText}`);
      }
      promptForMissingExamStages();
    },
    [persistExams, showToast, promptForMissingExamStages]
  );

  const handleExcelImportError = useCallback(
    (message: string) => {
      setExamImportError(message);
      showToast(message);
    },
    [showToast]
  );

  const handleGoToCalendarItem = useCallback(
    (target: { type: 'todo' | 'exam'; id: string; date: string }) => {
      jumpNonceRef.current += 1;
      setCalendarJumpTarget({
        ...target,
        nonce: jumpNonceRef.current,
      });
      setActiveTab('calendar');
    },
    []
  );

  const handleRequestDeleteExam = (exam: Exam, el: HTMLElement) => {
    setDeleteExamAnchorRect(el.getBoundingClientRect());
    setDeleteExamSourceEl(el);
    setDeletingExam(exam);
  };

  const handleConfirmDeleteExam = (exam: Exam) => {
    const nextList = examsRef.current.filter((item) => item.id !== exam.id);
    setDeletingExam(null);
    persistExams(nextList, `已删除「${exam.name}」`);
  };

  const handleRequestClearAllData = (el: HTMLElement) => {
    setClearAllAnchorRect(el.getBoundingClientRect());
    setClearAllSourceEl(el);
    setClearAllOpen(true);
  };

  const handleConfirmClearAll = (section: ClearAllSection) => {
    setClearAllOpen(false);
    if (section === 'timetable') {
      if (semesters.length === 0 && courses.length === 0 && overrides.length === 0) return;
      setSemesters([]);
      setCourses([]);
      setActiveSemesterId('');
      setOverrides([]);
      setSelectedCourse(null);
      setHolidayResModalSemId(null);
      const timetableOk = persistTimetable([], [], '');
      const adjRes = saveStoredAdjustments([]);
      showToast(
        timetableOk && adjRes.ok
          ? '已清空全部课表'
          : '已清空全部课表，但未能完全写入本地存储'
      );
      return;
    }

    if (section === 'todos') {
      if (todos.length === 0) return;
      setTodos([]);
      setNewTodoOpen(false);
      setEditingTodo(null);
      setTodoInitialDraft(null);
      setTodoInitialBatchDraft(null);
      setPendingDraft(null);
      setPendingBatchDraft(null);
      setPendingConflicts([]);

      const nextFired = new Set(
        Array.from(firedKeysRef.current).filter((k) => !k.includes('|todo|'))
      );
      firedKeysRef.current = nextFired;
      const remRes = saveStoredReminders(
        reminders,
        firedDateRef.current,
        Array.from(nextFired)
      );

      const saved = persistTodos(todoGroups, []);
      showToast(
        saved && remRes.ok
          ? '已清空全部待办'
          : '已清空全部待办，但未能完全写入本地存储'
      );
      return;
    }

    if (examsRef.current.length === 0) return;
    examsRef.current = [];
    setExams([]);
    setExamModalOpen(false);
    setEditingExam(null);
    setDeletingExam(null);
    setStagePromptExams(null);
    setExamStorageNotice(null);
    const res = saveStoredExams([]);
    if (res.ok) {
      setExamSaveFailed(false);
      showToast('已清空全部考试');
    } else {
      setExamSaveFailed(true);
      showToast('已清空全部考试，但未能写入本地存储', '重试保存', retrySaveExams);
    }
  };

  const commitTodo = (draft: TodoDraft) => {
    let nextGroups = todoGroups;
    if (draft.group && !todoGroups.includes(draft.group)) {
      nextGroups = [...todoGroups, draft.group];
      setTodoGroups(nextGroups);
    }

    let nextTodos: TodoItem[];
    if (draft.id) {
      nextTodos = todos.map((t) =>
        t.id === draft.id
          ? {
              ...t,
              title: draft.title,
              group: draft.group,
              date: draft.date,
              allDay: draft.allDay,
              startTime: draft.allDay ? undefined : draft.startTime,
              endTime: draft.allDay ? undefined : draft.endTime,
              note: draft.note,
            }
          : t
      );
      showToast(`已保存「${draft.title}」`);
    } else {
      const item: TodoItem = {
        id: createTodoId(),
        title: draft.title,
        group: draft.group,
        date: draft.date,
        allDay: draft.allDay,
        startTime: draft.allDay ? undefined : draft.startTime,
        endTime: draft.allDay ? undefined : draft.endTime,
        note: draft.note,
        done: false,
      };
      nextTodos = [item, ...todos];
      showToast(`已创建「${draft.title}」`);
    }

    setTodos(nextTodos);
    persistTodos(nextGroups, nextTodos);
    setNewTodoOpen(false);
    setEditingTodo(null);
    setTodoInitialDraft(null);
    setTodoInitialBatchDraft(null);
    setPendingDraft(null);
    setPendingBatchDraft(null);
    setPendingConflicts([]);
  };

  const commitBatchTodos = (batch: TodoBatchDraft) => {
    let nextGroups = todoGroups;
    if (batch.group && !todoGroups.includes(batch.group)) {
      nextGroups = [...todoGroups, batch.group];
      setTodoGroups(nextGroups);
    }
    const created: TodoItem[] = batch.dates.map((date) => ({
      id: createTodoId(),
      title: batch.title,
      group: batch.group,
      date,
      allDay: batch.allDay,
      startTime: batch.allDay ? undefined : batch.startTime,
      endTime: batch.allDay ? undefined : batch.endTime,
      note: batch.note,
      done: false,
    }));
    const nextTodos = [...created, ...todos];
    setTodos(nextTodos);
    persistTodos(nextGroups, nextTodos);
    setNewTodoOpen(false);
    setEditingTodo(null);
    setTodoInitialDraft(null);
    setTodoInitialBatchDraft(null);
    setPendingDraft(null);
    setPendingBatchDraft(null);
    setPendingConflicts([]);
    showToast(`已批量创建 ${created.length} 条待办`);
  };

  const handleSubmitBatchTodo = (batch: TodoBatchDraft) => {
    const allConflicts: ConflictItem[] = [];
    for (const date of batch.dates) {
      const coursesForDay = activeSemester
        ? getEffectiveCoursesForDate(
            date,
            activeSemester,
            semesterCourses,
            overrides,
            calendarExtras.adjustDays
          )
        : [];
      const todosForDay = todos.filter((t) => t.date === date);
      const dayConflicts = detectTodoConflicts(
        {
          date,
          allDay: batch.allDay,
          startTime: batch.startTime,
          endTime: batch.endTime,
        },
        coursesForDay,
        todosForDay,
        periods
      );
      for (const c of dayConflicts) {
        allConflicts.push({
          ...c,
          id: `${date}-${c.id}`,
          detail: `${date} · ${c.detail}`,
        });
      }
    }
    if (allConflicts.length > 0) {
      setNewTodoOpen(false);
      setPendingDraft(null);
      setPendingBatchDraft(batch);
      setPendingConflicts(allConflicts);
      return;
    }
    commitBatchTodos(batch);
  };

  const handleSubmitTodoDraft = (draft: TodoDraft) => {
    const coursesForDay = activeSemester
      ? getEffectiveCoursesForDate(
          draft.date,
          activeSemester,
          semesterCourses,
          overrides,
          calendarExtras.adjustDays
        )
      : [];
    const todosForDay = todos.filter((t) => t.date === draft.date);
    const conflicts = detectTodoConflicts(
      draft,
      coursesForDay,
      todosForDay,
      periods,
      draft.id
    );

    if (conflicts.length > 0) {
      setNewTodoOpen(false);
      setPendingDraft(draft);
      setPendingConflicts(conflicts);
      return;
    }
    commitTodo(draft);
  };

  const handleToggleTodo = (id: string) => {
    setTodos((prev) => {
      const next = prev.map((t) => {
        if (t.id !== id) return t;
        const nextDone = !t.done;
        return {
          ...t,
          done: nextDone,
          doneAt: nextDone ? formatShortTimeNow() : undefined,
        };
      });
      persistTodos(todoGroups, next);
      return next;
    });
  };

  const handleDeleteTodo = (id: string) => {
    const removed = todos.find((t) => t.id === id);
    if (!removed) return;
    const nextTodos = todos.filter((t) => t.id !== id);
    setTodos(nextTodos);
    persistTodos(todoGroups, nextTodos);
    showToast(`已删除「${removed.title}」`, '撤销', () => {
      setTodos((prev) => {
        const restored = [removed, ...prev];
        persistTodos(todoGroups, restored);
        return restored;
      });
    });
  };

  const handleCycleTheme = () => {
    setThemePref((prev) => (prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'));
  };

  const handleSaveOverride = (override: Omit<SessionOverride, 'id'>, existingId?: string) => {
    let nextOverrides: SessionOverride[];
    if (existingId) {
      nextOverrides = overrides.map((o) => (o.id === existingId ? { ...override, id: existingId } : o));
    } else if (override.action === 'cancelled' || override.action === 'moved') {
      const filtered = overrides.filter(
        (o) =>
          !(
            o.courseId === override.courseId &&
            o.date === override.date &&
            (o.action === 'cancelled' || o.action === 'moved')
          )
      );
      nextOverrides = [{ ...override, id: createOverrideId() }, ...filtered];
    } else {
      nextOverrides = [{ ...override, id: createOverrideId() }, ...overrides];
    }
    setOverrides(nextOverrides);
    if (!persistAdjustments(nextOverrides)) return;
    showToast(`已保存${formatOverrideActionLabel(override.action)}调整`);
  };

  const handleDeleteOverride = (overrideId: string) => {
    const target = overrides.find((o) => o.id === overrideId);
    if (!target) return;
    const nextOverrides = overrides.filter((o) => o.id !== overrideId);
    setOverrides(nextOverrides);
    if (!persistAdjustments(nextOverrides)) return;
    showToast(`已清除${formatOverrideActionLabel(target.action)}调整，已恢复原课表`);
  };

  const handleUpdatePeriod = (period: number, field: 'start' | 'end', value: string) => {
    setPeriods((prev) => prev.map((p) => (p.period === period ? { ...p, [field]: value } : p)));
  };

  const handleUpdateSemesterStart = (id: string, firstWeekMonday: string) => {
    if (!isMondayIso(firstWeekMonday)) {
      showToast('首周周一必须是星期一，已保留原日期');
      return;
    }
    const nextSemesters = semesters.map((s) => (s.id === id ? { ...s, firstWeekMonday } : s));
    setSemesters(nextSemesters);
    const ok = persistTimetable(nextSemesters, courses, activeSemesterId);
    showToast(ok ? '已更新首周周一并保存' : '首周周一已更新，但未能写入本地存储');
  };

  const handleUpdateSemesterInfo = (
    id: string,
    patch: { label: string; firstWeekMonday: string; totalWeeks: number }
  ) => {
    if (!isMondayIso(patch.firstWeekMonday)) {
      showToast('首周周一必须是星期一，未能保存');
      return;
    }
    const nextSemesters = semesters.map((s) =>
      s.id === id
        ? {
            ...s,
            label: patch.label,
            firstWeekMonday: patch.firstWeekMonday,
            totalWeeks: patch.totalWeeks,
          }
        : s
    );
    setSemesters(nextSemesters);
    const ok = persistTimetable(nextSemesters, courses, activeSemesterId);
    showToast(ok ? '学期信息已保存' : '学期信息已更新，但未能写入本地存储');
  };

  return (
    <MotionConfig reducedMotion="user">
      <PrismSplash visible={showSplash} onFinish={() => setShowSplash(false)} />
      <SakuraTrail />

      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        themePreference={themePref}
        onCycleTheme={handleCycleTheme}
        topNotice={timetableNotice}
        onDismissTopNotice={() => setTimetableNotice(null)}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={PAGE_SWITCH_TRANSITION}
          >
            {activeTab === 'today' ? (
              <TodayPage
                semester={activeSemester}
                allSemesters={semesters}
                courses={semesterCourses}
                overrides={overrides}
                adjustDays={calendarExtras.adjustDays}
                holidayOverrides={calendarExtras.holidayOverrides}
                hiddenHolidayIds={hiddenHolidayIds}
                onHideHolidayNotice={handleHideHolidayNotice}
                anniversaries={calendarExtras.anniversaries}
                onOpenAdjustDays={(el) => {
                  setAdjustDaysAnchorRect(el.getBoundingClientRect());
                  setAdjustDaysSourceEl(el);
                  setAdjustDaysOpen(true);
                }}
                onDeleteOverride={handleDeleteOverride}
                todos={todos}
                exams={exams}
                addExamBtnRef={addExamBtnRef}
                examStorageNotice={examStorageNotice}
                onDismissExamNotice={() => setExamStorageNotice(null)}
                examSaveFailed={examSaveFailed}
                onRetrySaveExams={retrySaveExams}
                periods={periods}
                dataSource={dataSource}
                onOpenCourse={handleOpenCourse}
                onToggleTodo={handleToggleTodo}
                onOpenNewTodo={handleOpenNewTodo}
                onNavigateTodos={() => setActiveTab('todos')}
                onNavigateExams={() => setActiveTab('exams')}
                onNavigateSettings={() => setActiveTab('settings')}
                onGoToCalendarItem={handleGoToCalendarItem}
                onAddExam={handleAddExam}
                onPdfParsed={handlePdfParsed}
              />
            ) : activeTab === 'calendar' ? (
              <CalendarPage
                semester={activeSemester}
                allSemesters={semesters}
                courses={semesterCourses}
                exams={exams}
                overrides={overrides}
                adjustDays={calendarExtras.adjustDays}
                holidayOverrides={calendarExtras.holidayOverrides}
                anniversaries={calendarExtras.anniversaries}
                dataSource={dataSource}
                jumpTarget={calendarJumpTarget}
                onJumpHandled={() => setCalendarJumpTarget(null)}
                onDeleteOverride={handleDeleteOverride}
                todos={todos}
                periods={periods}
                onOpenCourse={handleOpenCourse}
                onEditTodo={handleOpenEditTodo}
                onDeleteTodo={handleDeleteTodo}
                onEditExam={handleEditExam}
                onDeleteExamConfirmed={handleConfirmDeleteExam}
                onPdfParsed={handlePdfParsed}
                onNavigateSettings={() => setActiveTab('settings')}
              />
            ) : activeTab === 'todos' ? (
              <TodosPage
                todos={todos}
                groups={todoGroups}
                storageNotice={todoStorageNotice}
                onDismissNotice={() => setTodoStorageNotice(null)}
                onToggleTodo={handleToggleTodo}
                onEditTodo={handleOpenEditTodo}
                onDeleteTodo={handleDeleteTodo}
                onOpenNewTodo={handleOpenNewTodo}
                onAddGroup={handleAddGroup}
                onRenameGroup={handleRenameGroup}
                onDeleteGroup={handleDeleteGroup}
              />
            ) : activeTab === 'exams' ? (
              <ExamsPage
                exams={exams}
                customExamTypes={customExamTypes}
                storageNotice={examStorageNotice}
                onDismissNotice={() => setExamStorageNotice(null)}
                saveFailed={examSaveFailed}
                onRetrySave={retrySaveExams}
                lastImportSummary={lastExamImportSummary}
                importError={examImportError}
                onDismissImportSummary={() => setLastExamImportSummary(null)}
                onDismissImportError={() => setExamImportError(null)}
                onImportComplete={handleExcelExamsImported}
                onImportError={handleExcelImportError}
                onAddExam={handleAddExam}
                onEditExam={handleEditExam}
                onRequestDeleteExam={handleRequestDeleteExam}
                onDeleteExamConfirmed={handleConfirmDeleteExam}
              />
            ) : activeTab === 'stats' ? (
              <StatsPage
                semester={activeSemester}
                courses={semesterCourses}
                dataSource={dataSource}
                onPdfParsed={handlePdfParsed}
                onNavigateSettings={() => setActiveTab('settings')}
              />
            ) : (
              <SettingsPage
                themePreference={themePref}
                onChangeTheme={setThemePref}
                semesters={semesters}
                courses={courses}
                activeSemesterId={activeSemester?.id ?? ''}
                activeCourseCount={semesterCourses.length}
                onChangeSemester={handleChangeSemester}
                onUpdateSemesterStart={handleUpdateSemesterStart}
                onUpdateSemesterInfo={handleUpdateSemesterInfo}
                onRequestDeleteSemester={handleRequestDeleteSemester}
                onRequestClearAllData={handleRequestClearAllData}
                onPdfParsed={handlePdfParsed}
                periods={periods}
                onUpdatePeriod={handleUpdatePeriod}
                onResetPeriods={() => {
                  setPeriods(DEFAULT_PERIOD_SCHEDULE);
                  showToast('已恢复默认 12 节作息');
                }}
                exams={exams}
                todoCount={todos.length}
                overrideCount={overrides.length}
                customExamTypes={customExamTypes}
                onAddExamType={handleAddExamType}
                onDeleteExamType={handleDeleteExamType}
                lastExamImportSummary={lastExamImportSummary}
                examImportError={examImportError}
                onDismissExamImportSummary={() => setLastExamImportSummary(null)}
                onDismissExamImportError={() => setExamImportError(null)}
                onImportExamsComplete={handleExcelExamsImported}
                onImportExamsError={handleExcelImportError}
                onAddExam={handleAddExam}
                onEditExam={handleEditExam}
                onRequestDeleteExam={handleRequestDeleteExam}
                onOpenExamStageModal={promptForMissingExamStages}
                holidayOverrides={calendarExtras.holidayOverrides}
                onSaveHolidayOverride={handleSaveHolidayOverride}
                onClearHolidayOverride={handleClearHolidayOverride}
                hiddenHolidayNotices={calendarExtras.hiddenHolidayNotices}
                onRestoreHolidayNotice={handleRestoreHolidayNotice}
                onRestoreAllHolidayNotices={handleRestoreAllHolidayNotices}
                anniversaries={calendarExtras.anniversaries}
                onAddAnniversary={handleAddAnniversary}
                onDeleteAnniversary={handleDeleteAnniversary}
                reminders={reminders}
                onChangeReminders={handleChangeReminders}
                onCheckRemindersNow={() => checkReminders(true)}
                onReplaySplash={() => setShowSplash(true)}
                dataSource={dataSource}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <CourseDetailModal
        course={selectedCourse}
        anchorRect={courseAnchorRect}
        sourceEl={courseSourceEl}
        periods={periods}
        overrides={overrides}
        onClose={() => setSelectedCourse(null)}
        onSaveOverride={handleSaveOverride}
        onDeleteOverride={handleDeleteOverride}
      />

      <CreateTodoModal
        open={newTodoOpen}
        anchorRect={todoAnchorRect}
        sourceEl={todoSourceEl}
        groups={todoGroups}
        defaultGroup={todoDefaultGroup}
        editingTodo={editingTodo}
        initialDraft={todoInitialDraft}
        initialBatchDraft={todoInitialBatchDraft}
        onClose={() => {
          setNewTodoOpen(false);
          setEditingTodo(null);
          setTodoInitialDraft(null);
          setTodoInitialBatchDraft(null);
        }}
        onSubmit={handleSubmitTodoDraft}
        onSubmitBatch={handleSubmitBatchTodo}
      />

      <ConflictDialog
        open={(pendingDraft !== null || pendingBatchDraft !== null) && pendingConflicts.length > 0}
        conflicts={pendingConflicts}
        pendingTitle={pendingBatchDraft?.title ?? pendingDraft?.title ?? ''}
        mode={pendingDraft?.id ? 'edit' : 'create'}
        batchCount={pendingBatchDraft?.dates.length}
        onCancel={() => {
          const draft = pendingDraft;
          const batch = pendingBatchDraft;
          setPendingConflicts([]);
          setPendingDraft(null);
          setPendingBatchDraft(null);
          if (batch) {
            setTodoInitialBatchDraft(batch);
          } else if (draft) {
            setTodoInitialDraft(draft);
          }
          setNewTodoOpen(true);
        }}
        onConfirm={() => {
          if (pendingBatchDraft) {
            commitBatchTodos(pendingBatchDraft);
          } else if (pendingDraft) {
            commitTodo(pendingDraft);
          }
        }}
      />

      <ExamModal
        open={examModalOpen}
        editingExam={editingExam}
        examTypes={allExamTypes}
        existingExams={exams}
        onAddExamType={handleAddExamType}
        anchorRect={examAnchorRect}
        sourceEl={examSourceEl}
        onClose={() => {
          setExamModalOpen(false);
          setEditingExam(null);
        }}
        onSubmit={handleSubmitExam}
      />

      <ExamStageModal
        exams={stagePromptExams}
        onSkip={() => setStagePromptExams(null)}
        onApply={handleApplyExamStageTags}
      />

      <ConfirmDeleteExamModal
        exam={deletingExam}
        anchorRect={deleteExamAnchorRect}
        sourceEl={deleteExamSourceEl}
        fallbackFocusRef={addExamBtnRef}
        onCancel={() => setDeletingExam(null)}
        onConfirm={handleConfirmDeleteExam}
      />

      <ConfirmDeleteTimetableModal
        target={deleteTimetableTarget}
        anchorRect={deleteTimetableAnchorRect}
        sourceEl={deleteTimetableSourceEl}
        onCancel={() => setDeleteTimetableTarget(null)}
        onConfirm={handleConfirmDeleteTimetable}
      />

      <ClearAllDataModal
        open={clearAllOpen}
        counts={{
          semesterCount: semesters.length,
          courseCount: courses.length,
          overrideCount: overrides.length,
          todoCount: todos.length,
          examCount: exams.length,
        }}
        anchorRect={clearAllAnchorRect}
        sourceEl={clearAllSourceEl}
        onClose={() => setClearAllOpen(false)}
        onConfirmClear={handleConfirmClearAll}
      />

      <ImportPreviewModal
        open={importPreviewOpen}
        parsed={importParsed}
        parserSource={importParserSource}
        existingSemesters={semesters}
        existingCourses={courses}
        anchorRect={importAnchorRect}
        sourceEl={importSourceEl}
        onCancel={() => {
          setImportPreviewOpen(false);
          setImportParsed(null);
        }}
        onConfirm={handleConfirmImport}
      />

      <AdjustDaysModal
        open={adjustDaysOpen}
        anchorRect={adjustDaysAnchorRect}
        sourceEl={adjustDaysSourceEl}
        adjustDays={calendarExtras.adjustDays}
        onClose={() => setAdjustDaysOpen(false)}
        onAddAdjustDays={handleAddAdjustDays}
        onUpdateAdjustDay={handleUpdateAdjustDay}
        onDeleteAdjustDay={handleDeleteAdjustDay}
      />

      {(() => {
        const resSem = holidayResModalSemId
          ? semesters.find((s) => s.id === holidayResModalSemId) ?? null
          : null;
        const resResolved = resSem
          ? resolveVacationForSemester(
              resSem,
              semesters,
              exams,
              calendarExtras.holidayOverrides[resSem.id]
            )
          : null;
        return (
          <HolidayResolutionModal
            open={Boolean(resSem && resResolved?.needsResolution)}
            semesterLabel={resSem?.label ?? ''}
            resolved={resResolved}
            onResolve={(choice) => {
              if (resSem) handleResolveHolidayConflict(resSem.id, choice);
            }}
            onClose={() => {
              if (resSem && resResolved) {
                dismissedHolidaySigsRef.current.add(
                  `${resSem.id}|${resResolved.resolutionSignature}`
                );
              }
              setHolidayResModalSemId(null);
            }}
          />
        );
      })()}

      <ToastSnackbar toast={toast} onDismiss={() => setToast(null)} />
    </MotionConfig>
  );
};

export default App;
