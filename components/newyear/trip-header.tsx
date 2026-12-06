'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { TRIP } from '@/lib/newyear/config'
import { FOCUS } from './styles'

export const COLUMN = 'mx-auto w-full max-w-[560px] px-5'

/** 兩個分頁：行程與帳務 */
const TABS = [
  { key: 'plan', label: '行程', href: '/newyear' },
  { key: 'money', label: '帳務', href: '/newyear/ledger' }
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
  return (
    <header className={cn(COLUMN, 'flex flex-col')}>
      <div className="flex h-11 items-center justify-between">
        <span
          className="text-[13px] font-medium tracking-[0.04em] text-[#FFC857]"
          style={{ fontFamily: 'var(--font-display), system-ui, sans-serif' }}
        >
          {TRIP.years}
        </span>
        <CopyLinkButton />
      </div>
      <h1 className="mt-5 text-[40px] font-extrabold leading-[48px] tracking-[0.02em]">
        {TRIP.title}
      </h1>
      <p className="mt-2 text-sm leading-[22px] text-[#B9BEE6]">{subtitle}</p>

      <nav aria-label="分頁" className="mt-5 flex border-b border-[#2A3270]">
        {TABS.map(tab => {
          const active = tab.key === current
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                '-mb-px flex h-12 flex-1 items-center justify-center border-b-[3px] text-base',
                active
                  ? 'border-[#FFC857] font-extrabold text-white'
                  : 'border-transparent text-[#B9BEE6]',
                FOCUS
              )}
            >
              {tab.label}
            </Link>
          )
        })}
      </nav>

      {children}
    </header>
  )
}

function CopyLinkButton() {
  const [copied, setCopied] = React.useState(false)

  const copy = async () => {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // 瀏覽器不給用剪貼簿時，改成讓使用者自己複製
      window.prompt('複製這個連結傳給朋友', url)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        'flex h-11 items-center gap-1.5 rounded-full border border-[#4A5290] px-3.5 text-[13px] text-[#F4F2FF]',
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
      <span aria-live="polite">{copied ? '已複製' : '複製連結'}</span>
    </button>
  )
}
