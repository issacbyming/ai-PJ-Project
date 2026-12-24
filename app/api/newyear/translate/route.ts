import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import {
  DEFAULT_MODEL,
  classifyWith,
  handleTranslate,
  translateEnabled,
  type TranslateDb,
  type TranslateDeps,
  type TranslateKind,
  type TranslateRef,
  type TranslationRow
} from '@/lib/newyear/translate-core'

/**
 * 跨年行程的自動翻譯：POST { refs: [{kind, id}] }（最多 12 筆）。
 * 原文從資料庫讀，不收瀏覽器送來的文字；翻好存進 ny_translations，其他人經由即時同步看到。
 * 沒有設定 ANTHROPIC_API_KEY 或 Supabase 時回 503，網站照常運作、只是不翻。
 * 判斷與驗證都在 lib/newyear/translate-core.ts，這裡只負責接線。
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
// 函式時間上限 60 秒寫在 vercel.json（這一版的 Next 還不認 export const maxDuration）

/** 每一種內容在哪一張表、哪一個欄位 */
const SOURCE: Record<TranslateKind, { table: string; column: string }> = {
  item: { table: 'ny_items', column: 'title' },
  slot: { table: 'ny_slots', column: 'name' },
  comment: { table: 'ny_comments', column: 'body' },
  expense: { table: 'ny_expenses', column: 'title' },
  arrival: { table: 'ny_arrivals', column: 'note' },
  'arrival-2': { table: 'ny_arrivals', column: 'note2' },
  'card-k1': { table: 'ny_cards', column: 'k1' },
  'card-k2': { table: 'ny_cards', column: 'k2' },
  'card-k3': { table: 'ny_cards', column: 'k3' },
  'card-a1': { table: 'ny_cards', column: 'a1' },
  'card-a2': { table: 'ny_cards', column: 'a2' },
  'card-a3': { table: 'ny_cards', column: 'a3' }
}

function makeDeps(): TranslateDeps | null {
  const apiKey = process.env.ANTHROPIC_API_KEY
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!translateEnabled(process.env) || !apiKey || !url || !key) return null

  const client = createClient<any, 'public', any>(url, key, {
    auth: { persistSession: false }
  })

  const byKind = (refs: TranslateRef[]) => {
    const map = new Map<TranslateKind, string[]>()
    for (const ref of refs) map.set(ref.kind, [...(map.get(ref.kind) ?? []), ref.id])
    return Array.from(map.entries())
  }

  const db: TranslateDb = {
    async sources(refs) {
      const lists = await Promise.all(
        byKind(refs).map(async ([kind, ids]) => {
          const { table, column } = SOURCE[kind]
          const { data, error } = await client
            .from(table)
            .select(`id, ${column}`)
            .in('id', ids)
          if (error) throw new Error(error.message)
          return (data as unknown as Record<string, unknown>[]).map(row => ({
            kind,
            id: String(row.id).toLowerCase(),
            text: String(row[column] ?? '')
          }))
        })
      )
      return lists.flat()
    },

    async existing(refs) {
      const lists = await Promise.all(
        byKind(refs).map(async ([kind, ids]) => {
          const { data, error } = await client
            .from('ny_translations')
            .select('kind, ref_id, source, source_lang, zh, fr')
            .eq('kind', kind)
            .in('ref_id', ids)
          if (error) throw new Error(error.message)
          return (data as TranslationRow[]).map(row => ({
            ...row,
            ref_id: String(row.ref_id).toLowerCase()
          }))
        })
      )
      return lists.flat()
    },

    async countSince(iso) {
      const { count, error } = await client
        .from('ny_translations')
        .select('kind', { count: 'exact', head: true })
        .gte('updated_at', iso)
      if (error) throw new Error(error.message)
      return count ?? 0
    },

    async upsert(rows) {
      const { error } = await client
        .from('ny_translations')
        .upsert(rows, { onConflict: 'kind,ref_id' })
      if (error) throw new Error(error.message)
    }
  }

  return {
    db,
    anthropic: new Anthropic({ apiKey }),
    model: process.env.NY_TRANSLATE_MODEL || DEFAULT_MODEL,
    classifyError: classifyWith(Anthropic)
  }
}

export async function POST(request: Request) {
  let body: unknown = null
  try {
    body = await request.json()
  } catch {
    body = null
  }
  const result = await handleTranslate(body, makeDeps())
  return NextResponse.json(result.body, { status: result.status })
}
