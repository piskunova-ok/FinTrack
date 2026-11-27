const rubFormatter = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const numberFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Копейки → строка вида «1 234,56 ₽». */
export function formatMoney(kopecks: number): string {
  return rubFormatter.format((safeNumber(kopecks) / 100))
}

/** Копейки → число с разделителями без знака валюты. */
export function formatNumber(kopecks: number): string {
  return numberFormatter.format(safeNumber(kopecks) / 100)
}

export function safeNumber(value: number): number {
  return Number.isFinite(value) ? value : 0
}

export function formatPercent(value: number): string {
  const safe = safeNumber(value)
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(safe)} %`
}

/** Строка из формы → целые копейки. Возвращает null для некорректного ввода. */
export function parseMoneyToKopecks(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(normalized)) return null
  const [rubles, kopecks = ''] = normalized.split('.')
  const total = Number(rubles) * 100 + Number(kopecks.padEnd(2, '0'))
  return Number.isSafeInteger(total) && total > 0 ? total : null
}

/** Для бюджета допускается ноль — это означает «лимит не установлен». */
export function parseBudgetToKopecks(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(normalized)) return null
  const [rubles, kopecks = ''] = normalized.split('.')
  const total = Number(rubles) * 100 + Number(kopecks.padEnd(2, '0'))
  return Number.isSafeInteger(total) && total >= 0 ? total : null
}

export function kopecksToInput(kopecks: number): string {
  const safe = Math.max(0, Math.trunc(safeNumber(kopecks)))
  return `${Math.floor(safe / 100)},${String(safe % 100).padStart(2, '0')}`
}

export function formatMoneyCompact(kopecks: number): string {
  const rubles = safeNumber(kopecks) / 100
  if (Math.abs(rubles) >= 1000) {
    return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(rubles / 1000)} тыс. ₽`
  }
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(rubles)} ₽`
}
