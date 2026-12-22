import { getCloudClient, type CloudClient } from './backend'
import {
  TRANSLATION_COLUMNS,
  toTranslation,
  type TranslateWant,
  type TranslationRow
} from './translate'
import type { Translation, TranslationKind } from './types'

/**
 * 「一個人一筆」的簡單資料共用的存取層（誰幾點到、角色卡）。
 * 雲端存在各自的資料表，刪掉的放進 ny_trash；沒接資料庫時存在這台裝置。
 */

export interface BaseRecord {
  id: string
  name: string
  createdAt: string
}

export interface RecordTrash<T> {
  id: string
  label: string
  who: string
  createdAt: string
  record: T
}

export interface RecordsData<T> {
  records: T[]
  /** 新的在前 */
  trash: RecordTrash<T>[]
  translations: Translation[]
}

export interface RecordsBackend<T> {
  mode: 'cloud' | 'local'
  load(): Promise<RecordsData<T>>
  /** 有任何變動就通知一聲，由畫面重新讀一次（資料很少） */
  subscribe(onChange: () => void): () => void
  save(records: T[]): Promise<void>
  remove(id: string): Promise<void>
  addTrash(entry: RecordTrash<T>): Promise<void>
  removeTrash(id: string): Promise<void>
}

interface Config<T> {
  table: string
  columns: string
  /** 在 ny_trash 裡的代號 */
  trashKind: string
  translationKinds: TranslationKind[]
  storageKey: string
  toRecord: (row: any) => T
  fromRecord: (record: T) => Record<string, unknown>
  /** 這一筆裡要自動翻譯的字 */
  texts: (record: T) => TranslateWant[]
}

export interface RecordsSource<T> {
  texts: Config<T>['texts']
  getBackend: () => RecordsBackend<T>
}

export function defineRecords<T extends BaseRecord>(config: Config<T>): RecordsSource<T> {
  let cached: RecordsBackend<T> | null = null
  return {
    texts: config.texts,
    getBackend: () => {
      if (!cached) {
        const client = getCloudClient()
        cached = client ? createCloud(client, config) : createLocal(config)
      }
      return cached
    }
  }
}

/* ---------- 雲端：Supabase ---------- */

interface TrashRow {
  id: string
  kind: string
  label: string
  who: string
  payload: any
  created_at: string
}

function createCloud<T extends BaseRecord>(
  client: CloudClient,
  config: Config<T>
): RecordsBackend<T> {
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message)
  }

  /** 形狀不對的不列出來，免得復原時出錯 */
  const toTrash = (row: TrashRow): RecordTrash<T> | null => {
    const saved = row.payload?.record
    if (!saved?.id || !saved.name) return null
    return {
      id: row.id,
      label: row.label,
      who: row.who ?? '',
      createdAt: row.created_at,
      record: config.toRecord(saved)
    }
  }

  return {
    mode: 'cloud',

    async load() {
      const [records, trash, translations] = await Promise.all([
        client.from(config.table).select(config.columns),
        client
          .from('ny_trash')
          .select('id, kind, label, who, payload, created_at')
          .eq('kind', config.trashKind)
          .order('created_at', { ascending: false })
          .limit(50),
        client
          .from('ny_translations')
          .select(TRANSLATION_COLUMNS)
          .in('kind', config.translationKinds)
      ])
      check(records.error)
      return {
        records: (records.data as unknown[]).map(config.toRecord),
        // 這兩樣讀不到時不影響主要的資料
        trash: trash.error
          ? []
          : (trash.data as TrashRow[])
              .map(toTrash)
              .filter((entry): entry is RecordTrash<T> => entry !== null),
        translations: translations.error
          ? []
          : (translations.data as TranslationRow[])
              .map(toTranslation)
              .filter((entry): entry is Translation => entry !== null)
      }
    },

    subscribe(onChange) {
      let wasSubscribed = false
      const channel = client.channel(`newyear-${config.table}`)
      for (const table of [config.table, 'ny_trash', 'ny_translations']) {
        channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table },
          onChange
        )
      }
      channel.subscribe(status => {
        // 斷線重連後補抓一次，避免漏掉離線期間別人的編輯
        if (status === 'SUBSCRIBED') {
          if (wasSubscribed) onChange()
          wasSubscribed = true
        }
      })
      return () => {
        client.removeChannel(channel)
      }
    },

    async save(records) {
      const { error } = await client
        .from(config.table)
        .upsert(records.map(config.fromRecord))
      check(error)
    },

    async remove(id) {
      const { error } = await client.from(config.table).delete().eq('id', id)
      check(error)
    },

    async addTrash(entry) {
      const { error } = await client.from('ny_trash').insert({
        id: entry.id,
        kind: config.trashKind,
        label: entry.label,
        who: entry.who,
        payload: { record: config.fromRecord(entry.record) },
        created_at: entry.createdAt
      })
      check(error)
    },

    async removeTrash(id) {
      const { error } = await client.from('ny_trash').delete().eq('id', id)
      check(error)
    }
  }
}

/* ---------- 本機：localStorage（只存在這台裝置） ---------- */

function createLocal<T extends BaseRecord>(config: Config<T>): RecordsBackend<T> {
  const read = (): RecordsData<T> => {
    try {
      const parsed = JSON.parse(
        window.localStorage.getItem(config.storageKey) ?? '{}'
      ) as Partial<RecordsData<T>>
      return {
        records: Array.isArray(parsed.records) ? parsed.records : [],
        trash: Array.isArray(parsed.trash) ? parsed.trash : [],
        translations: []
      }
    } catch {
      return { records: [], trash: [], translations: [] }
    }
  }
  const write = (data: RecordsData<T>) =>
    window.localStorage.setItem(config.storageKey, JSON.stringify(data))

  return {
    mode: 'local',
    async load() {
      return read()
    },
    subscribe(onChange) {
      const onStorage = (event: StorageEvent) => {
        if (event.key === config.storageKey) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },
    async save(records) {
      const data = read()
      const ids = new Set(records.map(r => r.id))
      write({
        ...data,
        records: [...data.records.filter(r => !ids.has(r.id)), ...records]
      })
    },
    async remove(id) {
      const data = read()
      write({ ...data, records: data.records.filter(r => r.id !== id) })
    },
    async addTrash(entry) {
      const data = read()
      write({ ...data, trash: [entry, ...data.trash].slice(0, 50) })
    },
    async removeTrash(id) {
      const data = read()
      write({ ...data, trash: data.trash.filter(entry => entry.id !== id) })
    }
  }
}
