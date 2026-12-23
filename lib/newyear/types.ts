export type Kind = 'food' | 'play' | 'show'

export type DayId = 1 | 2

export interface Slot {
  id: string
  day: DayId
  name: string
  sort: number
}

export interface Item {
  id: string
  title: string
  kind: Kind
  /** 提議者（誰的點子），可以是空字串。資料庫欄位沿用 who */
  who: string
  /** null 代表還在口袋裡，沒排時段 */
  slotId: string | null
  sort: number
}

/** 卡片上可以按的表情（存進資料庫的是英文代號，畫面上顯示的符號在 config.ts） */
export type ReactionKey = 'like' | 'love' | 'haha' | 'yum' | 'hmm'

export interface Comment {
  id: string
  itemId: string
  who: string
  body: string
  /** 寫這則留言的瀏覽器，用來決定能不能刪 */
  clientId: string
  createdAt: string
}

export interface Reaction {
  itemId: string
  reaction: ReactionKey
  /** 按這個表情的瀏覽器；同一個瀏覽器對同一張卡片的同一種表情只算一次 */
  clientId: string
}

/** 「最近刪除」裡的一筆：刪之前的樣子，按「復原」就照這份放回去 */
interface TrashBase {
  id: string
  /** 列表上顯示的名稱 */
  label: string
  /** 刪的人在那台手機記住的名字，可以是空字串 */
  who: string
  createdAt: string
}

export type TrashEntry =
  | (TrashBase & {
      kind: 'item'
      payload: { item: Item; comments: Comment[]; reactions: Reaction[] }
    })
  | (TrashBase & {
      kind: 'slot'
      /** itemIds：刪掉時原本在這個時段裡的卡片（它們被放進口袋） */
      payload: { slot: Slot; itemIds: string[] }
    })

/** 自動翻譯的是哪一種內容：卡片標題、時段名稱、留言、帳務的支出名稱、到達登記的補充、角色卡的六格 */
export type TranslationKind = 'item' | 'slot' | 'comment' | 'expense' | 'arrival' | 'arrival-2' | 'card-k1' | 'card-k2' | 'card-k3' | 'card-a1' | 'card-a2' | 'card-a3'

/**
 * 一筆內容的翻譯（資料表 ny_translations）。source 是翻譯當下的原文：
 * 和畫面上現在的字不一樣，就代表過期了，畫面改顯示原文、並請伺服器重翻
 */
export interface Translation {
  kind: TranslationKind
  refId: string
  source: string
  sourceLang: 'zh' | 'fr' | 'other'
  /** 原文那個語言的欄位是 null */
  zh: string | null
  fr: string | null
}

export interface PlannerData {
  slots: Slot[]
  items: Item[]
  comments: Comment[]
  reactions: Reaction[]
  /** 卡片與時段的「最近刪除」，新的在前 */
  trash: TrashEntry[]
  /** 卡片、時段、留言的翻譯 */
  translations: Translation[]
}

export type RemoteEvent =
  | { type: 'reload' }
  | { type: 'item-upsert'; item: Item }
  | { type: 'item-delete'; id: string }
  | { type: 'slot-upsert'; slot: Slot }
  | { type: 'slot-delete'; id: string }
  | { type: 'comment-upsert'; comment: Comment }
  | { type: 'comment-delete'; id: string }
  | { type: 'reaction-add'; reaction: Reaction }
  | { type: 'reaction-remove'; reaction: Reaction }
  | { type: 'trash-upsert'; entry: TrashEntry }
  | { type: 'trash-delete'; id: string }
  | { type: 'translation-upsert'; translation: Translation }
  | { type: 'translation-delete'; kind: TranslationKind; refId: string }

export interface Backend {
  /** cloud：大家共用；local：只存在這台裝置的瀏覽器 */
  mode: 'cloud' | 'local'
  load(): Promise<PlannerData>
  subscribe(onEvent: (event: RemoteEvent) => void): () => void
  saveItem(item: Item): Promise<void>
  removeItem(id: string): Promise<void>
  saveSlots(slots: Slot[]): Promise<void>
  removeSlot(id: string): Promise<void>
  addComment(comment: Comment): Promise<void>
  removeComment(id: string): Promise<void>
  addReaction(reaction: Reaction): Promise<void>
  removeReaction(reaction: Reaction): Promise<void>
  /** 復原時把留言、表情原封不動放回去；已經在的就跳過 */
  restoreComments(comments: Comment[]): Promise<void>
  restoreReactions(reactions: Reaction[]): Promise<void>
  addTrash(entry: TrashEntry): Promise<void>
  removeTrash(id: string): Promise<void>
}
