import type { Exam } from './types'

export type ExamInput = Omit<Exam, 'id'>

const optionalTextFields = [
  'seatNumber', 'academicYear', 'term', 'courseCode', 'examName', 'campus',
  'note', 'classInfo', 'college', 'examMode', 'retakeFlag',
] as const

function isValidLocalTime(time: unknown): boolean {
  return typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

export function validateExamInput(input: ExamInput): boolean {
  const { name, date, startTime, location, type = '期末考试' } = input
  if (typeof type !== 'string' || !type.trim()) return false
  if (input.tags !== undefined && (!Array.isArray(input.tags) ||
    !input.tags.every(tag => typeof tag === 'string' && tag.trim()))) return false
  if (typeof name !== 'string' || !name.trim() || typeof location !== 'string') return false
  if (!isValidLocalTime(startTime) || !isValidLocalDate(date)) return false
  if (input.endTime !== undefined && !isValidLocalTime(input.endTime)) return false
  if (input.deadlineTime !== undefined && !isValidLocalTime(input.deadlineTime)) return false
  if (input.deadlineDate !== undefined && !isValidLocalDate(input.deadlineDate)) return false
  return optionalTextFields.every(key => input[key] === undefined || typeof input[key] === 'string')
}

function isValidLocalDate(date: unknown): boolean {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  // Round-trip in UTC to reject overflow days without local timezone shifts.
  const day = new Date(date + 'T00:00:00Z')
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === date
}

export function sortExamsByTime(exams: readonly Exam[]): Exam[] {
  return [...exams].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
}

export function createExam(exams: readonly Exam[], exam: ExamInput & { id: string }): Exam[] {
  if (!validateExamInput(exam)) throw new Error('考试信息无效')
  if (exams.some(item => item.id === exam.id)) throw new Error('考试 ID 重复')
  return [...exams, { ...exam, type: exam.type ?? '期末考试' }]
}

export function updateExam(exams: readonly Exam[], id: string, changes: Partial<ExamInput>): Exam[] {
  return exams.map(exam => {
    if (exam.id !== id) return exam
    const updated = { ...exam, ...changes, id }
    if (!validateExamInput(updated)) throw new Error('考试信息无效')
    return { ...updated, type: updated.type ?? '期末考试' }
  })
}

export function deleteExam(exams: readonly Exam[], id: string): Exam[] {
  return exams.filter(exam => exam.id !== id)
}
