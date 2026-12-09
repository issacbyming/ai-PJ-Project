<a href="https://chat.vercel.ai/">
  <h1 align="center">ExplainThis AI Chatbot</h1>
</a>

<p align="center">
  An open-source AI chatbot app template built with Next.js, the Vercel AI SDK, OpenAI, and React Query.
</p>

<p align="center">
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#deploy-your-own"><strong>Deploy Your Own</strong></a> ·
  <a href="#running-locally"><strong>Running locally</strong></a> ·
</p>
<br/>

## Features

- [Next.js](https://nextjs.org) App Router
- React Server Components (RSCs), Suspense, and Server Actions
- [Vercel AI SDK](https://sdk.vercel.ai/docs) for streaming chat UI
- Support for OpenAI (default), Anthropic, Hugging Face, or custom AI chat models and/or LangChain
- Edge runtime-ready
- [shadcn/ui](https://ui.shadcn.com)
  - Styling with [Tailwind CSS](https://tailwindcss.com)
  - [Radix UI](https://radix-ui.com) for headless component primitives
  - Icons from [Phosphor Icons](https://phosphoricons.com)

## Deploy Your Own

You can deploy your own version of the AI Chatbot to Vercel with one click:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FTheExplainthis%2Fai-chatbot&env=NEXT_PUBLIC_APP_NAME,NEXT_PUBLIC_API_BASE_URL,NEXT_PUBLIC_LOGO_URL,NEXT_PUBLIC_EMPTY_SCREEN_TITLE,NEXT_PUBLIC_EMPTY_SCREEN_DESC&project-name=ai-chatbot&repository-name=my-ai-chatbot&demo-title=AI%20%E8%81%8A%E5%A4%A9%E6%A9%9F%E5%99%A8%E4%BA%BA&demo-description=AI%20%E8%81%8A%E5%A4%A9%E6%A9%9F%E5%99%A8%E4%BA%BA)

## Running locally

You will need to use the environment variables [defined in `.env.example`](.env.example) to run this Chatbot. It's recommended you use [Vercel Environment Variables](https://vercel.com/docs/concepts/projects/environment-variables) for this, but a `.env` file is all that is necessary.

> Note: You should not commit your `.env` file or it will expose secrets that will allow others to control access to your various OpenAI and authentication provider accounts.

1. Install Vercel CLI: `npm i -g vercel`
2. Link local instance with Vercel and GitHub accounts (creates `.vercel` directory): `vercel link`
3. Download your environment variables: `vercel env pull`

```bash
pnpm install
pnpm dev
```

Your app template should now be running on [localhost:3000](http://localhost:3000/).

## 跨年行程共編（`/newyear`）

給朋友一起編輯跨年兩天行程的頁面：提議吃什麼、玩什麼、安排什麼節目（每項記下提議者），免登入、任何人都能改。

- 上半是第一天（12/31），在新坡好宅，中間用 00:00 的煙火隔開，下半是宜蘭三星張宅（1/1–1/2）。
- 每個時段可以加「吃的／玩的／節目」。點任何一項會展開：可以按表情（👍 支持、❤️、🤤、😂、🤔，再按一次收回）、看留言、寫留言（自己的留言可以刪），按「編輯」才修改、換時段或刪除。
- 卡片上會顯示大家按的表情人數與留言數，一眼看出哪個提案最受歡迎。表情是每個瀏覽器各算一次（沒有登入，用瀏覽器記住的代號區分）。
- 底部的「口袋」放還沒排時段的點子，一樣可以按表情、留言，按「編輯／排時段」再選要排到哪個時段。
- 時段可以新增、改名、前後移動、刪除（刪除時裡面的東西會回到口袋）。
- 刪掉的卡片與時段先進「最近刪除」（頁面最下面），任何人都能按「復原」；刪除當下上方也有 10 秒的「復原」提示。
- 「帳務」分頁（`/newyear/ledger`）：加上一起分帳的人（按人頭分，一個人一個名字），記每一筆誰付的、誰要分，自動算出誰該給誰多少。

網站根目錄 `/` 會直接轉到 `/newyear`（設定在 `next.config.js` 的 `redirects`）。

畫面上的字（含標題、日期）在 `lib/newyear/i18n.ts`，中文與法文兩份；頁首可以切換語言，`?lang=fr` 打開就是法文。

### 大家打的內容的自動翻譯（中文 ⇄ 法文）

- 卡片標題、時段名稱、留言、帳務的支出名稱，新增或修改之後由 AI 自動翻成另一種語言，存在資料表 `ny_translations`（`supabase/migrations/20261209000000_newyear_translations.sql`）。畫面顯示譯文，下面一行小字附原文；人名、「最近刪除」、編輯表單裡的字都維持原文（編輯改的永遠是原文）。
- 瀏覽器只送「哪幾筆要翻」（`POST /api/newyear/translate`，`{refs: [{kind, id}]}`，一次最多 12 筆），伺服器自己從資料庫讀原文、呼叫 Claude、寫回 `ny_translations`，其他人經由即時同步看到。原文沒改過的不重翻。
- 上限：過去 24 小時最多翻 600 筆，超過回 429、不呼叫模型。函式時間上限 60 秒（`vercel.json`）。
- 要設定伺服器端的 `ANTHROPIC_API_KEY`（可選 `NY_TRANSLATE_MODEL`，預設 `claude-opus-5-5`）。沒設定、或沒有 Supabase 時，路由回 503，網站照常、只是不翻。本機模式（localStorage）不翻譯。
- 判斷邏輯在 `lib/newyear/translate-core.ts`（可以注入假的資料庫與 Anthropic），測試：`node scripts/newyear-translate-test.mjs`；顯示規則與請求翻譯在 `lib/newyear/translate.ts`。

### 資料存在哪

設定 `NEXT_PUBLIC_SUPABASE_URL` 與 `NEXT_PUBLIC_SUPABASE_ANON_KEY` 後，資料存在 Supabase 並即時同步給所有人；
資料表依序用 `supabase/migrations/` 裡的檔建立：`20261126000000_newyear_planner.sql`（時段、項目）、`20261127000000_newyear_reactions_comments.sql`（表情、留言）、`20261205000000_newyear_trash.sql`（最近刪除）、`20261205010000_newyear_ledger.sql`（帳務）、`20261209000000_newyear_translations.sql`（自動翻譯）。
目前借用 Vercel 上的 Supabase「ai-service-live-feedback」（AI 時代服務思考課的現場回饋工具）的資料庫；那邊原有的表全部鎖住、公開金鑰讀不到，跨年網站只新增 `ny_` 開頭的表，不要動其他表。
兩個變數沒設定時，資料只存在各自瀏覽器的 localStorage（頁面上會顯示提醒）。
