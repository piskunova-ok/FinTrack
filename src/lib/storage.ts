import { ALL_CATEGORIES, INCOME_CATEGORIES } from '../data/categories'
import type { AppData, BudgetEntry, Transaction } from '../types'
import { isValidDateString } from './dates'
import { createDemoData } from './demo'
import { safeNumber } from './money'

export const STORAGE_KEY = 'fintrack:v1'

const VALID_CATEGORIES = new Set(ALL_CATEGORIES.map((item) => item.id))
const INCOME_CATEGORY_IDS = new Set(INCOME_CATEGORIES.map((item) => item.id))

function isValidAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function isValidTransaction(value: unknown): value is Transaction {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    (item.type === 'income' || item.type === 'expense') &&
    isValidAmount(item.amount) &&
    typeof item.category === 'string' &&
    VALID_CATEGORIES.has(item.category) &&
    (item.type === 'income' ? INCOME_CATEGORY_IDS.has(item.category) : !INCOME_CATEGORY_IDS.has(item.category)) &&
    isValidDateString(item.date) &&
    typeof item.comment === 'string' &&
    (item.demo === undefined || typeof item.demo === 'boolean')
  )
}

function parseBudgets(value: unknown): Record<string, BudgetEntry> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const budgets: Record<string, BudgetEntry> = {}
  for (const [month, entry] of Object.entries(value)) {
    if (!/^\d{4}-\d{2}$/.test(month)) continue
    if (typeof entry !== 'object' || entry === null) continue
    const candidate = entry as Record<string, unknown>
    const amount = safeNumber(candidate.amount as number)
    if (!Number.isSafeInteger(amount) || amount <= 0) continue
    budgets[month] = {
      amount,
      demo: candidate.demo === true,
    }
  }
  return budgets
}

export interface LoadResult {
  data: AppData
  storageError: boolean
}

export function loadData(): LoadResult {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return { data: { ...createDemoData(), corrupted: true }, storageError: true }
  }

  if (raw === null) {
    return { data: createDemoData(), storageError: false }
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('Invalid storage shape')
    const stored = parsed as Record<string, unknown>
    const transactions = Array.isArray(stored.transactions)
      ? stored.transactions.filter(isValidTransaction)
      : []
    return {
      data: {
        version: 1,
        transactions,
        budgets: parseBudgets(stored.budgets),
        demoCleared: stored.demoCleared === true,
        corrupted: stored.corrupted === true,
      },
      storageError: false,
    }
  } catch {
    return {
      data: {
        version: 1,
        transactions: [],
        budgets: {},
        demoCleared: true,
        corrupted: true,
      },
      storageError: true,
    }
  }
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
