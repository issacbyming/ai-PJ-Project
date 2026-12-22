'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { TRIP } from '@/lib/newyear/config'
import { useLang } from './lang'
import { FOCUS } from './styles'

export const COLUMN = 'mx-auto w-full max-w-[560px] px-5'

/** 四個分頁：行程、誰幾點到、跨伴清單、帳務 */
const TABS = [
  { key: 'plan', label: 'tabPlan', href: '/newyear' },
  { key: 'arrivals', label: 'tabArrivals', href: '/newyear/arrivals' },
  { key: 'cards', label: 'tabCards', href: '/newyear/cards' },
  { key: 'money', label: 'tabMoney', href: '/newyear/ledger' }
] as const

export type TabKey = (typeof TABS)[number]['key']

interface TripHeaderProps {
  current: TabKey
  /** 標題下的一行說明 */
  subtitle: string
  /** 分頁下面的東西，例如「單機試用」提示、跳到哪一天 */
  children?: React.ReactNode
}

/** 深色的頁首：年份、複製連結、標題、行程／帳務分頁 */
export function TripHeader({ current, subtitle, children }: TripHeaderProps) {
  const { t } = useLang()
  return (
    <header className={cn(COLUMN, 'flex flex-col')}>
      <div className="flex h-11 items-center justify-between">
        <span
          className="text-[13px] font-medium tracking-[0.04em] text-[#FFC857]"
          style={{ fontFamily: 'var(--font-display), system-ui, sans-serif' }}
        >
          {TRIP.years}
        </span>
        {/* 語言切換在「複製連結」左邊；窄螢幕也排在同一行 */}
        <div className="flex shrink-0 items-center gap-2">
          <LangButton />
          <CopyLinkButton />
        </div>
      </div>
      <h1 className="mt-5 text-[40px] font-extrabold leading-[48px] tracking-[0.02em]">
        {t.tripTitle}
      </h1>
      <p className="mt-2 text-sm leading-[22px] text-[#B9BEE6]">{subtitle}</p>

      <nav aria-label={t.tabsLabel} className="mt-5 flex border-b border-[#2A3270]">
        {TABS.map(tab => {
          const active = tab.key === current
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                '-mb-px flex h-12 flex-auto items-center justify-center whitespace-nowrap border-b-[3px] px-0.5 text-[15px] min-[375px]:text-base',
                active
                  ? 'border-[#FFC857] font-extrabold text-white'
                  : 'border-transparent text-[#B9BEE6]',
                FOCUS
              )}
            >
              {t[tab.label]}
            </Link>
          )
        })}
      </nav>

      {children}
    </header>
  )
}

/** 顯示「要切過去的那個語言」：中文模式顯示 FR，法文模式顯示 中文 */
function LangButton() {
  const { lang, t, setLang } = useLang()
  return (
    <button
      type="button"
      lang={lang === 'zh' ? 'fr' : 'zh-Hant'}
      aria-label={t.switchAria}
      onClick={() => setLang(lang === 'zh' ? 'fr' : 'zh')}
      className={cn(
        'flex h-11 items-center whitespace-nowrap rounded-full border border-[#4A5290] px-3.5 text-[13px] text-[#F4F2FF]',
        FOCUS
      )}
    >
      {t.switchLabel}
    </button>
  )
}

function CopyLinkButton() {
  const { t } = useLang()
  const [copied, setCopied] = React.useState(false)

  const copy = async () => {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // 瀏覽器不給用剪貼簿時，改成讓使用者自己複製
      window.prompt(t.copyPrompt, url)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      // 窄螢幕只顯示短字時，讀螢幕軟體還是念完整的說法
      aria-label={t.copyLinkShort && !copied ? t.copyLink : undefined}
      className={cn(
        'flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#4A5290] px-3.5 text-[13px] text-[#F4F2FF]',
        FOCUS
      )}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6.5 9.5l3-3" />
        <path d="M9 4.5l1-1a2.5 2.5 0 0 1 3.5 3.5l-1 1" />
        <path d="M7 11.5l-1 1A2.5 2.5 0 0 1 2.5 9l1-1" />
      </svg>
      <span aria-live="polite">
        {copied ? (
          t.copied
        ) : t.copyLinkShort ? (
          <>
            <span className="min-[375px]:hidden">{t.copyLinkShort}</span>
            <span className="hidden min-[375px]:inline">{t.copyLink}</span>
          </>
        ) : (
          t.copyLink
        )}
      </span>
    </button>
  )
}
