import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import test from 'node:test'
import { parseTimetablePdf, parseWeeks, expandSessions } from '../src/domain/pdfParser.ts'

const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i)
test('周次范围、单双周、去重及部分非法输入', () => {
  for (const [text, expected] of [
    ['3-16周', range(3, 16)], ['第1周', [1]], ['1-8周,10-17周', [...range(1, 8), ...range(10, 17)]],
    ['11-13周,16周', [11, 12, 13, 16]], ['2-4周(双),8-16周(双)', [2, 4, 8, 10, 12, 14, 16]],
    ['3-15周(单)', [3, 5, 7, 9, 11, 13, 15]], [' 第 4 周，1-5周（双），2周', [2, 4]],
    ['1-2周;4周', [1, 2, 4]], ['1-2周；4周', [1, 2, 4]],
    ['', []], ['非法', []], ['0周,8-2周,第3周', [3]],
  ]) assert.deepEqual(parseWeeks(text), expected)
})

test('按日期和节次排序，跨月跨年并跳过无效排课', () => {
  const course = { dayOfWeek: 1, startPeriod: 3, endPeriod: 4, weeks: [0, 1, 2, 6, 6], isUnscheduled: false }
  const courses = [course, { ...course, isUnscheduled: true }, { ...course, dayOfWeek: 8 },
    { ...course, startPeriod: 5 }, { ...course, startPeriod: 1, weeks: [1] },
    { ...course, dayOfWeek: 7, weeks: [1] }]
  const sessions = expandSessions(courses, '2026-12-28')
  assert.deepEqual(sessions.map(s => [s.courseIndex, s.week, s.date]), [
    [4, 1, '2026-12-28'], [0, 1, '2026-12-28'], [5, 1, '2027-01-03'],
    [0, 2, '2027-01-04'], [0, 6, '2027-02-01'],
  ])
  assert.deepEqual(expandSessions(courses, '2026-12-28', 2), sessions.slice(0, 4))
  assert.deepEqual(expandSessions(courses, '2026-02-30'), [])
  assert.deepEqual(expandSessions(courses, '2026-13-01'), [])
  assert.deepEqual(expandSessions(courses, '2026-12-29'), []) // 周二
  assert.deepEqual(expandSessions(courses, '2026-12-27'), []) // 周日
})

const samples = [
  ['2025-2026-2', 22, 2, 226, [
    ['高等数学A(下)', 1, 3, 4, '2-17周', '张莹莹', '南教3-308'],
    ['中国近现代史纲要', 3, 1, 2, '11-13周,16周', '张玉辉', '北教4-301'],
    ['军事理论', 7, 7, 8, '2-17周', '潘文来', '南教3-104'],
  ]],
  ['2026-2027-1', 18, 2, 122, [
    ['物理实验(2)', 1, 5, 8, '1-5周,7-8周', '王莹,崔娇', '北实-物实4', 'lab'],
    ['金工实习(Ⅱ)', 1, 5, 8, '9-16周', '蔡猛', '南院金工楼-306', 'practice'],
    ['概率论与数理统计(I)', 2, 7, 8, '2-4周(双),8-16周(双)', '钱琨', '南教3-102'],
  ]],
  ['2026-2027-2', 25, 3, 178, [
    ['航空概论', 1, 1, 8, '第1周', '聂尔冰', '北教22-123'],
    ['毛泽东思想和中国特色社会主义理论体系概论(B)', 4, 7, 8, '11-15周', '娄梦玲', '北教4-405'],
    ['电工学实验(Ⅲ)', 4, 9, 12, '9-16周', '胡艺馨,韩征', '北实-602', 'lab'],
  ]],
]

const dir = new URL('../fixtures-private/', import.meta.url)
const files = existsSync(dir) ? readdirSync(dir) : []
for (const [semester, fixed, loose, total, examples] of samples) {
  const file = files.find(f => f.includes(semester) && f.endsWith('.pdf'))
  test(semester, { skip: file ? false : 'fixtures-private/ 缺少该学期私有 PDF' }, async () => {
    const bytes = readFileSync(new URL(file, dir))
    const { semesterName, courses, warnings } = await parseTimetablePdf(bytes, { filename: file })
    assert.equal(semesterName, semester)
    assert.deepEqual(warnings, [])
    assert.equal(courses.length, fixed + loose)
    assert.equal(courses.filter(c => c.isUnscheduled).length, loose)
    assert.equal(expandSessions(courses, '2026-01-05').length, total)
    for (const c of courses) {
      assert.ok(c.name && c.teacher && c.weeks.length && c.hours > 0)
      assert.deepEqual(c.weeks, [...new Set(c.weeks)].sort((a, b) => a - b))
      if (c.isUnscheduled) {
        assert.deepEqual([c.dayOfWeek, c.startPeriod, c.endPeriod], [0, 0, 0])
        assert.ok(['practice', 'online'].includes(c.type))
      } else {
        assert.ok(c.dayOfWeek >= 1 && c.dayOfWeek <= 7)
        assert.ok(c.startPeriod >= 1 && c.startPeriod <= c.endPeriod && c.endPeriod <= 12)
        assert.ok(['theory', 'lab', 'computer', 'practice', 'other'].includes(c.type))
        assert.ok(c.campus && c.location && c.teachingClass && c.credits > 0)
      }
    }
    for (const [name, day, start, end, weeks, teacher, room, type = 'theory'] of examples) {
      assert.ok(courses.some(c => c.name === name && c.dayOfWeek === day && c.startPeriod === start
        && c.endPeriod === end && c.weeksText === weeks && c.teacher === teacher
        && c.location === room && c.type === type), name)
    }
    assert.ok(courses.some(c => c.type === 'online' && /智慧树|超星/.test(c.note)))
    if (semester === '2026-2027-2') {
      assert.ok(courses.some(c => c.isUnscheduled && c.type === 'practice' && c.hours === 2))
      assert.equal((await parseTimetablePdf(Uint8Array.from(bytes).buffer)).semesterName, '未命名学期')
    }
  })
}
