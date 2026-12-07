'use client'

import * as React from 'react'
import { DICTS, LANGS, type Dict, type Lang } from '@/lib/newyear/i18n'

/** 記住選的語言；行程、帳務兩頁共用 */
const LANG_KEY = 'newyear-lang'

interface LangState {
  lang: Lang
  t: Dict
  setLang: (lang: Lang) => void
}

const LangContext = React.createContext<LangState>({
  lang: 'zh',
  t: DICTS.zh,
  setLang: () => {}
})

const isLang = (value: unknown): value is Lang =>
  typeof value === 'string' && (LANGS as string[]).includes(value)

/**
 * 決定語言：網址 ?lang=fr／?lang=zh（並記住）＞ 上次記住的 ＞ 瀏覽器是法文就用法文 ＞ 中文。
 * 網址上的 lang 讀完就拿掉，免得「複製連結」把自己的語言傳給別人。
 */
function detect(): Lang {
  try {
    const url = new URL(window.location.href)
    const fromUrl = url.searchParams.get('lang')
    if (isLang(fromUrl)) {
      save(fromUrl)
      url.searchParams.delete('lang')
      window.history.replaceState(window.history.state, '', url.toString())
      return fromUrl
    }
  } catch {
    // 網址讀不到就看下一個
  }
  try {
    const saved = window.localStorage.getItem(LANG_KEY)
    if (isLang(saved)) return saved
  } catch {
    // 瀏覽器不讓網站存資料
  }
  const browser = (navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase()
  return browser.startsWith('fr') ? 'fr' : 'zh'
}

function save(lang: Lang) {
  try {
    window.localStorage.setItem(LANG_KEY, lang)
  } catch {
    // 存不了就這次有效
  }
}

// 伺服器上沒有 useLayoutEffect；瀏覽器上用它，在第一次畫出來之前就換好語言
const useIsoLayoutEffect =
  typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect

/**
 * 伺服器一律先畫中文（不知道使用者的語言），瀏覽器接手後馬上換成該用的語言，
 * 所以不會有 hydration 不一致的警告。
 */
export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<Lang>('zh')

  useIsoLayoutEffect(() => {
    const detected = detect()
    if (detected !== 'zh') setLangState(detected)
  }, [])

  React.useEffect(() => {
    document.documentElement.lang = DICTS[lang].htmlLang
  }, [lang])

  const value = React.useMemo<LangState>(
    () => ({
      lang,
      t: DICTS[lang],
      setLang: next => {
        save(next)
        setLangState(next)
      }
    }),
    [lang]
  )

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export function useLang(): LangState {
  return React.useContext(LangContext)
}

/** 分頁標題跟著語言換 */
export function useDocumentTitle(title: string) {
  React.useEffect(() => {
    document.title = title
  }, [title])
}
