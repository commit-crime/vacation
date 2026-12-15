export function sanitizeNextPath(value: unknown, fallback = '/account') {
  if (typeof value !== 'string') return fallback
  if (!value.startsWith('/') || value.startsWith('//')) return fallback
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback
  return value
}
