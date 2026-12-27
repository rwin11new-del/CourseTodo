export type NavTab = 'today' | 'calendar' | 'todos' | 'exams' | 'stats' | 'settings';

export interface CalendarJumpTarget {
  type: 'todo' | 'exam';
  id: string;
  date: string; // YYYY-MM-DD
  nonce: number;
}

export type CalendarViewMode = 'month' | 'week' | 'day';

export type ThemePreference = 'system' | 'light' | 'dark';

export type ResolvedTheme = 'light' | 'dark';

export type CourseType = 'theory' | 'lab' | 'computer' | 'practice' | 'online' | 'other';

export interface ParsedCourse {
  name: string;
  type: CourseType;
  teacher: string;
  location: string;
  campus: string;
  dayOfWeek: number;    // 1..7, 0 for unscheduled
  startPeriod: number;  // 1..12, 0 for unscheduled
  endPeriod: number;    // 1..12, 0 for unscheduled
  weeksText: string;
  weeks: number[];
  credits: number;
  hours: number;
  teachingClass?: string;
  note?: string;
  isUnscheduled: boolean;
}

export interface ParsedTimetable {
  semesterName: string;
  courses: ParsedCourse[];
  warnings: string[];
}

export interface PeriodTime {
  period: number; // 1..12
  start: string;  // "08:00"
  end: string;    // "08:45"
}

export interface SemesterOption {
  id: string;
  label: string;
  termCode: string;
  firstWeekMonday: string; // ISO date "YYYY-MM-DD"
  totalWeeks: number;
  source?: 'imported';
}

export interface CourseItem {
  id: string;
  name: string;
  type: CourseType;
  teacher: string;
  location: string;
  campus: string;
  dayOfWeek: number;    // 1 (Mon) .. 7 (Sun); 0 for unscheduled practice/online
  startPeriod: number;  // 1..12; 0 for unscheduled
  endPeriod: number;    // 1..12; 0 for unscheduled
  weeksText: string;    // e.g. "3-16周"
  weeks: number[];      // expanded week numbers
  credits: number;
  hours: number;
  semesterId: string;
  teachingClass?: string;
  note?: string;
  isUnscheduled?: boolean;
  /** Adjustment metadata attached to expanded occurrence instances */
  sourceCourseId?: string;
  /** All original CourseItem IDs combined when consecutive sessions are merged */
  mergedSourceIds?: string[];
  overrideId?: string;
  overrideAction?: 'moved' | 'makeup';
  occurrenceDate?: string;
  originalDate?: string;
}

export interface TodoItem {
  id: string;
  title: string;
  group: string;
  date: string;         // "YYYY-MM-DD"
  allDay: boolean;
  startTime?: string;   // "HH:MM"
  endTime?: string;     // "HH:MM"
  note?: string;
  done: boolean;
  doneAt?: string;      // "HH:MM"
}

export interface ConflictItem {
  id: string;
  kind: 'course' | 'todo';
  title: string;
  timeRange: string;
  detail: string;
}

export interface ReminderSettings {
  enabled: boolean;
  courseLeadMinutes: number;
  todoLeadMinutes: number;
  trayResident: boolean;
  autoStart: boolean;
}

export interface SessionOverride {
  id: string;
  courseId: string;
  /** Additional CourseItem IDs merged into the same visual block */
  extraCourseIds?: string[];
  /** Original occurrence date (YYYY-MM-DD) for moved/cancelled; target date for makeup */
  date: string;
  action: 'moved' | 'cancelled' | 'makeup';
  /** Destination date when action === 'moved' (defaults to date) */
  newDate?: string;
  /** Overridden / makeup period range (1..12) */
  startPeriod?: number;
  endPeriod?: number;
  /** Overridden / makeup location */
  location?: string;
  note: string;
}

export interface Exam {
  id: string;
  name: string;             // 课程名称
  date: string;             // 考试开始日期 "YYYY-MM-DD"
  startTime: string;        // 开始时间 "HH:mm"
  location: string;         // 考试地点
  /** Exam category; defaults to "期末考试" when absent in legacy stored data */
  type?: string;
  tags?: string[];
  endTime?: string;         // 结束时间 "HH:mm"（Excel 时间范围解析）
  deadlineDate?: string;    // 截止/结束日期 "YYYY-MM-DD"（默认取考试结束日期，可编辑）
  deadlineTime?: string;    // 截止/结束时间 "HH:mm"（默认取考试结束时间，可编辑）
  seatNumber?: string;      // 座位号（Excel 考试座号或手动填写）
  academicYear?: string;    // 学年
  term?: string;            // 学期
  courseCode?: string;      // 课程代码
  examName?: string;        // 原始考试名称（如 2026-2027-1集中考试）
  campus?: string;          // 考试校区
  note?: string;            // 备注
  classInfo?: string;       // 教学班信息（可选）
  college?: string;         // 开课学院（可选）
  examMode?: string;        // 考试方式（可选）
  retakeFlag?: string;      // 重修标记（可选）
}
