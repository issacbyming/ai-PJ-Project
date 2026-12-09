'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { KIND_ORDER, LIMITS } from '@/lib/newyear/config'
import { LimitHint } from './limit-hint'
import type { DayId, Slot } from '@/lib/newyear/types'
import type { ItemDraft } from '@/lib/newyear/use-planner'
import { useLang } from './lang'
import { FOCUS } from './styles'

const POCKET_VALUE = '__pocket__'

const FIELD =
  'h-12 w-full rounded-[10px] border border-[#8FAE98] bg-white px-3 text-base text-[#12301F] placeholder:text-[#5D7566]'

interface ItemFormProps {
  initial: ItemDraft
  /** 這張卡片目前顯示的譯文；有的話在標題下面說明「這裡改的是原文」 */
  translated?: string
  slotsByDay: Record<DayId, Slot[]>
  /** 選單裡時段要顯示的名字（有譯文就給譯文）；沒給就用原文 */
  slotLabel?: (slot: Slot) => string
  /** 顯示「排在哪個時段」的選單（編輯既有項目、或從口袋排時段時用） */
  showSlot?: boolean
  submitLabel: string
  onSubmit: (draft: ItemDraft) => void
  onCancel: () => void
  onDelete?: () => void
}

export function ItemForm({
  initial,
  translated,
  slotsByDay,
  slotLabel,
  showSlot = false,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete
}: ItemFormProps) {
  const { t } = useLang()
  const [draft, setDraft] = React.useState<ItemDraft>(initial)
  const titleId = React.useId()
  const whoId = React.useId()
  const whoRef = React.useRef<HTMLInputElement>(null)
  const slotId = React.useId()
  const canSubmit = draft.title.trim().length > 0
  const formRef = useRevealOnMount()

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!canSubmit) return
    onSubmit({
      ...draft,
      title: draft.title.trim(),
      who: draft.who.trim()
    })
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      className="flex scroll-mb-24 scroll-mt-4 flex-col gap-2.5 rounded-[14px] border-2 border-[#1F7A4D] bg-white p-3.5 text-[#12301F]"
    >
      <label htmlFor={titleId} className="sr-only">
        {t.titleLabel}
      </label>
      <input
        id={titleId}
        type="text"
        autoFocus
        autoComplete="off"
        maxLength={LIMITS.title}
        placeholder={t.titlePlaceholder}
        value={draft.title}
        onChange={event => setDraft({ ...draft, title: event.target.value })}
        className={cn(FIELD, FOCUS)}
      />
      <LimitHint value={draft.title} max={LIMITS.title} />
      {translated && (
        <p className="break-words text-[13px] leading-5 text-[#5D7566]">
          {t.editOriginalHint(translated)}
        </p>
      )}

      <div role="group" aria-label={t.kindGroup} className="flex gap-1.5">
        {KIND_ORDER.map(kind => {
          const selected = draft.kind === kind
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={selected}
              onClick={() => setDraft({ ...draft, kind })}
              className={cn(
                'h-11 flex-auto whitespace-nowrap rounded-[10px] border px-2 text-sm',
                selected
                  ? 'border-[#12301F] bg-[#12301F] font-bold text-white'
                  : 'border-[#8FAE98] bg-white text-[#12301F]',
                FOCUS
              )}
            >
              {t.kinds[kind].label}
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor={whoId} className="shrink-0 text-sm text-[#4A6353]">
          {t.proposer}
        </label>
        <div className="relative min-w-0 flex-1">
          <input
            ref={whoRef}
            id={whoId}
            type="text"
            autoComplete="nickname"
            maxLength={LIMITS.who}
            placeholder={t.proposerPlaceholder}
            value={draft.who}
            onChange={event => setDraft({ ...draft, who: event.target.value })}
            className={cn(FIELD, draft.who && 'pr-11', FOCUS)}
          />
          {/* 有字時給一個「×」，一下就能清空（預先填的名字也看得出可以不填） */}
          {draft.who && (
            <button
              type="button"
              aria-label={t.clearProposer}
              onClick={() => {
                setDraft({ ...draft, who: '' })
                whoRef.current?.focus()
              }}
              className={cn(
                'absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[10px] text-xl leading-none text-[#4A6353]',
                FOCUS
              )}
            >
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
      </div>

      {showSlot && (
        <div className="flex items-center gap-2">
          <label htmlFor={slotId} className="shrink-0 text-sm text-[#4A6353]">
            {t.scheduleIn}
          </label>
          <select
            id={slotId}
            value={draft.slotId ?? POCKET_VALUE}
            onChange={event =>
              setDraft({
                ...draft,
                slotId:
                  event.target.value === POCKET_VALUE
                    ? null
                    : event.target.value
              })
            }
            className={cn(FIELD, FOCUS)}
          >
            <option value={POCKET_VALUE}>{t.pocketOption}</option>
            {([1, 2] as DayId[]).map(day => (
              <optgroup key={day} label={t.days[day].heading}>
                {slotsByDay[day].map(slot => (
                  <option key={slot.id} value={slot.id}>
                    {slotLabel ? slotLabel(slot) : slot.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}

      <div className="mt-0.5 flex flex-wrap items-center gap-2">
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className={cn(
              '-ml-1 h-11 whitespace-nowrap rounded-[10px] px-2 text-[15px] text-[#A32018]',
              FOCUS
            )}
          >
            {t.deleteItem}
          </button>
        )}
        {/* 取消與送出靠右成一組；太窄（例如法文）時整組換到下一行 */}
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] px-4 text-[15px] text-[#4A6353]',
              FOCUS
            )}
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className={cn(
              'min-h-11 rounded-[10px] bg-[#1F7A4D] px-5 py-2.5 text-[15px] font-bold text-white disabled:bg-[#C9D6CC] disabled:text-[#4A6353]',
              FOCUS
            )}
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </form>
  )
}

/** 表單打開時捲到看得到的位置，避免被底部的口袋擋住 */
export function useRevealOnMount<T extends HTMLElement = HTMLFormElement>() {
  const ref = React.useRef<T>(null)
  React.useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return ref
}
