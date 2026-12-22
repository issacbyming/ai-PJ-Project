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
  /** 還沒有人改過的範例有幾張；有的話先請大家找自己的卡，「新增」放到名單後面 */
  const waiting = cards.filter(card => card.sample).length
  /** 剛存好或取消的那一張：捲到看得見的地方，存好的亮一下 */
  const [landed, setLanded] = React.useState<{ id: string; saved: boolean } | null>(null)
  React.useEffect(() => {
    if (!landed) return
    document.getElementById(`card-${landed.id}`)?.scrollIntoView({ block: 'start' })
    const timer = window.setTimeout(() => setLanded(null), 2000)
    return () => window.clearTimeout(timer)
  }, [landed])
  const close = (id?: string, saved = false) => {
    setOpen(null)
    if (id) setLanded({ id, saved })
  }

  const addCard = (
    <div className="pb-2">
      {open === 'new' ? (
        <CardForm state={state} onClose={close} />
      ) : (
        <button
          type="button"
          onClick={() => setOpen('new')}
          className={cn(
            'flex h-12 w-full items-center justify-center gap-1.5 rounded-[14px] text-base font-bold',
            waiting > 0
              ? 'border border-[#1F7A4D] bg-white text-[#17603C]'
              : 'bg-[#1F7A4D] text-white shadow-[0_2px_0_#17603C]',
            FOCUS
          )}
        >
          <span aria-hidden="true" className="text-lg leading-none">
            {t.plusIcon}
          </span>
          {waiting > 0 ? t.addCardOther : t.addCard}
        </button>
      )}
    </div>
  )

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
            {waiting === 0 && addCard}
            {cards.length > 0 && (
              <Link
                href="/newyear/cards/screen"
                className={cn(
                  'mb-4 flex h-11 items-center justify-center rounded-[14px] text-[15px] font-bold text-[#17603C] underline underline-offset-4',
                  FOCUS
                )}
              >
                {t.cardProject}
              </Link>
            )}

            {waiting > 0 && (
              <p className="pb-3 text-[17px] font-bold leading-7 text-[#12301F]">
                {t.cardsProgress(cards.length - waiting, cards.length)}
              </p>
            )}

            {cards.length === 0 ? (
              <p className="mb-8 rounded-[14px] border border-dashed border-[#8FAE98] px-4 py-3 text-[15px] leading-[22px] text-[#4A6353]">
                {t.cardsEmpty}
              </p>
            ) : (
              <ul className="flex flex-col gap-3 pb-8">
                {cards.map(card => (
                  <li
                    key={card.id}
                    id={`card-${card.id}`}
                    className={cn(
                      'scroll-mt-20 rounded-[14px]',
                      landed?.id === card.id && landed.saved && 'ring-4 ring-[#1F7A4D]'
                    )}
                  >
                    {open === card.id ? (
                      <CardForm state={state} editing={card} onClose={close} />
                    ) : (
                      <CardView card={card} state={state} onEdit={() => setOpen(card.id)} />
                    )}
                  </li>
                ))}
              </ul>
            )}

            {waiting > 0 && <div className="pb-8">{addCard}</div>}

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
    <article
      className={cn(
        'rounded-[14px] border bg-white px-4 pb-4 pt-2.5',
        card.sample ? 'border-dashed border-[#8FAE98]' : 'border-[#D5E0D3]'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5">
          <h2 className="min-w-0 max-w-full break-words text-[20px] font-extrabold leading-7">
            {card.name}
          </h2>
          {card.sample && (
            <span className="whitespace-nowrap rounded-md bg-[#FFE7B0] px-2 text-[13px] font-bold leading-6 text-[#5C3600]">
              {t.cardSample}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={card.sample ? t.cardFillAria(card.name) : t.cardEditAria(card.name)}
          onClick={onEdit}
          className={cn(
            'h-11 shrink-0 whitespace-nowrap rounded-[10px] text-[15px] font-bold',
            card.sample ? 'bg-[#1F7A4D] px-4 text-white' : '-mr-2 px-2 text-[#17603C]',
            FOCUS
          )}
        >
          {card.sample ? t.cardFill : t.edit}
        </button>
      </div>
      {card.sample && (
        <p className="mt-1 text-[15px] leading-[22px] text-[#12301F]">{t.cardSampleHint}</p>
      )}
      <ul className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1">
        {card.keywords.map((word, i) => {
          if (!word) return null
          const shown = state.tr(KEYWORD_KINDS[i], card.id, word)
          return (
            <li
              key={i}
              className={cn(
                'max-w-full text-[17px] leading-7',
                card.sample ? 'text-[#5D7566]' : 'font-bold text-[#8A4B00]'
              )}
            >
              <span className="break-words">#{shown.main}</span>
              <OriginalText shown={shown} className="text-[#4A6353]" />
            </li>
          )
        })}
      </ul>
      {!card.sample && card.answers.some(Boolean) && (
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
  /** 帶著卡片的 id 時，關掉後捲到那一張 */
  onClose: (id?: string, saved?: boolean) => void
}) {
  const { t } = useLang()
  // 範例從空白開始寫：隨機寫的內容只當灰字，存下來的都是本人寫的
  const sample = editing?.sample ? editing : undefined
  const mine = sample ? undefined : editing
  const others = state.records.filter(c => c.id !== editing?.id)
  /** 同名的另一張；不分大小寫，papa 和 Papa 算同一個人 */
  const sameName = (value: string) =>
    others.find(c => c.name.toLowerCase() === value.toLowerCase())
  const [name, setName] = React.useState(() => {
    if (editing) return editing.name
    const saved = getSavedName()
    return sameName(saved) ? '' : saved
  })
  const [keywords, setKeywords] = React.useState(mine?.keywords ?? ['', '', ''])
  const [answers, setAnswers] = React.useState(mine?.answers ?? ['', '', ''])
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
    const same = sameName(trimmed)
    if (!trimmed || same) {
      setProblem({ at: 'name', text: !trimmed
          ? t.needName
          : same?.sample
          ? t.cardSampleTaken(same.name)
          : t.nameTaken(trimmed) })
      nameRef.current?.focus()
      return
    }
    if (!keywords.some(cleanKeyword)) {
      setProblem({ at: 'keyword', text: sample ? t.cardNeedKeywordSample : t.cardNeedKeyword })
      keywordRef.current?.focus()
      return
    }
    setBusy(true)
    const cardId = editing?.id ?? newId()
    const ok = await state.save([
      {
        id: cardId,
        createdAt: editing?.createdAt ?? new Date().toISOString(),
        name: trimmed,
        keywords: keywords.map(cleanKeyword),
        answers: answers.map(answer => answer.trim())
      }
    ])
    // 沒存成功就留著表單，打的字不會不見
    if (ok) onClose(cardId, true)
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
      {sample && (
        <p className="rounded-[10px] bg-[#EEF4EC] px-3 py-2 text-[15px] leading-[22px] text-[#12301F]">
          {t.cardFillHint}
        </p>
      )}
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
              placeholder={
                sample?.keywords[i]
                  ? t.cardExample(state.tr(KEYWORD_KINDS[i], sample.id, sample.keywords[i]).main)
                  : t.cardKeywordPlaceholders[i]
              }
              value={word}
              onChange={event => {
                setKeywords(change(keywords, i, event.target.value))
                setProblem(null)
              }}
              className={cn(FIELD, 'h-12', sample && 'placeholder:text-[#7D9085]', problem?.at === 'keyword' && 'border-2 border-[#A32018]', FOCUS)}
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
              placeholder={
                sample?.answers[i]
                  ? t.cardExample(state.tr(ANSWER_KINDS[i], sample.id, sample.answers[i]).main)
                  : undefined
              }
              onChange={event => setAnswers(change(answers, i, event.target.value))}
              className={cn(FIELD, sample && 'placeholder:text-[#7D9085]', 'resize-none py-2.5 leading-6', FOCUS)}
            />
            <LimitHint value={answer} max={CARD_LIMITS.answer} />
          </div>
        ))}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        {mine && (
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(t.confirmDeleteCard(mine.name) + t.recoverHint)) return
              state.remove(mine)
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
            onClick={() => onClose(editing?.id)}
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
            {mine ? t.save : t.cardSubmit}
          </button>
        </div>
      </div>
    </form>
  )
}
