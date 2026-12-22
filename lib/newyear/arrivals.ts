import { defineRecords } from './records'
import type { DayId } from './types'

/** '' 還沒決定；tbd 會來、時間未定；no 不會來；其他是「HH:MM」 */
export type ArrivalTime = string

/** 一個人一筆，兩天的時間都在裡面 */
export interface Arrival {
  id: string
  name: string
  times: Record<DayId, ArrivalTime>
  note: string
  createdAt: string
}

export const ARRIVAL_LIMITS = { name: 30, names: 150, note: 100 }

const TIME = /^(|tbd|no|([01]\d|2[0-3]):[0-5]\d)$/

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

/** 某一天的名單：有時間的照時間排，時間未定排最後；另外列不會來、還沒決定的 */
export function groupByDay(arrivals: Arrival[], day: DayId) {
  const sorted = [...arrivals].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  )
  const of = (arrival: Arrival) => arrival.times[day]
  return {
    coming: [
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

export const ARRIVALS = defineRecords<Arrival>({
  table: 'ny_arrivals',
  columns: 'id, name, day1, day2, note, created_at',
  trashKind: 'arrival',
  translationKinds: ['arrival'],
  storageKey: 'newyear-arrivals-v1',
  toRecord: row => ({
    id: row.id,
    name: row.name,
    times: { 1: cleanTime(row.day1), 2: cleanTime(row.day2) },
    note: row.note ?? '',
    createdAt: row.created_at
  }),
  fromRecord: arrival => ({
    id: arrival.id,
    name: arrival.name,
    day1: arrival.times[1],
    day2: arrival.times[2],
    note: arrival.note,
    created_at: arrival.createdAt
  }),
  texts: arrival => [{ kind: 'arrival', id: arrival.id, text: arrival.note }]
})
