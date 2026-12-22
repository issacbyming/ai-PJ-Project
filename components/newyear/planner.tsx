'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { DAYS } from '@/lib/newyear/config'
import type { Dict } from '@/lib/newyear/i18n'
import type { DayId, TrashEntry } from '@/lib/newyear/types'
import { usePlanner, type Planner as PlannerState } from '@/lib/newyear/use-planner'
import { Fireworks } from './fireworks'
import { useDocumentTitle, useLang } from './lang'
import { NoticeBar } from './notice-bar'
import { Pocket } from './pocket'
import { RecentlyDeleted, type DeletedRow } from './recently-deleted'
import { SlotNameForm, SlotSection, type OpenPanel } from './slot-section'
import { FOCUS, TONE, type Tone } from './styles'
import { COLUMN, TripHeader } from './trip-header'

export function Planner() {
  const planner = usePlanner()
  const { t } = useLang()
  useDocumentTitle(t.docTitlePlan)
  const [open, setOpenPanel] = React.useState<OpenPanel>(null)
  const [pocketExpanded, setPocketExpanded] = React.useState(false)

  const setOpen = (next: OpenPanel) => {
    setOpenPanel(next)
    if (next) setPocketExpanded(false)
  }

  const setExpanded = (expanded: boolean) => {
    setPocketExpanded(expanded)
    if (expanded) setOpenPanel(null)
  }

  return (
    // 面板打開、收起時由程式決定捲到哪，關掉瀏覽器自動「固定畫面位置」的調整，免得兩邊互相打架
    <div className="min-h-screen bg-[#EEF4EC] pb-24" style={{ overflowAnchor: 'none' }}>
      <div className="bg-[#0C1030] pt-7 text-[#F4F2FF]">
        <TripHeader
          current="plan"
          subtitle={t.planSubtitle}
        >
          {planner.ready && planner.mode === 'local' && (
            <p className="mt-4 rounded-xl border border-[#FFC857] px-3.5 py-2.5 text-[13px] leading-5 text-[#FFC857]">
              {t.localMode}
            </p>
          )}

          <nav aria-label={t.dayJump} className="mt-4 flex gap-2">
            <a
              href={`#${DAYS[1].anchor}`}
              className={cn(
                'flex h-11 flex-1 items-center justify-center rounded-full bg-[#FFC857] text-sm font-bold text-[#2A1A00]',
                FOCUS
              )}
            >
              {t.days[1].nav}
            </a>
            <a
              href={`#${DAYS[2].anchor}`}
              className={cn(
                'flex h-11 flex-1 items-center justify-center rounded-full border border-[#4A5290] text-sm font-bold text-[#F4F2FF]',
                FOCUS
              )}
            >
              {t.days[2].nav}
            </a>
          </nav>
        </TripHeader>

        <div className={cn(COLUMN, 'pt-8')}>
          <DaySection day={1} tone="night" planner={planner} open={open} setOpen={setOpen} />
        </div>
      </div>

      <Fireworks />

      <div className={cn(COLUMN, 'pt-7 text-[#12301F]')}>
        <DaySection day={2} tone="day" planner={planner} open={open} setOpen={setOpen} />
        <RecentlyDeleted
          rows={planner.trash.map(entry => toDeletedRow(entry, planner, t))}
          restoringIds={planner.restoringIds}
          onRestore={id => {
            const entry = planner.trash.find(t => t.id === id)
            if (entry) planner.restoreTrash(entry).then(() => reveal(entry))
          }}
          what={t.deletedWhatPlan}
        />
      </div>

      <Pocket
        items={planner.itemsBySlot.get(null) ?? []}
        planner={planner}
        expanded={pocketExpanded}
        setExpanded={setExpanded}
      />

      {planner.notice && !planner.error && (
        <NoticeBar
          key={planner.notice.key}
          text={planner.notice.text}
          onUndo={
            planner.notice.undo
              ? () => {
                  const entry = planner.notice?.undo
                  if (entry) planner.restoreTrash(entry).then(() => reveal(entry))
                }
              : planner.notice.undoMove
              ? () => {
                  const move = planner.notice?.undoMove
                  if (move) planner.undoMoveToPocket(move)
                }
              : undefined
          }
          busy={
            !!planner.notice.undo &&
            planner.restoringIds.includes(planner.notice.undo.id)
          }
          onDismiss={planner.dismissNotice}
        />
      )}

      {planner.error && (
        <div
          role="alert"
          className="fixed inset-x-0 top-3 z-50 mx-auto flex w-[calc(100%-24px)] max-w-[536px] items-center gap-3 rounded-xl bg-[#A32018] py-2 pl-4 pr-2 text-sm text-white shadow-lg"
        >
          <span className="flex-1">{planner.error}</span>
          <button
            type="button"
            onClick={planner.dismissError}
            className={cn('h-11 shrink-0 rounded-lg px-3 font-bold', FOCUS)}
          >
            {t.gotIt}
          </button>
        </div>
      )}
    </div>
  )
}

interface DaySectionProps {
  day: DayId
  tone: Tone
  planner: PlannerState
  open: OpenPanel
  setOpen: (open: OpenPanel) => void
}

function DaySection({ day, tone, planner, open, setOpen }: DaySectionProps) {
  const t = TONE[tone]
  const { t: words } = useLang()
  const slots = planner.slotsByDay[day]
  const addingSlot = open?.type === 'new-slot' && open.day === day

  return (
    <section id={DAYS[day].anchor} className="scroll-mt-4">
      <p className={cn('text-[13px] leading-5', t.sub)}>{words.days[day].date}</p>
      <h2 className="mb-3 text-[22px] font-extrabold leading-[30px]">
        {words.days[day].heading}
      </h2>

      {!planner.ready ? (
        <p className={cn('pb-8 text-sm', t.sub)}>{words.loading}</p>
      ) : (
        <>
          {slots.map((slot, index) => (
            <SlotSection
              key={slot.id}
              slot={slot}
              items={planner.itemsBySlot.get(slot.id) ?? []}
              tone={tone}
              planner={planner}
              open={open}
              setOpen={setOpen}
              isFirst={index === 0}
              isLast={index === slots.length - 1}
            />
          ))}

          <div className="pb-8 pl-[26px]">
            {addingSlot ? (
              <SlotNameForm
                initial=""
                submitLabel={words.addSlot}
                onSubmit={name => {
                  planner.addSlot(day, name)
                  setOpen(null)
                }}
                onCancel={() => setOpen(null)}
              />
            ) : (
              <button
                type="button"
                onClick={() => setOpen({ type: 'new-slot', day })}
                className={cn('h-11 rounded-xl px-1 text-sm underline underline-offset-4', t.sub, FOCUS)}
              >
                {words.addSlotButton}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}

/** 復原之後捲到放回去的地方，閃一下黃框（放進口袋的就不捲） */
function reveal(entry: TrashEntry) {
  window.setTimeout(() => {
    const el =
      entry.kind === 'item'
        ? document.querySelector<HTMLElement>(`[data-item-card="${entry.payload.item.id}"]`)
        : document.querySelector<HTMLElement>(`[data-slot-id="${entry.payload.slot.id}"]`)
    if (!el || el.closest('aside')) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el.animate?.(
      [
        { boxShadow: '0 0 0 4px #FFC857' },
        { boxShadow: '0 0 0 4px #FFC857', offset: 0.6 },
        { boxShadow: '0 0 0 0 rgba(255,200,87,0)' }
      ],
      { duration: 2200 }
    )
  }, 100)
}

/** 「最近刪除」列表上要顯示的字：是什麼、原本在哪裡 */
function toDeletedRow(
  entry: TrashEntry,
  planner: PlannerState,
  t: Dict
): DeletedRow {
  const base = {
    id: entry.id,
    label: entry.label,
    who: entry.who,
    createdAt: entry.createdAt
  }
  if (entry.kind === 'item') {
    const { comments, reactions } = entry.payload
    const extra = [
      comments.length > 0 ? t.nComments(comments.length) : '',
      reactions.length > 0 ? t.nReactions(reactions.length) : ''
    ].filter(Boolean)
    const slotId = entry.payload.item.slotId
    const allSlots = [...planner.slotsByDay[1], ...planner.slotsByDay[2]]
    const home =
      allSlots.find(slot => slot.id === slotId) ??
      planner.trash.find(
        (t): t is Extract<TrashEntry, { kind: 'slot' }> =>
          t.kind === 'slot' && t.payload.slot.id === slotId
      )?.payload.slot
    const place = !slotId
      ? t.wasInPocket
      : home
      ? t.wasIn(t.days[home.day].short, home.name)
      : t.homeGone
    return {
      ...base,
      kindLabel: t.kindCard,
      detail: [place, extra.length > 0 ? t.together(extra) : '']
        .filter(Boolean)
        .join(t.sep)
    }
  }
  const { slot, itemIds } = entry.payload
  return {
    ...base,
    kindLabel: t.kindSlot,
    detail: [
      t.inDay(t.days[slot.day].short),
      itemIds.length > 0 ? t.hadItems(itemIds.length) : ''
    ]
      .filter(Boolean)
      .join(t.sep)
  }
}
