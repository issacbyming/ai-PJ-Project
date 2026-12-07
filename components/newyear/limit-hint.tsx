'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { useLang } from './lang'

interface LimitHintProps {
  value: string
  max: number
  /** 預設是淺底上的灰字；深底（口袋）要傳淺色 */
  className?: string
}

/** 快打到字數上限時（剩 10 個字以內）才出現，免得打到一半被擋住卻不知道為什麼 */
export function LimitHint({ value, max, className }: LimitHintProps) {
  const { t } = useLang()
  const left = max - value.length
  if (left > 10) return null
  return (
    <p className={cn('text-[13px] leading-5', className ?? 'text-[#5D7566]')}>
      {t.charsLeft(Math.max(left, 0))}
    </p>
  )
}
