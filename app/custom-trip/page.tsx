import { permanentRedirect } from 'next/navigation'

export default function CustomTripRedirectPage() {
  permanentRedirect('/shop')
}
