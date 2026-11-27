import { getCategory } from '../data/categories'
import type {
  CategoryTotal,
  DateRange,
  MonthPoint,
  PeriodStats,
  Transaction,
} from '../types'
import { compareDates, elapsedDaysInRange, isWithin, monthKeyOf, monthLabel, shiftMonth, todayString } from './dates'
import { safeNumber } from './money'

export function sumAmounts(transactions: readonly Transaction[], type?: Transaction['type']): number {
  return transactions.reduce((sum, item) => {
    if (type && item.type !== type) return sum
    return sum + safeNumber(item.amount)
  }, 0)
}

/** Баланс по всем операциям до сегодняшнего дня включительно. */
export function calculateBalance(transactions: readonly Transaction[], today: string = todayString()): number {
  let balance = 0
  for (const item of transactions) {
    if (compareDates(item.date, today) > 0) continue
    balance += item.type === 'income' ? safeNumber(item.amount) : -safeNumber(item.amount)
  }
  return balance
}

export function calculatePeriodStats(transactions: readonly Transaction[], range: DateRange, today?: string): PeriodStats {
  const inRange = transactions.filter((item) => isWithin(item.date, range))
  const income = sumAmounts(inRange, 'income')
  const expense = sumAmounts(inRange, 'expense')
  return {
    income,
    expense,
    net: income - expense,
    days: elapsedDaysInRange(range, today),
  }
}

export function calculateAverageDailyExpense(stats: PeriodStats): number {
  if (stats.days <= 0 || stats.expense <= 0) return 0
  return Math.round(stats.expense / stats.days)
}

export function calculateCategoryTotals(transactions: readonly Transaction[], range?: DateRange): CategoryTotal[] {
  const totals = new Map<string, number>()
  for (const item of transactions) {
    if (item.type !== 'expense') continue
    if (range && !isWithin(item.date, range)) continue
    totals.set(item.category, (totals.get(item.category) ?? 0) + safeNumber(item.amount))
  }
  const expense = [...totals.values()].reduce((sum, value) => sum + value, 0)
  return [...totals.entries()]
    .map(([category, amount]) => ({
      category,
      amount,
      share: expense > 0 ? (amount / expense) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount || getCategory(a.category).label.localeCompare(getCategory(b.category).label, 'ru'))
}

export function calculateMonthlySeries(transactions: readonly Transaction[], months = 6, today: string = todayString()): MonthPoint[] {
  const current = monthKeyOf(today)
  const keys = Array.from({ length: months }, (_, index) => shiftMonth(current, index - months + 1))
  return keys.map((key) => {
    const monthTransactions = transactions.filter((item) => monthKeyOf(item.date) === key)
    return {
      key,
      label: monthLabel(key),
      income: sumAmounts(monthTransactions, 'income'),
      expense: sumAmounts(monthTransactions, 'expense'),
    }
  })
}

export interface BudgetStatus {
  limit: number
  spent: number
  remaining: number
  usedPercent: number
  warning: boolean
  exceeded: boolean
}

export function calculateBudgetStatus(limit: number, spent: number): BudgetStatus {
  const safeLimit = Math.max(0, safeNumber(limit))
  const safeSpent = Math.max(0, safeNumber(spent))
  const usedPercent = safeLimit > 0 ? (safeSpent / safeLimit) * 100 : 0
  return {
    limit: safeLimit,
    spent: safeSpent,
    remaining: safeLimit - safeSpent,
    usedPercent,
    warning: safeLimit > 0 && usedPercent >= 80 && usedPercent <= 100,
    exceeded: safeLimit > 0 && safeSpent > safeLimit,
  }
}
