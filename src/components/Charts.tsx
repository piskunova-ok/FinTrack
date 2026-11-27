import { getCategory } from '../data/categories'
import { formatMoneyCompact } from '../lib/money'
import type { CategoryTotal, MonthPoint } from '../types'

interface DonutChartProps {
  data: CategoryTotal[]
  total: number
  label?: string
}

export function DonutChart({ data, total, label = 'расходы' }: DonutChartProps) {
  const radius = 56
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return (
    <div className="donut">
      <svg viewBox="0 0 160 160" className="donut__svg" role="img" aria-label={`Расходы по категориям: ${data.map((item) => `${getCategory(item.category).label} ${item.share.toFixed(1)}%`).join(', ') || 'нет данных'}`}>
        <circle cx="80" cy="80" r={radius} fill="none" stroke="#EDF0F5" strokeWidth="18" />
        {data.map((item) => {
          const length = (item.share / 100) * circumference
          const dash = Math.max(0, length - 2)
          const dashOffset = -offset
          offset += length
          return (
            <circle
              key={item.category}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={getCategory(item.category).color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 80 80)"
            >
              <title>{`${getCategory(item.category).label}: ${formatMoneyCompact(item.amount)}`}</title>
            </circle>
          )
        })}
        <text x="80" y="76" textAnchor="middle" className="donut__value">
          {total > 0 ? formatMoneyCompact(total) : '0 ₽'}
        </text>
        <text x="80" y="96" textAnchor="middle" className="donut__label">{label}</text>
      </svg>
    </div>
  )
}

interface MonthlyChartProps {
  points: MonthPoint[]
}

const WIDTH = 720
const HEIGHT = 240
const PAD_LEFT = 58
const PAD_RIGHT = 12
const PAD_TOP = 16
const PAD_BOTTOM = 34

export function MonthlyChart({ points }: MonthlyChartProps) {
  const values = points.flatMap((point) => [point.income, point.expense])
  const rawMax = values.length > 0 ? Math.max(...values) : 0
  const roughStep = rawMax > 0 ? rawMax / 4 : 1
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)))
  const step = Math.max(1, Math.ceil(roughStep / magnitude) * magnitude)
  const max = rawMax > 0 ? step * 4 : step * 4
  const plotWidth = WIDTH - PAD_LEFT - PAD_RIGHT
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM
  const groupWidth = plotWidth / Math.max(1, points.length)
  const barWidth = Math.min(16, Math.max(5, groupWidth * 0.24))

  const scaleY = (value: number) => PAD_TOP + plotHeight - (value / max) * plotHeight

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="monthly-chart" role="img" aria-label="Доходы и расходы по месяцам">
      {[0, 1, 2, 3, 4].map((index) => {
        const value = step * index
        const y = scaleY(value)
        return (
          <g key={index}>
            <line x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={y} y2={y} stroke={index === 0 ? '#CBD2DE' : '#E9EDF3'} strokeWidth="1" />
            <text x={PAD_LEFT - 10} y={y + 4} textAnchor="end" className="chart-axis">{formatMoneyCompact(value)}</text>
          </g>
        )
      })}
      {points.map((point, index) => {
        const center = PAD_LEFT + groupWidth * index + groupWidth / 2
        const incomeHeight = point.income > 0 ? Math.max(1, (point.income / max) * plotHeight) : 0
        const expenseHeight = point.expense > 0 ? Math.max(1, (point.expense / max) * plotHeight) : 0
        return (
          <g key={point.key}>
            {incomeHeight > 0 && (
              <rect
                x={center - barWidth - 2}
                y={scaleY(point.income)}
                width={barWidth}
                height={incomeHeight}
                fill="#16865E"
                rx="2"
              >
                <title>{`${point.label}, доходы: ${formatMoneyCompact(point.income)}`}</title>
              </rect>
            )}
            {expenseHeight > 0 && (
              <rect
                x={center + 2}
                y={scaleY(point.expense)}
                width={barWidth}
                height={expenseHeight}
                fill="#D45252"
                rx="2"
              >
                <title>{`${point.label}, расходы: ${formatMoneyCompact(point.expense)}`}</title>
              </rect>
            )}
            <text x={center} y={HEIGHT - 10} textAnchor="middle" className="chart-axis">{point.label}</text>
          </g>
        )
      })}
      {values.every((value) => value === 0) && (
        <text x={WIDTH / 2} y={PAD_TOP + plotHeight / 2} textAnchor="middle" className="chart-empty">Нет данных за выбранный период</text>
      )}
    </svg>
  )
}
