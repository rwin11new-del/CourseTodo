import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { validateHolidayOverride, validateAnniversary, validateAdjustDay,
  computeDefaultHolidayRange, resolveVacationForSemester, applyAdjustDays, expandAdjustDayRange } from '../src/domain/calendarExtras.ts'

test('迁移、读写、约束与学期级联删除', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (const name of ['001_initial', '002_exams', '003_calendar_extras', '004_exam_types'])
    db.exec(readFileSync(new URL('../src-tauri/migrations/' + name + '.sql', import.meta.url), 'utf8'))
  db.exec(`
    INSERT INTO semesters VALUES ('s','秋季','2026-09-07',18);
    INSERT INTO holiday_overrides VALUES ('s','寒假','2027-01-20','2027-03-01',NULL);
    INSERT INTO anniversaries (id,name,date) VALUES ('a','生日','02-29');
    INSERT INTO adjust_days (id,date,type) VALUES ('d','2027-01-10','rest');
  `)
  db.exec(readFileSync(new URL('../src-tauri/migrations/005_holiday_predictions.sql', import.meta.url), 'utf8'))
  assert.equal(db.prepare('SELECT predictedStartDate FROM holiday_predictions').get().predictedStartDate, '2027-01-20')
  for (const change of ["resolution='invalid'", "predictedStartDate='2027-02-29'",
    "predictedEndDate='2027-01-01'", "predictedEndDate='2027-02-30'", "startTime='24:00'"])
    assert.throws(() => db.exec('UPDATE holiday_predictions SET ' + change), /constraint/i)
  db.exec("UPDATE holiday_predictions SET predictedStartDate=NULL, predictedEndDate=NULL, resolution='exam-end'")
  db.exec("DELETE FROM holiday_predictions")
  db.exec("INSERT INTO holiday_predictions(semesterId,resolution) VALUES ('s','next-semester')")
  for (const [table, changes] of [
    ['holiday_overrides', ["endDate='2027-01-01'", "startDate='2026-02-29'", "startTime='24:00'", "semesterId='x'"]],
    ['anniversaries', ["date='02-30'", "date='2027-02-29'", "name=' '", 'repeatYearly=2']],
    ['adjust_days', ["type='other'", "date='2027-13-01'", 'sourceWeekday=8']],
  ]) {
    for (const change of changes)
      assert.throws(() => db.exec('UPDATE ' + table + ' SET ' + change), /constraint/i)
    db.exec("UPDATE " + table + " SET name='新名称'")
    assert.equal(db.prepare('SELECT name FROM ' + table).get().name, '新名称')
    db.exec('DELETE FROM ' + (table === 'holiday_overrides' ? 'semesters' : table))
    assert.equal(db.prepare('SELECT * FROM ' + table).get(), undefined)
  }
  assert.equal(db.prepare('SELECT * FROM holiday_predictions').get(), undefined)
  db.close()
})

const date = '2027-01-10'
const day = { id: 'd', date, type: 'makeup', name: '', sourceWeekday: 1 }
test('日历校验', () => {
  const holiday = { semesterId: 's', name: '寒假', startDate: date, endDate: date }
  assert.ok(validateHolidayOverride(holiday))
  assert.ok(validateHolidayOverride({ semesterId: 's', name: null, startDate: null, endDate: null }))
  assert.equal(validateHolidayOverride({ ...holiday, resolution: 'bad' }), false)
  for (const patch of [{ semesterId: ' ' }, { name: '' }, { startTime: '23:60' }, { endDate: '2027-01-09' }])
    assert.equal(validateHolidayOverride({ ...holiday, ...patch }), false)
  const anniversary = { id: 'a', name: '生日', date: '02-29', repeatYearly: true }
  assert.ok(validateAnniversary(anniversary))
  assert.ok(validateAnniversary({ ...anniversary, date: '2024-02-29' }))
  for (const patch of [{ date: '02-30' }, { name: '' }, { repeatYearly: 1 }])
    assert.equal(validateAnniversary({ ...anniversary, ...patch }), false)
  assert.ok(validateAdjustDay(day))
  assert.ok(validateAdjustDay({ ...day, sourceWeekday: null }))
  for (const patch of [{ sourceWeekday: 0 }, { sourceWeekday: 2.5 }, { type: 'x' }, { date: '01-10' }])
    assert.equal(validateAdjustDay({ ...day, ...patch }), false)
})

test('跨年寒假、最后一场跨午夜、暑假和缺省范围', () => {
  const fall = { id: 'f', firstMonday: '2026-09-07', weeks: 18 }
  const spring = { id: 's', firstMonday: '2027-03-01', weeks: 18 }
  const next = { id: 'n', firstMonday: '2027-09-06', weeks: 18 }
  const terms = [fall, next, spring]
  const exams = [{ date, startTime: '23:15' }, { date, startTime: '11:00' },
    { date: '2027-06-30', startTime: '14:00' }]
  assert.deepEqual(computeDefaultHolidayRange(terms, exams), {
    semesterId: 'f', name: '寒假', startDate: '2027-01-11', startTime: '01:15',
    endDate: spring.firstMonday, estimated: false, available: true,
    anchors: { examAnchor: { date: '2027-01-11', time: '01:15' }, nextSemesterStart: spring.firstMonday },
  })
  const summer = computeDefaultHolidayRange(terms, exams, 's')
  assert.equal(summer.name, '暑假')
  assert.equal(summer.startTime, '16:00')
  assert.equal(summer.endDate, next.firstMonday)
  assert.equal(computeDefaultHolidayRange(terms, []).available, false)
  assert.equal(computeDefaultHolidayRange([fall], exams).startDate, '2027-01-11')
  assert.equal(computeDefaultHolidayRange([fall], exams).endDate, null)
  assert.equal(computeDefaultHolidayRange([], []), null)
})

test('普通周日、调休、按星期补课和仅标记补课', () => {
  const courses = [{ dayOfWeek: 1 }, { dayOfWeek: 7 }]
  const apply = changes => applyAdjustDays(date, courses, changes)
  assert.deepEqual(apply([]), { type: 'normal', courses: [courses[1]] })
  assert.deepEqual(apply([{ ...day, type: 'rest' }]), { type: 'rest', courses: [] })
  assert.deepEqual(apply([day]), { type: 'makeup', courses: [courses[0]] })
  assert.deepEqual(apply([{ ...day, sourceWeekday: null }]), { type: 'makeup', courses: [courses[1]] })
})

test('较晚的半期及自定义考试不影响假期，旧数据默认期末', () => {
  const terms = [{ id: 'f', firstMonday: '2026-09-07', weeks: 18 }]
  const others = ['半期考试', '月考', '单元检测', '竞赛'].map(type => ({ date, startTime: '18:00', type }))
  const final = { date: '2027-01-05', startTime: '10:00' }
  for (const exam of [final, { ...final, type: '期末考试' }]) {
    const range = computeDefaultHolidayRange(terms, [exam, ...others])
    assert.equal(range.startDate, final.date)
    assert.equal(range.startTime, '12:00')
  }
  assert.deepEqual(computeDefaultHolidayRange(terms, others), computeDefaultHolidayRange(terms, []))
})

test('多天补课按星期筛选并包含首尾', () => {
  const input = { startDate: date, endDate: '2027-01-17', weekdays: [7], kind: 'makeup', followWeekday: 2 }
  const days = expandAdjustDayRange(input)
  assert.deepEqual(days.map(d => d.date), [date, input.endDate])
  assert.equal(new Set(days.map(d => d.id)).size, 2)
  const courses = [{ dayOfWeek: 2 }]
  for (const d of days) assert.deepEqual(applyAdjustDays(d.date, courses, days).courses, courses)
  assert.throws(() => expandAdjustDayRange({ ...input, followWeekday: 8 }))
})

test('预计日期、同日自动确认、两种冲突选择及签名失效', () => {
  const fall = { id: 'f', firstMonday: '2026-09-07', weeks: 18 }
  const terms = [fall, { id: 's', firstMonday: '2027-03-01', weeks: 18 }]
  const exams = [{ date, startTime: '08:30', type: '期末考试' }]
  const p = { semesterId: 'f', startDate: '2027-01-15', endDate: '2027-02-28', startTime: '09:00' }
  assert.equal(resolveVacationForSemester(terms, []).available, false)
  const manual = resolveVacationForSemester([fall], [], p)
  assert.equal(manual.available, true)
  assert.equal(manual.estimated, true)
  assert.equal(manual.needsResolution, false)
  const resolve = patch => resolveVacationForSemester(terms, exams, { ...p, ...patch })
  const same = resolve({ startDate: date, endDate: terms[1].firstMonday })
  assert.equal(same.estimated, false)
  assert.equal(same.needsResolution, false)
  const pending = resolve({})
  assert.equal(pending.needsResolution, true)
  assert.equal(pending.startDate, p.startDate)
  assert.equal(pending.signature, resolve({ startTime: '12:00' }).signature)
  const saved = { resolution: 'exam-end', resolutionSignature: pending.signature }
  const exam = resolve(saved)
  assert.equal(exam.startDate, date)
  assert.equal(exam.startTime, '10:30')
  assert.equal(exam.endDate, p.endDate)
  assert.equal(exam.estimated, false)
  assert.equal(exam.needsResolution, false)
  assert.equal(resolve({ ...saved, startDate: '2027-01-16' }).needsResolution, true)
  const next = resolve({ resolution: 'next-semester' })
  assert.equal(next.startDate, p.startDate)
  assert.equal(next.endDate, terms[1].firstMonday)
  assert.equal(next.estimated, false)
  assert.equal(next.needsResolution, false)
})
