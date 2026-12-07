'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import type { Person } from '@/lib/newyear/ledger-types'
import type { Ledger } from '@/lib/newyear/use-ledger'
import { useLang } from './lang'
import { FOCUS } from './styles'

const NAME_MAX = 20

/** 「一起分帳的人」：人名標籤、加人、點人名改名或刪除 */
export function PeopleSection({ ledger }: { ledger: Ledger }) {
  const { t } = useLang()
  // 'new'：正在加人；人的 id：正在改這個人；null：都收起來
  const [open, setOpen] = React.useState<string | null>(null)
  const editing = ledger.people.find(person => person.id === open) ?? null

  return (
    <section id="people" aria-labelledby="people-heading" className="scroll-mt-4 pb-8">
      <h2 id="people-heading" className="text-[22px] font-extrabold leading-[30px]">
        {t.peopleHeading}
      </h2>
      <p className="mb-3 mt-1 text-sm leading-[22px] text-[#4A6353]">
        {t.peopleHint}
      </p>

      <div className="flex flex-wrap gap-2">
        {ledger.people.map(person => (
          <button
            key={person.id}
            type="button"
            aria-expanded={open === person.id}
            onClick={() => setOpen(open === person.id ? null : person.id)}
            className={cn(
              'flex h-11 max-w-full items-center rounded-full border px-4 text-[15px]',
              open === person.id
                ? 'border-[#12301F] bg-[#12301F] font-bold text-white'
                : 'border-[#B7CDBD] bg-white text-[#12301F]',
              FOCUS
            )}
          >
            <span className="min-w-0 truncate">{person.name}</span>
          </button>
        ))}
        {open !== 'new' && (
          <button
            type="button"
            onClick={() => setOpen('new')}
            className={cn(
              'h-11 whitespace-nowrap rounded-full border border-dashed border-[#8FAE98] px-4 text-[15px] text-[#4A6353]',
              FOCUS
            )}
          >
            {t.addPerson}
          </button>
        )}
      </div>

      {open === 'new' && (
        <div className="mt-3">
          <NameForm
            key="new"
            initial=""
            submitLabel={t.addIn}
            existing={ledger.people}
            onSubmit={name => {
              ledger.addPerson(name)
              // 留著表單，可以一個接一個加
            }}
            onCancel={() => setOpen(null)}
            keepOpen
          />
        </div>
      )}

      {editing && (
        <div className="mt-3">
          <NameForm
            key={editing.id}
            initial={editing.name}
            submitLabel={t.save}
            existing={ledger.people.filter(person => person.id !== editing.id)}
            onSubmit={name => {
              if (name !== editing.name) ledger.renamePerson(editing, name)
              setOpen(null)
            }}
            onCancel={() => setOpen(null)}
            extra={
              <DeletePerson
                person={editing}
                used={ledger.usedPersonIds.has(editing.id)}
                onDelete={() => {
                  ledger.removePerson(editing.id)
                  setOpen(null)
                }}
              />
            }
          />
        </div>
      )}
    </section>
  )
}

function DeletePerson({
  person,
  used,
  onDelete
}: {
  person: Person
  used: boolean
  onDelete: () => void
}) {
  const { t } = useLang()
  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <button
        type="button"
        disabled={used}
        onClick={() => {
          if (window.confirm(t.confirmDeletePerson(person.name))) onDelete()
        }}
        className={cn(
          '-ml-1 h-11 whitespace-nowrap rounded-[10px] px-2 text-[15px] text-[#A32018] disabled:text-[#9AA89E]',
          FOCUS
        )}
      >
        {t.deletePerson}
      </button>
      {used && (
        <span className="text-[13px] leading-5 text-[#5D7566]">
          {t.personUsed}
        </span>
      )}
    </div>
  )
}

interface NameFormProps {
  initial: string
  submitLabel: string
  /** 其他人的名字，用來提醒重複 */
  existing: Person[]
  onSubmit: (name: string) => void
  onCancel: () => void
  /** 送出後清空、留著表單（加人時一個接一個加） */
  keepOpen?: boolean
  extra?: React.ReactNode
}

function NameForm({
  initial,
  submitLabel,
  existing,
  onSubmit,
  onCancel,
  keepOpen,
  extra
}: NameFormProps) {
  const { t } = useLang()
  const [name, setName] = React.useState(initial)
  const [problem, setProblem] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const inputId = React.useId()
  const hintId = React.useId()

  return (
    <form
      onSubmit={event => {
        event.preventDefault()
        const trimmed = name.trim()
        if (!trimmed) {
          setProblem(t.needName)
          inputRef.current?.focus()
          return
        }
        if (existing.some(person => person.name === trimmed)) {
          setProblem(t.nameTaken(trimmed))
          inputRef.current?.focus()
          return
        }
        onSubmit(trimmed)
        if (keepOpen) {
          setName('')
          setProblem(null)
          inputRef.current?.focus()
        }
      }}
      noValidate
      className="flex flex-col gap-2 rounded-[14px] border-2 border-[#1F7A4D] bg-white p-3.5 text-[#12301F]"
    >
      <label htmlFor={inputId} className="sr-only">
        {t.nameLabel}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        autoFocus
        autoComplete="off"
        maxLength={NAME_MAX}
        placeholder={t.namePlaceholder}
        value={name}
        aria-invalid={!!problem}
        aria-describedby={problem ? hintId : undefined}
        onChange={event => {
          setName(event.target.value)
          setProblem(null)
        }}
        className={cn(
          'h-12 w-full rounded-[10px] border bg-white px-3 text-base placeholder:text-[#5D7566]',
          problem ? 'border-2 border-[#A32018]' : 'border-[#8FAE98]',
          FOCUS
        )}
      />
      {problem && (
        <p id={hintId} role="alert" className="text-sm leading-5 text-[#A32018]">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {extra}
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] px-4 text-[15px] text-[#4A6353]',
              FOCUS
            )}
          >
            {keepOpen ? t.close : t.cancel}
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
      </div>
    </form>
  )
}
