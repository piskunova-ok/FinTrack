export type TransactionType = 'income' | 'expense'

export interface Transaction {
  id: string
  type: TransactionType
  /** Целые копейки, всегда положительное число. */
  amount: number
  category: string
  /** Локальная календарная дата в формате ГГГГ-ММ-ДД. */
  date: string
  comment: string
  /** true — демонстрационная запись, удаляется при очистке демо-данных. */
  demo?: boolean
}

export interface BudgetEntry {
  /** Целые копейки, неотрицательное число. */
  amount: number
  demo?: boolean
}

export interface AppData {
  version: 1
  transactions: Transaction[]
  budgets: Record<string, BudgetEntry>
  demoCleared: boolean
  corrupted?: boolean
}

export type PeriodKey = 'current-month' | 'previous-month' | 'last-3-months' | 'all-time' | 'custom'

export interface DateRange {
  from: string
  to: string
}

export interface PeriodStats {
  income: number
  expense: number
  net: number
  days: number
}

export interface CategoryTotal {
  category: string
  amount: number
  share: number
}

export interface MonthPoint {
  key: string
  label: string
  income: number
  expense: number
}
