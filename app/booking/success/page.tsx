import { permanentRedirect } from 'next/navigation'

export default function LegacyBookingSuccessRedirectPage() {
  permanentRedirect('/')
}
