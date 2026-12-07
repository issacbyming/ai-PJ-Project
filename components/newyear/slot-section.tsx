'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { LIMITS } from '@/lib/newyear/config'
import { getSavedName } from '@/lib/newyear/identity'
import type { DayId, Item, Slot } from '@/lib/newyear/types'
import type { Planner } from '@/lib/newyear/use-planner'
import { CardMeta, ItemDetail, confirmRemoveItem } from './item-detail'
import { ItemForm, useRevealOnMount } from './item-form'
import { useLang } from './lang'
import { FOCUS, KIND_TAG, TONE, type Tone } from './styles'

/** 整頁同一時間只會打開一個表單 */
export type OpenPanel =
  | { type: 'add'; slotId: string }
  | { type: 'detail'; itemId: string }
  | { type: 'edit'; itemId: string }
  | { type: 'slot'; slotId: string }
  | { type: 'new-slot'; day: DayId }
  | null

interface SlotSectionProps {
  slot: Slot
  items: Item[]
  tone: Tone
  planner: Planner
  open: OpenPanel
  setOpen: (open: OpenPanel) => void
  isFirst: boolean
  isLast: boolean
}

export function SlotSection({
  slot,
  items,
  tone,
  planner,
  open,
  setOpen,
  isFirst,
  isLast
}: SlotSectionProps) {
  const t = TONE[tone]
  const { t: words } = useLang()
  const editingSlot = open?.type === 'slot' && open.slotId === slot.id
  const adding = open?.type === 'add' && open.slotId === slot.id

  return (
    <section data-slot-id={slot.id} className="flex gap-3 rounded-xl">
      <div aria-hidden="true" className="flex w-3.5 shrink-0 flex-col items-center">
        <span className={cn('mt-[17px] h-2.5 w-2.5 shrink-0 rounded-full', t.dot)} />
        <span className={cn('w-0.5 flex-1', t.rail)} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col pb-6">
        {editingSlot ? (
          <SlotNameForm
            initial={slot.name}
            submitLabel={words.save}
            onSubmit={name => {
              planner.renameSlot(slot, name)
              setOpen(null)
            }}
            onCancel={() => setOpen(null)}
            extra={
              <>
                <button
                  type="button"
                  disabled={isFirst}
                  onClick={() => planner.moveSlot(slot, -1)}
                  className={cn(SLOT_ACTION, FOCUS)}
                >
                  {words.moveEarlier}
                </button>
                <button
                  type="button"
                  disabled={isLast}
                  onClick={() => planner.moveSlot(slot, 1)}
                  className={cn(SLOT_ACTION, FOCUS)}
                >
                  {words.moveLater}
                </button>
              </>
            }
            onDelete={() => {
              const message =
                words.confirmDeleteSlot(slot.name, items.length) +
                words.recoverHint
              if (window.confirm(message)) {
                planner.removeSlot(slot.id)
                setOpen(null)
              }
            }}
          />
        ) : (
          <div className="flex h-11 items-center justify-between">
            <h3 className="text-[17px] font-bold">{slot.name}</h3>
            <button
              type="button"
              aria-label={words.slotEditAria(slot.name)}
              onClick={() => setOpen({ type: 'slot', slotId: slot.id })}
              className={cn(
                '-mr-2 flex h-11 w-11 items-center justify-center rounded-full',
                t.sub,
                FOCUS
              )}
            >
              <PencilIcon />
            </button>
          </div>
        )}

        <div className="mt-1 flex flex-col gap-1.5">
          {items.map(item =>
            open?.type === 'edit' && open.itemId === item.id ? (
              <ItemForm
                key={item.id}
                initial={item}
                slotsByDay={planner.slotsByDay}
                showSlot
                submitLabel={words.save}
                onSubmit={draft => {
                  planner.updateItem({ ...item, ...draft })
                  setOpen(null)
                }}
                onCancel={() => setOpen({ type: 'detail', itemId: item.id })}
                onDelete={() => {
                  if (!confirmRemoveItem(item, planner, words)) return
                  planner.removeItem(item.id)
                  setOpen(null)
                }}
              />
            ) : open?.type === 'detail' && open.itemId === item.id ? (
              <ItemDetail
                key={item.id}
                item={item}
                planner={planner}
                onEdit={() => setOpen({ type: 'edit', itemId: item.id })}
                onClose={() => setOpen(null)}
                onDelete={() => {
                  if (!confirmRemoveItem(item, planner, words)) return
                  planner.removeItem(item.id)
                  setOpen(null)
                }}
              />
            ) : (
              <button
                key={item.id}
                type="button"
                data-item-card={item.id}
                onClick={() => setOpen({ type: 'detail', itemId: item.id })}
                className={cn(
                  'flex min-h-[52px] items-center gap-2.5 rounded-xl px-3 py-2 text-left',
                  t.row,
                  FOCUS
                )}
              >
                <span
                  className={cn(
                    'flex h-[26px] min-w-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-md px-1.5 text-xs font-bold',
                    KIND_TAG[item.kind]
                  )}
                >
                  {words.kinds[item.kind].label}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="break-words text-[15px]">{item.title}</span>
                  <CardMeta
                    who={item.who}
                    reactions={planner.reactionsFor(item.id)}
                    commentCount={planner.commentsFor(item.id).length}
                    className={cn('mt-0.5 text-[15px]', t.sub)}
                  />
                </span>
              </button>
            )
          )}

          {adding ? (
            <ItemForm
              initial={{
                title: '',
                kind: 'food',
                // 提議者預設是自己（留言時記住的名字）
                who: getSavedName(),
                slotId: slot.id
              }}
              slotsByDay={planner.slotsByDay}
              submitLabel={words.addTo(slot.name)}
              onSubmit={draft => {
                planner.addItem(draft)
                setOpen(null)
              }}
              onCancel={() => setOpen(null)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setOpen({ type: 'add', slotId: slot.id })}
              className={cn(
                'h-11 rounded-xl border border-dashed text-sm',
                t.dashed,
                FOCUS
              )}
            >
              {words.addInSlot(slot.name)}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

const SLOT_ACTION =
  'h-11 rounded-[10px] px-2.5 text-sm text-[#12301F] disabled:text-[#9AA89E]'

interface SlotNameFormProps {
  initial: string
  submitLabel: string
  onSubmit: (name: string) => void
  onCancel: () => void
  extra?: React.ReactNode
  /** 有給就在最下面一排左邊放紅字「刪除時段」，和移動的按鈕分開 */
  onDelete?: () => void
}

/** 新增時段、或改時段名稱用的小表單 */
export function SlotNameForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  extra,
  onDelete
}: SlotNameFormProps) {
  const { t } = useLang()
  const [name, setName] = React.useState(initial)
  const inputId = React.useId()
  const canSubmit = name.trim().length > 0
  const formRef = useRevealOnMount()

  return (
    <form
      ref={formRef}
      onSubmit={event => {
        event.preventDefault()
        if (canSubmit) onSubmit(name.trim())
      }}
      className="flex scroll-mb-24 scroll-mt-4 flex-col gap-2 rounded-[14px] border-2 border-[#1F7A4D] bg-white p-3.5 text-[#12301F]"
    >
      <label htmlFor={inputId} className="sr-only">
        {t.slotNameLabel}
      </label>
      <input
        id={inputId}
        type="text"
        autoFocus
        autoComplete="off"
        maxLength={LIMITS.slotName}
        placeholder={t.slotNamePlaceholder}
        value={name}
        onChange={event => setName(event.target.value)}
        className={cn(
          'h-12 w-full rounded-[10px] border border-[#8FAE98] bg-white px-3 text-base placeholder:text-[#5D7566]',
          FOCUS
        )}
      />
      {extra && <div className="flex flex-wrap gap-x-1">{extra}</div>}
      <div className="flex flex-wrap items-center gap-2">
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className={cn(
              '-ml-1 h-11 whitespace-nowrap rounded-[10px] px-2 text-[15px] text-[#A32018]',
              FOCUS
            )}
          >
            {t.deleteSlot}
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={cn('h-11 whitespace-nowrap rounded-[10px] px-4 text-[15px] text-[#4A6353]', FOCUS)}
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] bg-[#1F7A4D] px-5 text-[15px] font-bold text-white disabled:bg-[#C9D6CC] disabled:text-[#4A6353]',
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

function PencilIcon() {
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
    >
      <path d="M10.5 2.5l3 3L5.5 13.5l-3.5.5.5-3.5z" />
    </svg>
  )
}
