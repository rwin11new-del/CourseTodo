import assert from 'node:assert/strict'
import test from 'node:test'
import * as XLSX from 'xlsx'
import { parseAndMergeExcelExams } from '../src/data/excelExams.ts'
import { getExamTypes, hasExamStage, getExamDedupKey, loadStoredExams, saveStoredExams } from '../src/data/exams.ts'
import { computeDefaultHolidayRange } from '../src/domain/calendarExtras.ts'

const exam = { id: '1', name: '数学', date: '2027-01-05', startTime: '10:00', location: '' }

test('旧数据、附加类型和假期起点', t => {
  let data
  globalThis.window = { localStorage: { setItem: (_, value) => { data = value }, getItem: () => data } }
  t.after(() => { delete globalThis.window })
  const tagged = { ...exam, id: '2', type: '集中考试', tags: ['集中考试', ' 期末考试 ', '期末考试', '', null] }
  assert.ok(saveStoredExams([exam, tagged]).ok)
  const [legacy, saved] = loadStoredExams().exams
  assert.deepEqual(getExamTypes(legacy), ['期末考试'])
  assert.deepEqual(getExamTypes(saved), ['集中考试', '期末考试'])
  assert.equal(hasExamStage({ ...saved, tags: [] }), false)
  for (const tag of ['期中', '半期考试', '期末考试']) assert.ok(hasExamStage({ ...saved, tags: [tag] }))
  assert.notEqual(getExamDedupKey(exam), getExamDedupKey({ ...exam, name: '物理' }))
  const terms = [{ id: 'f', firstMonday: '2026-09-07', weeks: 18 }]
  assert.equal(computeDefaultHolidayRange(terms, [saved]).startDate, exam.date)
})

test('同课程不同类型或时间保留，批内重复和补标签重导跳过', () => {
  const row = ['2026-2027', '1', 'M1', '数学', '(2027-01-05)10:00-12:00', '2026-2027-1集中考试']
  const sheet = XLSX.utils.aoa_to_sheet([
    ['学年', '学期', '课程代码', '课程名称', '考试时间', '考试名称'],
    row, row, [...row.slice(0, 5), '分散考试'], [...row.slice(0, 4), '(2027-01-05)10:00-11:00', row[5]]
  ])
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, '考试')
  const buffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' })
  const merge = existing => parseAndMergeExcelExams(buffer, '考试.xlsx', existing, [])
  const first = merge([])
  assert.equal(first.skipped, 1)
  assert.deepEqual(first.added.map(e => e.type), ['集中考试', '分散考试', '集中考试'])
  const again = merge(first.added.map(e => ({ ...e, tags: ['期末考试'] })))
  assert.equal(again.skipped, 4)
  assert.deepEqual(again.newCustomTypes, [])
})
