import * as React from 'react'
import type { Lang } from './i18n'
import type { Translation, TranslationKind } from './types'

/**
 * 自動翻譯的瀏覽器端：顯示規則（shown）、資料庫列的轉換、請伺服器翻譯（useAutoTranslate）。
 * 伺服器端在 app/api/newyear/translate/route.ts 與 translate-core.ts。
 */

/* ---------- 顯示 ---------- */

export interface Shown {
  /** 畫面上的主文字：有可用的譯文就是譯文，否則是原文 */
  main: string
  /** 有譯文時，下面一行小字附的原文 */
  original?: string
  /** 原文的語言，給 lang 屬性用 */
  originalLang?: string
}

const HTML_LANG = { zh: 'zh-Hant', fr: 'fr' } as const

/** 從找到的那一筆決定要顯示什麼（找不到就傳 undefined） */
export function pickShown(
  text: string,
  found: Translation | undefined,
  locale: Lang
): Shown {
  if (!found || found.source !== text) return { main: text }
  if (found.sourceLang === 'other' || found.sourceLang === locale) return { main: text }
  const translated = locale === 'zh' ? found.zh : found.fr
  if (!translated || !translated.trim() || translated === text) return { main: text }
  return {
    main: translated,
    original: text,
    originalLang: HTML_LANG[found.sourceLang]
  }
}

/**
 * 找到那一筆、原文沒變、這個語言有譯文而且和原文不一樣 → 譯文當主文字、原文放下面；
 * 其他情況都只顯示原文
 */
export function shown(
  text: string,
  kind: TranslationKind,
  id: string,
  translations: Translation[],
  locale: Lang
): Shown {
  const found = translations.find(entry => entry.kind === kind && entry.refId === id)
  return pickShown(text, found, locale)
}

const keyOf = (kind: TranslationKind, id: string) => `${kind}:${id.toLowerCase()}`

/** 很多筆要查時先建索引，回傳和 shown 一樣的結果 */
export function useShown(translations: Translation[], locale: Lang) {
  const index = React.useMemo(
    () => new Map(translations.map(entry => [keyOf(entry.kind, entry.refId), entry])),
    [translations]
  )
  return React.useCallback(
    (kind: TranslationKind, id: string, text: string) =>
      pickShown(text, index.get(keyOf(kind, id)), locale),
    [index, locale]
  )
}

/* ---------- 資料庫的列 ---------- */

export interface TranslationRow {
  kind: string
  ref_id: string
  source: string
  source_lang: string
  zh: string | null
  fr: string | null
}

export const TRANSLATION_COLUMNS = 'kind, ref_id, source, source_lang, zh, fr'

const KINDS: string[] = [
  'item', 'slot', 'comment', 'expense', 'arrival', 'arrival-2',
  'card-k1', 'card-k2', 'card-k3', 'card-a1', 'card-a2', 'card-a3'
]

export function toTranslation(row: TranslationRow): Translation | null {
  if (!row || !KINDS.includes(row.kind)) return null
  if (!['zh', 'fr', 'other'].includes(row.source_lang)) return null
  if (typeof row.ref_id !== 'string' || typeof row.source !== 'string') return null
  return {
    kind: row.kind as TranslationKind,
    refId: row.ref_id.toLowerCase(),
    source: row.source,
    sourceLang: row.source_lang as Translation['sourceLang'],
    zh: typeof row.zh === 'string' ? row.zh : null,
    fr: typeof row.fr === 'string' ? row.fr : null
  }
}

/** 本機模式只讀資料裡既有的 translations；形狀不對的丟掉，舊資料沒有這一欄就是空的 */
export function readLocalTranslations(value: unknown): Translation[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (entry): entry is Translation =>
      typeof entry === 'object' &&
      entry !== null &&
      KINDS.includes(entry.kind) &&
      typeof entry.refId === 'string' &&
      typeof entry.source === 'string' &&
      ['zh', 'fr', 'other'].includes(entry.sourceLang)
  )
}

/** 即時同步收到一筆翻譯的新增／更新 */
export function upsertTranslation(list: Translation[], next: Translation): Translation[] {
  const at = list.findIndex(t => t.kind === next.kind && t.refId === next.refId)
  if (at < 0) return [...list, next]
  const copy = list.slice()
  copy[at] = next
  return copy
}

export function removeTranslation(
  list: Translation[],
  kind: TranslationKind,
  refId: string
): Translation[] {
  return list.filter(t => !(t.kind === kind && t.refId === refId.toLowerCase()))
}

/* ---------- 請伺服器翻譯 ---------- */

export interface TranslateWant {
  kind: TranslationKind
  id: string
  text: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BATCH = 12
const DEBOUNCE_MS = 1500

// 這個分頁送過的（kind、id、文字）只送一次；伺服器說沒開（503）之後整個分頁不再送
const sent = new Set<string>()
let disabled = false

/**
 * 雲端模式下，找出沒有翻譯或原文改過的內容，等 1.5 秒（再加 0–1 秒的隨機，
 * 免得大家同時送）後分批請伺服器翻。失敗不重試、不顯示錯誤、不擋任何操作。
 */
export function useAutoTranslate(
  enabled: boolean,
  wanted: TranslateWant[],
  translations: Translation[]
) {
  const pending = React.useMemo(() => {
    if (!enabled || disabled) return []
    const have = new Map(translations.map(t => [keyOf(t.kind, t.refId), t.source]))
    return wanted.filter(
      want =>
        UUID.test(want.id) &&
        want.text.trim() !== '' &&
        have.get(keyOf(want.kind, want.id)) !== want.text &&
        !sent.has(`${keyOf(want.kind, want.id)}:${want.text}`)
    )
  }, [enabled, wanted, translations])

  const signature = pending
    .map(want => `${keyOf(want.kind, want.id)}:${want.text}`)
    .join('\n')
  const latest = React.useRef(pending)
  latest.current = pending

  React.useEffect(() => {
    if (!signature) return
    const timer = window.setTimeout(() => {
      const list = latest.current.filter(
        want => !sent.has(`${keyOf(want.kind, want.id)}:${want.text}`)
      )
      if (disabled || list.length === 0) return
      for (const want of list) sent.add(`${keyOf(want.kind, want.id)}:${want.text}`)
      void sendBatches(list)
    }, DEBOUNCE_MS + Math.random() * 1000)
    return () => window.clearTimeout(timer)
  }, [signature])
}

async function sendBatches(list: TranslateWant[]) {
  for (let start = 0; start < list.length; start += BATCH) {
    if (disabled) return
    const refs = list
      .slice(start, start + BATCH)
      .map(want => ({ kind: want.kind, id: want.id }))
    try {
      const response = await fetch('/api/newyear/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refs })
      })
      if (response.status === 503) disabled = true
    } catch {
      // 翻譯失敗不影響任何操作，畫面照樣顯示原文
    }
  }
}
