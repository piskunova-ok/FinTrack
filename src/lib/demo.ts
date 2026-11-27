import { daysInMonth, shiftMonth, todayString, monthKeyOf } from './dates'
import type { AppData, BudgetEntry, Transaction, TransactionType } from '../types'

interface DemoTemplate {
  monthOffset: -1 | 0
  day: number
  type: TransactionType
  amount: number
  category: string
  comment: string
}

const TEMPLATES: DemoTemplate[] = [
  { monthOffset: -1, day: 3, type: 'expense', amount: 645000, category: 'groceries', comment: 'Покупки в супермаркете' },
  { monthOffset: -1, day: 5, type: 'income', amount: 18500000, category: 'salary', comment: 'Зарплата за месяц' },
  { monthOffset: -1, day: 6, type: 'expense', amount: 230000, category: 'transport', comment: 'Проездной на метро' },
  { monthOffset: -1, day: 7, type: 'expense', amount: 109000, category: 'subscriptions', comment: 'Онлайн-кинотеатр и музыка' },
  { monthOffset: -1, day: 10, type: 'expense', amount: 1850000, category: 'housing', comment: 'Квартплата и ЖКХ' },
  { monthOffset: -1, day: 12, type: 'income', amount: 2400000, category: 'freelance', comment: 'Дизайн-проект на бирже' },
  { monthOffset: -1, day: 15, type: 'expense', amount: 478000, category: 'groceries', comment: 'Еженедельные продукты' },
  { monthOffset: -1, day: 18, type: 'expense', amount: 790000, category: 'shopping', comment: 'Одежда и обувь' },
  { monthOffset: -1, day: 21, type: 'expense', amount: 380000, category: 'health', comment: 'Аптека и приём врача' },
  { monthOffset: -1, day: 23, type: 'expense', amount: 240000, category: 'entertainment', comment: 'Кино и кафе' },
  { monthOffset: 0, day: 2, type: 'expense', amount: 523000, category: 'groceries', comment: 'Продукты на неделю' },
  { monthOffset: 0, day: 4, type: 'expense', amount: 186000, category: 'transport', comment: 'Такси и метро' },
  { monthOffset: 0, day: 5, type: 'income', amount: 18500000, category: 'salary', comment: 'Зарплата за месяц' },
  { monthOffset: 0, day: 6, type: 'expense', amount: 109000, category: 'subscriptions', comment: 'Подписки: кино, музыка, облако' },
  { monthOffset: 0, day: 8, type: 'expense', amount: 1850000, category: 'housing', comment: 'Квартплата и ЖКХ' },
  { monthOffset: 0, day: 9, type: 'income', amount: 1250000, category: 'parttime', comment: 'Подработка в выходные' },
  { monthOffset: 0, day: 11, type: 'expense', amount: 389000, category: 'groceries', comment: 'Продукты и бытовая химия' },
  { monthOffset: 0, day: 14, type: 'expense', amount: 945000, category: 'shopping', comment: 'Новая техника' },
  { monthOffset: 0, day: 16, type: 'expense', amount: 275000, category: 'health', comment: 'Аптека' },
  { monthOffset: 0, day: 19, type: 'expense', amount: 450000, category: 'education', comment: 'Онлайн-курс' },
  { monthOffset: 0, day: 20, type: 'expense', amount: 310000, category: 'entertainment', comment: 'Билеты на концерт' },
  { monthOffset: 0, day: 22, type: 'income', amount: 500000, category: 'gifts', comment: 'Подарок от семьи' },
  { monthOffset: 0, day: 24, type: 'expense', amount: 612000, category: 'groceries', comment: 'Продукты на неделю' },
  { monthOffset: 0, day: 25, type: 'expense', amount: 140000, category: 'transport', comment: 'Топливо' },
  { monthOffset: 0, day: 26, type: 'income', amount: 1800000, category: 'freelance', comment: 'Оплата за текст' },
]

export function createDemoData(today: string = todayString()): AppData {
  const currentMonth = monthKeyOf(today)
  const previousMonth = shiftMonth(currentMonth, -1)
  const todayDay = Number(today.slice(8, 10))

  const transactions: Transaction[] = TEMPLATES.map((template, index) => {
    const month = template.monthOffset === 0 ? currentMonth : previousMonth
    const maxDay = template.monthOffset === 0 ? Math.min(daysInMonth(month), todayDay) : daysInMonth(month)
    const day = Math.min(template.day, maxDay)
    return {
      id: `demo-${String(index + 1).padStart(3, '0')}`,
      type: template.type,
      amount: template.amount,
      category: template.category,
      date: `${month}-${String(day).padStart(2, '0')}`,
      comment: template.comment,
      demo: true,
    }
  })

  const budgets: Record<string, BudgetEntry> = {
    [previousMonth]: { amount: 6200000, demo: true },
    [currentMonth]: { amount: 6800000, demo: true },
  }

  return {
    version: 1,
    transactions,
    budgets,
    demoCleared: false,
  }
}
