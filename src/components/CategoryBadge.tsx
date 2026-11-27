import { getCategory } from '../data/categories'

interface CategoryBadgeProps {
  category: string
  compact?: boolean
}

export function CategoryBadge({ category, compact = false }: CategoryBadgeProps) {
  const info = getCategory(category)
  const Icon = info.icon
  return (
    <span className={`category-badge ${compact ? 'category-badge--compact' : ''}`}>
      <span
        className="category-badge__icon"
        style={{ color: info.color, backgroundColor: `${info.color}14` }}
        aria-hidden="true"
      >
        <Icon size={compact ? 15 : 17} strokeWidth={1.8} />
      </span>
      <span className="category-badge__label">{info.label}</span>
    </span>
  )
}
