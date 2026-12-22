import type { Metadata } from 'next'
import { RoleCardsScreen } from '@/components/newyear/role-cards-screen'
import { DICTS } from '@/lib/newyear/i18n'

export const metadata: Metadata = {
  title: DICTS.zh.docTitleCards
}

export default function NewYearCardsScreenPage() {
  return <RoleCardsScreen />
}
