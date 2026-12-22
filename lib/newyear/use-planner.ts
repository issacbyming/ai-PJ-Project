'use client'

import * as React from 'react'
import { useLang } from '@/components/newyear/lang'
import { getBackend } from './backend'
import { REACTIONS } from './config'
import { getClientId, getSavedName, newId } from './identity'
import {
  removeTranslation,
  upsertTranslation,
  useAutoTranslate,
  useShown,
  type TranslateWant
} from './translate'
import type {
  Backend,
  Comment,
  DayId,
  Item,
  Kind,
  PlannerData,
  Reaction,
  ReactionKey,
  RemoteEvent,
  Slot,
  TrashEntry
} from './types'

export interface ItemDraft {
  title: string
  kind: Kind
  who: string
  slotId: string | null
}

/** 畫面下方的一行提示：刪除之後帶「復原」按鈕，復原之後說結果 */
export interface Notice {
  key: number
  text: string
  /** 有這個就顯示「復原」按鈕 */
  undo?: TrashEntry
  /** 剛把這張卡片丟進藏寶庫：按「復原」放回這個時段 */
  undoMove?: { itemId: string; slotId: string }
}

/** 刪除之後「復原」按鈕留多久（毫秒）；過了還是可以到「最近刪除」找回來 */
const UNDO_MS = 10000
const NOTICE_MS = 9000

/** 一張卡片的某個表情：幾個人按、我有沒有按（說明的字在 i18n.ts 的 reactions） */
export interface ReactionSummary {
  key: ReactionKey
  emoji: string
  count: number
  mine: boolean
}

const upsert = <T extends { id: string }>(list: T[], next: T) =>
  list.some(entry => entry.id === next.id)
    ? list.map(entry => (entry.id === next.id ? next : entry))
    : [...list, next]

const sameReaction = (a: Reaction, b: Reaction) =>
  a.itemId === b.itemId &&
  a.reaction === b.reaction &&
  a.clientId === b.clientId

function applyEvent(data: PlannerData, event: RemoteEvent): PlannerData {
  switch (event.type) {
    case 'item-upsert':
      return { ...data, items: upsert(data.items, event.item) }
    case 'item-delete':
      // 資料庫會把底下的留言與表情一起刪，畫面上也一起拿掉
      return {
        ...data,
        items: data.items.filter(i => i.id !== event.id),
        comments: data.comments.filter(c => c.itemId !== event.id),
        reactions: data.reactions.filter(r => r.itemId !== event.id)
      }
    case 'slot-upsert':
      return { ...data, slots: upsert(data.slots, event.slot) }
    case 'slot-delete':
      return {
        ...data,
        slots: data.slots.filter(s => s.id !== event.id),
        items: data.items.map(i =>
          i.slotId === event.id ? { ...i, slotId: null } : i
        )
      }
    case 'comment-upsert':
      return { ...data, comments: upsert(data.comments, event.comment) }
    case 'comment-delete':
      return {
        ...data,
        comments: data.comments.filter(c => c.id !== event.id)
      }
    case 'reaction-add':
      return data.reactions.some(r => sameReaction(r, event.reaction))
        ? data
        : { ...data, reactions: [...data.reactions, event.reaction] }
    case 'reaction-remove':
      return {
        ...data,
        reactions: data.reactions.filter(r => !sameReaction(r, event.reaction))
      }
    case 'trash-upsert':
      return {
        ...data,
        trash: upsert(data.trash, event.entry).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        )
      }
    case 'trash-delete':
      return { ...data, trash: data.trash.filter(t => t.id !== event.id) }
    case 'translation-upsert':
      return {
        ...data,
        translations: upsertTranslation(data.translations, event.translation)
      }
    case 'translation-delete':
      return {
        ...data,
        translations: removeTranslation(data.translations, event.kind, event.refId)
      }
    default:
      return data
  }
}

const bySort = (a: { sort: number }, b: { sort: number }) => a.sort - b.sort

export function usePlanner() {
  // 提示與錯誤訊息用當下的語言；放在 ref 裡，換語言時不用重做這些函式
  const { t, lang } = useLang()
  const words = React.useRef(t)
  words.current = t
  const backendRef = React.useRef<Backend | null>(null)
  const [data, setData] = React.useState<PlannerData>({
    slots: [],
    items: [],
    comments: [],
    reactions: [],
    trash: [],
    translations: []
  })
  const [ready, setReady] = React.useState(false)
  const [mode, setMode] = React.useState<'cloud' | 'local'>('cloud')
  const [error, setError] = React.useState<string | null>(null)
  const [clientId, setClientId] = React.useState('')
  const [notice, setNotice] = React.useState<Notice | null>(null)
  const noticeTimer = React.useRef<number>()
  // 同一筆「最近刪除」正在復原時，不要再按一次
  const [restoringIds, setRestoringIds] = React.useState<string[]>([])

  const showNotice = React.useCallback(
    (text: string, undo?: TrashEntry, undoMove?: Notice['undoMove']) => {
      window.clearTimeout(noticeTimer.current)
      setNotice({ key: Date.now(), text, undo, undoMove })
      noticeTimer.current = window.setTimeout(
        () => setNotice(null),
        undo || undoMove ? UNDO_MS : NOTICE_MS
      )
    },
    []
  )

  const dismissNotice = React.useCallback(() => {
    window.clearTimeout(noticeTimer.current)
    setNotice(null)
  }, [])

  React.useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  const reload = React.useCallback(async () => {
    const backend = backendRef.current
    if (!backend) return
    try {
      setData(await backend.load())
      setReady(true)
    } catch {
      setError(words.current.errLoad)
    }
  }, [])

  React.useEffect(() => {
    const backend = getBackend()
    backendRef.current = backend
    setMode(backend.mode)
    setClientId(getClientId())
    reload()
    const unsubscribe = backend.subscribe(event => {
      if (event.type === 'reload') reload()
      else setData(current => applyEvent(current, event))
    })
    // 手機切回這個分頁時補抓一次
    const onVisible = () => {
      if (document.visibilityState === 'visible') reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reload])

  /** 先改畫面，再存；存失敗就提示並還原成伺服器上的樣子 */
  const commit = React.useCallback(
    (event: RemoteEvent, save: (backend: Backend) => Promise<void>) => {
      const backend = backendRef.current
      if (!backend) return
      setError(null)
      setData(current => applyEvent(current, event))
      save(backend).catch(() => {
        setError(words.current.errSave)
        reload()
      })
    },
    [reload]
  )

  const addItem = React.useCallback(
    (draft: ItemDraft) => {
      const item: Item = { id: newId(), sort: Date.now(), ...draft }
      commit({ type: 'item-upsert', item }, b => b.saveItem(item))
    },
    [commit]
  )

  const updateItem = React.useCallback(
    (item: Item) => {
      commit({ type: 'item-upsert', item }, b => b.saveItem(item))
    },
    [commit]
  )

  /** 已經排在時段裡的卡片丟進藏寶庫；留言和表情都跟著卡片走 */
  const moveToPocket = React.useCallback(
    (item: Item) => {
      if (!item.slotId) return
      const next: Item = { ...item, slotId: null }
      commit({ type: 'item-upsert', item: next }, b => b.saveItem(next))
      showNotice(words.current.noticeToPocket(item.title), undefined, {
        itemId: item.id,
        slotId: item.slotId
      })
    },
    [commit, showNotice]
  )

  /** 「復原」：放回原本的時段。用現在的卡片內容，免得蓋掉別人這段時間的修改 */
  const undoMoveToPocket = React.useCallback(
    (move: { itemId: string; slotId: string }) => {
      dismissNotice()
      const item = data.items.find(entry => entry.id === move.itemId)
      const slot = data.slots.find(entry => entry.id === move.slotId)
      // 這段時間卡片被刪、被排到別處，或時段不在了，就不動
      if (!item || item.slotId || !slot) return
      const next: Item = { ...item, slotId: slot.id }
      commit({ type: 'item-upsert', item: next }, b => b.saveItem(next))
    },
    [commit, data.items, data.slots, dismissNotice]
  )

  /**
   * 刪除前先把原本的樣子存進「最近刪除」，存成功才真的刪；
   * 存不進去就整個不刪，免得刪了找不回來
   */
  const moveToTrash = React.useCallback(
    (
      entry: TrashEntry,
      deleteEvent: RemoteEvent,
      remove: (b: Backend) => Promise<void>,
      text: string
    ) => {
      const backend = backendRef.current
      if (!backend) return
      setError(null)
      setData(current =>
        applyEvent(
          applyEvent(current, { type: 'trash-upsert', entry }),
          deleteEvent
        )
      )
      showNotice(text, entry)
      backend
        .addTrash(entry)
        .then(() => remove(backend))
        .catch(() => {
          dismissNotice()
          setError(words.current.errDelete)
          reload()
        })
    },
    [dismissNotice, reload, showNotice]
  )

  const removeItem = React.useCallback(
    (id: string) => {
      const item = data.items.find(entry => entry.id === id)
      if (!item) return
      const entry: TrashEntry = {
        id: newId(),
        kind: 'item',
        label: item.title,
        who: getSavedName(),
        createdAt: new Date().toISOString(),
        payload: {
          item,
          comments: data.comments.filter(c => c.itemId === id),
          reactions: data.reactions.filter(r => r.itemId === id)
        }
      }
      moveToTrash(
        entry,
        { type: 'item-delete', id },
        b => b.removeItem(id),
        words.current.noticeDeleted(item.title)
      )
    },
    [data.comments, data.items, data.reactions, moveToTrash]
  )

  const addSlot = React.useCallback(
    (day: DayId, name: string) => {
      const last = data.slots
        .filter(slot => slot.day === day)
        .reduce((max, slot) => Math.max(max, slot.sort), 0)
      const slot: Slot = { id: newId(), day, name, sort: last + 1 }
      commit({ type: 'slot-upsert', slot }, b => b.saveSlots([slot]))
    },
    [commit, data.slots]
  )

  const renameSlot = React.useCallback(
    (slot: Slot, name: string) => {
      const next = { ...slot, name }
      commit({ type: 'slot-upsert', slot: next }, b => b.saveSlots([next]))
    },
    [commit]
  )

  /** 跟同一天的前一個／後一個時段交換位置 */
  const moveSlot = React.useCallback(
    (slot: Slot, direction: -1 | 1) => {
      const siblings = data.slots
        .filter(entry => entry.day === slot.day)
        .sort(bySort)
      const index = siblings.findIndex(entry => entry.id === slot.id)
      const other = siblings[index + direction]
      if (index < 0 || !other) return
      const a = { ...slot, sort: other.sort }
      const b = { ...other, sort: slot.sort }
      setError(null)
      setData(current =>
        applyEvent(applyEvent(current, { type: 'slot-upsert', slot: a }), {
          type: 'slot-upsert',
          slot: b
        })
      )
      backendRef.current?.saveSlots([a, b]).catch(() => {
        setError(words.current.errSave)
        reload()
      })
    },
    [data.slots, reload]
  )

  const removeSlot = React.useCallback(
    (id: string) => {
      const slot = data.slots.find(entry => entry.id === id)
      if (!slot) return
      const itemIds = data.items.filter(i => i.slotId === id).map(i => i.id)
      const entry: TrashEntry = {
        id: newId(),
        kind: 'slot',
        label: slot.name,
        who: getSavedName(),
        createdAt: new Date().toISOString(),
        payload: { slot, itemIds }
      }
      moveToTrash(
        entry,
        { type: 'slot-delete', id },
        b => b.removeSlot(id),
        words.current.noticeSlotDeleted(slot.name, itemIds.length)
      )
    },
    [data.items, data.slots, moveToTrash]
  )

  /**
   * 從「最近刪除」放回去。防呆：
   * - 卡片原本的時段已經不在了，就放進口袋，不會不見
   * - 時段復原時，只把「還在口袋裡」的卡片放回去；已經被別人排到別的時段的不動
   * - 已經被別人復原過的，再按一次也不會變成兩份
   */
  const restoreTrash = React.useCallback(
    async (entry: TrashEntry) => {
      const backend = backendRef.current
      if (!backend || restoringIds.includes(entry.id)) return
      setRestoringIds(ids => [...ids, entry.id])
      setError(null)
      const slotIds = new Set(data.slots.map(slot => slot.id))
      try {
        if (entry.kind === 'item') {
          const { item, comments, reactions } = entry.payload
          const homeless = item.slotId !== null && !slotIds.has(item.slotId)
          const restored: Item = homeless ? { ...item, slotId: null } : item
          setData(current => {
            let next = applyEvent(current, {
              type: 'item-upsert',
              item: restored
            })
            for (const comment of comments)
              next = applyEvent(next, { type: 'comment-upsert', comment })
            for (const reaction of reactions)
              next = applyEvent(next, { type: 'reaction-add', reaction })
            return applyEvent(next, { type: 'trash-delete', id: entry.id })
          })
          await backend.saveItem(restored)
          await backend.restoreComments(comments)
          await backend.restoreReactions(reactions)
          await backend.removeTrash(entry.id)
          const home = item.slotId
            ? data.slots.find(s => s.id === item.slotId)
            : null
          const homeInTrash = data.trash.find(
            t => t.kind === 'slot' && t.payload.slot.id === item.slotId
          )
          const tx = words.current
          showNotice(
            home
              ? tx.noticeItemBack(item.title, tx.days[home.day].short, home.name)
              : homeless && homeInTrash
              ? tx.noticeItemSlotInTrash(item.title, homeInTrash.label)
              : homeless
              ? tx.noticeItemHomeless(item.title)
              : tx.noticeItemToPocket(item.title)
          )
        } else {
          const { slot, itemIds } = entry.payload
          const wanted = new Set(itemIds)
          const inPocket = data.items.filter(
            i =>
              wanted.has(i.id) && (i.slotId === null || !slotIds.has(i.slotId))
          )
          const movedAway = data.items.filter(
            i => wanted.has(i.id) && i.slotId !== null && slotIds.has(i.slotId)
          ).length
          const back = inPocket.map(i => ({ ...i, slotId: slot.id }))
          setData(current => {
            let next = applyEvent(current, { type: 'slot-upsert', slot })
            for (const item of back)
              next = applyEvent(next, { type: 'item-upsert', item })
            return applyEvent(next, { type: 'trash-delete', id: entry.id })
          })
          await backend.saveSlots([slot])
          for (const item of back) await backend.saveItem(item)
          await backend.removeTrash(entry.id)
          const tx = words.current
          showNotice(
            tx.noticeSlotBack(slot.name, tx.days[slot.day].short, back.length, movedAway)
          )
        }
      } catch {
        setError(words.current.errRestore)
        reload()
      } finally {
        setRestoringIds(ids => ids.filter(id => id !== entry.id))
      }
    },
    [data.items, data.slots, data.trash, reload, restoringIds, showNotice]
  )

  /** 按一下加上表情，再按一下收回 */
  const toggleReaction = React.useCallback(
    (itemId: string, key: ReactionKey) => {
      if (!clientId) return
      const reaction: Reaction = { itemId, reaction: key, clientId }
      const already = data.reactions.some(r => sameReaction(r, reaction))
      if (already) {
        commit({ type: 'reaction-remove', reaction }, b =>
          b.removeReaction(reaction)
        )
      } else {
        commit({ type: 'reaction-add', reaction }, b => b.addReaction(reaction))
      }
    },
    [clientId, commit, data.reactions]
  )

  const addComment = React.useCallback(
    (itemId: string, who: string, body: string) => {
      if (!clientId) return
      const comment: Comment = {
        id: newId(),
        itemId,
        who,
        body,
        clientId,
        createdAt: new Date().toISOString()
      }
      commit({ type: 'comment-upsert', comment }, b => b.addComment(comment))
    },
    [clientId, commit]
  )

  const removeComment = React.useCallback(
    (id: string) => {
      commit({ type: 'comment-delete', id }, b => b.removeComment(id))
    },
    [commit]
  )

  /** 「復原」剛刪掉的留言：原封不動放回去 */
  const restoreComment = React.useCallback(
    (comment: Comment) => {
      commit({ type: 'comment-upsert', comment }, b => b.addComment(comment))
    },
    [commit]
  )

  const commentsByItem = React.useMemo(() => {
    const map = new Map<string, Comment[]>()
    const sorted = [...data.comments].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    )
    for (const comment of sorted) {
      map.set(comment.itemId, [...(map.get(comment.itemId) ?? []), comment])
    }
    return map
  }, [data.comments])

  /** 每張卡片五種表情各自的人數；沒人按的也列出來，方便畫按鈕 */
  const reactionsByItem = React.useMemo(() => {
    const map = new Map<string, ReactionSummary[]>()
    for (const r of data.reactions) {
      const list =
        map.get(r.itemId) ??
        REACTIONS.map(entry => ({ ...entry, count: 0, mine: false }))
      const target = list.find(entry => entry.key === r.reaction)
      if (target) {
        target.count += 1
        if (r.clientId === clientId) target.mine = true
      }
      map.set(r.itemId, list)
    }
    return map
  }, [data.reactions, clientId])

  const reactionsFor = React.useCallback(
    (itemId: string): ReactionSummary[] =>
      reactionsByItem.get(itemId) ??
      REACTIONS.map(entry => ({ ...entry, count: 0, mine: false })),
    [reactionsByItem]
  )

  const slotsByDay = React.useMemo(() => {
    const sorted = [...data.slots].sort(bySort)
    return {
      1: sorted.filter(slot => slot.day === 1),
      2: sorted.filter(slot => slot.day === 2)
    } as Record<DayId, Slot[]>
  }, [data.slots])

  const itemsBySlot = React.useMemo(() => {
    const map = new Map<string | null, Item[]>()
    const known = new Set(data.slots.map(slot => slot.id))
    for (const item of [...data.items].sort(bySort)) {
      // 時段被刪掉但項目還指著它時，當作在口袋裡
      const key = item.slotId && known.has(item.slotId) ? item.slotId : null
      map.set(key, [...(map.get(key) ?? []), item])
    }
    return map
  }, [data.items, data.slots])

  /** 卡片標題、時段名稱、留言：有譯文就顯示譯文，原文放下面一行（見 translate.ts） */
  const tr = useShown(data.translations, lang)

  // 雲端模式下，沒有翻譯或原文改過的，請伺服器翻（本機模式不翻）
  const wanted = React.useMemo<TranslateWant[]>(
    () => [
      ...data.slots.map(slot => ({ kind: 'slot' as const, id: slot.id, text: slot.name })),
      ...data.items.map(item => ({ kind: 'item' as const, id: item.id, text: item.title })),
      ...data.comments.map(comment => ({
        kind: 'comment' as const,
        id: comment.id,
        text: comment.body
      }))
    ],
    [data.comments, data.items, data.slots]
  )
  useAutoTranslate(ready && mode === 'cloud', wanted, data.translations)

  return {
    ready,
    mode,
    tr,
    error,
    dismissError: () => setError(null),
    slotsByDay,
    itemsBySlot,
    addItem,
    updateItem,
    moveToPocket,
    undoMoveToPocket,
    removeItem,
    addSlot,
    renameSlot,
    moveSlot,
    removeSlot,
    clientId,
    toggleReaction,
    reactionsFor,
    commentsFor: (itemId: string) => commentsByItem.get(itemId) ?? [],
    addComment,
    removeComment,
    restoreComment,
    trash: data.trash,
    restoreTrash,
    restoringIds,
    notice,
    dismissNotice
  }
}

export type Planner = ReturnType<typeof usePlanner>
