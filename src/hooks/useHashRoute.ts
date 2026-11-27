import { useEffect, useState } from 'react'

export type RouteKey = 'overview' | 'transactions' | 'analytics' | 'budget'

export const ROUTES: RouteKey[] = ['overview', 'transactions', 'analytics', 'budget']

function readRoute(): RouteKey {
  const hash = window.location.hash.replace(/^#\/?/, '')
  return ROUTES.includes(hash as RouteKey) ? (hash as RouteKey) : 'overview'
}

export function useHashRoute(): [RouteKey, (route: RouteKey) => void] {
  const [route, setRoute] = useState<RouteKey>(readRoute)

  useEffect(() => {
    const handleHashChange = () => setRoute(readRoute())
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const navigate = (next: RouteKey) => {
    window.location.hash = `#/${next}`
    setRoute(next)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  return [route, navigate]
}
