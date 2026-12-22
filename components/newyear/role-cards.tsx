'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import {
  ANSWER_KINDS,
  CARDS,
  CARD_LIMITS,
  KEYWORD_KINDS,
  byCreated,
  cleanKeyword,
  type RoleCard
} from '@/lib/newyear/cards'
import { getSavedName, newId } from '@/lib/newyear/identity'
import { useRecords, type RecordsState } from '@/lib/newyear/use-records'
import { useRevealOnMount } from './item-form'
import { useDocumentTitle, useLang } from './lang'
import { LimitHint } from './limit-hint'
import { NoticeBar } from './notice-bar'
import { OriginalText } from './original-text'
import { RecentlyDeleted } from './recently-deleted'
import { FOCUS } from './styles'
import { COLUMN, TripHeader } from './trip-header'

type CardsState = RecordsState<RoleCard>

const FIELD =
  'w-full min-w-0 rounded-[10px] border border-[#8FAE98] bg-white px-3 text-base text-[#12301F] placeholder:text-[#5D7566]'

export function RoleCards() {
  const { t } = useLang()
  const state = useRecords(CARDS, { saved: t.noticeCardSaved, back: t.noticeCardBack })
  useDocumentTitle(t.docTitleCards)
  /** 'new'：正在新增；卡片的 id：正在改那一張 */
  const [open, setOpen] = React.useState<string | null>(null)
  const cards = React.useMemo(() => [...state.records].sort(byCreated), [state.records])

  return (
    <div className="min-h-screen bg-[#EEF4EC] pb-16" style={{ overflowAnchor: 'none' }}>
      <div className="bg-[#0C1030] pb-6 pt-7 text-[#F4F2FF]">
        <TripHeader current="cards" subtitle={t.cardsSubtitle}>
          {state.ready && state.mode === 'local' && (
            <p className="mt-4 rounded-xl border border-[#FFC857] px-3.5 py-2.5 text-[13px] leading-5 text-[#FFC857]">
              {t.localMode}
            </p>
          )}
        </TripHeader>
      </div>

      <div className={cn(COLUMN, 'pt-7 text-[#12301F]')}>
        {!state.ready ? (
          <p className="pb-8 text-[15px] text-[#4A6353]">{t.loading}</p>
        ) : (
          <>
            <div className="flex flex-col gap-2 pb-6">
              {open === 'new' ? (
                <CardForm state={state} onClose={() => setOpen(null)} />
              ) : (
                <button
                  type="button"
                  onClick={() => setOpen('new')}
                  className={cn(
                    'flex h-12 w-full items-center justify-center gap-1.5 rounded-[14px] bg-[#1F7A4D] text-base font-bold text-white shadow-[0_2px_0_#17603C]',
                    FOCUS
                  )}
                >
                  <span aria-hidden="true" className="text-lg leading-none">
                    {t.plusIcon}
                  </span>
                  {t.addCard}
                </button>
              )}
              {cards.length > 0 && (
                <Link
                  href="/newyear/cards/screen"
                  className={cn(
                    'flex h-11 items-center justify-center rounded-[14px] text-[15px] font-bold text-[#17603C] underline underline-offset-4',
                    FOCUS
                  )}
                >
                  {t.cardProject}
                </Link>
              )}
            </div>

            {cards.length === 0 ? (
              <p className="mb-8 rounded-[14px] border border-dashed border-[#8FAE98] px-4 py-3 text-[15px] leading-[22px] text-[#4A6353]">
                {t.cardsEmpty}
              </p>
            ) : (
              <ul className="flex flex-col gap-3 pb-8">
                {cards.map(card => (
                  <li key={card.id}>
                    {open === card.id ? (
                      <CardForm state={state} editing={card} onClose={() => setOpen(null)} />
                    ) : (
                      <CardView card={card} state={state} onEdit={() => setOpen(card.id)} />
                    )}
                  </li>
                ))}
              </ul>
            )}

            <RecentlyDeleted
              rows={state.trash.map(entry => ({
                id: entry.id,
                kindLabel: t.kindRoleCard,
                label: entry.label,
                who: entry.who,
                createdAt: entry.createdAt
              }))}
              restoringIds={state.restoringIds}
              onRestore={id => {
                const entry = state.trash.find(e => e.id === id)
                if (entry) state.restore(entry)
              }}
              what={t.deletedWhatCards}
            />
          </>
        )}
      </div>

      {state.notice && !state.error && (
        <NoticeBar
          key={state.notice.key}
          text={state.notice.text}
          onUndo={
            state.notice.undo
              ? () => state.notice?.undo && state.restore(state.notice.undo)
              : undefined
          }
          busy={
            !!state.notice.undo && state.restoringIds.includes(state.notice.undo.id)
          }
          onDismiss={state.dismissNotice}
        />
      )}

      {state.error && (
        <div
          role="alert"
          className="fixed inset-x-0 top-3 z-50 mx-auto flex w-[calc(100%-24px)] max-w-[536px] items-center gap-3 rounded-xl bg-[#A32018] py-2 pl-4 pr-2 text-[15px] text-white shadow-lg"
        >
          <span className="flex-1">{state.error}</span>
          <button
            type="button"
            onClick={state.dismissError}
            className={cn('h-11 shrink-0 whitespace-nowrap rounded-lg px-3 font-bold', FOCUS)}
          >
            {t.gotIt}
          </button>
        </div>
      )}
    </div>
  )
}

function CardView({
  card,
  state,
  onEdit
}: {
  card: RoleCard
  state: CardsState
  onEdit: () => void
}) {
  const { t } = useLang()
  return (
    <article className="rounded-[14px] border border-[#D5E0D3] bg-white px-4 pb-4 pt-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 break-words text-[20px] font-extrabold leading-7">{card.name}</h2>
        <button
          type="button"
          aria-label={t.cardEditAria(card.name)}
          onClick={onEdit}
          className={cn(
            '-mr-2 h-11 shrink-0 whitespace-nowrap rounded-[10px] px-2 text-[15px] font-bold text-[#17603C]',
            FOCUS
          )}
        >
          {t.edit}
        </button>
      </div>
      <ul className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1">
        {card.keywords.map((word, i) => {
          if (!word) return null
          const shown = state.tr(KEYWORD_KINDS[i], card.id, word)
          return (
            <li
              key={i}
              className="max-w-full text-[17px] font-bold leading-7 text-[#8A4B00]"
            >
              <span className="break-words">#{shown.main}</span>
              <OriginalText shown={shown} className="text-[#4A6353]" />
            </li>
          )
        })}
      </ul>
      {card.answers.some(Boolean) && (
        <dl className="mt-3 flex flex-col gap-2.5 border-t border-[#E3EBE1] pt-3">
          {card.answers.map((answer, i) => {
            if (!answer) return null
            const shown = state.tr(ANSWER_KINDS[i], card.id, answer)
            return (
              <div key={i}>
                <dt className="text-[13px] leading-5 text-[#4A6353]">{t.cardQuestions[i]}</dt>
                <dd className="break-words text-base leading-6">
                  {shown.main}
                  <OriginalText shown={shown} className="text-[#4A6353]" />
                </dd>
              </div>
            )
          })}
        </dl>
      )}
    </article>
  )
}

function CardForm({
  state,
  editing,
  onClose
}: {
  state: CardsState
  editing?: RoleCard
  onClose: () => void
}) {
  const { t } = useLang()
  const taken = state.records.filter(c => c.id !== editing?.id).map(c => c.name)
  const [name, setName] = React.useState(() => {
    if (editing) return editing.name
    const saved = getSavedName()
    return taken.includes(saved) ? '' : saved
  })
  const [keywords, setKeywords] = React.useState(editing?.keywords ?? ['', '', ''])
  const [answers, setAnswers] = React.useState(editing?.answers ?? ['', '', ''])
  const [problem, setProblem] = React.useState<{ at: 'name' | 'keyword'; text: string } | null>(null)
  const [busy, setBusy] = React.useState(false)
  const nameRef = React.useRef<HTMLInputElement>(null)
  const keywordRef = React.useRef<HTMLInputElement>(null)
  const formRef = useRevealOnMount()
  const id = React.useId()

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    const trimmed = name.trim()
    if (!trimmed || taken.includes(trimmed)) {
      setProblem({ at: 'name', text: trimmed ? t.nameTaken(trimmed) : t.needName })
      nameRef.current?.focus()
      return
    }
    if (!keywords.some(cleanKeyword)) {
      setProblem({ at: 'keyword', text: t.cardNeedKeyword })
      keywordRef.current?.focus()
      return
    }
    setBusy(true)
    const ok = await state.save([
      {
        id: editing?.id ?? newId(),
        createdAt: editing?.createdAt ?? new Date().toISOString(),
        name: trimmed,
        keywords: keywords.map(cleanKeyword),
        answers: answers.map(answer => answer.trim())
      }
    ])
    // 沒存成功就留著表單，打的字不會不見
    if (ok) onClose()
    else setBusy(false)
  }

  const problemText = (at: 'name' | 'keyword') =>
    problem?.at === at && (
      <p id={`${id}-problem`} role="alert" className="text-[15px] leading-5 text-[#A32018]">
        {problem.text}
      </p>
    )
  const change = (list: string[], index: number, value: string) =>
    list.map((old, i) => (i === index ? value : old))

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="flex scroll-mb-6 scroll-mt-4 flex-col gap-4 rounded-[14px] border-2 border-[#1F7A4D] bg-white p-3.5 text-[#12301F]"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-name`} className="text-[15px] font-bold">
          {t.arrivalName}
        </label>
        <input
          ref={nameRef}
          id={`${id}-name`}
          type="text"
          autoComplete="nickname"
          maxLength={CARD_LIMITS.name}
          value={name}
          aria-invalid={problem?.at === 'name'}
          aria-describedby={problem?.at === 'name' ? `${id}-problem` : undefined}
          onChange={event => {
            setName(event.target.value)
            setProblem(null)
          }}
          className={cn(FIELD, 'h-12', problem?.at === 'name' && 'border-2 border-[#A32018]', FOCUS)}
        />
        {problemText('name')}
        <LimitHint value={name} max={CARD_LIMITS.name} />
      </div>

      <fieldset className="flex min-w-0 flex-col gap-1.5">
        <legend className="mb-1 text-[15px] font-bold">{t.cardKeywords}</legend>
        {keywords.map((word, i) => (
          <React.Fragment key={i}>
            <input
              ref={i === 0 ? keywordRef : undefined}
              type="text"
              autoComplete="off"
              aria-label={t.cardKeywordAria(i + 1)}
              aria-invalid={problem?.at === 'keyword'}
              maxLength={CARD_LIMITS.keyword}
              placeholder={t.cardKeywordPlaceholders[i]}
              value={word}
              onChange={event => {
                setKeywords(change(keywords, i, event.target.value))
                setProblem(null)
              }}
              className={cn(FIELD, 'h-12', problem?.at === 'keyword' && 'border-2 border-[#A32018]', FOCUS)}
            />
          </React.Fragment>
        ))}
        {problemText('keyword')}
      </fieldset>

      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-1.5 text-[15px] font-bold">{t.cardRecall}</legend>
        {answers.map((answer, i) => (
          <div key={i} className="flex flex-col gap-1">
            <label htmlFor={`${id}-a${i}`} className="text-[15px] text-[#4A6353]">
              {t.cardQuestions[i]}
            </label>
            <textarea
              id={`${id}-a${i}`}
              rows={2}
              maxLength={CARD_LIMITS.answer}
              value={answer}
              onChange={event => setAnswers(change(answers, i, event.target.value))}
              className={cn(FIELD, 'resize-none py-2.5 leading-6', FOCUS)}
            />
            <LimitHint value={answer} max={CARD_LIMITS.answer} />
          </div>
        ))}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        {editing && (
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(t.confirmDeleteCard(editing.name) + t.recoverHint)) return
              state.remove(editing)
              onClose()
            }}
            className={cn(
              '-ml-1 h-11 whitespace-nowrap rounded-[10px] px-2 text-[15px] text-[#A32018]',
              FOCUS
            )}
          >
            {t.deleteCard}
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] px-4 text-[15px] text-[#4A6353]',
              FOCUS
            )}
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] bg-[#1F7A4D] px-5 text-[15px] font-bold text-white disabled:opacity-60',
              FOCUS
            )}
          >
            {editing ? t.save : t.cardSubmit}
          </button>
        </div>
      </div>
    </form>
  )
}
