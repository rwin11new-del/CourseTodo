import type { Adjustment, Course, CourseComponent, Exam, Period, Reminder, Semester, Session, Todo, TodoGroup } from './types'

export const mockExams: Exam[] = [
  { id: 'exam-en', type: '半期考试', name: '大学英语', date: '2026-12-20', startTime: '09:00', location: '北教楼 201' },
  { id: 'exam-math', type: '期末考试', name: '高等数学', date: '2026-12-30', startTime: '09:00', location: '南教楼 302' },
  { id: 'exam-physics', type: '期末考试', name: '大学物理', date: '2027-01-05', startTime: '14:00', location: '理学楼 105' },
  { id: 'exam-cs', type: '期末考试', name: '计算机基础', date: '2027-01-12', startTime: '08:30', location: '实验楼第三机房' },
]

export const mockSemesters: Semester[] = [
  { id: 'spring', name: '2027 春季', firstMonday: '2027-03-01', weeks: 18 },
]
export const mockCourses: Course[] = [
  { id: 'math', semesterId: 'spring', name: '高等数学', credits: 4 },
  { id: 'physics', semesterId: 'spring', name: '大学物理', credits: 3 },
  { id: 'art', semesterId: 'spring', name: '艺术通识', credits: 1 },
]
export const mockComponents: CourseComponent[] = [
  { id: 'lecture', courseId: 'math', kind: 'theory', teacher: null, weeksText: '第1周', hours: 2, platform: null },
  { id: 'experiment', courseId: 'physics', kind: 'lab', teacher: null, weeksText: '第1周', hours: 2, platform: null },
  { id: 'remote', courseId: 'art', kind: 'online', teacher: null, weeksText: '1-8周', hours: 16, platform: '在线课堂' },
]
export const mockSessions: Session[] = [
  { id: 'a', componentId: 'lecture', date: '2027-03-01', firstPeriod: 1, lastPeriod: 2, location: 'A101', origin: 'regular', originalId: null },
  { id: 'b', componentId: 'experiment', date: '2027-03-02', firstPeriod: 5, lastPeriod: 6, location: 'B201', origin: 'regular', originalId: null },
  { id: 'c', componentId: 'experiment', date: '2027-03-04', firstPeriod: 7, lastPeriod: 8, location: 'B201', origin: 'makeup', originalId: 'b' },
]
export const mockAdjustments: Adjustment[] = [
  { sessionId: 'a', action: 'move', date: '2027-03-01', firstPeriod: 3, lastPeriod: 4, location: 'A102' },
  { sessionId: 'b', action: 'cancel', date: null, firstPeriod: null, lastPeriod: null, location: null },
]
export const mockGroups: TodoGroup[] = [{ id: 'study', name: '学习' }]
export const mockTodos: Todo[] = [
  { id: 'read', name: '预习', groupId: 'study', date: '2027-03-01', startTime: null, endTime: null, completed: false },
  { id: 'review', name: '复习', groupId: null, date: '2027-03-01', startTime: '14:00', endTime: '15:00', completed: false },
]
export const mockReminders: Reminder[] = [
  { id: 'r1', sessionId: 'a', todoId: null, minutesBefore: 10, enabled: true },
  { id: 'r2', sessionId: null, todoId: 'review', minutesBefore: 5, enabled: false },
]
export const mockPeriods: Period[] = [
  { number: 1, startTime: '08:00', endTime: '08:45' },
  { number: 2, startTime: '08:50', endTime: '09:35' },
  { number: 3, startTime: '10:05', endTime: '10:50' },
  { number: 4, startTime: '10:55', endTime: '11:40' },
  { number: 5, startTime: '13:30', endTime: '14:15' },
  { number: 6, startTime: '14:20', endTime: '15:05' },
  { number: 7, startTime: '15:35', endTime: '16:20' },
  { number: 8, startTime: '16:25', endTime: '17:10' },
  { number: 9, startTime: '18:30', endTime: '19:15' },
  { number: 10, startTime: '19:20', endTime: '20:05' },
  { number: 11, startTime: '20:10', endTime: '20:55' },
  { number: 12, startTime: '21:00', endTime: '21:45' },
]
