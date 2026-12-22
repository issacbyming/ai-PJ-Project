'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { perPerson } from '@/lib/newyear/ledger-math'
import type { Person } from '@/lib/newyear/ledger-types'
import type { ExpenseDraft } from '@/lib/newyear/use-ledger'
import { useRevealOnMount } from './item-form'
import { useLang } from './lang'
import { LimitHint } from './limit-hint'
import { FOCUS } from './styles'

const FIELD =
  'h-12 w-full rounded-[10px] border bg-white px-3 text-base text-[#12301F] placeholder:text-[#5D7566]'

export const EXPENSE_LIMITS = { title: 40, minAmount: 1, maxAmount: 1000000 }

type Field = 'title' | 'amount' | 'payer' | 'split'

interface ExpenseFormProps {
  people: Person[]
  /** 編輯時預先填好；新增時是 null */
  initial: (ExpenseDraft & { id?: string }) | null
  /** 這筆支出目前顯示的譯文 */
  translated?: string
  /** 新增時「誰付的」預選這位（名字等於這支手機記住的名字），沒有就不預選 */
  defaultPayerId?: string
  submitLabel: string
  onSubmit: (draft: ExpenseDraft) => void
  onCancel: () => void
}

/** 記一筆／編輯一筆：花在什麼、金額、誰付的、誰要分 */
export function ExpenseForm({
  people,
  initial,
  translated,
  defaultPayerId,
  submitLabel,
  onSubmit,
  onCancel
}: ExpenseFormProps) {
  const { t } = useLang()
  const known = new Set(people.map(person => person.id))
  const [title, setTitle] = React.useState(initial?.title ?? '')
  const [amount, setAmount] = React.useState(
    initial ? String(initial.amount) : ''
  )
  const [payerId, setPayerId] = React.useState(
    initial?.payerId ?? defaultPayerId ?? ''
  )
  const [splitIds, setSplitIds] = React.useState<string[]>(
    initial
      ? initial.splitIds.filter(id => known.has(id))
      : people.map(person => person.id)
  )
  // 預設大家均分，只顯示一行；要挑人時才攤開名單
  const [picking, setPicking] = React.useState(
    () => !!initial && people.some(person => !initial.splitIds.includes(person.id))
  )
  // 按過「記下來」之後，才把缺的欄位標出來
  const [problems, setProblems] = React.useState<Partial<Record<Field, string>>>({})
  const formRef = useRevealOnMount()
  const titleRef = React.useRef<HTMLInputElement>(null)
  const amountRef = React.useRef<HTMLInputElement>(null)
  const payerRef = React.useRef<HTMLDivElement>(null)
  const splitRef = React.useRef<HTMLDivElement>(null)
  const ids = {
    title: React.useId(),
    titleHint: React.useId(),
    amount: React.useId(),
    amountHint: React.useId(),
    payer: React.useId(),
    payerHint: React.useId(),
    split: React.useId(),
    splitHint: React.useId()
  }

  // 只記整數元：小數點後面的不算
  const wholePart = amount.split('.')[0]
  const amountNumber = wholePart === '' ? NaN : Number(wholePart)
  const amountOk =
    Number.isInteger(amountNumber) &&
    amountNumber >= EXPENSE_LIMITS.minAmount &&
    amountNumber <= EXPENSE_LIMITS.maxAmount
  const selectedSplit = picking
    ? people.filter(person => splitIds.includes(person.id))
    : people

  const check = (): Partial<Record<Field, string>> => {
    const next: Partial<Record<Field, string>> = {}
    if (!title.trim()) next.title = t.needTitle
    if (amount === '') next.amount = t.needAmount
    else if (!amountOk)
      next.amount = t.amountRange(
        t.money(EXPENSE_LIMITS.minAmount),
        t.money(EXPENSE_LIMITS.maxAmount)
      )
    if (!payerId || !known.has(payerId)) next.payer = t.needPayer
    if (selectedSplit.length === 0) next.split = t.needSplit
    return next
  }

  // 改好一欄，那一欄的紅字就拿掉
  const clear = (field: Field) =>
    setProblems(current => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const found = check()
    setProblems(found)
    if (found.title) return titleRef.current?.focus()
    if (found.amount) return amountRef.current?.focus()
    if (found.payer) return payerRef.current?.querySelector('button')?.focus()
    if (found.split) return splitRef.current?.querySelector('button')?.focus()
    onSubmit({
      title: title.trim(),
      amount: amountNumber,
      payerId,
      splitIds: selectedSplit.map(person => person.id)
    })
  }

  const toggleSplit = (id: string) => {
    clear('split')
    setSplitIds(current =>
      current.includes(id) ? current.filter(x => x !== id) : [...current, id]
    )
  }

  const allSelected = selectedSplit.length === people.length

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="flex scroll-mt-4 flex-col gap-4 rounded-[14px] border-2 border-[#1F7A4D] bg-white p-3.5 text-[#12301F]"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={ids.title} className="text-[15px] font-bold">
          {t.spentOn}
        </label>
        <input
          ref={titleRef}
          id={ids.title}
          type="text"
          autoFocus={!initial}
          autoComplete="off"
          maxLength={EXPENSE_LIMITS.title}
          placeholder={t.spentOnPlaceholder}
          value={title}
          aria-invalid={!!problems.title}
          aria-describedby={problems.title ? ids.titleHint : undefined}
          onChange={event => {
            setTitle(event.target.value)
            if (event.target.value.trim()) clear('title')
          }}
          className={cn(
            FIELD,
            problems.title ? 'border-2 border-[#A32018]' : 'border-[#8FAE98]',
            FOCUS
          )}
        />
        <Problem id={ids.titleHint} text={problems.title} />
        <LimitHint value={title} max={EXPENSE_LIMITS.title} />
        {translated && (
        <p className="break-words text-[13px] leading-5 text-[#5D7566]">
          {t.editOriginalHint(translated)}
        </p>
      )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={ids.amount} className="text-[15px] font-bold">
          {t.amount}
        </label>
        <div className="relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-base font-bold text-[#4A6353]"
          >
            NT$
          </span>
          <input
            ref={amountRef}
            id={ids.amount}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            placeholder="0"
            value={amount}
            aria-invalid={!!problems.amount}
            aria-describedby={problems.amount ? ids.amountHint : undefined}
            onChange={event => {
              // 全形數字轉半形；只留數字與第一個小數點；小數點後面的不算進金額（下面會提示）
              const halfWidth = event.target.value
                .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
                .replace(/．/g, '.')
              const [whole = '', ...rest] = halfWidth.replace(/[^\d.]/g, '').split('.')
              const digits = whole.replace(/^0+/, '').slice(0, 7)
              setAmount(rest.length > 0 ? `${digits}.${rest.join('').slice(0, 2)}` : digits)
              if (digits) clear('amount')
            }}
            className={cn(
              FIELD,
              'pl-[52px] font-bold tabular-nums',
              problems.amount ? 'border-2 border-[#A32018]' : 'border-[#8FAE98]',
              FOCUS
            )}
          />
        </div>
        <Problem id={ids.amountHint} text={problems.amount} />
        {amount.includes('.') && !problems.amount && (
          <p className="text-sm leading-[22px] text-[#4A6353]">
            {t.wholeOnly}
            {amountOk ? t.recordedAs(t.money(amountNumber)) : ''}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <p id={ids.payer} className="text-[15px] font-bold">
          {t.whoPaid}
        </p>
        <div
          ref={payerRef}
          role="group"
          aria-labelledby={ids.payer}
          aria-describedby={problems.payer ? ids.payerHint : undefined}
          className="flex flex-wrap gap-1.5"
        >
          {people.map(person => (
            <Chip
              key={person.id}
              selected={payerId === person.id}
              onClick={() => {
                setPayerId(person.id)
                clear('payer')
              }}
            >
              {person.name}
            </Chip>
          ))}
        </div>
        <Problem id={ids.payerHint} text={problems.payer} />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <p id={ids.split} className="text-[15px] font-bold">
            {t.whoSplits}
          </p>
          <button
            type="button"
            onClick={() => {
              if (!picking) {
                setSplitIds(people.map(person => person.id))
                setPicking(true)
                return
              }
              clear('split')
              setSplitIds(allSelected ? [] : people.map(person => person.id))
            }}
            className={cn(
              '-mr-1 h-11 whitespace-nowrap rounded-[10px] px-2 text-sm text-[#17603C] underline underline-offset-4',
              FOCUS
            )}
          >
            {!picking ? t.splitSome : allSelected ? t.selectNone : t.selectAll}
          </button>
        </div>
        {!picking && <p className="text-[15px] leading-[22px]">{t.splitAll(people.length)}</p>}
        <div
          ref={splitRef}
          hidden={!picking}
          role="group"
          aria-labelledby={ids.split}
          aria-describedby={problems.split ? ids.splitHint : undefined}
          className={picking ? 'flex flex-wrap gap-1.5' : 'hidden'}
        >
          {people.map(person => (
            <Chip
              key={person.id}
              selected={splitIds.includes(person.id)}
              check
              onClick={() => toggleSplit(person.id)}
            >
              {person.name}
            </Chip>
          ))}
        </div>
        <Problem id={ids.splitHint} text={problems.split} />
        {amountOk && selectedSplit.length > 0 && (
          <p aria-live="polite" className="text-sm leading-[22px] text-[#4A6353]">
            {selectedSplit.length === 1
              ? t.allOnOne(selectedSplit[0].name, t.money(amountNumber))
              : t.splitEach(
                  selectedSplit.length,
                  t.money(perPerson(amountNumber, selectedSplit.length))
                )}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2">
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
          className={cn(
            'h-11 whitespace-nowrap rounded-[10px] bg-[#1F7A4D] px-5 text-[15px] font-bold text-white',
            FOCUS
          )}
        >
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

function Problem({ id, text }: { id: string; text?: string }) {
  if (!text) return null
  return (
    <p id={id} role="alert" className="text-sm leading-5 text-[#A32018]">
      {text}
    </p>
  )
}

/** 選人的圓角標籤；check 是多選（前面打勾），沒有 check 是單選 */
function Chip({
  selected,
  check,
  onClick,
  children
}: {
  selected: boolean
  check?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'flex h-11 max-w-full items-center gap-1 rounded-full border px-4 text-[15px]',
        selected
          ? 'border-[#12301F] bg-[#12301F] font-bold text-white'
          : 'border-[#8FAE98] bg-white text-[#12301F]',
        FOCUS
      )}
    >
      {check && (
        <span aria-hidden="true" className="w-3.5 shrink-0 text-center">
          {selected ? '✓' : ''}
        </span>
      )}
      <span className="min-w-0 truncate">{children}</span>
    </button>
  )
}
