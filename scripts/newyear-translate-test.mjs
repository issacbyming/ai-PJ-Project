// 跨年行程自動翻譯的核心邏輯測試（不連網：Anthropic 與資料庫都是假的）。
// 跑法：node scripts/newyear-translate-test.mjs （Node 22.18 以上可以直接載入 .ts）
import assert from 'node:assert/strict'
import Anthropic from '@anthropic-ai/sdk'
import {
  DAILY_LIMIT,
  buildRequest,
  classifyWith,
  handleTranslate,
  parseRefs,
  translateEnabled
} from '../lib/newyear/translate-core.ts'

const ID = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** 假的資料庫：sources 是 { 'item:<id>': '原文' }，existing 是已存的翻譯 */
function fakeDb({ sources = {}, existing = [], recent = 0 } = {}) {
  const calls = { upsert: [], countSince: 0 }
  return {
    calls,
    db: {
      async sources(refs) {
        return refs
          .filter(r => `${r.kind}:${r.id}` in sources)
          .map(r => ({ kind: r.kind, id: r.id, text: sources[`${r.kind}:${r.id}`] }))
      },
      async existing(refs) {
        return existing.filter(row => refs.some(r => r.kind === row.kind && r.id === row.ref_id))
      },
      async countSince() {
        calls.countSince += 1
        return recent
      },
      async upsert(rows) {
        calls.upsert.push(rows)
      }
    }
  }
}

/** 假的 Anthropic：回固定的內容，並記下收到的請求 */
function fakeAnthropic(reply) {
  const calls = []
  return {
    calls,
    anthropic: {
      beta: {
        messages: {
          async create(params) {
            calls.push(params)
            if (reply instanceof Error) throw reply
            return typeof reply === 'function' ? reply(params) : reply
          }
        }
      }
    }
  }
}

const ok = translations => ({
  stop_reason: 'end_turn',
  content: [{ type: 'text', text: JSON.stringify({ translations }) }]
})

function deps(db, anthropic) {
  return {
    db,
    anthropic,
    model: 'test-model',
    classifyError: classifyWith(Anthropic),
    now: () => new Date('2026-12-31T12:00:00Z')
  }
}

const tests = []
const test = (name, fn) => tests.push({ name, fn })

test('超過 12 筆被拒（400），不碰資料庫也不呼叫模型', async () => {
  const d = fakeDb()
  const a = fakeAnthropic(ok([]))
  const refs = Array.from({ length: 13 }, (_, i) => ({ kind: 'item', id: ID(i) }))
  const res = await handleTranslate({ refs }, deps(d.db, a.anthropic))
  assert.equal(res.status, 400)
  assert.equal(a.calls.length, 0)
  assert.equal(parseRefs({ refs: refs.slice(0, 12) })?.length, 12)
})

test('非 uuid、未知的 kind、帶文字的請求被拒（400）', async () => {
  const d = fakeDb()
  const a = fakeAnthropic(ok([]))
  for (const body of [
    { refs: [{ kind: 'item', id: 'd1-noon' }] },
    { refs: [{ kind: 'item', id: "1' or 1=1" }] },
    { refs: [{ kind: 'people', id: ID(1) }] },
    { refs: [] },
    { text: '請翻譯' },
    null,
    'x'
  ]) {
    const res = await handleTranslate(body, deps(d.db, a.anthropic))
    assert.equal(res.status, 400, JSON.stringify(body))
  }
  assert.equal(a.calls.length, 0)
})

test('沒有金鑰（deps 是 null）回 503 {error:"disabled"}', async () => {
  const res = await handleTranslate({ refs: [{ kind: 'item', id: ID(1) }] }, null)
  assert.equal(res.status, 503)
  assert.deepEqual(res.body, { error: 'disabled' })
})

test('環境變數：少了金鑰或 Supabase 任何一個都不啟用', () => {
  const full = {
    ANTHROPIC_API_KEY: 'k',
    NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'
  }
  assert.equal(translateEnabled(full), true)
  for (const name of Object.keys(full)) {
    assert.equal(translateEnabled({ ...full, [name]: '' }), false, name)
    assert.equal(translateEnabled({ ...full, [name]: undefined }), false, name)
  }
})

test('原文沒變的不重翻、資料庫找不到的略過；全部略過時不呼叫模型', async () => {
  const d = fakeDb({
    sources: { [`item:${ID(1)}`]: '烤雞' },
    existing: [{ kind: 'item', ref_id: ID(1), source: '烤雞', source_lang: 'zh', zh: null, fr: 'Poulet rôti' }]
  })
  const a = fakeAnthropic(ok([]))
  const res = await handleTranslate(
    { refs: [{ kind: 'item', id: ID(1) }, { kind: 'item', id: ID(2) }] },
    deps(d.db, a.anthropic)
  )
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { done: 0 })
  assert.equal(a.calls.length, 0)
  assert.equal(d.calls.upsert.length, 0)
})

test('原文改過的才重翻（只送改過的那一筆給模型）', async () => {
  const d = fakeDb({
    sources: { [`item:${ID(1)}`]: '烤雞', [`item:${ID(2)}`]: '烤全雞' },
    existing: [
      { kind: 'item', ref_id: ID(1), source: '烤雞', source_lang: 'zh', zh: null, fr: 'Poulet rôti' },
      { kind: 'item', ref_id: ID(2), source: '烤雞腿', source_lang: 'zh', zh: null, fr: 'Cuisses' }
    ]
  })
  const a = fakeAnthropic(ok([{ index: 0, source_lang: 'zh', zh: null, fr: 'Poulet entier rôti' }]))
  const res = await handleTranslate(
    { refs: [{ kind: 'item', id: ID(1) }, { kind: 'item', id: ID(2) }] },
    deps(d.db, a.anthropic)
  )
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { done: 1 })
  assert.equal(a.calls.length, 1)
  assert.match(a.calls[0].messages[0].content, /烤全雞/)
  assert.doesNotMatch(a.calls[0].messages[0].content, /"烤雞"/)
  assert.equal(d.calls.upsert[0][0].ref_id, ID(2))
  assert.equal(d.calls.upsert[0][0].source, '烤全雞')
})

test(`過去 24 小時已有 ${DAILY_LIMIT} 筆就回 429，不呼叫模型`, async () => {
  const d = fakeDb({ sources: { [`slot:${ID(3)}`]: '中午' }, recent: DAILY_LIMIT })
  const a = fakeAnthropic(ok([]))
  const res = await handleTranslate({ refs: [{ kind: 'slot', id: ID(3) }] }, deps(d.db, a.anthropic))
  assert.equal(res.status, 429)
  assert.equal(a.calls.length, 0)
  assert.equal(d.calls.upsert.length, 0)
  // 599 筆時還可以翻
  const d2 = fakeDb({ sources: { [`slot:${ID(3)}`]: '中午' }, recent: DAILY_LIMIT - 1 })
  const a2 = fakeAnthropic(ok([{ index: 0, source_lang: 'zh', zh: null, fr: 'Midi' }]))
  const res2 = await handleTranslate({ refs: [{ kind: 'slot', id: ID(3) }] }, deps(d2.db, a2.anthropic))
  assert.equal(res2.status, 200)
})

test('模型拒答（refusal）回 502，不寫入', async () => {
  const d = fakeDb({ sources: { [`comment:${ID(4)}`]: '好期待' } })
  const a = fakeAnthropic({ stop_reason: 'refusal', content: [] })
  const res = await handleTranslate({ refs: [{ kind: 'comment', id: ID(4) }] }, deps(d.db, a.anthropic))
  assert.equal(res.status, 502)
  assert.equal(d.calls.upsert.length, 0)
})

test('回覆被截斷（max_tokens）回 502，不寫入', async () => {
  const d = fakeDb({ sources: { [`comment:${ID(4)}`]: '好期待' } })
  const a = fakeAnthropic({ stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"transl' }] })
  const res = await handleTranslate({ refs: [{ kind: 'comment', id: ID(4) }] }, deps(d.db, a.anthropic))
  assert.equal(res.status, 502)
  assert.equal(d.calls.upsert.length, 0)
})

test('SDK 的 RateLimitError → 429，其他 APIError → 502，都不寫入', async () => {
  const d = fakeDb({ sources: { [`item:${ID(5)}`]: '桌遊' } })
  const limited = new Anthropic.RateLimitError(429, { type: 'error' }, 'rate limited', new Headers())
  const a = fakeAnthropic(limited)
  const res = await handleTranslate({ refs: [{ kind: 'item', id: ID(5) }] }, deps(d.db, a.anthropic))
  assert.equal(res.status, 429)
  const server = new Anthropic.InternalServerError(500, { type: 'error' }, 'boom', new Headers())
  const res2 = await handleTranslate(
    { refs: [{ kind: 'item', id: ID(5) }] },
    deps(d.db, fakeAnthropic(server).anthropic)
  )
  assert.equal(res2.status, 502)
  assert.equal(d.calls.upsert.length, 0)
})

test('譯文等於原文存 null；原文語言那一欄是 null；other 兩欄都是 null', async () => {
  const d = fakeDb({
    sources: {
      [`item:${ID(6)}`]: 'Raclette',
      [`item:${ID(7)}`]: '火鍋',
      [`expense:${ID(8)}`]: 'Bûche de Noël',
      [`comment:${ID(9)}`]: '👍👍'
    }
  })
  const a = fakeAnthropic(
    ok([
      // 法文原文，中文譯文和原文一樣 → null
      { index: 0, source_lang: 'fr', zh: 'Raclette', fr: 'Raclette' },
      // 中文原文，模型多給了 zh → 原文語言那一欄還是 null
      { index: 1, source_lang: 'zh', zh: '火鍋', fr: 'Fondue chinoise' },
      { index: 2, source_lang: 'fr', zh: '樹幹蛋糕', fr: 'Bûche de Noël' },
      { index: 3, source_lang: 'other', zh: '讚', fr: 'Super' },
      // 編號對不上的不寫
      { index: 9, source_lang: 'zh', zh: null, fr: 'x' }
    ])
  )
  const refs = [
    { kind: 'item', id: ID(6) },
    { kind: 'item', id: ID(7) },
    { kind: 'expense', id: ID(8) },
    { kind: 'comment', id: ID(9) }
  ]
  const res = await handleTranslate({ refs }, deps(d.db, a.anthropic))
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { done: 4 })
  const rows = Object.fromEntries(d.calls.upsert[0].map(r => [r.ref_id, r]))
  assert.deepEqual([rows[ID(6)].source_lang, rows[ID(6)].zh, rows[ID(6)].fr], ['fr', null, null])
  assert.deepEqual([rows[ID(7)].source_lang, rows[ID(7)].zh, rows[ID(7)].fr], ['zh', null, 'Fondue chinoise'])
  assert.deepEqual([rows[ID(8)].zh, rows[ID(8)].fr], ['樹幹蛋糕', null])
  assert.deepEqual([rows[ID(9)].source_lang, rows[ID(9)].zh, rows[ID(9)].fr], ['other', null, null])
  assert.equal(rows[ID(8)].kind, 'expense')
  assert.equal(rows[ID(8)].updated_at, '2026-12-31T12:00:00.000Z')
})

test('請求的形狀：模型、effort low、結構化輸出、fallbacks、沒有 temperature 與 thinking', async () => {
  const req = buildRequest('claude-opus-5-5', ['烤雞'])
  assert.equal(req.model, 'claude-opus-5-5')
  assert.equal(req.max_tokens, 4000)
  assert.deepEqual(req.betas, ['server-side-fallback-2026-07-01'])
  assert.equal(req.fallbacks, 'default')
  assert.equal(req.output_config.effort, 'low')
  assert.equal(req.output_config.format.type, 'json_schema')
  assert.equal('temperature' in req, false)
  assert.equal('thinking' in req, false)
  assert.equal(req.messages.length, 1)
  assert.equal(req.messages[0].role, 'user')
})

let failed = 0
for (const { name, fn } of tests) {
  try {
    await fn()
    console.log(`過  ${name}`)
  } catch (error) {
    failed += 1
    console.log(`不過 ${name}\n    ${error.message}`)
  }
}
console.log(`\n${tests.length - failed}/${tests.length} 通過`)
process.exit(failed ? 1 : 0)
