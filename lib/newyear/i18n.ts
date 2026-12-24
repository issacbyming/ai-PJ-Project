/* 畫面上的字：中文（zh）與法文（fr）兩份。
   fr 的型別是 Dict（= zh 的形狀），少一個鍵或多一個鍵 type-check 都會失敗。
   帶變數的句子寫成函式。使用者打的內容（標題、名字、留言、時段名稱）不翻。 */

import type { DayId, Kind, ReactionKey } from './types'

export type Lang = 'zh' | 'fr'

export const LANGS: Lang[] = ['zh', 'fr']

/** 法文的不斷行空白：冒號前用一般的，問號、驚嘆號前用窄的 */
const NB = ' '
const NNB = ' '
/** 法文的引號 « … » */
const q = (text: string) => `«${NB}${text}${NB}»`

const pad = (n: number) => String(n).padStart(2, '0')

/** 金額：NT$ 加千分位（中文用逗號，法文用窄的不斷行空白） */
const money = (locale: string) => (value: number) =>
  `NT$${Math.round(value).toLocaleString(locale)}`

/** 時間：中文「月/日 時:分」，法文「日/月 時:分」 */
const time = (dayFirst: boolean) => (iso: string) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const day = dayFirst
    ? `${date.getDate()}/${date.getMonth() + 1}`
    : `${date.getMonth() + 1}/${date.getDate()}`
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 法文的單複數 */
const n = (count: number, one: string, many: string) =>
  `${count} ${count > 1 ? many : one}`

const zhTitle = '從新坡到三星'
const zhRange = '12/31（四）– 1/2（六）'

const zh = {
  htmlLang: 'zh-Hant',

  /* ---------- 共用 ---------- */
  tripTitle: zhTitle,
  tripRange: zhRange,
  docTitlePlan: `${zhTitle}｜跨年行程`,
  docTitleCards: `跨伴清單｜${zhTitle}`,
  docTitleArrivals: `誰幾點到｜${zhTitle}`,
  docTitleLedger: `帳務｜${zhTitle}`,
  days: {
    1: {
      nav: '第一天 12/31',
      short: '第一天',
      date: '12/31（四）跨到 1/1',
      heading: '第一天・新坡好宅'
    },
    2: {
      nav: '宜蘭三星 1/1',
      short: '宜蘭三星',
      date: '1/1（五）住到 1/2（六）',
      heading: '宜蘭三星・張宅'
    }
  } as Record<DayId, { nav: string; short: string; date: string; heading: string }>,
  kinds: {
    food: { label: '吃的', short: '吃' },
    play: { label: '玩的', short: '玩' },
    show: { label: '節目', short: '節' }
  } as Record<Kind, { label: string; short: string }>,
  reactions: {
    like: '支持',
    love: '喜歡',
    yum: '好想要',
    haha: '好好笑',
    hmm: '再想想'
  } as Record<ReactionKey, string>,
  money: money('en-US'),
  time: time(false),
  /** 清單裡幾樣東西接起來 */
  listJoin: '、',
  /** 一行說明裡的分隔 */
  sep: '・',
  save: '儲存',
  cancel: '取消',
  close: '收起',
  edit: '編輯',
  remove: '刪除',
  gotIt: '知道了',
  loading: '載入中…',
  localMode: '目前是單機試用：資料只存在這台裝置，別人還看不到你的編輯。',
  recoverHint: '\n\n刪錯了可以到頁面最下面的「最近刪除」按「復原」。',
  /** 自動翻譯：譯文下面那一行原文前面，讀螢幕軟體才念的字 */
  originalSr: '原文：',
  /** 編輯有譯文的項目時，輸入框下面的說明 */
  editOriginalHint: (translated: string) =>
    `這裡改的是原文。存檔後，翻譯「${translated}」會自動更新。`,

  /* ---------- 頁首 ---------- */
  tabsLabel: '分頁',
  tabPlan: '行程',
  tabMoney: '帳務',
  tabArrivals: '誰幾點到',
  tabCards: '跨伴清單',
  copyLink: '複製連結',
  /** 窄螢幕上「複製連結」的短字；空字串表示不用縮 */
  copyLinkShort: '複製',
  copied: '已複製',
  copyPrompt: '複製這個連結傳給朋友',
  /** 切換語言的按鈕：顯示要切過去的語言 */
  switchLabel: 'FR',
  switchAria: 'Passer en français',

  /* ---------- 上方提示列 ---------- */
  undo: '復原',
  undoing: '復原中…',
  dismissNotice: '關掉這個提示',

  /* ---------- 行程頁 ---------- */
  planSubtitle: `${zhRange} · 點任何一項就能按讚、留言或修改，不用登入`,
  dayJump: '跳到哪一天',
  addSlot: '新增時段',
  addSlotButton: '＋ 新增時段',
  newYearAria: (year: string) => `跨年倒數，${year} 新年快樂`,
  newYear: (year: string) => `新年快樂・${year}`,

  /* 時段 */
  slotEditAria: (name: string) => `編輯時段「${name}」`,
  moveEarlier: '往前移',
  moveLater: '往後移',
  deleteSlot: '刪除時段',
  slotNameLabel: '時段名稱',
  slotNamePlaceholder: '時段名稱，例如：宵夜',
  confirmDeleteSlot: (name: string, count: number) =>
    count > 0
      ? `刪除「${name}」這個時段？裡面的 ${count} 樣東西會先放進藏寶庫。`
      : `刪除「${name}」這個時段？`,
  addTo: (name: string) => `加到「${name}」`,
  addInSlot: (name: string) => `＋ 加在「${name}」`,

  /* 卡片 */
  confirmDeleteItem: (title: string, comments: number, reactions: number) => {
    const extra = [
      comments > 0 ? `${comments} 則留言` : '',
      reactions > 0 ? `${reactions} 個表情` : ''
    ]
      .filter(Boolean)
      .join('和 ')
    return extra
      ? `刪除「${title}」？這一項的 ${extra}也會一起刪掉。`
      : `刪除「${title}」？`
  },
  detailAria: (title: string) => `${title}：表情與留言`,
  reactGroup: '按表情',
  reactionAria: (label: string, count: number) => `${label}，${count} 人`,
  proposerBefore: '',
  proposerAfter: `${NB}提議`,
  commentsHeading: (count: number) => (count > 0 ? `留言（${count}）` : '留言'),
  showAllComments: (count: number) => `看全部 ${count} 則留言`,
  commentDeleted: '已刪除你的留言',
  deleteMyComment: (body: string) => `刪除我的留言：${body}`,
  noComments: '還沒有人留言，說說你的想法吧。',
  yourName: '你的名字',
  nameMissing: '先寫名字，大家才知道是誰說的',
  commentLabel: '留言內容',
  commentPlaceholder: '想說什麼？',
  send: '送出',
  deleteItem: '刪除這項',
  editOrSchedule: '編輯／排時段',
  /** 卡片標題下讀螢幕軟體念的一行 */
  metaSpoken: (parts: { label: string; count: number }[], comments: number) =>
    [
      ...parts.map(part => `${part.label} ${part.count}`),
      ...(comments > 0 ? [`留言 ${comments}`] : [])
    ].join('、'),
  titleLabel: '想吃什麼、玩什麼、做什麼',
  titlePlaceholder: '吃什麼、玩什麼、做什麼？',
  charsLeft: (left: number) => (left > 0 ? `還可以打 ${left} 個字` : '字數到上限了'),
  kindGroup: '類型',
  proposer: '提議者',
  proposerPlaceholder: '誰的點子？（可以空著）',
  clearProposer: '清掉提議者',
  scheduleIn: '排在',
  pocketOption: '藏寶庫（先不排時段）',

  /* 藏寶庫 */
  pocket: '藏寶庫',
  closePocket: '收起藏寶庫',
  pocketHint: '還沒排時段的點子，兩天共用',
  pocketEmpty: '藏寶庫是空的。想到什麼先丟進來，之後再點它排到某個時段。',
  newIdea: '新增點子',
  newIdeaPlaceholder: '想吃什麼？想玩什麼？',
  toPocket: '丟進藏寶庫',
  kindSr: (label: string) => `${label}：`,

  /* 最近刪除 */
  recentlyDeleted: '最近刪除',
  recentlyDeletedCount: (count: number) => `最近刪除（${count}）`,
  recentlyDeletedHint: '・刪錯了可以從這裡復原',
  deletedIntro: (what: string) => `${what}會先留在這裡，按「復原」就放回原本的地方。`,
  restore: '復原',
  restoring: '復原中…',
  restoreAria: (label: string) => `復原「${label}」`,
  deletedBy: (when: string, who: string) => `${when} ${who ? `${who}刪的` : '刪除'}`,
  deletedWhatPlan: '刪掉的卡片和時段',
  kindCard: '卡片',
  kindSlot: '時段',
  nComments: (count: number) => `${count} 則留言`,
  nReactions: (count: number) => `${count} 個表情`,
  wasInPocket: '原本在藏寶庫',
  wasIn: (day: string, slot: string) => `原本在 ${day}・${slot}`,
  homeGone: '原本的時段已刪除',
  together: (parts: string[]) => `連同 ${parts.join('、')}`,
  inDay: (day: string) => `在 ${day}`,
  hadItems: (count: number) => `刪的時候裡面有 ${count} 樣東西`,

  /* 行程頁的提示與錯誤 */
  noticeDeleted: (title: string) => `已刪除「${title}」`,
  moveToPocket: '丟進藏寶庫',
  noticeToPocket: (title: string) => `「${title}」丟進藏寶庫了，就在畫面最下面`,
  noticeSlotDeleted: (name: string, count: number) =>
    count > 0
      ? `已刪除「${name}」，裡面的 ${count} 樣東西先放進藏寶庫`
      : `已刪除「${name}」`,
  noticeItemBack: (title: string, day: string, slot: string) =>
    `「${title}」回到 ${day}・${slot}`,
  noticeItemSlotInTrash: (title: string, slot: string) =>
    `「${title}」先放進藏寶庫；原本的「${slot}」也在最近刪除裡，可以先復原它，再把卡片排回去`,
  noticeItemHomeless: (title: string) =>
    `「${title}」回來了；原本的時段已經不在，先放進藏寶庫`,
  noticeItemToPocket: (title: string) => `「${title}」回到藏寶庫`,
  noticeSlotBack: (name: string, day: string, back: number, movedAway: number) => {
    const parts = [`「${name}」回到 ${day}`]
    if (back > 0) parts.push(`${back} 樣東西放回原位`)
    if (movedAway > 0) parts.push(`${movedAway} 樣已經排到別的時段，沒有動`)
    return parts.join('，')
  },
  errLoad: '讀不到資料，請檢查網路後重新整理',
  errSave: '剛剛那筆沒存成功，請再試一次',
  errDelete: '剛剛沒有刪成功，東西都還在，請再試一次',
  errRestore: '沒有復原成功，請再按一次「復原」',

  /* ---------- 帳務頁 ---------- */
  ledgerSubtitle: '誰先付了錢記在這裡，自動算出最後誰該給誰多少',
  unknownPerson: '（已刪除的人）',
  noPeopleBefore: '還沒有人可以記帳。先到下面的',
  noPeopleLink: '「一起分帳的人」',
  noPeopleAfter: '按「＋ 加人」。',
  record: '記下來',
  addExpense: '記一筆',
  /** 「記一筆」前面的加號（中文用全形） */
  plusIcon: '＋',
  deletedWhatLedger: '刪掉的支出',
  settleHeading: '結算',
  noExpenses: '還沒有記任何一筆。',
  totalSpent: '總共花了',
  allEven: '目前大家剛好打平，不用互相給錢。',
  whoPaysWhom: '誰該給誰',
  paysTo: '要給',
  perPersonDetail: '每個人的明細',
  paidOwed: (paid: string, owed: string): [string, string] => [`付了 ${paid}`, `該分 ${owed}`],
  toReceive: (amount: string) => `要收 ${amount}`,
  toPay: (amount: string) => `要付 ${amount}`,
  even: '剛好',
  expensesHeading: '支出明細',
  confirmDeleteExpense: (title: string, amount: string) => `刪除「${title}」${amount}？`,
  expenseSummary: (payer: string, split: { everyone: boolean; only: string | null; count: number }) =>
    `${payer}付・${
      split.everyone
        ? '大家一起分'
        : split.only
        ? `全部算${split.only}的`
        : `${split.count} 個人分`
    }`,
  expenseAria: (title: string) => `${title}：明細`,
  whoPaid: '誰付的',
  splitDetail: (count: number, each: string) => `要分的（${count} 人，每人約 ${each}）`,
  recordedBy: (when: string, who: string) => `${when} ${who ? `${who}記的` : '記的'}`,
  deleteExpense: '刪除這筆',
  kindExpense: '支出',
  deletedExpenseDetail: (amount: string, payer: string) => `${amount}・${payer}付`,
  noticeExpenseBack: (title: string, names: string[]) =>
    names.length > 0
      ? `「${title}」回來了，${names.join('、')} 也一起放回名單`
      : `「${title}」回來了`,
  errDeletePerson: '沒有刪成功：可能剛好有人把帳記到這個人，請再看一次',
  errDeleteExpense: '剛剛沒有刪成功，帳都還在，請再試一次',

  /* 記一筆 */
  spentOn: '花在什麼',
  spentOnPlaceholder: '例如：烤肉的肉、高鐵票',
  amount: '金額',
  needTitle: '先寫這筆花在什麼',
  needAmount: '先寫金額',
  amountRange: (min: string, max: string) => `金額要在 ${min} 到 ${max} 之間`,
  needPayer: '選一位付錢的人',
  needSplit: '至少選一個要分的人',
  wholeOnly: '只記整數，小數點後面的不算',
  recordedAs: (amount: string) => `（記成 ${amount}）`,
  whoSplits: '誰要分',
  splitAll: (count: number) => `大家均分（${count} 人）`,
  splitSome: '只有部分人分',
  selectNone: '全部取消',
  selectAll: '全部選',
  allOnOne: (name: string, amount: string) => `全部由「${name}」負擔 ${amount}`,
  splitEach: (count: number, each: string) => `${count} 個人分，每人約 ${each}`,

  /* 一起分帳的人 */
  peopleHeading: '一起分帳的人',
  peopleHint: '按人頭分：一個人寫一個名字，一家四口就寫四個名字。點名字可以改名或刪除。',
  addPerson: '＋ 加人',
  addIn: '加進來',
  confirmDeletePerson: (name: string) => `把「${name}」從分帳的人裡刪掉？`,
  deletePerson: '刪除這個人',
  personUsed: '有帳記到這個人，不能刪',
  needName: '先寫名字',
  nameTaken: (name: string) => `已經有「${name}」了，換個寫法才分得出來`,
  nameLabel: '名字',
  namePlaceholder: '一個人一個名字，例如：妹妹',

  /* ---------- 跨伴清單（一個人一張介紹） ---------- */
  cardsSubtitle: '用三個關鍵字介紹自己，順便回顧 2026',
  addCard: '新增我的介紹',
  cardProject: '投影到大螢幕',
  cardsEmpty: '清單上還沒有人，來當第一個。',
  cardsProgress: (done: number, total: number) => `找到你的名字，按「我來寫」（${total} 位裡有 ${done} 位寫好了）`,
  addCardOther: '名單上沒有我，新增一張',
  cardExample: (text: string) => `例如：${text}`,
  cardNeedKeywordSample: '灰色的字只是範例，請自己寫至少一個關鍵字',
  cardSample: '待本人更新',
  cardSampleHint: '以下是隨機寫的範例，不是真的',
  cardFill: '我來寫',
  cardFillAria: (name: string) => `我是「${name}」，我來寫`,
  cardFillHint: '灰字是隨機寫的範例，不會存進去。寫上你自己的。',
  cardSampleTaken: (name: string) => `清單上已經有「${name}」了，請按那張卡的「我來寫」`,
  cardKeywords: '三個關鍵字',
  cardKeywordAria: (index: number) => `關鍵字 ${index}`,
  cardKeywordPlaceholders: ['例如：早起', '例如：愛煮湯', '例如：怕鬼'],
  cardRecall: '2026 回顧（可以空著）',
  cardQuestions: ['今年最難忘的一個 Moment', '今年最意外的一件事', '今年買過最值得的東西'],
  cardNeedKeyword: '至少寫一個關鍵字',
  cardSubmit: '完成',
  cardEditAria: (name: string) => `編輯「${name}」的介紹`,
  confirmDeleteCard: (name: string) => `把「${name}」從跨伴清單刪掉？`,
  deleteCard: '從清單移除',
  deletedWhatCards: '刪掉的跨伴',
  kindRoleCard: '跨伴',
  noticeCardSaved: (names: string[]) => `「${names[0]}」的介紹存好了`,
  noticeCardBack: (name: string) => `「${name}」回到跨伴清單了`,
  screenAll: '全部',
  screenPrev: '上一位',
  screenNext: '下一位',
  screenStart: '一位一位看',
  screenFull: '全螢幕',
  screenExit: '離開投影',
  screenWaiting: '等本人來寫',
  screenEmpty: '清單上還沒有人，用手機打開網站的「跨伴清單」分頁新增。',

  /* ---------- 誰幾點到 ---------- */
  arrivalsSubtitle: '登記你哪天、幾點會到，大家好準備',
  addArrival: '登記時間',
  arrivalSubmit: '登記',
  arrivalName: '名字',
  arrivalNamePlaceholder: '例如：妹妹、小明',
  arrivalNameHint: '幾個人一起到，用「、」隔開，會一人記一筆。',
  arrivalWhen: { 1: '12/31 幾點到新坡', 2: '1/1 幾點到宜蘭三星' } as Record<DayId, string>,
  arrivalNote: '補充（可以空著）',
  arrivalNotePlaceholder: {
    1: '例如：下課後搭高鐵',
    2: '例如：要人接'
  } as Record<DayId, string>,
  arrivalGroup: '跟大家一起從新坡過去',
  arrivalGroupShort: '一起出發',
  arrivalUnset: '還沒決定',
  arrivalTbd: '會來，時間未定',
  arrivalNo: '不會來',
  arrivalTbdShort: '時間未定',
  arrivalNeedDay: '至少選一天的時間',
  arrivalNameTooLong: (max: number) => `一個名字最多 ${max} 個字`,
  arrivalComing: (count: number) => `${count} 人會來`,
  arrivalNobody: '還沒有人登記。',
  arrivalNotComing: '不會來：',
  arrivalUndecided: '還沒決定：',
  arrivalEditAria: (name: string) => `修改「${name}」的時間`,
  confirmDeleteArrival: (name: string) => `刪除「${name}」的登記？兩天的時間會一起刪掉。`,
  deleteArrival: '刪除登記',
  deletedWhatArrivals: '刪掉的登記',
  kindArrival: '登記',
  noticeArrivalSaved: (names: string[]) => `已登記：${names.join('、')}`,
  noticeArrivalBack: (name: string) => `「${name}」的登記回來了`
}

export type Dict = typeof zh

const frTitle = 'De Xinpo à Sanxing'
const frRange = 'jeu. 31/12 – sam. 2/1'

const fr: Dict = {
  htmlLang: 'fr',

  tripTitle: frTitle,
  tripRange: frRange,
  docTitlePlan: `${frTitle} | Programme du Nouvel An`,
  docTitleCards: `Portraits | ${frTitle}`,
  docTitleArrivals: `Arrivées | ${frTitle}`,
  docTitleLedger: `Comptes | ${frTitle}`,
  days: {
    1: {
      nav: 'Jour 1 · 31/12',
      short: 'Jour 1',
      date: 'jeu. 31/12, réveillon jusqu’au 1/1',
      heading: 'Jour 1 · Xinpo (新坡好宅)'
    },
    2: {
      nav: 'Sanxing · 1/1',
      short: 'Sanxing',
      date: 'ven. 1/1, on dort sur place jusqu’au sam. 2/1',
      heading: 'Yilan, Sanxing · chez les Chang (宜蘭三星・張宅)'
    }
  },
  kinds: {
    food: { label: 'Manger', short: 'M' },
    play: { label: 'Jeux', short: 'J' },
    show: { label: 'Animation', short: 'A' }
  },
  reactions: {
    like: 'Partant',
    love: 'J’aime',
    yum: 'Trop envie',
    haha: 'Trop drôle',
    hmm: 'À réfléchir'
  },
  money: money('fr-FR'),
  time: time(true),
  listJoin: ', ',
  sep: ' · ',
  save: 'Enregistrer',
  cancel: 'Annuler',
  close: 'Fermer',
  edit: 'Modifier',
  remove: 'Supprimer',
  gotIt: 'OK',
  loading: 'Chargement…',
  localMode: `Mode essai${NB}: les données restent sur cet appareil, les autres ne voient pas encore tes modifications.`,
  recoverHint: `\n\nEn cas d’erreur, va tout en bas de la page dans ${q('Récemment supprimés')} et touche ${q('Restaurer')}.`,
  originalSr: 'Texte original : ',
  editOriginalHint: (translated: string) =>
    `Tu modifies le texte original. La traduction ${q(translated)} se mettra à jour automatiquement.`,

  tabsLabel: 'Onglets',
  tabPlan: 'Programme',
  tabMoney: 'Comptes',
  tabArrivals: 'Arrivées',
  tabCards: 'Portraits',
  copyLink: 'Copier le lien',
  copyLinkShort: 'Lien',
  copied: `Copié${NNB}!`,
  copyPrompt: 'Copie ce lien pour l’envoyer à tes proches',
  switchLabel: '中文',
  switchAria: '切換成中文',

  undo: 'Annuler',
  undoing: 'Annulation…',
  dismissNotice: 'Fermer ce message',

  planSubtitle: `${frRange} · Touche une idée pour réagir, commenter ou la modifier, pas besoin de compte`,
  dayJump: 'Aller au jour',
  addSlot: 'Ajouter',
  addSlotButton: '+ Ajouter un créneau',
  newYearAria: (year: string) => `Compte à rebours, bonne année ${year}`,
  newYear: (year: string) => `Bonne année · ${year}`,

  slotEditAria: (name: string) => `Modifier le créneau ${q(name)}`,
  moveEarlier: 'Plus tôt',
  moveLater: 'Plus tard',
  deleteSlot: 'Supprimer le créneau',
  slotNameLabel: 'Nom du créneau',
  slotNamePlaceholder: `ex.${NB}: en-cas de minuit`,
  confirmDeleteSlot: (name: string, count: number) =>
    `Supprimer le créneau ${q(name)}${NNB}?` +
    (count === 1
      ? ' L’idée qu’il contient ira d’abord dans la réserve.'
      : count > 1
      ? ` Les ${count} idées qu’il contient iront d’abord dans la réserve.`
      : ''),
  // 表單就在那個時段底下，法文太長會折行，只寫「Ajouter」
  addTo: () => 'Ajouter',
  addInSlot: (name: string) => `+ Ajouter à ${q(name)}`,

  confirmDeleteItem: (title: string, comments: number, reactions: number) => {
    const extra = [
      comments > 0 ? n(comments, 'commentaire', 'commentaires') : '',
      reactions > 0 ? n(reactions, 'réaction', 'réactions') : ''
    ]
      .filter(Boolean)
      .join(' et ')
    return (
      `Supprimer ${q(title)}${NNB}?` +
      (extra ? ` Ça supprimera aussi ${extra}.` : '')
    )
  },
  detailAria: (title: string) => `${title}${NB}: réactions et commentaires`,
  reactGroup: 'Réagir',
  reactionAria: (label: string, count: number) =>
    `${label}, ${n(count, 'personne', 'personnes')}`,
  proposerBefore: `Idée de${NB}`,
  proposerAfter: '',
  commentsHeading: (count: number) =>
    count > 0 ? `Commentaires (${count})` : 'Commentaires',
  showAllComments: (count: number) => `Voir les ${count} commentaires`,
  commentDeleted: 'Ton commentaire a été supprimé',
  deleteMyComment: (body: string) => `Supprimer mon commentaire${NB}: ${body}`,
  noComments: `Pas encore de commentaire. Dis ce que tu en penses${NNB}!`,
  yourName: 'Ton prénom',
  nameMissing: 'Écris d’abord ton prénom, pour qu’on sache qui parle',
  commentLabel: 'Ton commentaire',
  commentPlaceholder: `Ton avis${NNB}?`,
  send: 'Envoyer',
  deleteItem: 'Supprimer',
  editOrSchedule: 'Modifier / placer',
  metaSpoken: (parts: { label: string; count: number }[], comments: number) =>
    [
      ...parts.map(part => `${part.label} ${part.count}`),
      ...(comments > 0 ? [n(comments, 'commentaire', 'commentaires')] : [])
    ].join(', '),
  titleLabel: 'Quoi manger, quoi faire',
  titlePlaceholder: `Manger, jouer, faire quoi${NNB}?`,
  charsLeft: (left: number) =>
    left > 1
      ? `Encore ${left} caractères`
      : left === 1
      ? 'Encore 1 caractère'
      : 'Nombre maximal de caractères atteint',
  kindGroup: 'Type',
  proposer: 'Idée de',
  proposerPlaceholder: `Qui l’a proposé${NNB}? (facultatif)`,
  clearProposer: 'Effacer le nom',
  scheduleIn: 'Quand',
  pocketOption: 'Réserve (pas encore de créneau)',

  pocket: 'Réserve',
  closePocket: 'Fermer la réserve',
  pocketHint: 'Idées sans créneau',
  pocketEmpty:
    'La réserve est vide. Mets-y tes idées, tu pourras ensuite les placer dans un créneau.',
  newIdea: 'Nouvelle idée',
  newIdeaPlaceholder: `Une idée${NNB}?`,
  toPocket: 'Ajouter',
  kindSr: (label: string) => `${label}${NB}: `,

  recentlyDeleted: 'Récemment supprimés',
  recentlyDeletedCount: (count: number) => `Récemment supprimés (${count})`,
  recentlyDeletedHint: ` · Une erreur${NNB}? Restaure ici`,
  deletedIntro: (what: string) =>
    `${what} restent ici${NB}: touche ${q('Restaurer')} pour les remettre à leur place.`,
  restore: 'Restaurer',
  restoring: 'Restauration…',
  restoreAria: (label: string) => `Restaurer ${q(label)}`,
  deletedBy: (when: string, who: string) =>
    who ? `${when} · supprimé par ${who}` : `${when} · supprimé`,
  deletedWhatPlan: 'Les idées et les créneaux supprimés',
  kindCard: 'Idée',
  kindSlot: 'Créneau',
  nComments: (count: number) => n(count, 'commentaire', 'commentaires'),
  nReactions: (count: number) => n(count, 'réaction', 'réactions'),
  wasInPocket: 'était dans la réserve',
  wasIn: (day: string, slot: string) => `était dans ${day} · ${slot}`,
  homeGone: 'son créneau a été supprimé',
  together: (parts: string[]) => `avec ${parts.join(' et ')}`,
  inDay: (day: string) => `dans ${day}`,
  hadItems: (count: number) => `contenait ${n(count, 'idée', 'idées')}`,

  noticeDeleted: (title: string) => `Tu as supprimé ${q(title)}`,
  moveToPocket: 'Mettre dans la réserve',
  noticeToPocket: (title: string) => `${q(title)} est dans la réserve, tout en bas de l’écran`,
  noticeSlotDeleted: (name: string, count: number) =>
    count === 1
      ? `Tu as supprimé ${q(name)}${NB}; son idée est dans la réserve`
      : count > 1
      ? `Tu as supprimé ${q(name)}${NB}; ses ${count} idées sont dans la réserve`
      : `Tu as supprimé ${q(name)}`,
  noticeItemBack: (title: string, day: string, slot: string) =>
    `${q(title)} est de retour dans ${day} · ${slot}`,
  noticeItemSlotInTrash: (title: string, slot: string) =>
    `${q(title)} est dans la réserve pour l’instant${NB}; son créneau ${q(slot)} est aussi dans ${q('Récemment supprimés')}${NB}: restaure-le d’abord, puis replace l’idée`,
  noticeItemHomeless: (title: string) =>
    `${q(title)} est de retour${NB}; son créneau n’existe plus, elle est dans la réserve`,
  noticeItemToPocket: (title: string) => `${q(title)} est de retour dans la réserve`,
  noticeSlotBack: (name: string, day: string, back: number, movedAway: number) => {
    const parts = [`${q(name)} est de retour dans ${day}`]
    if (back > 0)
      parts.push(back > 1 ? `${back} idées remises en place` : '1 idée remise en place')
    if (movedAway > 0)
      parts.push(
        movedAway > 1
          ? `${movedAway} déjà placées ailleurs, pas déplacées`
          : '1 déjà placée ailleurs, pas déplacée'
      )
    return parts.join(', ')
  },
  errLoad: 'Impossible de charger les données. Vérifie ta connexion, puis recharge la page.',
  errSave: 'Ça n’a pas été enregistré, réessaie.',
  errDelete: 'La suppression n’a pas marché, tout est encore là. Réessaie.',
  errRestore: `La restauration n’a pas marché, touche encore ${q('Restaurer')}.`,

  ledgerSubtitle: 'Note ici qui a payé quoi, le site calcule qui doit combien à qui',
  unknownPerson: '(personne supprimée)',
  noPeopleBefore: 'Personne dans les comptes pour l’instant. Va plus bas dans ',
  noPeopleLink: q('Qui partage les frais'),
  noPeopleAfter: ` et touche ${q('+ Ajouter')}.`,
  record: 'Enregistrer',
  addExpense: 'Ajouter une dépense',
  plusIcon: '+',
  deletedWhatLedger: 'Les dépenses supprimées',
  settleHeading: 'Bilan',
  noExpenses: 'Aucune dépense pour l’instant.',
  totalSpent: `Total dépensé${NB}:`,
  allEven: 'Tout le monde est à égalité, personne ne doit rien.',
  whoPaysWhom: 'Qui doit à qui',
  paysTo: 'doit à',
  perPersonDetail: 'Détail par personne',
  paidOwed: (paid: string, owed: string): [string, string] => [`A payé ${paid}`, `sa part ${owed}`],
  toReceive: (amount: string) => `Reçoit ${amount}`,
  toPay: (amount: string) => `Doit ${amount}`,
  even: 'À égalité',
  expensesHeading: 'Dépenses',
  confirmDeleteExpense: (title: string, amount: string) =>
    `Supprimer ${q(title)} (${amount})${NNB}?`,
  expenseSummary: (payer: string, split: { everyone: boolean; only: string | null; count: number }) =>
    `Payé par ${payer} · ${
      split.everyone
        ? 'partagé entre tous'
        : split.only
        ? `entièrement à la charge de ${split.only}`
        : `partagé entre ${split.count} personnes`
    }`,
  expenseAria: (title: string) => `${title}${NB}: détail`,
  whoPaid: 'Qui a payé',
  splitDetail: (count: number, each: string) =>
    count > 1
      ? `Qui partage (${count} personnes, environ ${each} chacune)`
      : `Qui partage (1 personne, ${each})`,
  recordedBy: (when: string, who: string) =>
    who ? `${when} · noté par ${who}` : `${when} · noté`,
  deleteExpense: 'Supprimer',
  kindExpense: 'Dépense',
  deletedExpenseDetail: (amount: string, payer: string) => `${amount} · payé par ${payer}`,
  noticeExpenseBack: (title: string, names: string[]) =>
    names.length > 0
      ? `${q(title)} est de retour${NB}; ${names.join(', ')} ${names.length > 1 ? 'sont' : 'est'} de nouveau dans la liste`
      : `${q(title)} est de retour`,
  errDeletePerson: `Suppression impossible${NB}: quelqu’un vient peut-être d’ajouter une dépense pour cette personne. Vérifie.`,
  errDeleteExpense: 'La suppression n’a pas marché, les comptes sont intacts. Réessaie.',

  spentOn: 'Pour quoi',
  spentOnPlaceholder: `ex.${NB}: billets de train`,
  amount: 'Montant',
  needTitle: 'Écris d’abord pour quoi c’était',
  needAmount: 'Écris d’abord le montant',
  amountRange: (min: string, max: string) => `Le montant doit être entre ${min} et ${max}`,
  needPayer: 'Choisis qui a payé',
  needSplit: 'Choisis au moins une personne qui partage',
  wholeOnly: 'Montants entiers seulement, les décimales ne comptent pas',
  recordedAs: (amount: string) => ` (noté ${amount})`,
  whoSplits: 'Qui partage',
  splitAll: (count: number) => `Tout le monde, à parts égales (${count})`,
  splitSome: 'Seulement certains',
  selectNone: 'Tout décocher',
  selectAll: 'Tout cocher',
  allOnOne: (name: string, amount: string) => `${amount} entièrement à la charge de ${name}`,
  splitEach: (count: number, each: string) =>
    `${count} personnes, environ ${each} chacune`,

  peopleHeading: 'Qui partage les frais',
  peopleHint: `Partage par personne${NB}: un nom par personne, une famille de quatre = quatre noms. Touche un nom pour le modifier ou le supprimer.`,
  addPerson: '+ Ajouter',
  addIn: 'Ajouter',
  confirmDeletePerson: (name: string) =>
    `Retirer ${q(name)} des personnes qui partagent${NNB}?`,
  deletePerson: 'Supprimer cette personne',
  personUsed: 'Des dépenses la concernent, impossible de la supprimer',
  needName: 'Écris d’abord un nom',
  nameTaken: (name: string) => `${q(name)} existe déjà, écris-le autrement pour les distinguer`,
  nameLabel: 'Nom',
  namePlaceholder: `Un nom par personne, ex.${NB}: Sophie`,

  cardsSubtitle: 'Présente-toi en trois mots-clés et repense à ton année 2026',
  addCard: 'Créer mon portrait',
  cardProject: 'Projeter sur grand écran',
  cardsEmpty: `Pas encore de portrait, lance-toi${NNB}!`,
  cardsProgress: (done: number, total: number) =>
    `Trouve ton prénom et appuie sur ${q('C’est moi')} (${done} sur ${total} déjà ${done > 1 ? 'écrits' : 'écrit'})`,
  addCardOther: 'Je ne suis pas dans la liste',
  cardExample: (text: string) => `ex.${NB}: ${text}`,
  cardNeedKeywordSample: `Le texte gris n’est qu’un exemple${NB}: écris au moins un mot-clé`,
  cardSample: 'À compléter',
  cardSampleHint: 'Exemple inventé au hasard, rien n’est vrai',
  cardFill: 'C’est moi',
  cardFillAria: (name: string) => `Je suis ${name}, j’écris mon portrait`,
  cardFillHint: 'Le texte gris est un exemple inventé, il ne sera pas enregistré. Écris le tien.',
  cardSampleTaken: (name: string) =>
    `${q(name)} est déjà dans la liste, appuie sur ${q('C’est moi')} sur sa carte`,
  cardKeywords: 'Trois mots-clés',
  cardKeywordAria: (index: number) => `Mot-clé ${index}`,
  cardKeywordPlaceholders: [
    `ex.${NB}: lève-tôt`,
    `ex.${NB}: fan de soupe`,
    `ex.${NB}: peur des fantômes`
  ],
  cardRecall: 'Mon année 2026 (facultatif)',
  cardQuestions: [
    'Mon moment le plus marquant de l’année',
    'Ma plus grande surprise de l’année',
    'Mon meilleur achat de l’année'
  ],
  cardNeedKeyword: 'Écris au moins un mot-clé',
  cardSubmit: 'Enregistrer',
  cardEditAria: (name: string) => `Modifier le portrait de ${name}`,
  confirmDeleteCard: (name: string) => `Supprimer le portrait de ${name}${NNB}?`,
  deleteCard: 'Supprimer',
  deletedWhatCards: 'Les portraits supprimés',
  kindRoleCard: 'Portrait',
  noticeCardSaved: (names: string[]) => `Le portrait de ${names[0]} est enregistré`,
  noticeCardBack: (name: string) => `Le portrait de ${name} est de retour`,
  screenAll: 'Tous',
  screenPrev: 'Précédent',
  screenNext: 'Suivant',
  screenStart: 'Un par un',
  screenFull: 'Plein écran',
  screenExit: 'Quitter',
  screenWaiting: 'Portrait à venir',
  screenEmpty: `Pas encore de portrait. Ajoute le tien depuis ton téléphone, onglet ${q('Portraits')}.`,

  arrivalsSubtitle: 'Note quel jour et à quelle heure tu arrives, pour qu’on s’organise',
  addArrival: 'Noter mon arrivée',
  arrivalSubmit: 'Enregistrer',
  arrivalName: 'Prénom',
  arrivalNamePlaceholder: `ex.${NB}: Sophie, Paul`,
  arrivalNameHint: `Vous arrivez à plusieurs${NNB}? Sépare les prénoms par une virgule.`,
  arrivalWhen: {
    1: `31/12${NB}: arrivée à Xinpo`,
    2: `1/1${NB}: arrivée à Sanxing`
  },
  arrivalNote: 'Précisions (facultatif)',
  arrivalNotePlaceholder: {
    1: `ex.${NB}: en train`,
    2: `ex.${NB}: à chercher à la gare`
  },
  arrivalGroup: 'Avec le groupe (de Xinpo)',
  arrivalGroupShort: 'En groupe',
  arrivalUnset: 'Pas encore décidé',
  arrivalTbd: 'Je viens, heure à préciser',
  arrivalNo: 'Je ne viens pas',
  arrivalTbdShort: 'À préciser',
  arrivalNeedDay: 'Choisis une réponse pour au moins un jour',
  arrivalNameTooLong: (max: number) => `${max} caractères au maximum par prénom`,
  arrivalComing: (count: number) => n(count, 'personne', 'personnes'),
  arrivalNobody: 'Personne pour l’instant.',
  arrivalNotComing: `Ne viennent pas${NB}: `,
  arrivalUndecided: `Pas encore décidé${NB}: `,
  arrivalEditAria: (name: string) => `Modifier l’arrivée de ${name}`,
  confirmDeleteArrival: (name: string) =>
    `Supprimer l’arrivée de ${name}${NNB}? Les deux jours seront supprimés.`,
  deleteArrival: 'Supprimer',
  deletedWhatArrivals: 'Les arrivées supprimées',
  kindArrival: 'Arrivée',
  noticeArrivalSaved: (names: string[]) => `C’est noté${NB}: ${names.join(', ')}`,
  noticeArrivalBack: (name: string) => `L’arrivée de ${name} est de retour`
}

export const DICTS: Record<Lang, Dict> = { zh, fr }
