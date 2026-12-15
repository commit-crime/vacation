import 'server-only'

export function isPostgresUniqueViolation(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== 'object' || depth > 4) return false
  if ((error as { code?: unknown }).code === '23505') return true
  return isPostgresUniqueViolation((error as { cause?: unknown }).cause, depth + 1)
}
