'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import {
  ANSWER_KINDS,
  CARDS,
  KEYWORD_KINDS,
  byCreated,
  type RoleCard
} from '@/lib/newyear/cards'
import { useRecords, type RecordsState } from '@/lib/newyear/use-records'
import type { Shown } from '@/lib/newyear/translate'
import { useDocumentTitle, useLang } from './lang'
import { FOCUS } from './styles'

type CardsState = RecordsState<RoleCard>

const useIsoLayoutEffect =
  typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect

/**
 * 讓內容剛好放進一個畫面：裡面的大小都用 em，這裡照螢幕大小定基準，
 * 從最大的倍數開始，放不下就一點一點縮小。手機不縮，直接往下捲。
 */
function useFit(largest: number) {
  const boxRef = React.useRef<HTMLElement>(null)
  const contentRef = React.useRef<HTMLDivElement>(null)
  const fit = React.useCallback(() => {
    const box = boxRef.current
    const content = contentRef.current
    if (!box || !content) return
    const base = Math.max(
      16,
      Math.min(box.clientWidth / 80, box.clientHeight / 40)
    )
    const phone = box.clientWidth < 700
    const smallest = phone ? 1 : 0.45
    const tiles = content.querySelectorAll<HTMLElement>('[data-tile]')
    if (tiles.length > 0) {
      // 一面牆：每張卡一樣大，字多的那一張自己縮小，不拖累別人
      content.style.fontSize = `${base * (phone ? 1 : largest)}px`
      tiles.forEach(tile => {
        for (let scale = 1; scale >= 0.3; scale -= 0.05) {
          tile.style.fontSize = `${scale}em`
          if (tile.scrollHeight <= tile.clientHeight) break
        }
      })
      return
    }
    for (let scale = phone ? 1 : largest; ; scale -= 0.05) {
      content.style.fontSize = `${base * Math.max(scale, smallest)}px`
      if (scale <= smallest || box.scrollHeight <= box.clientHeight) break
    }
  }, [largest])
  // 內容或翻譯一變就重算
  useIsoLayoutEffect(fit)
  React.useEffect(() => {
    window.addEventListener('resize', fit)
    document.fonts?.ready.then(fit)
    return () => window.removeEventListener('resize', fit)
  }, [fit])
  return { boxRef, contentRef }
}

const BAR =
  'flex h-12 items-center whitespace-nowrap rounded-full px-5 text-base font-bold'

/** 「全部」這面牆：人少就少幾欄、字放大，把畫面用滿 */
function wallLayout(count: number) {
  if (count <= 1) return { columns: 1, scale: 3.4 }
  if (count <= 4) return { columns: 2, scale: 2.4 }
  if (count <= 9) return { columns: 3, scale: 1.7 }
  if (count <= 12) return { columns: 4, scale: 1.4 }
  return { columns: 5, scale: 1.3 }
}

/**
 * 投影用：先看到全部的人（名字＋三個關鍵字），再一位一位放大。
 * 用畫面下方的按鈕、點卡片，或鍵盤的左右鍵、Esc 操作；有人新增或修改會自己更新。
 * 還沒改過的範例只顯示名字和「等本人來寫」，不投出隨機寫的內容。
 */
export function RoleCardsScreen() {
  const { t } = useLang()
  const state = useRecords(CARDS, {
    saved: t.noticeCardSaved,
    back: t.noticeCardBack
  })
  useDocumentTitle(t.docTitleCards)
  /** 正在放大的那一位；null 是看全部。記 id，別人新增或刪除時不會跳到另一位 */
  const [currentId, setCurrentId] = React.useState<string | null>(null)
  const cards = React.useMemo(
    () => [...state.records].sort(byCreated),
    [state.records]
  )
  const index = cards.findIndex(card => card.id === currentId)
  const current = cards[index]
  const { boxRef, contentRef } = useFit(
    current ? 1.4 : wallLayout(cards.length).scale
  )

  const go = React.useCallback(
    (step: 1 | -1) => {
      if (cards.length === 0) return
      // 從「全部」往後是第一位、往前是最後一位；走到底回到「全部」
      const next = index < 0 ? (step > 0 ? 0 : cards.length - 1) : index + step
      setCurrentId(cards[next]?.id ?? null)
    },
    [cards, index]
  )

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (['ArrowRight', 'PageDown'].includes(event.key)) go(1)
      else if (['ArrowLeft', 'PageUp'].includes(event.key)) go(-1)
      else if (event.key === 'Escape') setCurrentId(null)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const fullScreen = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  return (
    <div className="flex h-[100dvh] flex-col bg-[#0C1030] text-[#F4F2FF]">
      <main
        ref={boxRef}
        className="min-h-0 flex-1 overflow-y-auto px-[4vw] py-[3vh]"
      >
        <div
          ref={contentRef}
          className={cn('flex min-h-full flex-col', !current && 'md:h-full')}
        >
          {!state.ready ? (
            <p className="text-2xl text-[#B9BEE6]">
              {state.error ?? t.loading}
            </p>
          ) : cards.length === 0 ? (
            <p className="text-2xl leading-10 text-[#B9BEE6]">
              {t.screenEmpty}
            </p>
          ) : current ? (
            <Single card={current} state={state} />
          ) : (
            <Wall cards={cards} state={state} onPick={setCurrentId} />
          )}
        </div>
      </main>

      <nav
        aria-label={t.tabCards}
        className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#2A3270] px-[4vw] py-3"
      >
        <Link
          href="/newyear/cards"
          className={cn(BAR, 'px-2 text-[#B9BEE6]', FOCUS)}
        >
          {t.screenExit}
        </Link>
        <button
          type="button"
          onClick={fullScreen}
          className={cn(BAR, 'hidden px-2 text-[#B9BEE6] sm:flex', FOCUS)}
        >
          {t.screenFull}
        </button>
        {cards.length > 0 && (
          <div className="ml-auto flex items-center gap-2">
            {current && (
              <>
                <span className="px-2 text-base tabular-nums text-[#B9BEE6]">
                  {index + 1} / {cards.length}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentId(null)}
                  className={cn(BAR, 'border border-[#4A5290]', FOCUS)}
                >
                  {t.screenAll}
                </button>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  className={cn(BAR, 'border border-[#4A5290]', FOCUS)}
                >
                  {t.screenPrev}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => go(1)}
              className={cn(BAR, 'bg-[#FFC857] text-[#2A1A00]', FOCUS)}
            >
              {current ? t.screenNext : t.screenStart}
            </button>
          </div>
        )}
      </nav>
    </div>
  )
}

/** 主文字下面的原文（有自動翻譯時），兩種語言的人都看得懂 */
function Original({ shown, className }: { shown: Shown; className?: string }) {
  if (!shown.original) return null
  return (
    <span
      lang={shown.originalLang}
      className={cn('block font-normal', className)}
    >
      {shown.original}
    </span>
  )
}

function Wall({
  cards,
  state,
  onPick
}: {
  cards: RoleCard[]
  state: CardsState
  onPick: (id: string) => void
}) {
  const { t } = useLang()
  return (
    <ul
      className="grid flex-1 gap-[0.8em] md:min-h-0 md:auto-rows-[minmax(0,1fr)] md:grid-cols-[repeat(var(--columns),minmax(0,1fr))]"
      style={
        { '--columns': wallLayout(cards.length).columns } as React.CSSProperties
      }
    >
      {cards.map(card => (
        <li key={card.id} className="min-h-0">
          <button
            type="button"
            data-tile
            onClick={() => onPick(card.id)}
            className={cn(
              'flex h-full w-full flex-col overflow-hidden rounded-2xl bg-[#1A2150] px-[1em] py-[0.7em] text-left',
              FOCUS
            )}
          >
            <span className="mt-auto block w-full break-words text-[2em] font-extrabold leading-tight">
              {card.name}
            </span>
            <span className="mb-auto mt-[0.5em] flex flex-wrap gap-x-[0.9em] gap-y-[0.2em]">
              {card.sample && (
                <span className="text-[1.3em] leading-snug text-[#B9BEE6]">
                  {t.screenWaiting}
                </span>
              )}
              {card.keywords.map(
                (word, i) =>
                  !card.sample &&
                  word && (
                    <span
                      key={i}
                      className="max-w-full break-words text-[1.5em] font-bold leading-snug text-[#FFC857]"
                    >
                      #{state.tr(KEYWORD_KINDS[i], card.id, word).main}
                    </span>
                  )
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Single({ card, state }: { card: RoleCard; state: CardsState }) {
  const { t } = useLang()
  const answered = card.sample ? 0 : card.answers.filter(Boolean).length
  return (
    <article
      key={card.id}
      aria-live="polite"
      className="flex flex-1 flex-col justify-center gap-[2.2em]"
    >
      <h1
        className={cn(
          'break-words font-extrabold leading-[1.1]',
          // 法文全名很長，用小一級的字，把空間留給關鍵字和回顧
          card.name.length > 8
            ? 'text-[min(4.5em,12vw)]'
            : 'text-[min(7em,18vw)]'
        )}
      >
        {card.name}
      </h1>
      {card.sample && (
        <p className="text-[min(2.6em,8vw)] leading-[1.25] text-[#B9BEE6]">
          {t.screenWaiting}
        </p>
      )}
      <ul className="flex flex-wrap gap-x-[2.4em] gap-y-[0.6em]">
        {card.keywords.map((word, i) => {
          if (!word || card.sample) return null
          const shown = state.tr(KEYWORD_KINDS[i], card.id, word)
          return (
            <li
              key={i}
              className="max-w-full break-words text-[min(3.2em,8vw)] font-extrabold leading-[1.25] text-[#FFC857]"
            >
              #{shown.main}
              <Original
                shown={shown}
                className="text-[0.45em] text-[#B9BEE6]"
              />
            </li>
          )
        })}
      </ul>
      {answered > 0 && (
        <dl
          className={cn(
            'grid gap-[1.8em]',
            answered === 2 && 'md:grid-cols-2',
            answered === 3 && 'md:grid-cols-3'
          )}
        >
          {card.answers.map((answer, i) => {
            if (!answer) return null
            const shown = state.tr(ANSWER_KINDS[i], card.id, answer)
            return (
              <div key={i} className="min-w-0">
                <dt className="text-[1.5em] leading-[1.5] text-[#FFC857]">
                  {t.cardQuestions[i]}
                </dt>
                <dd className="mt-1 break-words text-[min(1.7em,6vw)] font-bold leading-[1.45]">
                  {shown.main}
                  <Original
                    shown={shown}
                    className="text-[0.72em] text-[#B9BEE6]"
                  />
                </dd>
              </div>
            )
          })}
        </dl>
      )}
    </article>
  )
}
