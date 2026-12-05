'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { FOCUS } from './styles'

/** 「最近刪除」列表上的一筆，行程頁、帳務頁各自把資料轉成這個樣子 */
export interface DeletedRow {
  id: string
  /** 例如「卡片」「時段」「支出」 */
  kindLabel: string
  label: string
  /** 補充說明，例如「連同 2 則留言」 */
  detail?: string
  who: string
  createdAt: string
}

interface RecentlyDeletedProps {
  rows: DeletedRow[]
  restoringIds: string[]
  onRestore: (id: string) => void
  /** 說明這個列表會留什麼，例如「刪掉的卡片和時段」 */
  what: string
}

/** 頁面最下面的「最近刪除」：平常收起來，打開後每一筆都能按「復原」 */
export function RecentlyDeleted({
  rows,
  restoringIds,
  onRestore,
  what
}: RecentlyDeletedProps) {
  const [open, setOpen] = React.useState(false)
  const listId = React.useId()

  if (rows.length === 0) return null

  return (
    <section aria-label="最近刪除" className="pb-8 text-[#12301F]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className={cn(
          'flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border border-[#C9D6CC] bg-white px-3.5 py-2 text-left text-[#12301F]',
          FOCUS
        )}
      >
        <TrashIcon />
        <span className="min-w-0 flex-1 leading-[22px]">
          <span className="text-[15px] font-bold">
            最近刪除（{rows.length}）
          </span>
          <span className="text-sm text-[#4A6353]">・刪錯了可以從這裡復原</span>
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn('shrink-0 text-[#4A6353]', open && 'rotate-180')}
        >
          <path d="M3 5l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <div id={listId} className="mt-2 flex flex-col gap-2">
          <p className="text-sm leading-[22px] text-[#4A6353]">
            {what}會先留在這裡，按「復原」就放回原本的地方。
          </p>
          <ul className="flex flex-col gap-2">
            {rows.map(row => {
              const busy = restoringIds.includes(row.id)
              return (
                <li
                  key={row.id}
                  className="flex items-center gap-3 rounded-xl border border-[#D5E0D3] bg-white py-2.5 pl-3.5 pr-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[15px] leading-[22px]">
                      <span className="mr-1.5 inline-flex h-6 items-center rounded-md bg-[#E3EBE1] px-1.5 align-[1px] text-[13px] font-bold text-[#4A6353]">
                        {row.kindLabel}
                      </span>
                      <span className="font-bold">{row.label}</span>
                    </p>
                    <p className="mt-0.5 text-[13px] leading-5 text-[#5D7566]">
                      {[
                        `${formatTime(row.createdAt)} ${
                          row.who ? `${row.who}刪的` : '刪除'
                        }`,
                        row.detail
                      ]
                        .filter(Boolean)
                        .join('・')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestore(row.id)}
                    disabled={busy}
                    aria-label={`復原「${row.label}」`}
                    className={cn(
                      'h-11 shrink-0 whitespace-nowrap rounded-[10px] border border-[#1F7A4D] px-4 text-[15px] font-bold text-[#17603C] disabled:opacity-60',
                      FOCUS
                    )}
                  >
                    {busy ? '復原中…' : '復原'}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}

function TrashIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-[#4A6353]"
    >
      <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4" />
    </svg>
  )
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}
