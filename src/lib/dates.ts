import type { DateRange, PeriodKey } from '../types'

const pad = (value: number) => String(value).padStart(2, '0')

/** Локальная дата без преобразований через UTC. */
export function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayString(): string {
  return toDateString(new Date())
}

export function currentMonthKey(): string {
  return todayString().slice(0, 7)
}

export function monthKeyOf(date: string): string {
  return date.slice(0, 7)
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 1 + delta, 1)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

export function daysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number)
  return new Date(year, month, 0).getDate()
}

export function monthBounds(monthKey: string): DateRange {
  return {
    from: `${monthKey}-01`,
    to: `${monthKey}-${pad(daysInMonth(monthKey))}`,
  }
}

export function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  const names = [
    'янв', 'фев', 'мар', 'апр', 'мая', 'июн',
    'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
  ]
  return `${names[month - 1]} ${String(year).slice(2)}`
}

const MONTHS_NOMINATIVE = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

/** Месяц в именительном падеже: «Ноябрь 2026 г.». */
export function formatMonthRu(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  return `${MONTHS_NOMINATIVE[month - 1]} ${year} г.`
}

export function formatDateRu(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}

export function formatDateShort(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}

export function isValidDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

function dateToNumber(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return year * 10000 + month * 100 + day
}

export function compareDates(a: string, b: string): number {
  return dateToNumber(a) - dateToNumber(b)
}

export function isWithin(date: string, range: DateRange): boolean {
  return compareDates(date, range.from) >= 0 && compareDates(date, range.to) <= 0
}

export function rangeDayCount(range: DateRange): number {
  const [fy, fm, fd] = range.from.split('-').map(Number)
  const [ty, tm, td] = range.to.split('-').map(Number)
  if ([fy, fm, fd, ty, tm, td].some((part) => !Number.isFinite(part))) return 0
  const from = new Date(fy, fm - 1, fd)
  const to = new Date(ty, tm - 1, td)
  if (to < from) return 0
  const diff = Math.round((to.getTime() - from.getTime()) / 86400000) + 1
  return Math.max(0, diff)
}

export function getPeriodRange(
  period: PeriodKey,
  customFrom: string,
  customTo: string,
  dates: readonly string[] = [],
  today: string = todayString(),
): DateRange {
  const month = monthKeyOf(today)
  switch (period) {
    case 'current-month':
      return monthBounds(month)
    case 'previous-month':
      return monthBounds(shiftMonth(month, -1))
    case 'last-3-months':
      return {
        from: monthBounds(shiftMonth(month, -2)).from,
        to: monthBounds(month).to,
      }
    case 'custom':
      return {
        from: isValidDateString(customFrom) ? customFrom : today,
        to: isValidDateString(customTo) ? customTo : today,
      }
    case 'all-time': {
      if (dates.length === 0) return { from: today, to: today }
      const sorted = [...dates].sort(compareDates)
      return { from: sorted[0], to: today < sorted[sorted.length - 1] ? sorted[sorted.length - 1] : today }
    }
  }
}

export function periodLabel(period: PeriodKey, range: DateRange): string {
  switch (period) {
    case 'current-month':
      return 'текущий месяц'
    case 'previous-month':
      return 'предыдущий месяц'
    case 'last-3-months':
      return 'последние 3 месяца'
    case 'all-time':
      return 'всё время'
    case 'custom':
      return `${formatDateShort(range.from)} — ${formatDateShort(range.to)}`
  }
}

/** Количество дней в периоде, ограниченное сегодняшним днём — без деления на ноль. */
export function elapsedDaysInRange(range: DateRange, today: string = todayString()): number {
  const effectiveTo = compareDates(range.to, today) > 0 ? today : range.to
  return rangeDayCount({ from: range.from, to: effectiveTo })
}
