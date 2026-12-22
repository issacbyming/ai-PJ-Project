'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { LIMITS, REACTIONS } from '@/lib/newyear/config'
import { getSavedName, saveName } from '@/lib/newyear/identity'
import type { Comment, Item } from '@/lib/newyear/types'
import type { Planner, ReactionSummary } from '@/lib/newyear/use-planner'
import type { Dict } from '@/lib/newyear/i18n'
import { useLang } from './lang'
import { OriginalText } from './original-text'
import { FOCUS, KIND_TAG } from './styles'

const FIELD =
  'h-11 w-full rounded-[10px] border bg-white px-3 text-base text-[#12301F] placeholder:text-[#5D7566]'

/** 留言超過這個數量時，先只顯示最新的幾則 */
const SHOW_LATEST = 3

/** 刪掉留言後，「復原」按鈕留多久（毫秒） */
const UNDO_MS = 10000

interface ItemDetailProps {
  item: Item
  planner: Planner
  /** 「編輯」按鈕的字（口袋裡的卡片寫「編輯／排時段」） */
  editLabel?: string
  onEdit: () => void
  onClose: () => void
  onDelete: () => void
  /** 有給就顯示「丟進藏寶庫」（已經排在時段裡的卡片才有） */
  onToPocket?: () => void
}

/** 刪掉一項之前先問一次；上面的留言和表情會一起刪掉，也一起說 */
export function confirmRemoveItem(item: Item, planner: Planner, t: Dict): boolean {
  const comments = planner.commentsFor(item.id).length
  const reactions = planner
    .reactionsFor(item.id)
    .reduce((sum, reaction) => sum + reaction.count, 0)
  // 確認視窗的最後一句（recoverHint）說刪錯了去哪裡找回來
  return window.confirm(
    t.confirmDeleteItem(item.title, comments, reactions) + t.recoverHint
  )
}

/** 點開一張卡片：按表情、看留言、寫留言，或進去編輯、刪除 */
export function ItemDetail({
  item,
  planner,
  editLabel,
  onEdit,
  onClose,
  onDelete,
  onToPocket
}: ItemDetailProps) {
  const { t } = useLang()
  const reactions = planner.reactionsFor(item.id)
  const comments = planner.commentsFor(item.id)
  const [name, setName] = React.useState('')
  const [nameMissing, setNameMissing] = React.useState(false)
  const [body, setBody] = React.useState('')
  const [showAll, setShowAll] = React.useState(false)
  const [undo, setUndo] = React.useState<Comment | null>(null)
  const undoTimer = React.useRef<number>()
  const nameRef = React.useRef<HTMLInputElement>(null)
  const ref = React.useRef<HTMLDivElement>(null)
  const nameId = React.useId()
  const nameHintId = React.useId()
  const bodyId = React.useId()

  React.useEffect(() => {
    setName(getSavedName())
  }, [])

  // 打開時，面板頂端不在眼前（例如從另一張卡片切過來）就捲到頂端
  React.useEffect(() => {
    let second = 0
    // 等兩個畫格：上一個面板收起、版面排好之後再量位置
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => {
        const el = ref.current
        if (!el) return
        // 游標移進面板（不捲動），用鍵盤的人可以直接操作、按 Esc 收起
        el.focus({ preventScroll: true })
        const box = el.closest<HTMLElement>('[data-scroll-box]')
        const bounds = box
          ? box.getBoundingClientRect()
          : { top: 0, bottom: window.innerHeight }
        const top = el.getBoundingClientRect().top
        if (
          top < bounds.top ||
          top > bounds.top + (bounds.bottom - bounds.top) * 0.6
        ) {
          el.scrollIntoView({ block: 'start' })
        }
      })
    })
    return () => {
      window.cancelAnimationFrame(first)
      window.cancelAnimationFrame(second)
    }
  }, [])

  React.useEffect(() => () => window.clearTimeout(undoTimer.current), [])

  const close = () => {
    onClose()
    // 收起後把游標放回這張卡片，不要跳回頁首；放回時畫面不跟著捲
    window.setTimeout(() => {
      document
        .querySelector<HTMLElement>(`[data-item-card="${item.id}"]`)
        ?.focus({ preventScroll: true })
    }, 0)
  }

  const send = (event: React.FormEvent) => {
    event.preventDefault()
    if (!body.trim()) return
    const who = name.trim()
    if (!who) {
      setNameMissing(true)
      nameRef.current?.focus()
      return
    }
    saveName(who)
    planner.addComment(item.id, who, body.trim())
    setBody('')
  }

  const remove = (comment: Comment) => {
    planner.removeComment(comment.id)
    setUndo(comment)
    window.clearTimeout(undoTimer.current)
    undoTimer.current = window.setTimeout(() => setUndo(null), UNDO_MS)
  }

  const restore = () => {
    if (!undo) return
    planner.restoreComment(undo)
    window.clearTimeout(undoTimer.current)
    setUndo(null)
  }

  // 剛刪掉的那則留在原位，顯示「復原」
  const listed =
    undo && undo.itemId === item.id && !comments.some(c => c.id === undo.id)
      ? [...comments, undo].sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        )
      : comments
  const hiddenCount = showAll ? 0 : Math.max(0, listed.length - SHOW_LATEST)
  const visible = listed.slice(hiddenCount)

  return (
    <div
      ref={ref}
      tabIndex={-1}
      aria-label={t.detailAria(item.title)}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          // 口袋裡按 Esc 只收這個面板，不收整個口袋；留言打到一半不收，免得字不見
          event.stopPropagation()
          if (!body.trim()) close()
        }
      }}
      className="flex scroll-mb-24 scroll-mt-4 flex-col gap-3 rounded-[14px] border-2 border-[#1F7A4D] bg-white p-3.5 text-[#12301F] outline-none"
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            'mt-0.5 flex h-[26px] min-w-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-md px-1.5 text-xs font-bold',
            KIND_TAG[item.kind]
          )}
        >
          {t.kinds[item.kind].label}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="break-words text-base font-bold leading-6">
            {planner.tr('item', item.id, item.title).main}
          </p>
          <OriginalText
            shown={planner.tr('item', item.id, item.title)}
            className="text-[#4A6353]"
          />
          {item.who && (
            <Proposer who={item.who} className="text-sm text-[#4A6353]" />
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div role="group" aria-label={t.reactGroup} className="flex flex-wrap gap-1">
          {reactions.map(reaction => (
            <ReactionButton
              key={reaction.key}
              reaction={reaction}
              onToggle={() => planner.toggleReaction(item.id, reaction.key)}
            />
          ))}
        </div>
        <p
          aria-hidden="true"
          className="flex flex-wrap gap-x-3 text-[13px] leading-5 text-[#4A6353]"
        >
          {/* 每組「表情＋說明」不拆開，要換行就整組換 */}
          {REACTIONS.map(entry => (
            <span key={entry.key} className="whitespace-nowrap">
              {entry.emoji}
              {t.reactions[entry.key]}
            </span>
          ))}
        </p>
      </div>

      <div className="flex flex-col gap-2 border-t border-[#D5E0D3] pt-3">
        <h4 className="text-sm font-bold">
          {t.commentsHeading(comments.length)}
        </h4>

        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className={cn(
              'h-11 rounded-[10px] text-left text-sm font-bold text-[#17603C] underline underline-offset-4',
              FOCUS
            )}
          >
            {t.showAllComments(listed.length)}
          </button>
        )}

        {visible.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {visible.map(comment =>
              undo && comment.id === undo.id ? (
                <li
                  key={comment.id}
                  className="flex min-h-[44px] items-center gap-2 rounded-[10px] border border-dashed border-[#8FAE98] px-3 text-sm text-[#4A6353]"
                >
                  <span className="flex-1">{t.commentDeleted}</span>
                  <button
                    type="button"
                    onClick={restore}
                    className={cn(
                      '-mr-1 h-11 min-w-[44px] shrink-0 rounded-lg px-2 text-sm font-bold text-[#17603C]',
                      FOCUS
                    )}
                  >
                    {t.undo}
                  </button>
                </li>
              ) : (
                <li
                  key={comment.id}
                  className="rounded-[10px] bg-[#F2F6F1] px-3 py-2 text-[15px] leading-[22px]"
                >
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 truncate font-bold">
                      {comment.who}
                    </span>
                    <span className="shrink-0 text-xs text-[#5D7566]">
                      {t.time(comment.createdAt)}
                    </span>
                    {comment.clientId === planner.clientId && (
                      <button
                        type="button"
                        onClick={() => remove(comment)}
                        aria-label={t.deleteMyComment(comment.body)}
                        className={cn(
                          '-my-2.5 -mr-2 ml-auto h-11 min-w-[44px] shrink-0 rounded-lg px-2 text-sm text-[#A32018]',
                          FOCUS
                        )}
                      >
                        {t.remove}
                      </button>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap break-words">
                    {planner.tr('comment', comment.id, comment.body).main}
                  </p>
                  <OriginalText
                    shown={planner.tr('comment', comment.id, comment.body)}
                    className="mt-0.5 text-[#4A6353]"
                  />
                </li>
              )
            )}
          </ul>
        ) : (
          <p className="text-sm text-[#4A6353]">
            {t.noComments}
          </p>
        )}

        <form onSubmit={send} className="flex flex-col gap-2">
          <label htmlFor={nameId} className="sr-only">
            {t.yourName}
          </label>
          <input
            ref={nameRef}
            id={nameId}
            type="text"
            autoComplete="nickname"
            maxLength={LIMITS.who}
            placeholder={t.yourName}
            value={name}
            aria-invalid={nameMissing}
            aria-describedby={nameMissing ? nameHintId : undefined}
            onChange={event => {
              setName(event.target.value)
              if (event.target.value.trim()) setNameMissing(false)
            }}
            className={cn(
              FIELD,
              nameMissing ? 'border-2 border-[#A32018]' : 'border-[#8FAE98]',
              FOCUS
            )}
          />
          {nameMissing && (
            <p
              id={nameHintId}
              role="alert"
              className="-mt-1 text-sm text-[#A32018]"
            >
              {t.nameMissing}
            </p>
          )}
          <div className="flex gap-2">
            <label htmlFor={bodyId} className="sr-only">
              {t.commentLabel}
            </label>
            <input
              id={bodyId}
              type="text"
              autoComplete="off"
              maxLength={LIMITS.comment}
              placeholder={t.commentPlaceholder}
              value={body}
              onChange={event => setBody(event.target.value)}
              className={cn(FIELD, 'min-w-0 flex-1 border-[#8FAE98]', FOCUS)}
            />
            <button
              type="submit"
              disabled={body.trim().length === 0}
              className={cn(
                'h-11 shrink-0 rounded-[10px] bg-[#1F7A4D] px-4 text-[15px] font-bold text-white disabled:bg-[#C9D6CC] disabled:text-[#4A6353]',
                FOCUS
              )}
            >
              {t.send}
            </button>
          </div>
        </form>
      </div>

      {onToPocket && (
        <button
          type="button"
          onClick={onToPocket}
          className={cn(
            'min-h-[44px] rounded-[10px] bg-[#0C1030] px-4 py-2 text-[15px] font-bold text-white',
            FOCUS
          )}
        >
          {t.moveToPocket}
        </button>
      )}

      {/* 刪除靠左、收起與編輯靠右；太窄時右邊那組整組換到下一行，字不斷開 */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[#D5E0D3] pt-2">
        <button
          type="button"
          onClick={onDelete}
          className={cn(
            '-ml-1 h-11 whitespace-nowrap rounded-[10px] px-2 text-[15px] text-[#A32018]',
            FOCUS
          )}
        >
          {t.deleteItem}
        </button>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={close}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] px-3 text-[15px] text-[#4A6353]',
              FOCUS
            )}
          >
            {t.close}
          </button>
          <button
            type="button"
            onClick={onEdit}
            className={cn(
              'h-11 whitespace-nowrap rounded-[10px] border border-[#1F7A4D] px-4 text-[15px] font-bold text-[#17603C]',
              FOCUS
            )}
          >
            {editLabel ?? t.edit}
          </button>
        </div>
      </div>
    </div>
  )
}

function ReactionButton({
  reaction,
  onToggle
}: {
  reaction: ReactionSummary
  onToggle: () => void
}) {
  const { t } = useLang()
  const label = t.reactions[reaction.key]
  return (
    <button
      type="button"
      aria-pressed={reaction.mine}
      aria-label={t.reactionAria(label, reaction.count)}
      title={label}
      onClick={onToggle}
      className={cn(
        'flex h-11 min-w-[48px] items-center justify-center gap-1 rounded-full border px-2.5 text-[15px]',
        reaction.mine
          ? 'border-[#17603C] bg-[#E3F1E7] font-bold text-[#17603C] ring-1 ring-[#17603C]'
          : 'border-[#C9D6CC] bg-white text-[#12301F]',
        FOCUS
      )}
    >
      <span aria-hidden="true" className="text-lg leading-none">
        {reaction.emoji}
      </span>
      {reaction.count > 0 && <span aria-hidden="true">{reaction.count}</span>}
    </button>
  )
}

/** 「○○ 提議」（法文「Idée de ○○」）：名字太長時只截名字，「提議」兩個字永遠留著 */
export function Proposer({
  who,
  className
}: {
  who: string
  className?: string
}) {
  const { t } = useLang()
  return (
    <span className={cn('flex min-w-0 max-w-full', className)}>
      {t.proposerBefore && (
        <span className="shrink-0 whitespace-pre">{t.proposerBefore}</span>
      )}
      <span className="min-w-0 truncate">{who}</span>
      {t.proposerAfter && <span className="shrink-0">{t.proposerAfter}</span>}
    </span>
  )
}

/** 卡片標題下的一行小字：提議者、👍 人數、另一種最多的表情與留言數，例如「小明 提議 👍 3 ❤️ 1 💬 2」 */
export function CardMeta({
  who,
  reactions,
  commentCount,
  className
}: {
  who: string
  reactions: ReactionSummary[]
  commentCount: number
  className?: string
}) {
  const { t } = useLang()
  // 有人按 👍（支持）就固定排第一個，再加 1 種人數最多的表情；同樣人數時照 config 的順序
  const used = reactions.filter(reaction => reaction.count > 0)
  const like = used.find(reaction => reaction.key === 'like')
  const others = used
    .filter(reaction => reaction.key !== 'like')
    .sort((a, b) => b.count - a.count)
  const top = like ? [like, ...others.slice(0, 1)] : others.slice(0, 2)
  if (!who && top.length === 0 && commentCount === 0) return null
  const spoken = t.metaSpoken(
    top.map(reaction => ({
      label: t.reactions[reaction.key],
      count: reaction.count
    })),
    commentCount
  )
  return (
    <span className={cn('flex flex-wrap gap-x-3', className)}>
      {who && <Proposer who={who} />}
      {spoken && <span className="sr-only">{spoken}</span>}
      {top.map(reaction => (
        <span key={reaction.key} aria-hidden="true">
          {reaction.emoji} {reaction.count}
        </span>
      ))}
      {commentCount > 0 && <span aria-hidden="true">💬 {commentCount}</span>}
    </span>
  )
}
