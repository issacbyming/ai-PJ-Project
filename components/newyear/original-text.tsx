'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import type { Shown } from '@/lib/newyear/translate'
import { useLang } from './lang'

/**
 * 自動翻譯：主文字是譯文時，下面一行小字附原文。沒有譯文時什麼都不畫（畫面和沒翻譯時一樣）。
 * 顏色由呼叫的地方給，和那一塊的次要文字同色（對比已經驗過）。
 */
export function OriginalText({
  shown,
  className
}: {
  shown: Shown
  className?: string
}) {
  const { t } = useLang()
  if (!shown.original) return null
  return (
    <span
      className={cn(
        'block min-w-0 whitespace-pre-wrap break-words text-[13px] font-normal leading-[18px]',
        className
      )}
    >
      <span className="sr-only">{t.originalSr}</span>
      <span lang={shown.originalLang}>{shown.original}</span>
    </span>
  )
}
