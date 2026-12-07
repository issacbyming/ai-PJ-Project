import type { DayId, Kind, ReactionKey, Slot } from './types'

/** 活動的固定資料；畫面上的字（標題、日期、天、類型的名稱）在 i18n.ts */
export const TRIP = {
  years: '2026 → 2027',
  newYear: '2027'
}

/** 每一天的錨點（跳到哪一天用） */
export const DAYS: Record<DayId, { anchor: string }> = {
  1: { anchor: 'day1' },
  2: { anchor: 'day2' }
}

export const KIND_ORDER: Kind[] = ['food', 'play', 'show']

export const LIMITS = { title: 60, who: 20, slotName: 20, comment: 200 }

/** 卡片上的表情，依這個順序排；說明（讀螢幕軟體與滑鼠停留時看到的）在 i18n.ts */
export const REACTIONS: { key: ReactionKey; emoji: string }[] = [
  { key: 'like', emoji: '👍' },
  { key: 'love', emoji: '❤️' },
  { key: 'yum', emoji: '🤤' },
  { key: 'haha', emoji: '😂' },
  { key: 'hmm', emoji: '🤔' }
]

/** 還沒接雲端資料庫時用的預設時段（雲端版由 migration 建立同一組） */
export const DEFAULT_SLOTS: Slot[] = [
  { id: 'd1-afternoon', day: 1, name: '下午', sort: 1 },
  { id: 'd1-dinner', day: 1, name: '晚餐', sort: 2 },
  { id: 'd1-countdown', day: 1, name: '倒數前', sort: 3 },
  { id: 'd2-noon', day: 2, name: '中午', sort: 1 },
  { id: 'd2-afternoon', day: 2, name: '下午', sort: 2 },
  { id: 'd2-dinner', day: 2, name: '晚餐', sort: 3 },
  { id: 'd2-night', day: 2, name: '晚上', sort: 4 },
  { id: 'd2-morning', day: 2, name: '1/2 早上', sort: 5 }
]
