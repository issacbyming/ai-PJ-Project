'use client'

import * as React from 'react'
import { useLang } from '@/components/newyear/lang'
import { getSavedName, newId } from './identity'
import { getLedgerBackend } from './ledger-backend'
import { settle } from './ledger-math'
import {
  removeTranslation,
  upsertTranslation,
  useAutoTranslate,
  useShown,
  type TranslateWant
} from './translate'
import type {
  Expense,
  ExpenseTrashEntry,
  LedgerBackend,
  LedgerData,
  LedgerEvent,
  Person
} from './ledger-types'

export interface ExpenseDraft {
  title: string
  amount: number
  payerId: string
  splitIds: string[]
}

/** 畫面上方的一行提示：刪除之後帶「復原」按鈕，復原之後說結果 */
export interface LedgerNotice {
  key: number
  text: string
  /** 有這個就顯示「復原」按鈕 */
  undo?: ExpenseTrashEntry
}

/** 刪除之後「復原」按鈕留多久（毫秒）；過了還是可以到「最近刪除」找回來 */
const UNDO_MS = 10000
const NOTICE_MS = 9000

const upsert = <T extends { id: string }>(list: T[], next: T) =>
  list.some(entry => entry.id === next.id)
    ? list.map(entry => (entry.id === next.id ? next : entry))
    : [...list, next]

function applyEvent(data: LedgerData, event: LedgerEvent): LedgerData {
  switch (event.type) {
    case 'person-upsert':
      return { ...data, people: upsert(data.people, event.person) }
    case 'person-delete':
      return { ...data, people: data.people.filter(p => p.id !== event.id) }
    case 'expense-upsert':
      return { ...data, expenses: upsert(data.expenses, event.expense) }
    case 'expense-delete':
      return { ...data, expenses: data.expenses.filter(e => e.id !== event.id) }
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

const bySort = (a: Person, b: Person) =>
  a.sort - b.sort || a.createdAt.localeCompare(b.createdAt)

export function useLedger() {
  // 提示與錯誤訊息用當下的語言；放在 ref 裡，換語言時不用重做這些函式
  const { t, lang } = useLang()
  const words = React.useRef(t)
  words.current = t
  const backendRef = React.useRef<LedgerBackend | null>(null)
  const [data, setData] = React.useState<LedgerData>({
    people: [],
    expenses: [],
    trash: [],
    translations: []
  })
  const [ready, setReady] = React.useState(false)
  const [mode, setMode] = React.useState<'cloud' | 'local'>('cloud')
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<LedgerNotice | null>(null)
  const noticeTimer = React.useRef<number>()
  // 同一筆「最近刪除」正在復原時，不要再按一次
  const [restoringIds, setRestoringIds] = React.useState<string[]>([])

  const showNotice = React.useCallback(
    (text: string, undo?: ExpenseTrashEntry) => {
      window.clearTimeout(noticeTimer.current)
      setNotice({ key: Date.now(), text, undo })
      noticeTimer.current = window.setTimeout(
        () => setNotice(null),
        undo ? UNDO_MS : NOTICE_MS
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
    const backend = getLedgerBackend()
    backendRef.current = backend
    setMode(backend.mode)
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
    (
      event: LedgerEvent,
      save: (backend: LedgerBackend) => Promise<void>,
      failText?: string
    ) => {
      const backend = backendRef.current
      if (!backend) return
      setError(null)
      setData(current => applyEvent(current, event))
      save(backend).catch(() => {
        setError(failText ?? words.current.errSave)
        reload()
      })
    },
    [reload]
  )

  const people = React.useMemo(() => [...data.people].sort(bySort), [data.people])

  /** 新的在上面 */
  const expenses = React.useMemo(
    () =>
      [...data.expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data.expenses]
  )

  /** 被任何支出用到（付的或要分的）的人，不能刪 */
  const usedPersonIds = React.useMemo(() => {
    const used = new Set<string>()
    for (const expense of data.expenses) {
      used.add(expense.payerId)
      for (const id of expense.splitIds) used.add(id)
    }
    return used
  }, [data.expenses])

  const settlement = React.useMemo(
    () => settle(people, data.expenses),
    [people, data.expenses]
  )

  const addPerson = React.useCallback(
    (name: string) => {
      const last = data.people.reduce((max, p) => Math.max(max, p.sort), 0)
      const person: Person = {
        id: newId(),
        name,
        sort: last + 1,
        createdAt: new Date().toISOString()
      }
      commit({ type: 'person-upsert', person }, b => b.savePerson(person))
    },
    [commit, data.people]
  )

  const renamePerson = React.useCallback(
    (person: Person, name: string) => {
      const next = { ...person, name }
      commit({ type: 'person-upsert', person: next }, b => b.savePerson(next))
    },
    [commit]
  )

  const removePerson = React.useCallback(
    (id: string) => {
      if (usedPersonIds.has(id)) return
      commit(
        { type: 'person-delete', id },
        b => b.removePerson(id),
        words.current.errDeletePerson
      )
    },
    [commit, usedPersonIds]
  )

  const addExpense = React.useCallback(
    (draft: ExpenseDraft) => {
      const expense: Expense = {
        id: newId(),
        ...draft,
        who: getSavedName().slice(0, 20),
        createdAt: new Date().toISOString()
      }
      commit({ type: 'expense-upsert', expense }, b => b.saveExpense(expense))
    },
    [commit]
  )

  /** 編輯：記的人與時間保留原本的 */
  const updateExpense = React.useCallback(
    (expense: Expense, draft: ExpenseDraft) => {
      const next: Expense = { ...expense, ...draft }
      commit({ type: 'expense-upsert', expense: next }, b =>
        b.saveExpense(next)
      )
    },
    [commit]
  )

  /**
   * 刪除前先把原本的樣子存進「最近刪除」，存成功才真的刪；
   * 存不進去就整個不刪，免得刪了找不回來
   */
  const removeExpense = React.useCallback(
    (id: string) => {
      const backend = backendRef.current
      const expense = data.expenses.find(entry => entry.id === id)
      if (!backend || !expense) return
      const involved = new Set([expense.payerId, ...expense.splitIds])
      const entry: ExpenseTrashEntry = {
        id: newId(),
        kind: 'expense',
        label: expense.title,
        who: getSavedName().slice(0, 20),
        createdAt: new Date().toISOString(),
        payload: {
          expense,
          people: data.people.filter(person => involved.has(person.id))
        }
      }
      setError(null)
      setData(current =>
        applyEvent(applyEvent(current, { type: 'trash-upsert', entry }), {
          type: 'expense-delete',
          id
        })
      )
      showNotice(words.current.noticeDeleted(expense.title), entry)
      backend
        .addTrash(entry)
        .then(() => backend.removeExpense(id))
        .catch(() => {
          dismissNotice()
          setError(words.current.errDeleteExpense)
          reload()
        })
    },
    [data.expenses, data.people, dismissNotice, reload, showNotice]
  )

  /**
   * 從「最近刪除」放回去。防呆：
   * - 牽涉到的人如果已經被刪掉，先照原本的 id 補回去，再放回支出
   * - 已經被別人復原過的，再按一次也不會變成兩份（同一個 id）
   */
  const restoreTrash = React.useCallback(
    async (entry: ExpenseTrashEntry) => {
      const backend = backendRef.current
      if (!backend || restoringIds.includes(entry.id)) return
      setRestoringIds(ids => [...ids, entry.id])
      setError(null)
      const { expense, people: involved } = entry.payload
      const known = new Set(data.people.map(person => person.id))
      const missing = involved.filter(person => !known.has(person.id))
      try {
        setData(current => {
          let next = current
          for (const person of missing)
            next = applyEvent(next, { type: 'person-upsert', person })
          next = applyEvent(next, { type: 'expense-upsert', expense })
          return applyEvent(next, { type: 'trash-delete', id: entry.id })
        })
        await backend.restorePeople(missing)
        await backend.saveExpense(expense)
        await backend.removeTrash(entry.id)
        showNotice(
          words.current.noticeExpenseBack(
            expense.title,
            missing.map(person => person.name)
          )
        )
      } catch {
        setError(words.current.errRestore)
        reload()
      } finally {
        setRestoringIds(ids => ids.filter(id => id !== entry.id))
      }
    },
    [data.people, reload, restoringIds, showNotice]
  )

  /** 支出名稱：有譯文就顯示譯文，原文放下面一行（見 translate.ts） */
  const tr = useShown(data.translations, lang)

  // 雲端模式下，沒有翻譯或名稱改過的支出，請伺服器翻（本機模式不翻）
  const wanted = React.useMemo<TranslateWant[]>(
    () =>
      data.expenses.map(expense => ({
        kind: 'expense' as const,
        id: expense.id,
        text: expense.title
      })),
    [data.expenses]
  )
  useAutoTranslate(ready && mode === 'cloud', wanted, data.translations)

  return {
    ready,
    mode,
    tr,
    error,
    dismissError: () => setError(null),
    people,
    expenses,
    usedPersonIds,
    settlement,
    addPerson,
    renamePerson,
    removePerson,
    addExpense,
    updateExpense,
    removeExpense,
    trash: data.trash,
    restoreTrash,
    restoringIds,
    notice,
    dismissNotice
  }
}

export type Ledger = ReturnType<typeof useLedger>
