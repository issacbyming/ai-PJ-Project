'use client'

import * as React from 'react'
import { useLang } from '@/components/newyear/lang'
import { getSavedName, newId, saveName } from './identity'
import type {
  BaseRecord,
  RecordTrash,
  RecordsBackend,
  RecordsData,
  RecordsSource
} from './records'
import { useAutoTranslate, useShown } from './translate'

interface Notice<T> {
  key: number
  text: string
  /** 有這個就顯示「復原」按鈕 */
  undo?: RecordTrash<T>
}

const UNDO_MS = 10000
const NOTICE_MS = 5000

/** 「一個人一筆」的資料：讀、存、刪、復原、即時同步。words 是存好、復原後的提示 */
export function useRecords<T extends BaseRecord>(
  source: RecordsSource<T>,
  say: { saved: (names: string[]) => string; back: (name: string) => string }
) {
  const { t, lang } = useLang()
  const words = React.useRef(t)
  words.current = t
  const backendRef = React.useRef<RecordsBackend<T> | null>(null)
  const [data, setData] = React.useState<RecordsData<T>>({
    records: [],
    trash: [],
    translations: []
  })
  const [ready, setReady] = React.useState(false)
  const [mode, setMode] = React.useState<'cloud' | 'local'>('cloud')
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<Notice<T> | null>(null)
  const [restoringIds, setRestoringIds] = React.useState<string[]>([])
  const noticeTimer = React.useRef<number>()
  // 還在存的有幾筆；存的途中讀到的是舊資料，等存完再讀
  const saving = React.useRef(0)
  const loadNo = React.useRef(0)

  const dismissNotice = React.useCallback(() => {
    window.clearTimeout(noticeTimer.current)
    setNotice(null)
  }, [])

  const showNotice = React.useCallback((text: string, undo?: RecordTrash<T>) => {
    window.clearTimeout(noticeTimer.current)
    setNotice({ key: Date.now(), text, undo })
    noticeTimer.current = window.setTimeout(
      () => setNotice(null),
      undo ? UNDO_MS : NOTICE_MS
    )
  }, [])

  const reload = React.useCallback(async () => {
    const backend = backendRef.current
    if (!backend || saving.current > 0) return
    const mine = ++loadNo.current
    try {
      const next = await backend.load()
      if (mine !== loadNo.current || saving.current > 0) return
      setData(next)
      setReady(true)
    } catch {
      setError(words.current.errLoad)
    }
  }, [])

  React.useEffect(() => {
    const backend = source.getBackend()
    backendRef.current = backend
    setMode(backend.mode)
    reload()
    const unsubscribe = backend.subscribe(reload)
    const onVisible = () => {
      if (document.visibilityState === 'visible') reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisible)
      window.clearTimeout(noticeTimer.current)
    }
  }, [reload, source])

  /** 先改畫面，再存，存完重讀一次；存失敗回到伺服器上的樣子。回傳有沒有存成功 */
  const commit = React.useCallback(
    async (
      change: (data: RecordsData<T>) => RecordsData<T>,
      save: (backend: RecordsBackend<T>) => Promise<void>,
      failText: string
    ) => {
      const backend = backendRef.current
      if (!backend) return false
      setError(null)
      setData(change)
      saving.current += 1
      let ok = true
      try {
        await save(backend)
      } catch {
        ok = false
        dismissNotice()
        setError(failText)
      }
      saving.current -= 1
      reload()
      return ok
    },
    [dismissNotice, reload]
  )

  const put = (list: T[], next: T[]) => {
    const ids = new Set(next.map(a => a.id))
    return [...list.filter(a => !ids.has(a.id)), ...next]
  }

  /** 新增或修改；存成功回傳 true */
  const save = async (records: T[]) => {
    // 這支手機還沒記過名字時記住它（留言、提議者會自動帶入，那邊最多 20 字）
    if (!getSavedName() && records.length === 1) saveName(records[0].name.slice(0, 20))
    const ok = await commit(
      d => ({ ...d, records: put(d.records, records) }),
      b => b.save(records),
      words.current.errSave
    )
    if (ok) showNotice(say.saved(records.map(record => record.name)))
    return ok
  }

  /** 先存進「最近刪除」，存成功才真的刪 */
  const remove = (record: T) => {
    const entry: RecordTrash<T> = {
      id: newId(),
      label: record.name,
      who: getSavedName().slice(0, 20),
      createdAt: new Date().toISOString(),
      record
    }
    showNotice(words.current.noticeDeleted(record.name), entry)
    commit(
      d => ({
        ...d,
        records: d.records.filter(a => a.id !== record.id),
        trash: [entry, ...d.trash]
      }),
      async b => {
        await b.addTrash(entry)
        await b.remove(record.id)
      },
      words.current.errDelete
    )
  }

  const restore = async (entry: RecordTrash<T>) => {
    if (restoringIds.includes(entry.id)) return
    setRestoringIds(ids => [...ids, entry.id])
    const ok = await commit(
      d => ({
        ...d,
        records: put(d.records, [entry.record]),
        trash: d.trash.filter(e => e.id !== entry.id)
      }),
      async b => {
        await b.save([entry.record])
        await b.removeTrash(entry.id)
      },
      words.current.errRestore
    )
    setRestoringIds(ids => ids.filter(id => id !== entry.id))
    if (ok) showNotice(say.back(entry.label))
  }

  const tr = useShown(data.translations, lang)
  const wanted = React.useMemo(
    () => data.records.flatMap(source.texts),
    [data.records, source]
  )
  useAutoTranslate(ready && mode === 'cloud', wanted, data.translations)

  return {
    ready,
    mode,
    tr,
    records: data.records,
    trash: data.trash,
    save,
    remove,
    restore,
    restoringIds,
    notice,
    dismissNotice,
    error,
    dismissError: () => setError(null)
  }
}

export type RecordsState<T extends BaseRecord> = ReturnType<typeof useRecords<T>>
