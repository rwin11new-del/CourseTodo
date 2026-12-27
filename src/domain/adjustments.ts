import type { Session } from './types'
import { validDate } from './todos.ts'

export type CourseOccurrence = Session & { courseId: string }
export type CourseAdjustment = {
  courseId: string
  originalDate: string
  sessionId?: string
} & (
  | { action: 'cancel' }
  | ({ action: 'move' | 'makeup' } & Pick<Session, 'date' | 'firstPeriod' | 'lastPeriod' | 'location'>)
)

export function validateAdjustment(a: CourseAdjustment): boolean {
  if (!a.courseId?.trim() || !validDate(a.originalDate)) return false
  if (a.action === 'cancel') return true
  return (a.action === 'move' || a.action === 'makeup') && validDate(a.date) &&
    Number.isInteger(a.firstPeriod) && Number.isInteger(a.lastPeriod) &&
    a.firstPeriod >= 1 && a.firstPeriod <= a.lastPeriod && a.lastPeriod <= 12 &&
    (a.location === null || typeof a.location === 'string')
}

export function clearAdjustment(items: readonly CourseAdjustment[], courseId: string,
  originalDate: string, sessionId?: string) {
  return items.filter(a => a.courseId !== courseId || a.originalDate !== originalDate ||
    (sessionId !== undefined && a.sessionId !== undefined && sessionId !== a.sessionId))
}

export function upsertAdjustment(items: readonly CourseAdjustment[], a: CourseAdjustment) {
  if (!validateAdjustment(a)) throw new Error('课程调整信息无效')
  return [...clearAdjustment(items, a.courseId, a.originalDate, a.sessionId), { ...a }]
}

// Always apply to the original, unmodified sessions so clearing restores the schedule.
export function applyAdjustments<T extends CourseOccurrence>(courses: readonly T[],
  adjustments: readonly CourseAdjustment[]): T[] {
  const latest = [...adjustments].reverse()
  return courses.flatMap(course => {
    const a = latest.find(item => item.courseId === course.courseId &&
      item.originalDate === course.date && (!item.sessionId || item.sessionId === course.id))
    if (!a || !validateAdjustment(a)) return [course]
    if (a.action === 'cancel') return []
    const { date, firstPeriod, lastPeriod, location } = a
    const changed = { ...course, date, firstPeriod, lastPeriod, location }
    if (a.action === 'move') return [changed]
    return [course, { ...changed, id: 'makeup:' + course.id, origin: 'makeup' as const, originalId: course.id }]
  })
}
