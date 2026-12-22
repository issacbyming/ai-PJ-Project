import type { Metadata } from 'next'
import { RoleCards } from '@/components/newyear/role-cards'
import { DICTS } from '@/lib/newyear/i18n'

export const metadata: Metadata = {
  title: DICTS.zh.docTitleCards
}

export default function NewYearCardsPage() {
  return <RoleCards />
}
