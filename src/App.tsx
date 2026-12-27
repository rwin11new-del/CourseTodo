import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import type {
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
  formatShortTimeNow,
  getIsoWeekday,
  getWeekNumber,
  parseIsoDate,
} from './data/schedule';
import { DEFAULT_TODOS, TODO_GROUPS } from './data/fallbackPreview';
import { loadPreviewCourses, loadPreviewExams, loadPreviewSemesters } from './data/previewAdapter';
import { createExamId, loadStoredExams, saveStoredExams } from './data/exams';
import type { ParseTimetableResult } from './data/pdfImport';
import {
  applyImportedTimetable,
  isImportedSemester,
  isMondayIso,
  loadStoredTimetable,
  saveStoredTimetable,
} from './data/timetable';
import { AppShell } from './components/layout/AppShell';
import { ToastSnackbar, type ToastMessage } from './components/layout/ToastSnackbar';
import { PrismSplash } from './components/motion/PrismSplash';
import { SakuraTrail } from './components/motion/SakuraTrail';
import { launchDropletFlight } from './components/motion/DropletFlight';
import { PAGE_SWITCH_TRANSITION } from './components/motion/springs';
import { CourseDetailModal } from './components/modals/CourseDetailModal';
import { CreateTodoModal, type TodoDraft } from './components/modals/CreateTodoModal';
import { ConflictDialog } from './components/modals/ConflictDialog';
import { ConfirmDeleteExamModal, ExamModal, type ExamDraft } from './components/modals/ExamModal';
import { ImportPreviewModal } from './components/modals/ImportPreviewModal';
import { TodayPage } from './pages/TodayPage';
import { CalendarPage } from './pages/CalendarPage';
import { TodosPage } from './pages/TodosPage';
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
  const loadedSemesters = useMemo(() => loadPreviewSemesters(), []);
  const loaded = useMemo(() => loadPreviewCourses(), []);
  const loadedExams = useMemo(() => loadPreviewExams(), []);
  const defaultSemesters = useMemo(() => {
    const base = loadedSemesters.semesters;
    if (loaded.source !== 'domain-mock') return base;
    const known = new Set(base.map((s) => s.id));
    const extras: SemesterOption[] = [];
    for (const c of loaded.courses) {
      if (!known.has(c.semesterId)) {
        known.add(c.semesterId);
        extras.push({
          id: c.semesterId,
          label: c.semesterId,
          termCode: c.semesterId,
          firstWeekMonday: base[0]?.firstWeekMonday ?? '2026-09-07',
          totalWeeks: 18,
        });
      }
    }
    return extras.length > 0 ? [...base, ...extras] : base;
  }, [loadedSemesters, loaded]);

  const [initialTimetable] = useState(() =>
    loadStoredTimetable(defaultSemesters, loaded.courses)
  );

  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [showSplash, setShowSplash] = useState(true);

  const [themePref, setThemePref] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem('coursetodo.theme');
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    } catch {
      return 'system';
    }
  });

  const [semesters, setSemesters] = useState<SemesterOption[]>(initialTimetable.semesters);
  const [courses, setCourses] = useState<CourseItem[]>(initialTimetable.courses);
  const [activeSemesterId, setActiveSemesterId] = useState<string>(
    initialTimetable.activeSemesterId
  );
  const [timetableNotice, setTimetableNotice] = useState<string | null>(
    initialTimetable.notice ?? null
  );
  const [periods, setPeriods] = useState<PeriodTime[]>(DEFAULT_PERIOD_SCHEDULE);
  const [todos, setTodos] = useState<TodoItem[]>(DEFAULT_TODOS);
  const [initialExamLoad] = useState(() => loadStoredExams(loadedExams.exams));
  const [exams, setExams] = useState<Exam[]>(initialExamLoad.exams);
  const [examStorageNotice, setExamStorageNotice] = useState<string | null>(() =>
    initialExamLoad.repaired
      ? '本地考试数据已修复，部分无效或重复记录已忽略'
      : null
  );
  const [examSaveFailed, setExamSaveFailed] = useState(false);
  const examsRef = useRef<Exam[]>(initialExamLoad.exams);
  const addExamBtnRef = useRef<HTMLButtonElement>(null);
  const [overrides, setOverrides] = useState<SessionOverride[]>([]);
  const [reminders, setReminders] = useState<ReminderSettings>({
    enabled: true,
    courseLeadMinutes: 15,
    todoLeadMinutes: 10,
    trayResident: true,
    autoStart: false,
  });

  // Cross-region focus timer state (Rule 7 droplet flight target)
  const focusTargetRef = useRef<HTMLDivElement>(null);
  const [focusSecondsLeft, setFocusSecondsLeft] = useState<number | null>(null);
  const [focusRunning, setFocusRunning] = useState(false);

  // In-place modal state (Rule 6)
  const [selectedCourse, setSelectedCourse] = useState<CourseItem | null>(null);
  const [courseAnchorRect, setCourseAnchorRect] = useState<DOMRect | null>(null);
  const [courseSourceEl, setCourseSourceEl] = useState<HTMLElement | null>(null);

  const [newTodoOpen, setNewTodoOpen] = useState(false);
  const [todoAnchorRect, setTodoAnchorRect] = useState<DOMRect | null>(null);
  const [todoSourceEl, setTodoSourceEl] = useState<HTMLElement | null>(null);

  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examAnchorRect, setExamAnchorRect] = useState<DOMRect | null>(null);
  const [examSourceEl, setExamSourceEl] = useState<HTMLElement | null>(null);

  const [deletingExam, setDeletingExam] = useState<Exam | null>(null);
  const [deleteExamAnchorRect, setDeleteExamAnchorRect] = useState<DOMRect | null>(null);
  const [deleteExamSourceEl, setDeleteExamSourceEl] = useState<HTMLElement | null>(null);

  // PDF import preview state
  const [importPreviewOpen, setImportPreviewOpen] = useState(false);
  const [importParsed, setImportParsed] = useState<ParsedTimetable | null>(null);
  const [importParserSource, setImportParserSource] = useState<'domain-pdf' | 'fallback-sample'>(
    'fallback-sample'
  );
  const [importAnchorRect, setImportAnchorRect] = useState<DOMRect | null>(null);
  const [importSourceEl, setImportSourceEl] = useState<HTMLElement | null>(null);

  // Conflict confirmation state
  const [pendingDraft, setPendingDraft] = useState<TodoDraft | null>(null);
  const [pendingConflicts, setPendingConflicts] = useState<ConflictItem[]>([]);

  // Snackbar toast
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, actionLabel?: string, onAction?: () => void) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, actionLabel, onAction });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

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
    try {
      localStorage.setItem('coursetodo.theme', themePref);
    } catch {
      // ignore storage failure for theme preference
    }

    if (themePref === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [themePref]);

  // Focus countdown timer
  useEffect(() => {
    if (!focusRunning || focusSecondsLeft === null) return;
    const t = window.setInterval(() => {
      setFocusSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          setFocusRunning(false);
          showToast('专注已完成');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [focusRunning, focusSecondsLeft, showToast]);

  const activeSemester = useMemo(
    () => semesters.find((s) => s.id === activeSemesterId) ?? semesters[0],
    [semesters, activeSemesterId]
  );

  const semesterCourses = useMemo(
    () => courses.filter((c) => c.semesterId === activeSemester.id),
    [courses, activeSemester.id]
  );

  const dataSource: 'domain-mock' | 'local-fallback' | 'imported' = isImportedSemester(
    activeSemester
  )
    ? 'imported'
    : loaded.source;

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
    if (semesters.some((s) => isImportedSemester(s))) {
      persistTimetable(semesters, courses, nextId);
    }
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

  const handleOpenCourse = (course: CourseItem, el: HTMLElement) => {
    setCourseAnchorRect(el.getBoundingClientRect());
    setCourseSourceEl(el);
    setSelectedCourse(course);
  };

  useEffect(() => {
    examsRef.current = exams;
  }, [exams]);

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

  const handleOpenNewTodo = (el: HTMLElement) => {
    setTodoAnchorRect(el.getBoundingClientRect());
    setTodoSourceEl(el);
    setNewTodoOpen(true);
  };

  const handleAddExam = (el: HTMLElement) => {
    setEditingExam(null);
    setExamAnchorRect(el.getBoundingClientRect());
    setExamSourceEl(el);
    setExamModalOpen(true);
  };

  const handleEditExam = (exam: Exam, el: HTMLElement) => {
    setEditingExam(exam);
    setExamAnchorRect(el.getBoundingClientRect());
    setExamSourceEl(el);
    setExamModalOpen(true);
  };

  const handleSubmitExam = (draft: ExamDraft) => {
    if (draft.id) {
      const nextList = examsRef.current.map((item) =>
        item.id === draft.id
          ? {
              ...item,
              name: draft.name,
              date: draft.date,
              startTime: draft.startTime,
              location: draft.location,
            }
          : item
      );
      persistExams(nextList, `已更新「${draft.name}」`);
    } else {
      const next: Exam = {
        id: createExamId(),
        name: draft.name,
        date: draft.date,
        startTime: draft.startTime,
        location: draft.location,
      };
      persistExams([...examsRef.current, next], `已添加「${draft.name}」`);
    }
    setExamModalOpen(false);
    setEditingExam(null);
  };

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

  const handleResetSampleExams = () => {
    setExamStorageNotice(null);
    persistExams(loadedExams.exams, '已恢复示例考试');
  };

  const commitTodo = (draft: TodoDraft) => {
    const item: TodoItem = {
      id: `td-${Date.now()}`,
      title: draft.title,
      group: draft.group,
      date: draft.date,
      allDay: draft.allDay,
      startTime: draft.startTime,
      endTime: draft.endTime,
      note: draft.note,
      done: false,
    };
    setTodos((prev) => [item, ...prev]);
    setNewTodoOpen(false);
    setPendingDraft(null);
    setPendingConflicts([]);
    showToast(`已创建「${draft.title}」`);
  };

  const handleSubmitTodoDraft = (draft: TodoDraft) => {
    const draftDate = parseIsoDate(draft.date);
    const wd = getIsoWeekday(draftDate);
    const draftWeek = getWeekNumber(draftDate, activeSemester.firstWeekMonday);
    const inTerm = draftWeek >= 1 && draftWeek <= activeSemester.totalWeeks;
    const coursesForDay = inTerm
      ? semesterCourses.filter(
          (c) => !c.isUnscheduled && c.dayOfWeek === wd && c.weeks.includes(draftWeek)
        )
      : [];
    const todosForDay = todos.filter((t) => t.date === draft.date);
    const conflicts = detectTodoConflicts(draft, coursesForDay, todosForDay, periods);

    if (conflicts.length > 0) {
      setNewTodoOpen(false);
      setPendingDraft(draft);
      setPendingConflicts(conflicts);
      return;
    }
    commitTodo(draft);
  };

  const handleToggleTodo = (id: string) => {
    setTodos((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextDone = !t.done;
        return {
          ...t,
          done: nextDone,
          doneAt: nextDone ? formatShortTimeNow() : undefined,
        };
      })
    );
  };

  const handleDeleteTodo = (id: string) => {
    const removed = todos.find((t) => t.id === id);
    if (!removed) return;
    setTodos((prev) => prev.filter((t) => t.id !== id));
    showToast(`已删除「${removed.title}」`, '撤销', () => {
      setTodos((prev) => [removed, ...prev]);
    });
  };

  const handleStartFocus = (triggerEl: HTMLElement) => {
    launchDropletFlight(triggerEl, focusTargetRef.current, () => {
      setFocusSecondsLeft(25 * 60);
      setFocusRunning(true);
      showToast('已开启 25 分钟专注');
    });
  };

  const handleCycleTheme = () => {
    setThemePref((prev) => (prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'));
  };

  const handleSaveOverride = (override: Omit<SessionOverride, 'id'>) => {
    setOverrides((prev) => [{ ...override, id: `ov-${Date.now()}` }, ...prev]);
    showToast(`已记录调整（共 ${overrides.length + 1} 条）`);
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
    if (nextSemesters.some((s) => isImportedSemester(s))) {
      persistTimetable(nextSemesters, courses, activeSemesterId);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <PrismSplash visible={showSplash} onFinish={() => setShowSplash(false)} />
      <SakuraTrail />

      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        semesters={semesters}
        activeSemesterId={activeSemester.id}
        onChangeSemester={handleChangeSemester}
        themePreference={themePref}
        onCycleTheme={handleCycleTheme}
        focusSecondsLeft={focusSecondsLeft}
        focusRunning={focusRunning}
        onToggleFocusRunning={() => setFocusRunning((r) => !r)}
        onStopFocus={() => {
          setFocusRunning(false);
          setFocusSecondsLeft(null);
        }}
        focusTargetRef={focusTargetRef}
        onOpenNewTodo={handleOpenNewTodo}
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
                courses={semesterCourses}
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
                onStartFocus={handleStartFocus}
                onOpenNewTodo={handleOpenNewTodo}
                onNavigateTodos={() => setActiveTab('todos')}
                onAddExam={handleAddExam}
                onEditExam={handleEditExam}
                onRequestDeleteExam={handleRequestDeleteExam}
                onResetSampleExams={handleResetSampleExams}
              />
            ) : activeTab === 'calendar' ? (
              <CalendarPage
                semester={activeSemester}
                courses={semesterCourses}
                todos={todos}
                periods={periods}
                onOpenCourse={handleOpenCourse}
                onPdfParsed={handlePdfParsed}
              />
            ) : activeTab === 'todos' ? (
              <TodosPage
                todos={todos}
                groups={TODO_GROUPS}
                onToggleTodo={handleToggleTodo}
                onDeleteTodo={handleDeleteTodo}
                onOpenNewTodo={handleOpenNewTodo}
              />
            ) : activeTab === 'stats' ? (
              <StatsPage semester={activeSemester} courses={semesterCourses} />
            ) : (
              <SettingsPage
                themePreference={themePref}
                onChangeTheme={setThemePref}
                semesters={semesters}
                activeSemesterId={activeSemester.id}
                activeCourseCount={semesterCourses.length}
                onUpdateSemesterStart={handleUpdateSemesterStart}
                onPdfParsed={handlePdfParsed}
                periods={periods}
                onUpdatePeriod={handleUpdatePeriod}
                onResetPeriods={() => {
                  setPeriods(DEFAULT_PERIOD_SCHEDULE);
                  showToast('已恢复默认 12 节作息');
                }}
                reminders={reminders}
                onChangeReminders={setReminders}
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
        onClose={() => setSelectedCourse(null)}
        onSaveOverride={handleSaveOverride}
      />

      <CreateTodoModal
        open={newTodoOpen}
        anchorRect={todoAnchorRect}
        sourceEl={todoSourceEl}
        groups={TODO_GROUPS}
        onClose={() => setNewTodoOpen(false)}
        onSubmit={handleSubmitTodoDraft}
      />

      <ConflictDialog
        open={pendingDraft !== null && pendingConflicts.length > 0}
        conflicts={pendingConflicts}
        pendingTitle={pendingDraft?.title ?? ''}
        onCancel={() => {
          setPendingConflicts([]);
          setPendingDraft(null);
          setNewTodoOpen(true);
        }}
        onConfirm={() => {
          if (pendingDraft) commitTodo(pendingDraft);
        }}
      />

      <ExamModal
        open={examModalOpen}
        editingExam={editingExam}
        anchorRect={examAnchorRect}
        sourceEl={examSourceEl}
        onClose={() => {
          setExamModalOpen(false);
          setEditingExam(null);
        }}
        onSubmit={handleSubmitExam}
      />

      <ConfirmDeleteExamModal
        exam={deletingExam}
        anchorRect={deleteExamAnchorRect}
        sourceEl={deleteExamSourceEl}
        fallbackFocusRef={addExamBtnRef}
        onCancel={() => setDeletingExam(null)}
        onConfirm={handleConfirmDeleteExam}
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

      <ToastSnackbar toast={toast} onDismiss={() => setToast(null)} />
    </MotionConfig>
  );
};

export default App;
