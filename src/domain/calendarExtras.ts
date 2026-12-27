import type { AdjustDay, Anniversary, Exam, HolidayOverride, Semester } from './types'
import { validDate } from './todos.ts'

function nonblank(value: string) {
  return typeof value === 'string' && value.trim().length > 0
}

export function validateHolidayOverride(h: HolidayOverride) {
  return nonblank(h.semesterId) && nonblank(h.name) && validDate(h.startDate) &&
    validDate(h.endDate) && h.endDate >= h.startDate &&
    (h.startTime == null || (typeof h.startTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(h.startTime)))
}

export function validateAnniversary(a: Anniversary) {
  return nonblank(a.name) && typeof a.repeatYearly === 'boolean' && typeof a.date === 'string' &&
    validDate(a.date.length === 5 ? '2000-' + a.date : a.date)
}

export function validateAdjustDay(a: AdjustDay) {
  const day = a.sourceWeekday
  return validDate(a.date) && (a.type === 'rest' || a.type === 'makeup') && typeof a.name === 'string' &&
    (day == null || (Number.isInteger(day) && day >= 1 && day <= 7))
}

// UTC arithmetic on civil fields preserves the supplied wall clock across host time zones.
function shift(date: string, time: string, hours: number) {
  const value = new Date(Date.parse(date + 'T' + time + ':00Z') + hours * 3600000).toISOString()
  return { date: value.slice(0, 10), time: value.slice(11, 16) }
}

// Pass the selected semester first, or specify its id explicitly.
export function computeDefaultHolidayRange(semesters: readonly Semester[], exams: readonly Exam[],
  semesterId = semesters[0]?.id) {
  const term = semesters.find(s => s.id === semesterId)
  if (!term) return null
  const next = semesters.filter(s => s.firstMonday > term.firstMonday)
    .sort((a, b) => a.firstMonday.localeCompare(b.firstMonday))[0]
  const termEnd = shift(term.firstMonday, '00:00', term.weeks * 7 * 24)
  const last = exams.filter(e => e.date >= term.firstMonday && e.date < (next?.firstMonday ?? termEnd.date))
    .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime))[0]
  const start = last ? shift(last.date, last.startTime, 2) : termEnd
  const endDate = next?.firstMonday ?? shift(start.date, start.time, 60 * 24).date
  if (endDate < start.date) return null
  return {
    semesterId: term.id, name: Number(endDate.slice(5, 7)) <= 6 ? '寒假' : '暑假',
    startDate: start.date, startTime: start.time, endDate,
    estimated: true, // Exam durations and fallback dates are inferred.
  }
}

export function applyAdjustDays<T extends { dayOfWeek: number }>(dateIso: string,
  weekdayCourses: readonly T[], adjustDays: readonly AdjustDay[]) {
  const adjustment = [...adjustDays].reverse().find(a => a.date === dateIso)
  const type = adjustment?.type ?? 'normal'
  const weekday = new Date(dateIso + 'T00:00:00Z').getUTCDay() || 7
  const effectiveDay = type === 'makeup' ? adjustment?.sourceWeekday ?? weekday : weekday
  return { type, courses: type === 'rest' ? [] : weekdayCourses.filter(c => c.dayOfWeek === effectiveDay) }
}
