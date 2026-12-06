import type { Metadata } from 'next'
import { Ledger } from '@/components/newyear/ledger'
import { DICTS } from '@/lib/newyear/i18n'

export const metadata: Metadata = {
  title: DICTS.zh.docTitleLedger
}

export default function NewYearLedgerPage() {
  return <Ledger />
}
