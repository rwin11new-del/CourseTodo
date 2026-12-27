import type { ParsedCourse, ParsedTimetable } from './types'

function readWeeks(text: string, warn: () => void) {
  const weeks = new Set<number>()
  for (const part of text.normalize('NFKC').replace(/\s/g, '').split(/[,、;]/)) {
    const m = /^第?(\d{1,3})(?:[-–—~]第?(\d{1,3}))?周(?:\(([单双])周?\)|([单双])周?)?$/.exec(part)
    const first = Number(m?.[1])
    const last = Number(m?.[2] ?? first)
    const parity = m?.[3] ?? m?.[4]
    if (!first || first > last) {
      warn()
      continue
    }
    for (let w = first; w <= last; w++) {
      if (!parity || parity === (w % 2 ? '单' : '双')) weeks.add(w)
    }
  }
  return [...weeks].sort((a, b) => a - b)
}

export function parseWeeks(text: string): number[] {
  return readWeeks(text, () => console.warn('忽略无法识别的周次片段'))
}

// Vite bundles only the two packed maps used by the school's UniGB font.
class SchoolCMaps {
  async fetch({ name }: { name: string }) {
    let url: string
    if (name === 'UniGB-UCS2-H') url = (await import('pdfjs-dist/cmaps/UniGB-UCS2-H.bcmap?url')).default
    else if (name === 'Adobe-GB1-UCS2') url = (await import('pdfjs-dist/cmaps/Adobe-GB1-UCS2.bcmap?url')).default
    else throw new Error('不支持的 PDF 字符映射')
    const response = await fetch(url)
    if (!response.ok) throw new Error('无法读取中文字符映射')
    return { cMapData: new Uint8Array(await response.arrayBuffer()), isCompressed: true }
  }
}

const symbols: Record<string, ParsedCourse['type']> = {
  '★': 'theory', '☆': 'lab', '◆': 'computer', '■': 'practice',
}

function scheduled(text: string, dayOfWeek: number, result: ParsedTimetable) {
  const { courses, warnings } = result
  const fields = text.split(/\/学分:(\d+(?:\.\d+)?)/)
  for (let i = 0; i < fields.length; i += 2) {
    const entry = fields[i]
    if (!entry) continue
    const m = /^(.+?)([★☆◆■]?)\((\d+)(?:-(\d+))?节\)([^/]+)/.exec(entry)
    if (!m) {
      warnings.push('星期' + dayOfWeek + '有未识别的课程片段')
      continue
    }
    const [, name, symbol, start, end, weeksText] = m
    const startPeriod = Number(start)
    const endPeriod = Number(end ?? start)
    const weeks = readWeeks(weeksText, () => warnings.push(name + '周次格式异常'))
    if (startPeriod < 1 || endPeriod > 12 || endPeriod < startPeriod || !weeks.length) {
      warnings.push(name + '缺少有效节次或周次')
      continue
    }
    const field = (label: string) => entry.split('/' + label + ':')[1]?.split('/')[0] ?? ''
    courses.push({
      name, type: symbols[symbol] ?? 'other', dayOfWeek, startPeriod, endPeriod, weeksText, weeks,
      teacher: field('教师'), campus: field('校区'), location: field('场地'), teachingClass: field('教学班'),
      credits: Number(fields[i + 1] ?? 0),
      hours: weeks.length * (endPeriod - startPeriod + 1), isUnscheduled: false,
    })
  }
}

function footer(text: string, result: ParsedTimetable) {
  const type = text.startsWith('实践课程') ? 'practice' : 'online'
  for (const entry of text.slice(5).split(/[;；]/).filter(Boolean)) {
    const parts = /^(.+?)(?:\(共(\d+)周\))?\/([^/]+)(?:\/(.+))?$/.exec(entry)
    if (!parts) {
      result.warnings.push('未识别的无固定时段课程')
      continue
    }
    const [, title, count, weeksText, note] = parts
    // Without a separator the export joins the course and a Chinese teacher name.
    const [name, teacher] = /[★☆◆■]/.test(title) ? title.split(/[★☆◆■]/) : [title.slice(0, -3), title.slice(-3)]
    const weeks = readWeeks(weeksText, () => result.warnings.push(name + '周次格式异常'))
    result.courses.push({
      name, teacher, type, weeksText, weeks, hours: Number(count ?? weeks.length), credits: 0,
      note: note === '无' ? undefined : note, location: '', campus: '',
      dayOfWeek: 0, startPeriod: 0, endPeriod: 0, isUnscheduled: true,
    })
  }
}

export async function parseTimetablePdf(data: ArrayBuffer | Uint8Array,
  options: { filename?: string; workerSrc?: string } = {}): Promise<ParsedTimetable> {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
  if (options.workerSrc) pdf.GlobalWorkerOptions.workerSrc = options.workerSrc
  const result: ParsedTimetable = {
    semesterName: options.filename?.match(/\d{4}-\d{4}-[12]/)?.[0] ?? '未命名学期',
    courses: [], warnings: [],
  }
  const maps = typeof window === 'undefined'
    ? { cMapUrl: decodeURIComponent(new URL(import.meta.resolve('pdfjs-dist/cmaps/')).pathname)
        .replace(/^\/([A-Z]:)/i, '$1') }
    : { CMapReaderFactory: SchoolCMaps }
  const task = pdf.getDocument({ data: new Uint8Array(data).slice(), ...maps, useWorkerFetch: false, cMapPacked: true })
  const columns = new Map<number, number>()
  const days = Array<string>(8).fill('')
  const bottom: string[] = []
  try {
    const doc = await task.promise
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const viewport = page.getViewport({ scale: 1 })
      const items = (await page.getTextContent()).items.flatMap(item => {
        if (!('str' in item) || !item.str.trim()) return []
        const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5])
        return [{ x, y, center: x + item.width / 2, text: item.str.replace(/\s/g, '').replace(/：/g, ':') }]
      }).sort((a, b) => a.y - b.y || a.x - b.x)
      const headings = items.filter(t => /^星期[一二三四五六日天]$/.test(t.text))
      for (const t of headings) columns.set('一二三四五六日天'.indexOf(t.text[2]) % 7 + 1, t.center)
      if (columns.size !== 7) throw new Error('未找到星期列，请检查课表格式或中文字符映射')
      const headerY = headings[0]?.y ?? -Infinity
      const footerY = items.find(t => /^(实践|其他)课程:/.test(t.text))?.y ?? Infinity
      const centers = [...columns.values()]
      const half = (Math.max(...centers) - Math.min(...centers)) / 12
      // Continuation pages omit weekday headers and may split a cell mid-word.
      const rows = items.filter(t => t.x < Math.min(...centers) - half && /^(?:[1-9]|1[012])$/.test(t.text))
      const cells = new Map<number, string[]>()
      for (const t of items) {
        if (t.y <= headerY) continue
        if (t.y >= footerY) {
          if (/^(实践|其他)课程:/.test(t.text)) bottom.push(t.text)
          else if (bottom.length && !/^(★:|打印时间)/.test(t.text)) bottom[bottom.length - 1] += t.text
          continue
        }
        const day = [...columns].find(([, center]) => Math.abs(t.x - center) <= half)?.[0]
        if (!day) continue
        const row = rows.filter(r => r.y <= t.y + 2).length
        const cell = cells.get(row) ?? Array<string>(8).fill('')
        cell[day] += t.text
        cells.set(row, cell)
      }
      for (const cell of cells.values()) cell.forEach((text, day) => { days[day] += text })
    }
    days.forEach((text, day) => scheduled(text, day, result))
    bottom.forEach(text => footer(text, result))
    if (!result.courses.length) result.warnings.push('未识别到课程')
    return result
  } finally {
    await task.destroy()
  }
}

export function expandSessions(courses: ParsedCourse[], firstWeekMonday: string, totalWeeks?: number) {
  const base = Date.parse(firstWeekMonday + 'T00:00:00Z')
  const monday = new Date(base)
  if (monday.getUTCDay() !== 1 || monday.toISOString().slice(0, 10) !== firstWeekMonday) return []
  return courses.flatMap(({ dayOfWeek, startPeriod, endPeriod, weeks, isUnscheduled }, courseIndex) => {
    if (isUnscheduled || ![dayOfWeek, startPeriod, endPeriod].every(Number.isInteger)
      || dayOfWeek < 1 || dayOfWeek > 7 || startPeriod < 1 || endPeriod > 12 || startPeriod > endPeriod) return []
    return [...new Set(weeks)].flatMap(week => {
      if (!Number.isInteger(week) || week < 1 || week > (totalWeeks ?? Infinity)) return []
      const time = base + ((week - 1) * 7 + dayOfWeek - 1) * 86400000
      if (time > 8640000000000000) return []
      return [{ courseIndex, week, date: new Date(time).toISOString().slice(0, 10), dayOfWeek, startPeriod, endPeriod }]
    })
  }).sort((a, b) => a.date.localeCompare(b.date) || a.startPeriod - b.startPeriod)
}
