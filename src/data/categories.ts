import type { LucideIcon } from 'lucide-react'
import {
  BriefcaseBusiness,
  CircleEllipsis,
  Clapperboard,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  Popcorn,
  ShoppingBag,
  ShoppingBasket,
  TrainFront,
  Tv,
  Wallet,
} from 'lucide-react'
import type { TransactionType } from '../types'

export interface Category {
  id: string
  label: string
  color: string
  icon: LucideIcon
}

export const INCOME_CATEGORIES: Category[] = [
  { id: 'salary', label: 'Зарплата', color: '#16865E', icon: Wallet },
  { id: 'freelance', label: 'Фриланс', color: '#3D8A8B', icon: Laptop },
  { id: 'parttime', label: 'Подработка', color: '#5268D8', icon: BriefcaseBusiness },
  { id: 'gifts', label: 'Подарки', color: '#B0783A', icon: Gift },
  { id: 'other-income', label: 'Прочее', color: '#6B7690', icon: CircleEllipsis },
]

export const EXPENSE_CATEGORIES: Category[] = [
  { id: 'groceries', label: 'Продукты', color: '#16865E', icon: ShoppingBasket },
  { id: 'transport', label: 'Транспорт', color: '#3D8A8B', icon: TrainFront },
  { id: 'housing', label: 'Жильё и ЖКХ', color: '#5268D8', icon: House },
  { id: 'health', label: 'Здоровье', color: '#C4667F', icon: HeartPulse },
  { id: 'education', label: 'Образование', color: '#8A6BC4', icon: GraduationCap },
  { id: 'shopping', label: 'Покупки', color: '#C98A34', icon: ShoppingBag },
  { id: 'entertainment', label: 'Развлечения', color: '#D45252', icon: Clapperboard },
  { id: 'subscriptions', label: 'Подписки', color: '#6677B8', icon: Tv },
  { id: 'other-expense', label: 'Прочее', color: '#7A8599', icon: Popcorn },
]

export const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES]

const CATEGORY_MAP = new Map(ALL_CATEGORIES.map((category) => [category.id, category]))

export function getCategory(id: string): Category {
  return CATEGORY_MAP.get(id) ?? {
    id,
    label: 'Прочее',
    color: '#7A8599',
    icon: CircleEllipsis,
  }
}

export function categoriesFor(type: TransactionType): Category[] {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
}
