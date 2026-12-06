'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { useLang } from './lang'
import { FOCUS } from './styles'

interface NoticeBarProps {
  text: string
  /** 有給就顯示「復原」按鈕 */
  onUndo?: () => void
  /** 正在復原，按鈕先停用，免得按兩次 */
  busy?: boolean
  onDismiss: () => void
}

/**
 * 畫面上方的一行提示：刪除之後出現「復原」，復原之後說結果。
 * 放在上方而不是下方，免得蓋住底部的口袋。行程頁、帳務頁共用。
 */
export function NoticeBar({ text, onUndo, busy, onDismiss }: NoticeBarProps) {
  const { t } = useLang()
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-3 z-50 mx-auto flex w-[calc(100%-24px)] max-w-[536px] items-center gap-2 rounded-xl border border-[rgba(255,255,255,0.4)] bg-[#12301F] py-1.5 pl-4 pr-1.5 text-[15px] leading-[22px] text-white shadow-[0_8px_24px_rgba(12,16,48,0.3)]"
    >
      <span className="min-w-0 flex-1 py-1.5">{text}</span>
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          disabled={busy}
          className={cn(
            'h-11 shrink-0 whitespace-nowrap rounded-lg bg-[#FFC857] px-4 font-bold text-[#2A1A00] disabled:opacity-60',
            FOCUS
          )}
        >
          {busy ? t.undoing : t.undo}
        </button>
      )}
      <button
        type="button"
        aria-label={t.dismissNotice}
        onClick={onDismiss}
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xl leading-none text-[#C9D6CC]',
          FOCUS
        )}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  )
}
