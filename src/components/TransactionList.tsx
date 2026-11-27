import { Pencil, Trash2 } from 'lucide-react'
import { formatDateShort } from '../lib/dates'
import { formatMoney } from '../lib/money'
import type { Transaction } from '../types'
import { CategoryBadge } from './CategoryBadge'

interface TransactionListProps {
  transactions: Transaction[]
  onEdit: (transaction: Transaction) => void
  onDelete: (transaction: Transaction) => void
  emptyMessage?: string
}

export function TransactionList({ transactions, onEdit, onDelete, emptyMessage }: TransactionListProps) {
  if (transactions.length === 0) {
    return <div className="empty-state">{emptyMessage ?? 'Операций пока нет. Добавьте первую операцию.'}</div>
  }

  return (
    <>
      <div className="table-wrap">
        <table className="transactions-table">
          <thead>
            <tr>
              <th scope="col">Дата</th>
              <th scope="col">Категория</th>
              <th scope="col">Комментарий</th>
              <th scope="col" className="num">Сумма</th>
              <th scope="col"><span className="sr-only">Действия</span></th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((item) => (
              <tr key={item.id}>
                <td className="muted num">{formatDateShort(item.date)}</td>
                <td><CategoryBadge category={item.category} /></td>
                <td className="comment-cell">{item.comment || <span className="muted">—</span>}</td>
                <td className={`num amount ${item.type === 'income' ? 'amount--income' : 'amount--expense'}`}>
                  {item.type === 'income' ? '+' : '−'} {formatMoney(item.amount)}
                </td>
                <td className="row-actions">
                  <button type="button" className="icon-button" aria-label="Редактировать операцию" onClick={() => onEdit(item)}>
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  <button type="button" className="icon-button icon-button--danger" aria-label="Удалить операцию" onClick={() => onDelete(item)}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="transaction-cards">
        {transactions.map((item) => (
          <article className="transaction-card" key={item.id}>
            <div className="transaction-card__top">
              <CategoryBadge category={item.category} compact />
              <div className={`num transaction-card__amount ${item.type === 'income' ? 'amount--income' : 'amount--expense'}`}>
                {item.type === 'income' ? '+' : '−'} {formatMoney(item.amount)}
              </div>
            </div>
            <div className="transaction-card__bottom">
              <div className="transaction-card__meta">
                <span>{formatDateShort(item.date)}</span>
                <span className="transaction-card__comment">{item.comment || 'Без комментария'}</span>
              </div>
              <div className="transaction-card__actions">
                <button type="button" className="icon-button" aria-label="Редактировать операцию" onClick={() => onEdit(item)}>
                  <Pencil size={15} aria-hidden="true" />
                </button>
                <button type="button" className="icon-button icon-button--danger" aria-label="Удалить операцию" onClick={() => onDelete(item)}>
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
