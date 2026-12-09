import { getCloudClient, type CloudClient } from './backend'
import {
  TRANSLATION_COLUMNS,
  readLocalTranslations,
  toTranslation,
  type TranslationRow
} from './translate'
import type { Translation } from './types'
import type {
  Expense,
  ExpenseTrashEntry,
  LedgerBackend,
  LedgerData,
  LedgerEvent,
  Person
} from './ledger-types'

/* ---------- 雲端：Supabase（大家共用、即時同步） ---------- */

interface PersonRow {
  id: string
  name: string
  sort: number
  created_at: string
}

interface ExpenseRow {
  id: string
  title: string
  amount: number
  payer_id: string
  split_ids: string[]
  who: string
  created_at: string
}

interface TrashRow {
  id: string
  kind: string
  label: string
  who: string
  payload: unknown
  created_at: string
}

const toPerson = (row: PersonRow): Person => ({
  id: row.id,
  name: row.name,
  sort: Number(row.sort),
  createdAt: row.created_at
})

const fromPerson = (person: Person): PersonRow => ({
  id: person.id,
  name: person.name,
  sort: person.sort,
  created_at: person.createdAt
})

const toExpense = (row: ExpenseRow): Expense => ({
  id: row.id,
  title: row.title,
  amount: Number(row.amount),
  payerId: row.payer_id,
  splitIds: Array.isArray(row.split_ids) ? row.split_ids : [],
  who: row.who ?? '',
  createdAt: row.created_at
})

const fromExpense = (expense: Expense): ExpenseRow => ({
  id: expense.id,
  title: expense.title,
  amount: expense.amount,
  payer_id: expense.payerId,
  split_ids: expense.splitIds,
  who: expense.who.slice(0, 20),
  created_at: expense.createdAt
})

const isObject = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null

/** 只收帳務自己的刪除紀錄；形狀不對的不列出來，免得復原時出錯 */
const toTrash = (row: TrashRow): ExpenseTrashEntry | null => {
  if (row.kind !== 'expense') return null
  const payload = row.payload
  if (!isObject(payload) || !isObject(payload.expense) || !payload.expense.id) {
    return null
  }
  return {
    id: row.id,
    kind: 'expense',
    label: row.label,
    who: row.who ?? '',
    createdAt: row.created_at,
    payload: {
      expense: payload.expense as Expense,
      people: Array.isArray(payload.people) ? payload.people : []
    }
  }
}

const fromTrash = (entry: ExpenseTrashEntry): TrashRow => ({
  id: entry.id,
  kind: entry.kind,
  label: entry.label.slice(0, 80),
  who: entry.who.slice(0, 20),
  payload: entry.payload,
  created_at: entry.createdAt
})

const byNewest = (a: { createdAt: string }, b: { createdAt: string }) =>
  b.createdAt.localeCompare(a.createdAt)

function createCloudLedger(client: CloudClient): LedgerBackend {
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message)
  }

  return {
    mode: 'cloud',

    async load() {
      const [people, expenses, trash, translations] = await Promise.all([
        client.from('ny_people').select('id, name, sort, created_at'),
        client
          .from('ny_expenses')
          .select('id, title, amount, payer_id, split_ids, who, created_at'),
        client
          .from('ny_trash')
          .select('id, kind, label, who, payload, created_at')
          .eq('kind', 'expense')
          .order('created_at', { ascending: false })
          .limit(50),
        client
          .from('ny_translations')
          .select(TRANSLATION_COLUMNS)
          .eq('kind', 'expense')
      ])
      check(people.error)
      check(expenses.error)
      return {
        people: (people.data as PersonRow[]).map(toPerson),
        expenses: (expenses.data as ExpenseRow[]).map(toExpense),
        // 「最近刪除」讀不到時不影響帳務本身，當作沒有
        trash: trash.error
          ? []
          : (trash.data as TrashRow[])
              .map(toTrash)
              .filter((entry): entry is ExpenseTrashEntry => entry !== null),
        // 翻譯讀不到時（例如資料表還沒建）只顯示原文
        translations: translations.error
          ? []
          : (translations.data as TranslationRow[])
              .map(toTranslation)
              .filter(
                (entry): entry is Translation =>
                  entry !== null && entry.kind === 'expense'
              )
      }
    },

    subscribe(onEvent) {
      let wasSubscribed = false
      const channel = client
        .channel('newyear-ledger')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'ny_people' },
          payload => {
            if (payload.eventType === 'DELETE') {
              onEvent({ type: 'person-delete', id: (payload.old as PersonRow).id })
            } else {
              onEvent({
                type: 'person-upsert',
                person: toPerson(payload.new as PersonRow)
              })
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'ny_expenses' },
          payload => {
            if (payload.eventType === 'DELETE') {
              onEvent({
                type: 'expense-delete',
                id: (payload.old as ExpenseRow).id
              })
            } else {
              onEvent({
                type: 'expense-upsert',
                expense: toExpense(payload.new as ExpenseRow)
              })
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'ny_trash' },
          payload => {
            // 刪除時只拿得到 id；不是帳務的那一筆，畫面上本來就沒有，拿掉也沒差
            if (payload.eventType === 'DELETE') {
              onEvent({ type: 'trash-delete', id: (payload.old as TrashRow).id })
              return
            }
            // 行程頁的刪除紀錄（卡片、時段）不管
            const entry = toTrash(payload.new as TrashRow)
            if (entry) onEvent({ type: 'trash-upsert', entry })
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'ny_translations' },
          payload => {
            // 只管支出名稱；刪除時只拿得到主鍵（kind、ref_id），剛好夠用
            const row = (
              payload.eventType === 'DELETE' ? payload.old : payload.new
            ) as TranslationRow
            if (!row || row.kind !== 'expense') return
            if (payload.eventType === 'DELETE') {
              if (typeof row.ref_id !== 'string') return
              onEvent({ type: 'translation-delete', kind: 'expense', refId: row.ref_id })
              return
            }
            const translation = toTranslation(row)
            if (translation) onEvent({ type: 'translation-upsert', translation })
          }
        )
        .subscribe(status => {
          // 斷線重連後補抓一次，避免漏掉離線期間別人的編輯
          if (status === 'SUBSCRIBED') {
            if (wasSubscribed) onEvent({ type: 'reload' })
            wasSubscribed = true
          }
        })
      return () => {
        client.removeChannel(channel)
      }
    },

    async savePerson(person) {
      const { error } = await client.from('ny_people').upsert(fromPerson(person))
      check(error)
    },

    async restorePeople(people) {
      if (people.length === 0) return
      const { error } = await client
        .from('ny_people')
        .upsert(people.map(fromPerson), {
          onConflict: 'id',
          ignoreDuplicates: true
        })
      check(error)
    },

    async removePerson(id) {
      // 還有支出記到這個人時，資料庫的外鍵會擋下來（付的人）；要分的人由畫面先擋
      const { error } = await client.from('ny_people').delete().eq('id', id)
      check(error)
    },

    async saveExpense(expense) {
      const { error } = await client
        .from('ny_expenses')
        .upsert(fromExpense(expense))
      check(error)
    },

    async removeExpense(id) {
      const { error } = await client.from('ny_expenses').delete().eq('id', id)
      check(error)
    },

    async addTrash(entry) {
      const { error } = await client.from('ny_trash').insert(fromTrash(entry))
      check(error)
    },

    async removeTrash(id) {
      const { error } = await client.from('ny_trash').delete().eq('id', id)
      check(error)
    }
  }
}

/* ---------- 本機：localStorage（只存在這台裝置） ---------- */

const STORAGE_KEY = 'newyear-ledger-v1'

function createLocalLedger(): LedgerBackend {
  const read = (): LedgerData => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LedgerData>
        return {
          people: Array.isArray(parsed.people) ? parsed.people : [],
          expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
          trash: Array.isArray(parsed.trash) ? parsed.trash : [],
          // 本機模式不翻譯，只讀資料裡本來就有的（舊資料沒有就是空的）
          translations: readLocalTranslations(parsed.translations)
        }
      }
    } catch {
      // 讀不到就當作第一次使用
    }
    return { people: [], expenses: [], trash: [], translations: [] }
  }

  const write = (data: LedgerData) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      throw new Error('這台裝置的瀏覽器不讓網站存資料')
    }
  }

  const upsert = <T extends { id: string }>(list: T[], next: T) =>
    list.some(entry => entry.id === next.id)
      ? list.map(entry => (entry.id === next.id ? next : entry))
      : [...list, next]

  return {
    mode: 'local',

    async load() {
      return read()
    },

    subscribe(onEvent: (event: LedgerEvent) => void) {
      // 同一台裝置開了別的分頁時，跟著更新
      const onStorage = (event: StorageEvent) => {
        if (event.key === STORAGE_KEY) onEvent({ type: 'reload' })
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    async savePerson(person) {
      const data = read()
      write({ ...data, people: upsert(data.people, person) })
    },

    async restorePeople(people) {
      const data = read()
      const missing = people.filter(
        person => !data.people.some(entry => entry.id === person.id)
      )
      write({ ...data, people: [...data.people, ...missing] })
    },

    async removePerson(id) {
      const data = read()
      // 和資料庫一樣：還有支出記到這個人（付的人）就不給刪
      if (data.expenses.some(expense => expense.payerId === id)) {
        throw new Error('還有帳記到這個人')
      }
      write({ ...data, people: data.people.filter(person => person.id !== id) })
    },

    async saveExpense(expense) {
      const data = read()
      write({ ...data, expenses: upsert(data.expenses, expense) })
    },

    async removeExpense(id) {
      const data = read()
      write({
        ...data,
        expenses: data.expenses.filter(expense => expense.id !== id)
      })
    },

    async addTrash(entry) {
      const data = read()
      write({ ...data, trash: [entry, ...data.trash].sort(byNewest).slice(0, 50) })
    },

    async removeTrash(id) {
      const data = read()
      write({ ...data, trash: data.trash.filter(entry => entry.id !== id) })
    }
  }
}

let cached: LedgerBackend | null = null

/** 有設定 Supabase 環境變數就用雲端，否則退回只存在本機 */
export function getLedgerBackend(): LedgerBackend {
  if (cached) return cached
  const client = getCloudClient()
  cached = client ? createCloudLedger(client) : createLocalLedger()
  return cached
}
