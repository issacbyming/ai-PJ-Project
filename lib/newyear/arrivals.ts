import { defineRecords } from './records'
import type { DayId } from './types'

/** '' 還沒決定；tbd 會來、時間未定；no 不會來；group 跟大家一起從新坡過去（只有第二天）；其他是「HH:MM」 */
export type ArrivalTime = string

/** 一個人一筆，兩天的時間都在裡面 */
export interface Arrival {
  id: string
  name: string
  times: Record<DayId, ArrivalTime>
  /** 補充一天一格：寫給 12/31 的話不會跑到宜蘭那天 */
  notes: Record<DayId, string>
  createdAt: string
}

export const ARRIVAL_LIMITS = { name: 30, names: 150, note: 100 }

const TIME = /^(|tbd|no|group|([01]\d|2[0-3]):[0-5]\d)$/

/** 選單裡的時間：每半小時一格，第一天從 9 點、第二天從 8 點 */
export function timeOptions(day: DayId): string[] {
  const out: string[] = []
  for (let hour = day === 1 ? 9 : 8; hour < 24; hour++) {
    const hh = String(hour).padStart(2, '0')
    out.push(`${hh}:00`, `${hh}:30`)
  }
  return out
}

/** 「妹妹、小明」拆成一人一個（法文的 et 也算），重複的只留一個 */
export function splitNames(text: string): string[] {
  const names = text
    .split(/[、,，;；\n]|\s+et\s+/i)
    .map(name => name.trim())
    .filter(Boolean)
  return Array.from(new Set(names))
}

/** 某一天的名單：一起出發的在最前面，有時間的照時間排，時間未定排最後；另外列不會來、還沒決定的 */
export function groupByDay(arrivals: Arrival[], day: DayId) {
  const sorted = [...arrivals].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  )
  const of = (arrival: Arrival) => arrival.times[day]
  return {
    coming: [
      ...sorted.filter(a => of(a) === 'group'),
      ...sorted
        .filter(a => of(a).includes(':'))
        .sort((a, b) => of(a).localeCompare(of(b))),
      ...sorted.filter(a => of(a) === 'tbd')
    ],
    no: sorted.filter(a => of(a) === 'no'),
    undecided: sorted.filter(a => of(a) === '')
  }
}

const cleanTime = (value: unknown): string =>
  typeof value === 'string' && TIME.test(value) ? value : ''

/** 兩天的補充在翻譯表裡的代號 */
export const NOTE_KIND = { 1: 'arrival', 2: 'arrival-2' } as const

/** 會來的人才寫補充 */
export const isComing = (time: ArrivalTime) => time !== '' && time !== 'no'

export const ARRIVALS = defineRecords<Arrival>({
  table: 'ny_arrivals',
  columns: 'id, name, day1, day2, note, note2, created_at',
  trashKind: 'arrival',
  translationKinds: ['arrival', 'arrival-2'],
  storageKey: 'newyear-arrivals-v2',
  toRecord: row => ({
    id: row.id,
    name: row.name,
    times: { 1: cleanTime(row.day1), 2: cleanTime(row.day2) },
    notes: { 1: row.note ?? '', 2: row.note2 ?? '' },
    createdAt: row.created_at
  }),
  fromRecord: arrival => ({
    id: arrival.id,
    name: arrival.name,
    day1: arrival.times[1],
    day2: arrival.times[2],
    note: arrival.notes[1],
    note2: arrival.notes[2],
    created_at: arrival.createdAt
  }),
  texts: arrival => [
    { kind: NOTE_KIND[1], id: arrival.id, text: arrival.notes[1] },
    { kind: NOTE_KIND[2], id: arrival.id, text: arrival.notes[2] }
  ]
})
