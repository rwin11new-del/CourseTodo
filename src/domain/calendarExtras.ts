import { getExamTypes } from '../data/exams.ts'
import type { AdjustDay, Anniversary, Exam, HolidayOverride, Semester } from './types'
import { validDate } from './todos.ts'

function nonblank(value: string) {
  return typeof value === 'string' && value.trim().length > 0
}

export function validateHolidayOverride(h: HolidayOverride) {
  return nonblank(h.semesterId) && (h.name == null || nonblank(h.name)) &&
    (h.startDate == null || validDate(h.startDate)) && (h.endDate == null || validDate(h.endDate)) &&
    (h.startDate == null || h.endDate == null || h.endDate >= h.startDate) &&
    (h.resolution == null || h.resolution === 'exam-end' || h.resolution === 'next-semester') &&
    (h.resolutionSignature == null || typeof h.resolutionSignature === 'string') &&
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
  const last = exams.filter(e => getExamTypes(e).some(type => type.includes('期末')) &&
    e.date >= term.firstMonday && e.date < (next?.firstMonday ?? termEnd.date))
    .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime))[0]
  const examAnchor = last ? shift(last.date, last.startTime, 2) : null
  const endDate = next?.firstMonday ?? null
  const winter = endDate ? Number(endDate.slice(5, 7)) <= 6 : Number(term.firstMonday.slice(5, 7)) > 6
  return {
    semesterId: term.id, name: winter ? '寒假' : '暑假',
    available: !!examAnchor, estimated: false,
    startDate: examAnchor?.date ?? null, startTime: examAnchor?.time ?? null, endDate,
    anchors: { examAnchor, nextSemesterStart: endDate },
  }
}

export function resolveVacationForSemester(semesters: readonly Semester[], exams: readonly Exam[],
  prediction?: HolidayOverride | null, semesterId = prediction?.semesterId ?? semesters[0]?.id) {
  const base = computeDefaultHolidayRange(semesters, exams, semesterId)
  if (!base) return null
  const p = prediction?.semesterId === semesterId ? prediction : null
  const start = p?.startDate ?? null
  const end = p?.endDate ?? null
  const signature = [start, end, base.startDate, base.endDate].join('|')
  const conflict = (start !== null && base.startDate !== null && start !== base.startDate) ||
    (end !== null && base.endDate !== null && end !== base.endDate)
  // A fresh choice can be unsigned. Persist it with the returned date-only signature.
  const choice = conflict && (p?.resolutionSignature == null || p.resolutionSignature === signature)
    ? p?.resolution : null
  const useExam = choice === 'exam-end' && base.startDate !== null
  const startDate = useExam ? base.startDate : start ?? base.startDate
  const endDate = choice === 'next-semester' ? base.endDate ?? end : end ?? base.endDate
  return {
    ...base, name: p?.name ?? base.name, startDate, endDate, signature,
    startTime: startDate === base.startDate ? base.startTime : p?.startTime ?? '00:00',
    available: startDate !== null && (endDate === null || startDate <= endDate),
    needsResolution: conflict && !choice,
    estimated: !choice && ((start !== null && start !== base.startDate) || (end !== null && end !== base.endDate)),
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

export function expandAdjustDayRange({ startDate, endDate, weekdays, kind, name = '', followWeekday = null }: {
  startDate: string
  endDate: string
  weekdays?: readonly number[]
  kind: AdjustDay['type']
  name?: string
  followWeekday?: number | null
}): AdjustDay[] {
  if (!validDate(startDate) || !validDate(endDate) || endDate < startDate ||
    weekdays?.some(d => !Number.isInteger(d) || d < 1 || d > 7))
    throw new Error('调休日期范围或星期无效')
  const base = { type: kind, name, sourceWeekday: kind === 'makeup' ? followWeekday : null }
  if (!validateAdjustDay({ ...base, id: startDate, date: startDate })) throw new Error('调休信息无效')
  const result: AdjustDay[] = []
  const end = Date.parse(endDate)
  for (let t = Date.parse(startDate); t <= end; t += 86400000) {
    const day = new Date(t)
    if (weekdays?.length && !weekdays.includes(day.getUTCDay() || 7)) continue
    const date = day.toISOString().slice(0, 10)
    result.push({ ...base, id: 'adjust:' + date, date })
  }
  return result
}
