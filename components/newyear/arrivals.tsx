'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import {
  ARRIVALS,
  ARRIVAL_LIMITS,
  NOTE_KIND,
  groupByDay,
  isComing,
  splitNames,
  timeOptions,
  type Arrival
} from '@/lib/newyear/arrivals'
import { getSavedName, newId } from '@/lib/newyear/identity'
import type { DayId } from '@/lib/newyear/types'
import { useRecords, type RecordsState } from '@/lib/newyear/use-records'
import { useRevealOnMount } from './item-form'
import { useDocumentTitle, useLang } from './lang'
import { NoticeBar } from './notice-bar'
import { OriginalText } from './original-text'
import { RecentlyDeleted } from './recently-deleted'
import { FOCUS } from './styles'
import { COLUMN, TripHeader } from './trip-header'

type ArrivalsState = RecordsState<Arrival>

/** 正在新增，或正在改哪一天名單上的哪一筆 */
type OpenPanel = null | 'new' | { id: string; day: DayId }

const FIELD =
  'h-12 w-full min-w-0 rounded-[10px] border border-[#8FAE98] bg-white px-3 text-base text-[#12301F] placeholder:text-[#5D7566]'

export function Arrivals() {
  const { t } = useLang()
  const state = useRecords(ARRIVALS, {
    saved: t.noticeArrivalSaved,
    back: t.noticeArrivalBack
  })
  useDocumentTitle(t.docTitleArrivals)
  const [open, setOpen] = React.useState<OpenPanel>(null)

  return (
    <div className="min-h-screen bg-[#EEF4EC] pb-16" style={{ overflowAnchor: 'none' }}>
      <div className="bg-[#0C1030] pb-6 pt-7 text-[#F4F2FF]">
        <TripHeader current="arrivals" subtitle={t.arrivalsSubtitle}>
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
            <div className="pb-7">
              {open === 'new' ? (
                <ArrivalForm state={state} onClose={() => setOpen(null)} />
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
                  {t.addArrival}
                </button>
              )}
            </div>

            {([1, 2] as DayId[]).map(day => (
              <DayList key={day} day={day} state={state} open={open} setOpen={setOpen} />
            ))}

            <RecentlyDeleted
              rows={state.trash.map(entry => ({
                id: entry.id,
                kindLabel: t.kindArrival,
                label: entry.label,
                who: entry.who,
                createdAt: entry.createdAt
              }))}
              restoringIds={state.restoringIds}
              onRestore={id => {
                const entry = state.trash.find(e => e.id === id)
                if (entry) state.restore(entry)
              }}
              what={t.deletedWhatArrivals}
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
            !!state.notice.undo &&
            state.restoringIds.includes(state.notice.undo.id)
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

interface DayListProps {
  day: DayId
  state: ArrivalsState
  open: OpenPanel
  setOpen: (open: OpenPanel) => void
}

function DayList({ day, state, open, setOpen }: DayListProps) {
  const { t } = useLang()
  const { coming, no, undecided } = groupByDay(state.records, day)
  const headingId = React.useId()
  const editing =
    open && open !== 'new' && open.day === day
      ? state.records.find(a => a.id === open.id)
      : undefined
  const form = editing && (
    <ArrivalForm
      key={editing.id}
      state={state}
      editing={editing}
      onClose={() => setOpen(null)}
    />
  )

  return (
    <section aria-labelledby={headingId} className="pb-8">
      <p className="text-[13px] leading-5 text-[#4A6353]">{t.days[day].date}</p>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-[22px] font-extrabold leading-[30px]">
          {t.days[day].heading}
        </h2>
        {coming.length > 0 && (
          <span className="shrink-0 whitespace-nowrap text-[15px] font-bold text-[#17603C]">
            {t.arrivalComing(coming.length)}
          </span>
        )}
      </div>

      {coming.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-[#8FAE98] px-4 py-3 text-[15px] leading-[22px] text-[#4A6353]">
          {t.arrivalNobody}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {coming.map(arrival => {
            if (editing?.id === arrival.id) return <li key={arrival.id}>{form}</li>
            const time = arrival.times[day]
            const note = state.tr(NOTE_KIND[day], arrival.id, arrival.notes[day])
            return (
              <li key={arrival.id}>
                <button
                  type="button"
                  aria-label={t.arrivalEditAria(arrival.name)}
                  onClick={() => setOpen({ id: arrival.id, day })}
                  className={cn(
                    'flex min-h-[52px] w-full items-center gap-3 rounded-xl border border-[#D5E0D3] bg-white px-3.5 py-2 text-left',
                    FOCUS
                  )}
                >
                  <span
                    className={cn(
                      'w-[72px] shrink-0 whitespace-nowrap',
                      !time.includes(':')
                        ? 'text-[15px] leading-5 text-[#4A6353]'
                        : 'text-[20px] font-extrabold tabular-nums'
                    )}
                  >
                    {time === 'tbd'
                      ? t.arrivalTbdShort
                      : time === 'group'
                      ? t.arrivalGroupShort
                      : time}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="break-words text-base font-bold">{arrival.name}</span>
                    {arrival.notes[day] && (
                      <>
                        <span className="break-words text-[15px] leading-[22px] text-[#4A6353]">
                          {note.main}
                        </span>
                        <OriginalText shown={note} className="text-[#4A6353]" />
                      </>
                    )}
                  </span>
                  <span className="shrink-0 text-[15px] font-bold text-[#17603C]">{t.edit}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <Others label={t.arrivalNotComing} list={no} day={day} setOpen={setOpen} />
      <Others label={t.arrivalUndecided} list={undecided} day={day} setOpen={setOpen} />
      {editing && !coming.includes(editing) && <div className="mt-2">{form}</div>}
    </section>
  )
}

/** 不會來、還沒決定的人：一行名字，點了一樣可以改 */
function Others({
  label,
  list,
  day,
  setOpen
}: {
  label: string
  list: Arrival[]
  day: DayId
  setOpen: (open: OpenPanel) => void
}) {
  const { t } = useLang()
  if (list.length === 0) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-1.5 text-[15px] text-[#4A6353]">
      <span className="whitespace-pre">{label}</span>
      {list.map(arrival => (
        <button
          key={arrival.id}
          type="button"
          aria-label={t.arrivalEditAria(arrival.name)}
          onClick={() => setOpen({ id: arrival.id, day })}
          className={cn(
            'h-11 min-w-[44px] max-w-full truncate rounded-lg px-1.5 underline decoration-[#8FAE98] underline-offset-4',
            FOCUS
          )}
        >
          {arrival.name}
        </button>
      ))}
    </div>
  )
}

function ArrivalForm({
  state,
  editing,
  onClose
}: {
  state: ArrivalsState
  editing?: Arrival
  onClose: () => void
}) {
  const { t } = useLang()
  const taken = state.records.filter(a => a.id !== editing?.id).map(a => a.name)
  const [name, setName] = React.useState(() => {
    if (editing) return editing.name
    // 先帶入這支手機記住的名字；已經登記過就留空，讓他登記別人
    const saved = getSavedName()
    return taken.includes(saved) ? '' : saved
  })
  const [times, setTimes] = React.useState(editing?.times ?? { 1: '', 2: '' })
  const [notes, setNotes] = React.useState(editing?.notes ?? { 1: '', 2: '' })
  const [problem, setProblem] = React.useState<{ at: 'name' | 'day'; text: string } | null>(null)
  const [busy, setBusy] = React.useState(false)
  const nameRef = React.useRef<HTMLInputElement>(null)
  const dayRef = React.useRef<HTMLSelectElement>(null)
  const formRef = useRevealOnMount()
  const id = React.useId()

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    const names = editing ? [name.trim()].filter(Boolean) : splitNames(name)
    const duplicate = names.find(n => taken.includes(n))
    const nameProblem =
      names.length === 0
        ? t.needName
        : names.some(n => n.length > ARRIVAL_LIMITS.name)
        ? t.arrivalNameTooLong(ARRIVAL_LIMITS.name)
        : duplicate
        ? t.nameTaken(duplicate)
        : null
    if (nameProblem) {
      setProblem({ at: 'name', text: nameProblem })
      nameRef.current?.focus()
      return
    }
    if (!times[1] && !times[2]) {
      setProblem({ at: 'day', text: t.arrivalNeedDay })
      dayRef.current?.focus()
      return
    }
    setBusy(true)
    // 改成不會來、還沒決定的那天，補充不留
    const keep = (day: DayId) => (isComing(times[day]) ? notes[day].trim() : '')
    const draft = { times, notes: { 1: keep(1), 2: keep(2) } }
    const now = Date.now()
    const ok = await state.save(
      editing
        ? [{ ...editing, ...draft, name: names[0] }]
        : names.map((one, index) => ({
            id: newId(),
            name: one,
            ...draft,
            createdAt: new Date(now + index).toISOString()
          }))
    )
    // 沒存成功就留著表單，打的字不會不見
    if (ok) onClose()
    else setBusy(false)
  }

  const problemText = (at: 'name' | 'day') =>
    problem?.at === at && (
      <p id={`${id}-problem`} role="alert" className="text-[15px] leading-5 text-[#A32018]">
        {problem.text}
      </p>
    )

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="flex scroll-mb-6 scroll-mt-4 flex-col gap-3 rounded-[14px] border-2 border-[#1F7A4D] bg-white p-3.5 text-[#12301F]"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-name`} className="text-[15px] font-bold">
          {t.arrivalName}
        </label>
        <input
          ref={nameRef}
          id={`${id}-name`}
          type="text"
          autoComplete="off"
          maxLength={editing ? ARRIVAL_LIMITS.name : ARRIVAL_LIMITS.names}
          placeholder={editing ? undefined : t.arrivalNamePlaceholder}
          value={name}
          aria-invalid={problem?.at === 'name'}
          aria-describedby={problem?.at === 'name' ? `${id}-problem` : undefined}
          onChange={event => {
            setName(event.target.value)
            setProblem(null)
          }}
          className={cn(FIELD, problem?.at === 'name' && 'border-2 border-[#A32018]', FOCUS)}
        />
        {problemText('name')}
        {!editing && (
          <p className="text-[13px] leading-5 text-[#4A6353]">{t.arrivalNameHint}</p>
        )}
      </div>

      {([1, 2] as DayId[]).map(day => {
        // 既有的時間不在選單裡時也要列出來，免得一存就被改掉
        const options = timeOptions(day)
        const current = times[day]
        if (current.includes(':') && !options.includes(current)) {
          options.push(current)
          options.sort()
        }
        return (
          <div key={day} className="flex flex-col gap-1">
            <label htmlFor={`${id}-day${day}`} className="text-[15px] font-bold">
              {t.arrivalWhen[day]}
            </label>
            <select
              ref={day === 1 ? dayRef : undefined}
              id={`${id}-day${day}`}
              value={current}
              aria-invalid={problem?.at === 'day'}
              aria-describedby={problem?.at === 'day' ? `${id}-problem` : undefined}
              onChange={event => {
                setTimes({ ...times, [day]: event.target.value })
                setProblem(null)
              }}
              className={cn(FIELD, problem?.at === 'day' && 'border-2 border-[#A32018]', FOCUS)}
            >
              <option value="">{t.arrivalUnset}</option>
              {day === 2 && <option value="group">{t.arrivalGroup}</option>}
              <option value="tbd">{t.arrivalTbd}</option>
              <option value="no">{t.arrivalNo}</option>
              {options.map(option => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {isComing(current) && (
              <div className="mt-1.5 flex flex-col gap-1">
                <label htmlFor={`${id}-note${day}`} className="text-[15px] font-bold">
                  {t.arrivalNote}
                </label>
                <input
                  id={`${id}-note${day}`}
                  type="text"
                  autoComplete="off"
                  maxLength={ARRIVAL_LIMITS.note}
                  placeholder={t.arrivalNotePlaceholder[day]}
                  value={notes[day]}
                  onChange={event => setNotes({ ...notes, [day]: event.target.value })}
                  className={cn(FIELD, FOCUS)}
                />
              </div>
            )}
          </div>
        )
      })}
      {problemText('day')}

      <div className="flex flex-wrap items-center gap-2">
        {editing && (
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(t.confirmDeleteArrival(editing.name) + t.recoverHint)) return
              state.remove(editing)
              onClose()
            }}
            className={cn(
              '-ml-1 h-11 whitespace-nowrap rounded-[10px] px-2 text-[15px] text-[#A32018]',
              FOCUS
            )}
          >
            {t.deleteArrival}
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
            {editing ? t.save : t.arrivalSubmit}
          </button>
        </div>
      </div>
    </form>
  )
}
