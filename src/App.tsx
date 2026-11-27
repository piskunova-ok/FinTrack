import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarDays,
  CheckCircle2,
  Info,
  LayoutDashboard,
  PieChart,
  Plus,
  RotateCcw,
  Search,
  Wallet,
  XCircle,
} from 'lucide-react'
import { CategoryBadge } from './components/CategoryBadge'
import { ConfirmDialog } from './components/ConfirmDialog'
import { DonutChart, MonthlyChart } from './components/Charts'
import { TransactionList } from './components/TransactionList'
import { TransactionModal, type TransactionInput } from './components/TransactionModal'
import { getCategory } from './data/categories'
import { useHashRoute, type RouteKey } from './hooks/useHashRoute'
import {
  calculateAverageDailyExpense,
  calculateBalance,
  calculateBudgetStatus,
  calculateCategoryTotals,
  calculateMonthlySeries,
  calculatePeriodStats,
  sumAmounts,
} from './lib/calculations'
import {
  compareDates,
  currentMonthKey,
  formatDateRu,
  formatMonthRu,
  getPeriodRange,
  monthKeyOf,
  periodLabel,
  shiftMonth,
  todayString,
} from './lib/dates'
import { formatMoney, formatMoneyCompact, formatPercent, kopecksToInput, parseBudgetToKopecks } from './lib/money'
import { loadData, saveData } from './lib/storage'
import type { AppData, PeriodKey, Transaction, TransactionType } from './types'

const PERIOD_OPTIONS: { value: PeriodKey; label: string }[] = [
  { value: 'current-month', label: 'Текущий месяц' },
  { value: 'previous-month', label: 'Предыдущий месяц' },
  { value: 'last-3-months', label: 'Последние 3 месяца' },
  { value: 'all-time', label: 'Всё время' },
  { value: 'custom', label: 'Свой период' },
]

const NAV_ITEMS: { key: RouteKey; label: string; short: string; icon: typeof LayoutDashboard }[] = [
  { key: 'overview', label: 'Обзор', short: 'Обзор', icon: LayoutDashboard },
  { key: 'transactions', label: 'Операции', short: 'Операции', icon: ArrowLeftRight },
  { key: 'analytics', label: 'Аналитика', short: 'Аналитика', icon: PieChart },
  { key: 'budget', label: 'Бюджет', short: 'Бюджет', icon: Wallet },
]

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

interface PeriodPickerProps {
  period: PeriodKey
  customFrom: string
  customTo: string
  onPeriodChange: (value: PeriodKey) => void
  onCustomFromChange: (value: string) => void
  onCustomToChange: (value: string) => void
}

function PeriodPicker({ period, customFrom, customTo, onPeriodChange, onCustomFromChange, onCustomToChange }: PeriodPickerProps) {
  return (
    <div className="period-picker">
      <div className="select-wrap">
        <CalendarDays size={16} aria-hidden="true" />
        <select
          className="control"
          aria-label="Выберите период"
          value={period}
          onChange={(event) => onPeriodChange(event.target.value as PeriodKey)}
        >
          {PERIOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>
      {period === 'custom' && (
        <div className="period-picker__custom">
          <input
            type="date"
            className="control"
            aria-label="Дата начала периода"
            value={customFrom}
            onChange={(event) => onCustomFromChange(event.target.value)}
          />
          <span className="muted">—</span>
          <input
            type="date"
            className="control"
            aria-label="Дата окончания периода"
            value={customTo}
            onChange={(event) => onCustomToChange(event.target.value)}
          />
        </div>
      )}
    </div>
  )
}

interface PageHeaderProps {
  title: string
  subtitle: string
  onAdd: () => void
  children?: ReactNode
}

function PageHeader({ title, subtitle, onAdd, children }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="page-header__actions">
        {children}
        <button type="button" className="button button--primary button--add" onClick={onAdd}>
          <Plus size={17} aria-hidden="true" />
          <span>Добавить операцию</span>
        </button>
      </div>
    </header>
  )
}

interface BudgetProgressProps {
  usedPercent: number
  exceeded: boolean
  warning: boolean
}

function BudgetProgress({ usedPercent, exceeded, warning }: BudgetProgressProps) {
  const width = Math.min(100, Math.max(0, usedPercent))
  return (
    <div className="budget-progress" role="img" aria-label={`Использовано ${formatPercent(usedPercent)} лимита`}>
      <div className="budget-progress__track">
        <div
          className={`budget-progress__fill ${exceeded ? 'is-exceeded' : warning ? 'is-warning' : ''}`}
          style={{ width: `${width}%` }}
        />
        <div className="budget-progress__marker" style={{ left: '80%' }} aria-hidden="true" />
      </div>
      <div className="budget-progress__scale"><span>0 %</span><span>80 %</span><span>100 %</span></div>
    </div>
  )
}

export default function App() {
  const initial = useMemo(() => loadData(), [])
  const [data, setData] = useState<AppData>(initial.data)
  const [storageIssue, setStorageIssue] = useState(initial.storageError || initial.data.corrupted === true)
  const [saveIssue, setSaveIssue] = useState(false)
  const [status, setStatus] = useState('')
  const [route, navigate] = useHashRoute()

  const [period, setPeriod] = useState<PeriodKey>('current-month')
  const [customFrom, setCustomFrom] = useState(() => `${currentMonthKey()}-01`)
  const [customTo, setCustomTo] = useState(todayString)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [sort, setSort] = useState('date-desc')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null)
  const [clearDemoOpen, setClearDemoOpen] = useState(false)

  const [budgetMonth, setBudgetMonth] = useState(currentMonthKey)
  const [budgetInput, setBudgetInput] = useState('0,00')

  useEffect(() => {
    if (!saveData(data)) setSaveIssue(true)
  }, [data])

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 4000)
    return () => window.clearTimeout(timer)
  }, [status])

  const currentBudgetAmount = data.budgets[budgetMonth]?.amount ?? 0
  useEffect(() => {
    setBudgetInput(kopecksToInput(currentBudgetAmount))
  }, [budgetMonth, currentBudgetAmount])

  const dates = useMemo(() => data.transactions.map((item) => item.date), [data.transactions])
  const range = useMemo(() => getPeriodRange(period, customFrom, customTo, dates), [period, customFrom, customTo, dates])
  const stats = useMemo(() => calculatePeriodStats(data.transactions, range), [data.transactions, range])
  const balance = useMemo(() => calculateBalance(data.transactions), [data.transactions])
  const categoryTotals = useMemo(() => calculateCategoryTotals(data.transactions, range), [data.transactions, range])
  const monthlyPoints = useMemo(() => calculateMonthlySeries(data.transactions), [data.transactions])
  const averageDaily = useMemo(() => calculateAverageDailyExpense(stats), [stats])
  const topCategory = categoryTotals[0] ?? null

  const recentTransactions = useMemo(
    () => [...data.transactions].sort((a, b) => compareDates(b.date, a.date)).slice(0, 5),
    [data.transactions],
  )

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ru-RU')
    const result = data.transactions.filter((item) => {
      if (compareDates(item.date, range.from) < 0 || compareDates(item.date, range.to) > 0) return false
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (!query) return true
      return (
        item.comment.toLocaleLowerCase('ru-RU').includes(query) ||
        getCategory(item.category).label.toLocaleLowerCase('ru-RU').includes(query)
      )
    })
    return result.sort((a, b) => {
      switch (sort) {
        case 'date-asc': return compareDates(a.date, b.date)
        case 'amount-desc': return b.amount - a.amount || compareDates(b.date, a.date)
        case 'amount-asc': return a.amount - b.amount || compareDates(b.date, a.date)
        default: return compareDates(b.date, a.date)
      }
    })
  }, [data.transactions, range, typeFilter, categoryFilter, search, sort])

  const budgetMonths = useMemo(() => {
    const keys = new Set<string>([
      currentMonthKey(),
      shiftMonth(currentMonthKey(), -1),
      ...Object.keys(data.budgets),
      ...data.transactions.map((item) => monthKeyOf(item.date)),
    ])
    return [...keys].filter((key) => /^\d{4}-\d{2}$/.test(key)).sort().reverse().slice(0, 12)
  }, [data.budgets, data.transactions])

  const budgetSpent = useMemo(
    () => sumAmounts(data.transactions.filter((item) => item.type === 'expense' && monthKeyOf(item.date) === budgetMonth)),
    [data.transactions, budgetMonth],
  )
  const budgetStatus = useMemo(
    () => calculateBudgetStatus(data.budgets[budgetMonth]?.amount ?? 0, budgetSpent),
    [data.budgets, budgetMonth, budgetSpent],
  )
  const budgetCategoryTotals = useMemo(
    () => calculateCategoryTotals(data.transactions.filter((item) => monthKeyOf(item.date) === budgetMonth)),
    [data.transactions, budgetMonth],
  )

  const hasDemoData = !data.demoCleared && (
    data.transactions.some((item) => item.demo === true) ||
    Object.values(data.budgets).some((item) => item.demo === true)
  )

  const openAddModal = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEditModal = (transaction: Transaction) => {
    setEditing(transaction)
    setModalOpen(true)
  }

  const handleSubmitTransaction = (input: TransactionInput) => {
    if (editing) {
      setData((current) => ({
        ...current,
        transactions: current.transactions.map((item) => item.id === editing.id ? { ...input, id: item.id } : item),
      }))
      setStatus('Операция обновлена')
    } else {
      setData((current) => ({
        ...current,
        transactions: [...current.transactions, { ...input, id: createId() }],
      }))
      setStatus('Операция добавлена')
    }
    setModalOpen(false)
    setEditing(null)
  }

  const handleDeleteTransaction = () => {
    if (!deleteTarget) return
    setData((current) => ({
      ...current,
      transactions: current.transactions.filter((item) => item.id !== deleteTarget.id),
    }))
    setStatus('Операция удалена')
    setDeleteTarget(null)
  }

  const handleSaveBudget = () => {
    const amount = parseBudgetToKopecks(budgetInput)
    if (amount === null) {
      setStatus('Введите корректный лимит: число с двумя знаками после запятой')
      return
    }
    setData((current) => {
      const budgets = { ...current.budgets }
      if (amount === 0) {
        delete budgets[budgetMonth]
      } else {
        budgets[budgetMonth] = { amount, demo: false }
      }
      return { ...current, budgets }
    })
    setStatus(amount === 0 ? 'Лимит удалён' : 'Лимит сохранён')
  }

  const handleClearDemo = () => {
    setData((current) => ({
      ...current,
      transactions: current.transactions.filter((item) => item.demo !== true),
      budgets: Object.fromEntries(Object.entries(current.budgets).filter(([, entry]) => entry.demo !== true)),
      demoCleared: true,
    }))
    setClearDemoOpen(false)
    setStatus('Демонстрационные данные удалены')
  }

  const resetFilters = () => {
    setSearch('')
    setTypeFilter('all')
    setCategoryFilter('all')
    setSort('date-desc')
    setPeriod('current-month')
    setCustomFrom(`${currentMonthKey()}-01`)
    setCustomTo(todayString())
  }

  const periodText = periodLabel(period, range)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true"><Wallet size={20} strokeWidth={2} /></span>
          <span className="brand__text">
            <strong>FinTrack</strong>
            <small>Личные финансы под контролем</small>
          </span>
        </div>
        <nav className="sidebar__nav" aria-label="Основная навигация">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${route === item.key ? 'is-active' : ''}`}
                aria-current={route === item.key ? 'page' : undefined}
                onClick={() => navigate(item.key)}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
        <div className="sidebar__footer">
          <span className="sidebar__dot" aria-hidden="true" />
          Данные хранятся только в этом браузере
        </div>
      </aside>

      <main className="main">
        <div className="main__inner">
          {storageIssue && (
            <div className="banner banner--warning" role="status">
              <AlertTriangle size={17} aria-hidden="true" />
              <span>Не удалось прочитать сохранённые данные. Показано пустое хранилище — проверьте локальные данные браузера.</span>
              <button type="button" className="banner__close" aria-label="Скрыть уведомление" onClick={() => setStorageIssue(false)}>×</button>
            </div>
          )}
          {saveIssue && (
            <div className="banner banner--warning" role="status">
              <AlertTriangle size={17} aria-hidden="true" />
              <span>Не удалось сохранить изменения: локальное хранилище недоступно.</span>
            </div>
          )}
          {hasDemoData && (
            <div className="banner banner--demo" role="status">
              <Info size={17} aria-hidden="true" />
              <span>Показаны демонстрационные данные. Они не смешиваются с вашими операциями и бюджетами.</span>
              <button type="button" className="banner__action" onClick={() => setClearDemoOpen(true)}>Очистить демо-данные</button>
            </div>
          )}

          {route === 'overview' && (
            <>
              <PageHeader
                title="Обзор"
                subtitle={`Ключевые показатели за период: ${periodText}. Баланс рассчитан по всем операциям до ${formatDateRu(todayString())}`}
                onAdd={openAddModal}
              >
                <PeriodPicker
                  period={period}
                  customFrom={customFrom}
                  customTo={customTo}
                  onPeriodChange={setPeriod}
                  onCustomFromChange={setCustomFrom}
                  onCustomToChange={setCustomTo}
                />
              </PageHeader>

              <section className="kpi-strip" aria-label="Показатели">
                <div className="kpi kpi--lead">
                  <span className="kpi__label">Баланс на сегодня</span>
                  <strong className="kpi__value num">{formatMoney(balance)}</strong>
                  <span className="kpi__hint">по всем операциям до сегодня включительно</span>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Доходы · {periodText}</span>
                  <strong className="kpi__value num amount--income">{formatMoney(stats.income)}</strong>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Расходы · {periodText}</span>
                  <strong className="kpi__value num amount--expense">{formatMoney(stats.expense)}</strong>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Разница · {periodText}</span>
                  <strong className={`kpi__value num ${stats.net >= 0 ? 'amount--income' : 'amount--expense'}`}>
                    {stats.net >= 0 ? '+' : '−'} {formatMoney(Math.abs(stats.net))}
                  </strong>
                </div>
              </section>

              <div className="dashboard-grid">
                <section className="card card--chart">
                  <div className="card__header">
                    <div>
                      <h2>Динамика доходов и расходов</h2>
                      <p className="card__subtitle">По месяцам, последние 6 месяцев</p>
                    </div>
                    <div className="legend" aria-label="Обозначения">
                      <span className="legend__item"><span className="legend__dot legend__dot--income" />Доходы</span>
                      <span className="legend__item"><span className="legend__dot legend__dot--expense" />Расходы</span>
                    </div>
                  </div>
                  <MonthlyChart points={monthlyPoints} />
                  <p className="card__note">
                    За 6 месяцев: доходы {formatMoney(monthlyPoints.reduce((sum, point) => sum + point.income, 0))} · расходы {formatMoney(monthlyPoints.reduce((sum, point) => sum + point.expense, 0))}
                  </p>
                </section>

                <section className="card">
                  <div className="card__header">
                    <div>
                      <h2>Расходы по категориям</h2>
                      <p className="card__subtitle">{periodText}</p>
                    </div>
                    <button type="button" className="link-button" onClick={() => navigate('analytics')}>Аналитика</button>
                  </div>
                  <DonutChart data={categoryTotals} total={stats.expense} />
                  <div className="mini-legend">
                    {categoryTotals.slice(0, 4).map((item) => (
                      <div className="mini-legend__row" key={item.category}>
                        <span className="mini-legend__name">{getCategory(item.category).label}</span>
                        <span className="mini-legend__percent num">{formatPercent(item.share)}</span>
                      </div>
                    ))}
                    {categoryTotals.length === 0 && <p className="muted">Нет расходов за выбранный период.</p>}
                  </div>
                </section>

                <section className="card">
                  <div className="card__header">
                    <div>
                      <h2>Последние операции</h2>
                      <p className="card__subtitle">Всего: {data.transactions.length}</p>
                    </div>
                    <button type="button" className="link-button" onClick={() => navigate('transactions')}>Все операции</button>
                  </div>
                  <TransactionList
                    transactions={recentTransactions}
                    onEdit={openEditModal}
                    onDelete={setDeleteTarget}
                    emptyMessage="Операций пока нет. Нажмите «Добавить операцию»."
                  />
                </section>

                <section className="card">
                  <div className="card__header">
                    <div>
                      <h2>Бюджет на месяц</h2>
                      <p className="card__subtitle">{periodText === 'текущий месяц' ? formatMonthRu(currentMonthKey()) : 'Текущий месяц'}</p>
                    </div>
                    <button type="button" className="link-button" onClick={() => navigate('budget')}>Настроить</button>
                  </div>
                  {budgetStatus.limit > 0 ? (
                    <>
                      <div className="budget-summary">
                        <div><span className="muted">Лимит</span><strong className="num">{formatMoney(budgetStatus.limit)}</strong></div>
                        <div><span className="muted">Потрачено</span><strong className="num">{formatMoney(budgetStatus.spent)}</strong></div>
                        <div><span className="muted">Остаток</span><strong className={`num ${budgetStatus.remaining < 0 ? 'amount--expense' : ''}`}>{formatMoney(budgetStatus.remaining)}</strong></div>
                      </div>
                      <BudgetProgress usedPercent={budgetStatus.usedPercent} warning={budgetStatus.warning} exceeded={budgetStatus.exceeded} />
                      <p className="card__note">
                        {budgetStatus.exceeded
                          ? `Превышение: ${formatMoney(-budgetStatus.remaining)}`
                          : budgetStatus.warning
                            ? `Достигнуто ${formatPercent(budgetStatus.usedPercent)} лимита`
                            : `Использовано ${formatPercent(budgetStatus.usedPercent)} лимита`}
                      </p>
                    </>
                  ) : (
                    <div className="empty-state empty-state--compact">
                      Лимит на текущий месяц не установлен.
                      <button type="button" className="link-button" onClick={() => navigate('budget')}>Установить лимит</button>
                    </div>
                  )}
                  <div className="budget-categories">
                    <h3>Основные статьи расходов</h3>
                    {budgetCategoryTotals.length > 0 ? (
                      <div className="budget-categories__list">
                        {budgetCategoryTotals.slice(0, 4).map((item) => (
                          <div className="budget-categories__row" key={item.category}>
                            <CategoryBadge category={item.category} compact />
                            <span className="num">{formatMoney(item.amount)}</span>
                            <span className="muted num">{formatPercent(item.share)}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="muted">Расходов в этом месяце пока нет.</p>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {route === 'transactions' && (
            <>
              <PageHeader
                title="Операции"
                subtitle={`Найдено ${filteredTransactions.length} из ${data.transactions.length} операций · ${periodText}`}
                onAdd={openAddModal}
              />
              <section className="card card--filters" aria-label="Фильтры операций">
                <div className="filters-grid">
                  <div className="field field--search">
                    <label className="field__label" htmlFor="search">Поиск</label>
                    <div className="input-icon">
                      <Search size={16} aria-hidden="true" />
                      <input
                        id="search"
                        className="input"
                        type="search"
                        placeholder="Комментарий или категория"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="type-filter">Тип</label>
                    <select id="type-filter" className="input" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as 'all' | TransactionType)}>
                      <option value="all">Все</option>
                      <option value="income">Доходы</option>
                      <option value="expense">Расходы</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="category-filter">Категория</label>
                    <select id="category-filter" className="input" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                      <option value="all">Все категории</option>
                      {[...new Set(data.transactions.map((item) => item.category))]
                        .sort((a, b) => getCategory(a).label.localeCompare(getCategory(b).label, 'ru'))
                        .map((id) => <option key={id} value={id}>{getCategory(id).label}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="sort">Сортировка</label>
                    <select id="sort" className="input" value={sort} onChange={(event) => setSort(event.target.value)}>
                      <option value="date-desc">Сначала новые</option>
                      <option value="date-asc">Сначала старые</option>
                      <option value="amount-desc">Сумма: по убыванию</option>
                      <option value="amount-asc">Сумма: по возрастанию</option>
                    </select>
                  </div>
                </div>
                <div className="filters-footer">
                  <PeriodPicker
                    period={period}
                    customFrom={customFrom}
                    customTo={customTo}
                    onPeriodChange={setPeriod}
                    onCustomFromChange={setCustomFrom}
                    onCustomToChange={setCustomTo}
                  />
                  <button type="button" className="button button--ghost" onClick={resetFilters}>
                    <RotateCcw size={15} aria-hidden="true" /> Сбросить фильтры
                  </button>
                </div>
              </section>
              <section className="card">
                <TransactionList
                  transactions={filteredTransactions}
                  onEdit={openEditModal}
                  onDelete={setDeleteTarget}
                  emptyMessage={
                    data.transactions.length === 0
                      ? 'Операций пока нет. Добавьте первую операцию.'
                      : 'По выбранным фильтрам операций нет. Измените условия или сбросьте фильтры.'
                  }
                />
              </section>
            </>
          )}

          {route === 'analytics' && (
            <>
              <PageHeader
                title="Аналитика"
                subtitle={`Структура расходов и сравнение доходов с расходами · ${periodText}`}
                onAdd={openAddModal}
              >
                <PeriodPicker
                  period={period}
                  customFrom={customFrom}
                  customTo={customTo}
                  onPeriodChange={setPeriod}
                  onCustomFromChange={setCustomFrom}
                  onCustomToChange={setCustomTo}
                />
              </PageHeader>

              <section className="kpi-strip" aria-label="Показатели аналитики">
                <div className="kpi kpi--lead">
                  <span className="kpi__label">Расходы · {periodText}</span>
                  <strong className="kpi__value num amount--expense">{formatMoney(stats.expense)}</strong>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Доходы · {periodText}</span>
                  <strong className="kpi__value num amount--income">{formatMoney(stats.income)}</strong>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Средний расход в день</span>
                  <strong className="kpi__value num">{formatMoney(averageDaily)}</strong>
                  <span className="kpi__hint">{stats.days > 0 ? `за ${stats.days} дн. периода` : 'нет дней в периоде'}</span>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Крупнейшая статья</span>
                  <strong className="kpi__value kpi__value--text">{topCategory ? getCategory(topCategory.category).label : '—'}</strong>
                  <span className="kpi__hint num">{topCategory ? formatMoney(topCategory.amount) : 'нет расходов'}</span>
                </div>
              </section>

              <div className="analytics-grid">
                <section className="card">
                  <div className="card__header">
                    <div>
                      <h2>Распределение расходов</h2>
                      <p className="card__subtitle">{periodText} · доля от всех расходов</p>
                    </div>
                  </div>
                  <div className="distribution">
                    <DonutChart data={categoryTotals} total={stats.expense} />
                    <div className="distribution__table-wrap">
                      {categoryTotals.length > 0 ? (
                        <table className="distribution-table">
                          <thead>
                            <tr><th scope="col">Категория</th><th scope="col" className="num">Сумма</th><th scope="col" className="num">Доля</th></tr>
                          </thead>
                          <tbody>
                            {categoryTotals.map((item) => (
                              <tr key={item.category}>
                                <td><CategoryBadge category={item.category} compact /></td>
                                <td className="num">{formatMoney(item.amount)}</td>
                                <td className="num">{formatPercent(item.share)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <p className="muted">Нет расходов за выбранный период. Добавьте расход, чтобы увидеть распределение.</p>
                      )}
                    </div>
                  </div>
                </section>

                <section className="card card--chart">
                  <div className="card__header">
                    <div>
                      <h2>Сравнение по месяцам</h2>
                      <p className="card__subtitle">Доходы и расходы за последние 6 месяцев</p>
                    </div>
                    <div className="legend" aria-label="Обозначения">
                      <span className="legend__item"><span className="legend__dot legend__dot--income" />Доходы</span>
                      <span className="legend__item"><span className="legend__dot legend__dot--expense" />Расходы</span>
                    </div>
                  </div>
                  <MonthlyChart points={monthlyPoints} />
                  <div className="monthly-summary">
                    <h3>Итоги по месяцам</h3>
                    <table className="distribution-table">
                      <thead>
                        <tr><th scope="col">Месяц</th><th scope="col" className="num">Доходы</th><th scope="col" className="num">Расходы</th></tr>
                      </thead>
                      <tbody>
                        {monthlyPoints.map((point) => (
                          <tr key={point.key}>
                            <td>{point.label}</td>
                            <td className="num amount--income">{formatMoneyCompact(point.income)}</td>
                            <td className="num amount--expense">{formatMoneyCompact(point.expense)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </>
          )}

          {route === 'budget' && (
            <>
              <PageHeader
                title="Бюджет"
                subtitle="Лимит расходов сохраняется отдельно для каждого месяца."
                onAdd={openAddModal}
              >
                <div className="select-wrap">
                  <CalendarDays size={16} aria-hidden="true" />
                  <select
                    className="control"
                    aria-label="Выберите месяц бюджета"
                    value={budgetMonth}
                    onChange={(event) => setBudgetMonth(event.target.value)}
                  >
                    {budgetMonths.map((key) => (
                      <option key={key} value={key}>{formatMonthRu(key)}</option>
                    ))}
                  </select>
                </div>
              </PageHeader>

              <div className="budget-grid">
                <section className="card">
                  <div className="card__header">
                    <div>
                      <h2>{formatMonthRu(budgetMonth)}</h2>
                      <p className="card__subtitle">Общий лимит расходов на месяц</p>
                    </div>
                  </div>

                  {budgetStatus.limit > 0 ? (
                    <>
                      <div className="budget-status-grid">
                        <div className="budget-stat">
                          <span className="budget-stat__label">Установленный лимит</span>
                          <strong className="num">{formatMoney(budgetStatus.limit)}</strong>
                        </div>
                        <div className="budget-stat">
                          <span className="budget-stat__label">Потрачено</span>
                          <strong className="num">{formatMoney(budgetStatus.spent)}</strong>
                        </div>
                        <div className="budget-stat">
                          <span className="budget-stat__label">Остаток бюджета</span>
                          <strong className={`num ${budgetStatus.remaining < 0 ? 'amount--expense' : 'amount--income'}`}>
                            {formatMoney(budgetStatus.remaining)}
                          </strong>
                        </div>
                        <div className="budget-stat">
                          <span className="budget-stat__label">Использовано</span>
                          <strong className="num">{formatPercent(budgetStatus.usedPercent)}</strong>
                        </div>
                      </div>
                      <BudgetProgress usedPercent={budgetStatus.usedPercent} warning={budgetStatus.warning} exceeded={budgetStatus.exceeded} />
                      {budgetStatus.exceeded && (
                        <div className="notice notice--danger" role="status">
                          <XCircle size={18} aria-hidden="true" />
                          <span>Бюджет превышен на {formatMoney(-budgetStatus.remaining)}. Ограничьте расходы до конца месяца.</span>
                        </div>
                      )}
                      {budgetStatus.warning && !budgetStatus.exceeded && (
                        <div className="notice notice--warning" role="status">
                          <AlertTriangle size={18} aria-hidden="true" />
                          <span>Достигнуто 80% лимита: потрачено {formatMoney(budgetStatus.spent)} из {formatMoney(budgetStatus.limit)}.</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="empty-state empty-state--compact">
                      Лимит на этот месяц не установлен. Укажите сумму ниже — показатели появятся сразу после сохранения.
                    </div>
                  )}
                </section>

                <section className="card">
                  <div className="card__header">
                    <div>
                      <h2>Установить лимит</h2>
                      <p className="card__subtitle">Изменения сохраняются локально</p>
                    </div>
                  </div>
                  <form className="budget-form" onSubmit={(event) => { event.preventDefault(); handleSaveBudget() }}>
                    <div className="field">
                      <label className="field__label" htmlFor="budget-limit">Лимит на {formatMonthRu(budgetMonth).toLowerCase()}, ₽</label>
                      <input
                        id="budget-limit"
                        className="input"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="Например, 68000,00"
                        value={budgetInput}
                        onChange={(event) => setBudgetInput(event.target.value)}
                      />
                      <p className="field__hint">Введите 0, чтобы удалить лимит на этот месяц.</p>
                    </div>
                    <button type="submit" className="button button--primary">Сохранить лимит</button>
                  </form>
                  <div className="budget-presets">
                    <span className="budget-presets__label">Быстрый выбор</span>
                    <div className="budget-presets__items">
                      {[30000, 50000, 70000].map((value) => (
                        <button key={value} type="button" className="button button--secondary" onClick={() => setBudgetInput(kopecksToInput(value * 100))}>
                          {formatMoneyCompact(value * 100)}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                <section className="card card--wide">
                  <div className="card__header">
                    <div>
                      <h2>Лимиты по месяцам</h2>
                      <p className="card__subtitle">Нажмите на месяц, чтобы посмотреть детали</p>
                    </div>
                  </div>
                  {Object.keys(data.budgets).length > 0 ? (
                    <div className="budget-months">
                      {Object.entries(data.budgets)
                        .sort(([a], [b]) => b.localeCompare(a))
                        .map(([key, entry]) => {
                          const spent = sumAmounts(data.transactions.filter((item) => item.type === 'expense' && monthKeyOf(item.date) === key))
                          return (
                            <button
                              type="button"
                              key={key}
                              className={`budget-month ${key === budgetMonth ? 'is-active' : ''}`}
                              onClick={() => setBudgetMonth(key)}
                            >
                              <span>{formatMonthRu(key)}</span>
                              <span className="num muted">{formatMoney(spent)} / {formatMoney(entry.amount)}</span>
                            </button>
                          )
                        })}
                    </div>
                  ) : (
                    <p className="muted">Сохранённых лимитов пока нет.</p>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Мобильная навигация">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.key}
              type="button"
              className={`bottom-nav__item ${route === item.key ? 'is-active' : ''}`}
              aria-current={route === item.key ? 'page' : undefined}
              onClick={() => navigate(item.key)}
            >
              <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
              <span>{item.short}</span>
            </button>
          )
        })}
      </nav>

      {modalOpen && (
        <TransactionModal
          transaction={editing}
          onClose={() => { setModalOpen(false); setEditing(null) }}
          onSubmit={handleSubmitTransaction}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Удалить операцию?"
          description={`Операция «${getCategory(deleteTarget.category).label}» на ${formatMoney(deleteTarget.amount)} будет удалена без возможности восстановления.`}
          confirmLabel="Удалить"
          onConfirm={handleDeleteTransaction}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {clearDemoOpen && (
        <ConfirmDialog
          title="Очистить демо-данные?"
          description="Будут удалены только демонстрационные операции и лимиты. Ваши операции и бюджеты останутся без изменений."
          confirmLabel="Очистить демо-данные"
          onConfirm={handleClearDemo}
          onClose={() => setClearDemoOpen(false)}
        />
      )}

      <div className="sr-only" role="status" aria-live="polite">{status}</div>
      {status && <div className="toast" role="status"><CheckCircle2 size={16} aria-hidden="true" />{status}</div>}
    </div>
  )
}
