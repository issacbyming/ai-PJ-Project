'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { getSavedName } from '@/lib/newyear/identity'
import { formatNT } from '@/lib/newyear/ledger-math'
import type { Expense, ExpenseTrashEntry, Person } from '@/lib/newyear/ledger-types'
import { useLedger, type Ledger as LedgerState } from '@/lib/newyear/use-ledger'
import { ExpenseForm } from './expense-form'
import { RECOVER_HINT } from './item-detail'
import { NoticeBar } from './notice-bar'
import { PeopleSection } from './people-section'
import { RecentlyDeleted, type DeletedRow } from './recently-deleted'
import { FOCUS } from './styles'
import { COLUMN, TripHeader } from './trip-header'

/** 同一時間只打開一樣：記一筆的表單、某一筆的明細、或某一筆的編輯 */
type OpenPanel =
  | null
  | { type: 'new' }
  | { type: 'detail'; id: string }
  | { type: 'edit'; id: string }

const UNKNOWN = '（已刪除的人）'

export function Ledger() {
  const ledger = useLedger()
  const [open, setOpen] = React.useState<OpenPanel>(null)
  const nameOf = useNameOf(ledger.people)

  return (
    <div className="min-h-screen bg-[#EEF4EC] pb-16" style={{ overflowAnchor: 'none' }}>
      <div className="bg-[#0C1030] pb-6 pt-7 text-[#F4F2FF]">
        <TripHeader
          current="money"
          subtitle="誰先付了錢記在這裡，自動算出最後誰該給誰多少"
        >
          {ledger.ready && ledger.mode === 'local' && (
            <p className="mt-4 rounded-xl border border-[#FFC857] px-3.5 py-2.5 text-[13px] leading-5 text-[#FFC857]">
              目前是單機試用：資料只存在這台裝置，別人還看不到你的編輯。
            </p>
          )}
        </TripHeader>
      </div>

      <div className={cn(COLUMN, 'pt-7 text-[#12301F]')}>
        {!ledger.ready ? (
          <p className="pb-8 text-[15px] text-[#4A6353]">載入中…</p>
        ) : (
          <>
            <SettlementCard ledger={ledger} nameOf={nameOf} />

            <div className="pb-8 pt-4">
              {ledger.people.length === 0 ? (
                <p className="rounded-[14px] border border-dashed border-[#8FAE98] px-4 py-3 text-[15px] leading-[22px] text-[#4A6353]">
                  還沒有人可以記帳。先到下面的
                  <a
                    href="#people"
                    className={cn('mx-0.5 font-bold text-[#17603C] underline underline-offset-4', FOCUS)}
                  >
                    「一起分帳的人」
                  </a>
                  按「＋ 加人」。
                </p>
              ) : open?.type === 'new' ? (
                <ExpenseForm
                  people={ledger.people}
                  initial={null}
                  defaultPayerId={defaultPayer(ledger.people)}
                  submitLabel="記下來"
                  onSubmit={draft => {
                    ledger.addExpense(draft)
                    setOpen(null)
                  }}
                  onCancel={() => setOpen(null)}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setOpen({ type: 'new' })}
                  className={cn(
                    'flex h-12 w-full items-center justify-center gap-1.5 rounded-[14px] bg-[#1F7A4D] text-base font-bold text-white shadow-[0_2px_0_#17603C]',
                    FOCUS
                  )}
                >
                  <span aria-hidden="true" className="text-lg leading-none">＋</span>
                  記一筆
                </button>
              )}
            </div>

            <PeopleSection ledger={ledger} />

            <ExpenseList ledger={ledger} open={open} setOpen={setOpen} nameOf={nameOf} />

            <RecentlyDeleted
              rows={ledger.trash.map(entry => toDeletedRow(entry, nameOf))}
              restoringIds={ledger.restoringIds}
              onRestore={id => {
                const entry = ledger.trash.find(t => t.id === id)
                if (entry) ledger.restoreTrash(entry)
              }}
              what="刪掉的支出"
            />
          </>
        )}
      </div>

      {ledger.notice && !ledger.error && (
        <NoticeBar
          key={ledger.notice.key}
          text={ledger.notice.text}
          onUndo={
            ledger.notice.undo
              ? () => ledger.notice?.undo && ledger.restoreTrash(ledger.notice.undo)
              : undefined
          }
          busy={
            !!ledger.notice.undo &&
            ledger.restoringIds.includes(ledger.notice.undo.id)
          }
          onDismiss={ledger.dismissNotice}
        />
      )}

      {ledger.error && (
        <div
          role="alert"
          className="fixed inset-x-0 top-3 z-50 mx-auto flex w-[calc(100%-24px)] max-w-[536px] items-center gap-3 rounded-xl bg-[#A32018] py-2 pl-4 pr-2 text-[15px] text-white shadow-lg"
        >
          <span className="flex-1">{ledger.error}</span>
          <button
            type="button"
            onClick={ledger.dismissError}
            className={cn('h-11 shrink-0 whitespace-nowrap rounded-lg px-3 font-bold', FOCUS)}
          >
            知道了
          </button>
        </div>
      )}
    </div>
  )
}

/** 「誰付的」預選名字等於這支手機記住的名字的那位；沒有就不預選 */
function defaultPayer(people: Person[]): string | undefined {
  const saved = getSavedName().trim()
  if (!saved) return undefined
  return people.find(person => person.name === saved)?.id
}

function useNameOf(people: Person[]) {
  return React.useMemo(() => {
    const map = new Map(people.map(person => [person.id, person.name]))
    return (id: string) => map.get(id) ?? UNKNOWN
  }, [people])
}

/* ---------- 結算 ---------- */

function SettlementCard({
  ledger,
  nameOf
}: {
  ledger: LedgerState
  nameOf: (id: string) => string
}) {
  const [showDetail, setShowDetail] = React.useState(false)
  const detailId = React.useId()
  const { total, transfers, balances } = ledger.settlement
  const hasExpenses = ledger.expenses.length > 0

  return (
    <section
      aria-labelledby="settle-heading"
      className="rounded-[14px] border border-[#D5E0D3] bg-white px-4 pb-2 pt-4 shadow-[0_2px_0_#D5E0D3]"
    >
      <h2 id="settle-heading" className="text-[22px] font-extrabold leading-[30px]">
        結算
      </h2>

      {!hasExpenses ? (
        <p className="pb-3 pt-1 text-[15px] leading-[22px] text-[#4A6353]">
          還沒有記任何一筆。
        </p>
      ) : (
        <>
          <p className="mt-1 text-[15px] leading-[22px] text-[#4A6353]">
            總共花了{' '}
            <span className="font-bold tabular-nums text-[#12301F]">{formatNT(total)}</span>
          </p>

          {transfers.length === 0 ? (
            <p className="mt-3 rounded-[10px] bg-[#F2F6F1] px-3 py-2.5 text-[15px] leading-[22px]">
              目前大家剛好打平，不用互相給錢。
            </p>
          ) : (
            <>
              <h3 className="mt-3 text-sm font-bold text-[#4A6353]">誰該給誰</h3>
              <ul className="mt-1 flex flex-col">
                {transfers.map(transfer => (
                  <li
                    key={`${transfer.from}-${transfer.to}`}
                    className="flex min-h-[48px] items-center gap-3 border-b border-[#E3EBE1] py-2 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1 break-words text-[15px] leading-[22px]">
                      {nameOf(transfer.from)}
                      <span aria-hidden="true" className="mx-1.5 text-[#1F7A4D]">→</span>
                      <span className="sr-only">要給</span>
                      {nameOf(transfer.to)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[17px] font-extrabold tabular-nums">
                      {formatNT(transfer.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-2 border-t border-[#E3EBE1]">
            <button
              type="button"
              aria-expanded={showDetail}
              aria-controls={detailId}
              onClick={() => setShowDetail(!showDetail)}
              className={cn(
                '-mx-1 flex h-11 items-center gap-1.5 rounded-[10px] px-1 text-[15px] text-[#17603C]',
                FOCUS
              )}
            >
              每個人的明細
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={cn('shrink-0', showDetail && 'rotate-180')}
              >
                <path d="M3 5l4 4 4-4" />
              </svg>
            </button>
            {showDetail && (
              <ul id={detailId} className="flex flex-col pb-2">
                {balances.map(balance => {
                  const net = Math.round(balance.net)
                  return (
                    <li
                      key={balance.personId}
                      className="flex items-center gap-3 border-t border-[#E3EBE1] py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[15px] font-bold leading-[22px]">
                          {nameOf(balance.personId)}
                        </p>
                        <p className="text-[13px] leading-5 text-[#5D7566]">
                          付了 {formatNT(balance.paid)}・該分 {formatNT(balance.owed)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 whitespace-nowrap text-[15px] font-bold tabular-nums',
                          net > 0 ? 'text-[#17603C]' : net < 0 ? 'text-[#A32018]' : 'text-[#4A6353]'
                        )}
                      >
                        {net > 0
                          ? `要收 ${formatNT(net)}`
                          : net < 0
                          ? `要付 ${formatNT(-net)}`
                          : '剛好'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  )
}

/* ---------- 支出明細 ---------- */

function ExpenseList({
  ledger,
  open,
  setOpen,
  nameOf
}: {
  ledger: LedgerState
  open: OpenPanel
  setOpen: (open: OpenPanel) => void
  nameOf: (id: string) => string
}) {
  if (ledger.expenses.length === 0) return null

  return (
    <section aria-labelledby="expenses-heading" className="pb-8">
      <h2 id="expenses-heading" className="mb-3 text-[22px] font-extrabold leading-[30px]">
        支出明細
      </h2>
      <ul className="flex flex-col gap-2">
        {ledger.expenses.map(expense => (
          <li key={expense.id}>
            {open?.type === 'edit' && open.id === expense.id ? (
              <ExpenseForm
                people={ledger.people}
                initial={expense}
                submitLabel="儲存"
                onSubmit={draft => {
                  ledger.updateExpense(expense, draft)
                  setOpen({ type: 'detail', id: expense.id })
                }}
                onCancel={() => setOpen({ type: 'detail', id: expense.id })}
              />
            ) : open?.type === 'detail' && open.id === expense.id ? (
              <ExpenseDetail
                expense={expense}
                ledger={ledger}
                nameOf={nameOf}
                onEdit={() => setOpen({ type: 'edit', id: expense.id })}
                onClose={() => {
                  setOpen(null)
                  window.setTimeout(() => {
                    document
                      .querySelector<HTMLElement>(`[data-expense="${expense.id}"]`)
                      ?.focus({ preventScroll: true })
                  }, 0)
                }}
                onDelete={() => {
                  const ok = window.confirm(
                    `刪除「${expense.title}」${formatNT(expense.amount)}？` + RECOVER_HINT
                  )
                  if (!ok) return
                  ledger.removeExpense(expense.id)
                  setOpen(null)
                }}
              />
            ) : (
              <button
                type="button"
                data-expense={expense.id}
                onClick={() => setOpen({ type: 'detail', id: expense.id })}
                className={cn(
                  'flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-[#D5E0D3] bg-white px-3.5 py-2 text-left',
                  FOCUS
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="break-words text-[15px] font-bold leading-[22px]">
                    {expense.title}
                  </span>
                  <span className="text-[13px] leading-5 text-[#5D7566]">
                    {summary(expense, ledger.people, nameOf)}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-[15px] font-extrabold tabular-nums">
                  {formatNT(expense.amount)}
                </span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** 「妹妹付・分成 4 份」；全部人都分時寫「大家一起分」；只有一份時寫「全部算爸媽的」 */
function summary(expense: Expense, people: Person[], nameOf: (id: string) => string) {
  const split = new Set(expense.splitIds)
  const everyone = people.length > 0 && people.every(person => split.has(person.id))
  const only = split.size === 1 ? nameOf(Array.from(split)[0]) : null
  return `${nameOf(expense.payerId)}付・${
    everyone ? '大家一起分' : only ? `全部算${only}的` : `分成 ${split.size} 份`
  }`
}

function ExpenseDetail({
  expense,
  ledger,
  nameOf,
  onEdit,
  onClose,
  onDelete
}: {
  expense: Expense
  ledger: LedgerState
  nameOf: (id: string) => string
  onEdit: () => void
  onClose: () => void
  onDelete: () => void
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const count = new Set(expense.splitIds).size

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    el.focus({ preventScroll: true })
    const top = el.getBoundingClientRect().top
    if (top < 0 || top > window.innerHeight * 0.6) el.scrollIntoView({ block: 'start' })
  }, [])

  return (
    <div
      ref={ref}
      tabIndex={-1}
      aria-label={`${expense.title}：明細`}
      onKeyDown={event => {
        if (event.key === 'Escape') onClose()
      }}
      className="flex scroll-mt-4 flex-col gap-3 rounded-[14px] border-2 border-[#1F7A4D] bg-white p-3.5 text-[#12301F] outline-none"
    >
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 break-words text-base font-bold leading-6">
          {expense.title}
        </p>
        <p className="shrink-0 whitespace-nowrap text-base font-extrabold tabular-nums leading-6">
          {formatNT(expense.amount)}
        </p>
      </div>

      <dl className="flex flex-col gap-2 text-[15px] leading-[22px]">
        <div>
          <dt className="text-[13px] leading-5 text-[#5D7566]">誰付的</dt>
          <dd className="break-words">{nameOf(expense.payerId)}</dd>
        </div>
        <div>
          <dt className="text-[13px] leading-5 text-[#5D7566]">
            要分的（{count} 份，每份約 {formatNT(expense.amount / Math.max(count, 1))}）
          </dt>
          <dd className="break-words">
            {expense.splitIds.map(id => nameOf(id)).join('、')}
          </dd>
        </div>
      </dl>

      <p className="text-[13px] leading-5 text-[#5D7566]">
        {formatTime(expense.createdAt)} {expense.who ? `${expense.who}記的` : '記的'}
      </p>

      {/* 刪除靠左、收起與編輯靠右；太窄時右邊那組整組換到下一行，字不斷開 */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[#D5E0D3] pt-2">
        <button
          type="button"
          onClick={onDelete}
          className={cn(
            '-ml-1 h-11 whitespace-nowrap rounded-[10px] px-2 text-[15px] text-[#A32018]',
            FOCUS
          )}
        >
          刪除這筆
        </button>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] px-3 text-[15px] text-[#4A6353]',
              FOCUS
            )}
          >
            收起
          </button>
          <button
            type="button"
            onClick={onEdit}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] border border-[#1F7A4D] px-4 text-[15px] font-bold text-[#17603C]',
              FOCUS
            )}
          >
            編輯
          </button>
        </div>
      </div>
    </div>
  )
}

/** 「最近刪除」列表上要顯示的字，例如「NT$1,250・妹妹付」 */
function toDeletedRow(
  entry: ExpenseTrashEntry,
  nameOf: (id: string) => string
): DeletedRow {
  const { expense, people } = entry.payload
  const payer =
    people.find(person => person.id === expense.payerId)?.name ??
    nameOf(expense.payerId)
  return {
    id: entry.id,
    kindLabel: '支出',
    label: entry.label,
    who: entry.who,
    createdAt: entry.createdAt,
    detail: `${formatNT(expense.amount)}・${payer}付`
  }
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`
}
