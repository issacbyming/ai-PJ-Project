'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { DAYS, TRIP } from '@/lib/newyear/config'
import type { DayId, TrashEntry } from '@/lib/newyear/types'
import { usePlanner, type Planner as PlannerState } from '@/lib/newyear/use-planner'
import { Fireworks } from './fireworks'
import { NoticeBar } from './notice-bar'
import { Pocket } from './pocket'
import { RecentlyDeleted, type DeletedRow } from './recently-deleted'
import { SlotNameForm, SlotSection, type OpenPanel } from './slot-section'
import { FOCUS, TONE, type Tone } from './styles'
import { COLUMN, TripHeader } from './trip-header'

export function Planner() {
  const planner = usePlanner()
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
          subtitle={`${TRIP.range} · 點任何一項就能按讚、留言或修改，不用登入`}
        >
          {planner.ready && planner.mode === 'local' && (
            <p className="mt-4 rounded-xl border border-[#FFC857] px-3.5 py-2.5 text-[13px] leading-5 text-[#FFC857]">
              目前是單機試用：資料只存在這台裝置，別人還看不到你的編輯。
            </p>
          )}

          <nav aria-label="跳到哪一天" className="mt-4 flex gap-2">
            <a
              href={`#${DAYS[1].anchor}`}
              className={cn(
                'flex h-11 flex-1 items-center justify-center rounded-full bg-[#FFC857] text-sm font-bold text-[#2A1A00]',
                FOCUS
              )}
            >
              {DAYS[1].nav}
            </a>
            <a
              href={`#${DAYS[2].anchor}`}
              className={cn(
                'flex h-11 flex-1 items-center justify-center rounded-full border border-[#4A5290] text-sm font-bold text-[#F4F2FF]',
                FOCUS
              )}
            >
              {DAYS[2].nav}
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
          rows={planner.trash.map(entry => toDeletedRow(entry, planner))}
          restoringIds={planner.restoringIds}
          onRestore={id => {
            const entry = planner.trash.find(t => t.id === id)
            if (entry) planner.restoreTrash(entry).then(() => reveal(entry))
          }}
          what="刪掉的卡片和時段"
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
            知道了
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
  const slots = planner.slotsByDay[day]
  const addingSlot = open?.type === 'new-slot' && open.day === day

  return (
    <section id={DAYS[day].anchor} className="scroll-mt-4">
      <p className={cn('text-[13px] leading-5', t.sub)}>{DAYS[day].date}</p>
      <h2 className="mb-3 text-[22px] font-extrabold leading-[30px]">
        {DAYS[day].heading}
      </h2>

      {!planner.ready ? (
        <p className={cn('pb-8 text-sm', t.sub)}>載入中…</p>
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
                submitLabel="新增時段"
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
                ＋ 新增時段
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
function toDeletedRow(entry: TrashEntry, planner: PlannerState): DeletedRow {
  const base = {
    id: entry.id,
    label: entry.label,
    who: entry.who,
    createdAt: entry.createdAt
  }
  if (entry.kind === 'item') {
    const { comments, reactions } = entry.payload
    const extra = [
      comments.length > 0 ? `${comments.length} 則留言` : '',
      reactions.length > 0 ? `${reactions.length} 個表情` : ''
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
      ? '原本在口袋'
      : home
      ? `原本在 ${DAYS[home.day].short}・${home.name}`
      : '原本的時段已刪除'
    return {
      ...base,
      kindLabel: '卡片',
      detail: [place, extra.length > 0 ? `連同 ${extra.join('、')}` : '']
        .filter(Boolean)
        .join('・')
    }
  }
  const { slot, itemIds } = entry.payload
  return {
    ...base,
    kindLabel: '時段',
    detail: [
      `在 ${DAYS[slot.day].short}`,
      itemIds.length > 0 ? `刪的時候裡面有 ${itemIds.length} 樣東西` : ''
    ]
      .filter(Boolean)
      .join('・')
  }
}
