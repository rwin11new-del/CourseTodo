export type NavTab = 'today' | 'calendar' | 'todos' | 'stats' | 'settings';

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
  name: string;
  date: string;      // "YYYY-MM-DD"
  startTime: string; // "HH:mm"
  location: string;
  /** Exam category; defaults to "期末考试" when absent in legacy stored data */
  type?: string;
}
