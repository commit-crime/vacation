import { permanentRedirect } from 'next/navigation'

export default function RentalRedirectPage() {
  permanentRedirect('/shop')
}
