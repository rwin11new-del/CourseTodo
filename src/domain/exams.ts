import type { Exam } from './types'

export type ExamInput = Omit<Exam, 'id'>

export function validateExamInput(input: ExamInput): boolean {
  const { name, date, startTime, location } = input
  if (typeof name !== 'string' || !name.trim() || typeof location !== 'string') return false
  if (typeof startTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return false
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  // Round-trip in UTC to reject overflow days without local timezone shifts.
  const day = new Date(date + 'T00:00:00Z')
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === date
}

export function sortExamsByTime(exams: readonly Exam[]): Exam[] {
  return [...exams].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
}

export function createExam(exams: readonly Exam[], exam: Exam): Exam[] {
  if (!validateExamInput(exam)) throw new Error('考试信息无效')
  if (exams.some(item => item.id === exam.id)) throw new Error('考试 ID 重复')
  return [...exams, { ...exam }]
}

export function updateExam(exams: readonly Exam[], id: string, changes: Partial<ExamInput>): Exam[] {
  return exams.map(exam => {
    if (exam.id !== id) return exam
    const updated = { ...exam, ...changes, id }
    if (!validateExamInput(updated)) throw new Error('考试信息无效')
    return updated
  })
}

export function deleteExam(exams: readonly Exam[], id: string): Exam[] {
  return exams.filter(exam => exam.id !== id)
}
