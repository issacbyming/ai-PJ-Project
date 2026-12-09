import type { Translation, TranslationKind } from './types'

/** 一起分帳的人：一個名字就是一個人，按人頭分（Rax 2026-12-06） */
export interface Person {
  id: string
  name: string
  sort: number
  createdAt: string
}

/** 一筆支出：誰付了什麼、多少錢、哪些人要分 */
export interface Expense {
  id: string
  title: string
  /** 新台幣整數 */
  amount: number
  payerId: string
  /** 要分這筆的人；存明確的名單，之後加人不會改到舊帳 */
  splitIds: string[]
  /** 記這筆的那支手機記住的名字，可以是空字串 */
  who: string
  createdAt: string
}

/** 帳務的「最近刪除」：刪掉的支出，連同牽涉到的人當下的樣子 */
export interface ExpenseTrashEntry {
  id: string
  kind: 'expense'
  label: string
  who: string
  createdAt: string
  payload: { expense: Expense; people: Person[] }
}

export interface LedgerData {
  people: Person[]
  expenses: Expense[]
  /** 新的在前 */
  trash: ExpenseTrashEntry[]
  /** 支出名稱的翻譯 */
  translations: Translation[]
}

export type LedgerEvent =
  | { type: 'reload' }
  | { type: 'person-upsert'; person: Person }
  | { type: 'person-delete'; id: string }
  | { type: 'expense-upsert'; expense: Expense }
  | { type: 'expense-delete'; id: string }
  | { type: 'trash-upsert'; entry: ExpenseTrashEntry }
  | { type: 'trash-delete'; id: string }
  | { type: 'translation-upsert'; translation: Translation }
  | { type: 'translation-delete'; kind: TranslationKind; refId: string }

export interface LedgerBackend {
  /** cloud：大家共用；local：只存在這台裝置的瀏覽器 */
  mode: 'cloud' | 'local'
  load(): Promise<LedgerData>
  subscribe(onEvent: (event: LedgerEvent) => void): () => void
  savePerson(person: Person): Promise<void>
  /** 復原時把被刪掉的人照原本的 id 放回去；已經在的就跳過 */
  restorePeople(people: Person[]): Promise<void>
  removePerson(id: string): Promise<void>
  saveExpense(expense: Expense): Promise<void>
  removeExpense(id: string): Promise<void>
  addTrash(entry: ExpenseTrashEntry): Promise<void>
  removeTrash(id: string): Promise<void>
}
