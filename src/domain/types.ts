/** Local civil dates (YYYY-MM-DD) and wall times (HH:mm). */
export type LocalDate = string
export type LocalTime = string
export interface ExamType {
  name: string
  builtin: boolean
}
export interface Exam {
  type?: string
  tags?: string[]
  id: string
  name: string
  date: LocalDate
  startTime: LocalTime
  location: string
  endTime?: LocalTime
  deadlineDate?: LocalDate
  deadlineTime?: LocalTime
  seatNumber?: string
  academicYear?: string
  term?: string
  courseCode?: string
  examName?: string
  campus?: string
  note?: string
  classInfo?: string
  college?: string
  examMode?: string
  retakeFlag?: string
}
export type PeriodNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
export interface Period {
  number: PeriodNumber
  startTime: LocalTime
  endTime: LocalTime
}
export interface Semester {
  id: string
  name: string
  firstMonday: LocalDate
  weeks: number
}
export interface Course {
  id: string
  semesterId: string
  name: string
  credits: number | null
}
// One course can include both lectures and labs. Count credits only once.
export interface CourseComponent {
  id: string
  courseId: string
  kind: 'theory' | 'lab' | 'computer' | 'practice' | 'online' | 'other'
  teacher: string | null
  weeksText: string
  hours: number | null
  platform: string | null
}
export interface Session {
  id: string
  componentId: string
  date: LocalDate
  firstPeriod: PeriodNumber
  lastPeriod: PeriodNumber
  location: string | null
  // A makeup is a new instance, optionally linked to its original.
  origin: 'regular' | 'makeup'
  originalId: string | null
}
export type Adjustment = { sessionId: string } & (
  | { action: 'cancel'; date: null; firstPeriod: null; lastPeriod: null; location: null }
  | ({ action: 'move' } & Pick<Session, 'date' | 'firstPeriod' | 'lastPeriod' | 'location'>)
)
export interface TodoGroup {
  id: string
  name: string
}
export type Todo = {
  id: string
  groupId: string | null
  name: string
  date: LocalDate
  completed: boolean
} & (
  | { startTime: null; endTime: null }
  | { startTime: LocalTime; endTime: LocalTime }
)
export type Reminder = {
  id: string
  minutesBefore: number
  enabled: boolean
} & (
  | { sessionId: string; todoId: null }
  | { sessionId: null; todoId: string }
)

export interface ParsedCourse {
  name: string
  type: 'theory' | 'lab' | 'computer' | 'practice' | 'online' | 'other'
  teacher: string
  location: string
  campus: string
  dayOfWeek: number // 1–7, or 0 for unscheduled courses
  startPeriod: number // 1–12, or 0
  endPeriod: number
  weeksText: string
  weeks: number[]
  credits: number
  hours: number
  teachingClass?: string
  note?: string
  isUnscheduled: boolean
}

export interface ParsedTimetable {
  semesterName: string
  courses: ParsedCourse[]
  warnings: string[]
}

export interface HolidayOverride {
  semesterId: string
  name?: string | null
  startDate?: LocalDate | null
  endDate?: LocalDate | null
  startTime?: LocalTime | null
  resolution?: 'exam-end' | 'next-semester' | null
  resolutionSignature?: string | null
}

export interface Anniversary {
  id: string
  name: string
  date: string // YYYY-MM-DD or MM-DD
  repeatYearly: boolean
}

export interface AdjustDay {
  id: string
  date: LocalDate
  type: 'rest' | 'makeup'
  name: string
  sourceWeekday?: number | null
}
