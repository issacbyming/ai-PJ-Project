import type { Expense, Person } from './ledger-types'

/** 一個人的帳：付了多少、該分多少、差額（正的要收，負的要付） */
export interface Balance {
  personId: string
  paid: number
  owed: number
  /** paid − owed，小數 */
  net: number
}

/** 一筆轉帳：from 要給 to 多少錢（整數元） */
export interface Transfer {
  from: string
  to: string
  amount: number
}

export interface Settlement {
  total: number
  /** 依人名清單的順序 */
  balances: Balance[]
  transfers: Transfer[]
}

/** 小於這個差額當作打平（避免小數誤差） */
const EPSILON = 1e-6

/**
 * 算帳：每筆的每人份額 = 金額 ÷ 要分的人數（小數）；
 * 每人 付了 − 該分 = 差額；再用「欠最多的配收最多的」算出轉帳清單，
 * 金額四捨五入到整數元，小於 1 元的不列。
 * 名單上已經沒有的人（理論上不會發生）也照樣算進去，帳才對得起來。
 */
export function settle(people: Person[], expenses: Expense[]): Settlement {
  const paid = new Map<string, number>()
  const owed = new Map<string, number>()
  const order: string[] = people.map(person => person.id)
  const add = (map: Map<string, number>, id: string, value: number) => {
    if (!order.includes(id)) order.push(id)
    map.set(id, (map.get(id) ?? 0) + value)
  }

  let total = 0
  for (const expense of expenses) {
    const split = Array.from(new Set(expense.splitIds))
    if (split.length === 0) continue
    total += expense.amount
    add(paid, expense.payerId, expense.amount)
    const share = expense.amount / split.length
    for (const id of split) add(owed, id, share)
  }

  const balances: Balance[] = order.map(personId => {
    const p = paid.get(personId) ?? 0
    const o = owed.get(personId) ?? 0
    return { personId, paid: p, owed: o, net: p - o }
  })

  const debtors = balances
    .filter(balance => balance.net < -EPSILON)
    .map(balance => ({ id: balance.personId, left: -balance.net }))
  const creditors = balances
    .filter(balance => balance.net > EPSILON)
    .map(balance => ({ id: balance.personId, left: balance.net }))

  const transfers: Transfer[] = []
  // 每一輪都拿「欠最多的」配「收最多的」，付掉兩人之中較小的那個數
  for (;;) {
    debtors.sort((a, b) => b.left - a.left)
    creditors.sort((a, b) => b.left - a.left)
    const debtor = debtors[0]
    const creditor = creditors[0]
    if (!debtor || !creditor || debtor.left < EPSILON || creditor.left < EPSILON) {
      break
    }
    const pay = Math.min(debtor.left, creditor.left)
    debtor.left -= pay
    creditor.left -= pay
    const amount = Math.round(pay)
    if (amount >= 1) {
      transfers.push({ from: debtor.id, to: creditor.id, amount })
    }
  }

  return { total, balances, transfers }
}

/** 每人約多少：表單上即時顯示用 */
export function perPerson(amount: number, count: number): number {
  if (count <= 0) return 0
  return Math.round(amount / count)
}

/** 金額顯示成 NT$1,250（四捨五入到整數，加千分位） */
export function formatNT(value: number): string {
  return `NT$${Math.round(value).toLocaleString('en-US')}`
}
