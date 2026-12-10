import { DateTime } from 'luxon'

export function isValidIsoDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && DateTime.fromISO(value, { zone: 'utc' }).isValid
}

export function nightCount(startDate: string, endDate: string) {
  const start = DateTime.fromISO(startDate, { zone: 'utc' }).startOf('day')
  const end = DateTime.fromISO(endDate, { zone: 'utc' }).startOf('day')
  return Math.round(end.diff(start, 'days').days)
}

export function displayDate(value: string) {
  return DateTime.fromISO(value).toFormat('MMM d, yyyy')
}

export function displayDateRange(startDate: string, endDate: string) {
  return `${displayDate(startDate)} – ${displayDate(endDate)}`
}
