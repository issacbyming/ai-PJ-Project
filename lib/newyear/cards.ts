import { defineRecords } from './records'
import type { TranslationKind } from './types'

/** 角色卡：一個人一張。關鍵字與回顧都是固定三格，沒寫的是空字串 */
export interface RoleCard {
  id: string
  name: string
  keywords: string[]
  /** 照 i18n.ts 的 cardQuestions 的順序 */
  answers: string[]
  createdAt: string
  /** 先幫忙隨機寫的範例，還沒有人改過；存檔後變成 false */
  sample?: boolean
}

export const CARD_LIMITS = { name: 30, keyword: 20, answer: 80 }

/** 第幾格 → 翻譯的代號（和 ny_cards 的欄位 k1–k3、a1–a3 對應） */
export const KEYWORD_KINDS: TranslationKind[] = ['card-k1', 'card-k2', 'card-k3']
export const ANSWER_KINDS: TranslationKind[] = ['card-a1', 'card-a2', 'card-a3']

/** 關鍵字顯示成 #早起；自己打了 # 的就不重複加 */
export const cleanKeyword = (word: string) => word.trim().replace(/^[#＃]\s*/, '')

export const byCreated = (a: RoleCard, b: RoleCard) =>
  a.createdAt.localeCompare(b.createdAt)

export const CARDS = defineRecords<RoleCard>({
  table: 'ny_cards',
  columns: 'id, name, k1, k2, k3, a1, a2, a3, created_at, is_sample',
  trashKind: 'card',
  translationKinds: [...KEYWORD_KINDS, ...ANSWER_KINDS],
  storageKey: 'newyear-cards-v1',
  toRecord: row => ({
    id: row.id,
    name: row.name,
    keywords: [row.k1 ?? '', row.k2 ?? '', row.k3 ?? ''],
    answers: [row.a1 ?? '', row.a2 ?? '', row.a3 ?? ''],
    createdAt: row.created_at,
    sample: row.is_sample ?? false
  }),
  fromRecord: card => ({
    id: card.id,
    name: card.name,
    k1: card.keywords[0],
    k2: card.keywords[1],
    k3: card.keywords[2],
    a1: card.answers[0],
    a2: card.answers[1],
    a3: card.answers[2],
    created_at: card.createdAt,
    is_sample: card.sample ?? false
  }),
  texts: card => [
    ...card.keywords.map((text, i) => ({ kind: KEYWORD_KINDS[i], id: card.id, text })),
    ...card.answers.map((text, i) => ({ kind: ANSWER_KINDS[i], id: card.id, text }))
  ]
})
