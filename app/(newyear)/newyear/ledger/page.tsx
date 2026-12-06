import type { Metadata } from 'next'
import { Ledger } from '@/components/newyear/ledger'
import { TRIP } from '@/lib/newyear/config'

export const metadata: Metadata = {
  title: `帳務｜${TRIP.title}`
}

export default function NewYearLedgerPage() {
  return <Ledger />
}
