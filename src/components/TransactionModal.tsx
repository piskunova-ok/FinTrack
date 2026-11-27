import { useState, type FormEvent } from 'react'
import { categoriesFor, getCategory } from '../data/categories'
import { todayString } from '../lib/dates'
import { kopecksToInput, parseMoneyToKopecks } from '../lib/money'
import type { Transaction, TransactionType } from '../types'
import { Modal } from './Modal'

export type TransactionInput = Omit<Transaction, 'id'>

interface TransactionModalProps {
  transaction?: Transaction | null
  onClose: () => void
  onSubmit: (input: TransactionInput) => void
}

export function TransactionModal({ transaction, onClose, onSubmit }: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(transaction?.type ?? 'expense')
  const [amount, setAmount] = useState(transaction ? kopecksToInput(transaction.amount) : '')
  const [category, setCategory] = useState(transaction?.category ?? categoriesFor('expense')[0].id)
  const [date, setDate] = useState(transaction?.date ?? todayString())
  const [comment, setComment] = useState(transaction?.comment ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleTypeChange = (next: TransactionType) => {
    setType(next)
    if (!categoriesFor(next).some((item) => item.id === category)) {
      setCategory(categoriesFor(next)[0].id)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    const amountKopecks = parseMoneyToKopecks(amount)
    if (amountKopecks === null) {
      nextErrors.amount = 'Укажите сумму больше нуля (до двух знаков после запятой).'
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      nextErrors.date = 'Выберите дату операции.'
    }
    if (!categoriesFor(type).some((item) => item.id === category)) {
      nextErrors.category = 'Выберите категорию.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0 || amountKopecks === null) return

    onSubmit({
      type,
      amount: amountKopecks,
      category,
      date,
      comment: comment.trim().slice(0, 200),
      demo: false,
    })
  }

  return (
    <Modal
      title={transaction ? 'Редактировать операцию' : 'Новая операция'}
      description={transaction ? 'Измените данные и сохраните изменения.' : 'Заполните данные операции.'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button button--secondary" onClick={onClose}>Отмена</button>
          <button type="submit" form="transaction-form" className="button button--primary">
            {transaction ? 'Сохранить изменения' : 'Добавить операцию'}
          </button>
        </>
      }
    >
      <form id="transaction-form" className="form" onSubmit={handleSubmit} noValidate>
        <fieldset className="field">
          <legend className="field__label">Тип операции</legend>
          <div className="segmented" role="group" aria-label="Тип операции">
            <button
              type="button"
              className={`segmented__option ${type === 'expense' ? 'is-active' : ''}`}
              aria-pressed={type === 'expense'}
              onClick={() => handleTypeChange('expense')}
            >
              Расход
            </button>
            <button
              type="button"
              className={`segmented__option ${type === 'income' ? 'is-active' : ''}`}
              aria-pressed={type === 'income'}
              onClick={() => handleTypeChange('income')}
            >
              Доход
            </button>
          </div>
        </fieldset>

        <div className="form__row">
          <div className="field">
            <label className="field__label" htmlFor="transaction-amount">Сумма, ₽</label>
            <input
              id="transaction-amount"
              className={`input ${errors.amount ? 'is-invalid' : ''}`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={amount}
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'transaction-amount-error' : undefined}
              onChange={(event) => setAmount(event.target.value)}
            />
            {errors.amount && <p id="transaction-amount-error" className="field__error">{errors.amount}</p>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="transaction-date">Дата</label>
            <input
              id="transaction-date"
              className={`input ${errors.date ? 'is-invalid' : ''}`}
              type="date"
              value={date}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'transaction-date-error' : undefined}
              onChange={(event) => setDate(event.target.value)}
            />
            {errors.date && <p id="transaction-date-error" className="field__error">{errors.date}</p>}
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="transaction-category">Категория</label>
          <select
            id="transaction-category"
            className="input"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {categoriesFor(type).map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
          <p className="field__hint">{getCategory(category).label}</p>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="transaction-comment">Комментарий <span className="field__optional">необязательно</span></label>
          <textarea
            id="transaction-comment"
            className="input textarea"
            rows={3}
            maxLength={200}
            placeholder="Например, покупки на неделю"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        </div>
      </form>
    </Modal>
  )
}
