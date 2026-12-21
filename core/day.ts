import { dayISO } from './model.ts'

// LifeOS supplies its waking date and fallback time. A direct visit uses 05:00.
// Do not carry a manually started day forward to subsequent mornings.
export function practiceDate(now = new Date(), query = location.search) {
  const params = new URLSearchParams(query)
  const date = dayISO(now)
  const previous = new Date(now)
  previous.setDate(previous.getDate()-1)
  const cutoff = Number(params.get('start'))
  const start = cutoff >= 240 && cutoff <= 420 ? cutoff : 300
  if (params.get('day') === date || now.getHours()*60+now.getMinutes() >= start) return date
  return dayISO(previous)
}
