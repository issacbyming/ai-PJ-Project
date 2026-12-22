import type { Metadata } from 'next'
import { Arrivals } from '@/components/newyear/arrivals'
import { DICTS } from '@/lib/newyear/i18n'

export const metadata: Metadata = {
  title: DICTS.zh.docTitleArrivals
}

export default function NewYearArrivalsPage() {
  return <Arrivals />
}
