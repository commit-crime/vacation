export const AUTH_CHANGED_EVENT = 'golden-hour-auth-changed'

export function notifyAuthChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_CHANGED_EVENT))
}
