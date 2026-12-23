# ai-PJ-Project：跨年行程共編網站（/newyear）

這個 repo 原本是聊天機器人範本（`app/(chat)`），另有其他分支在做別的東西。這份只管「從新坡到三星」跨年行程共編網站。程式原本寫在分支 `claude/nifty-noether-c9ppqd`，2026-11-27 Rax 同意後已併進 main；之後改這個網站從 main 開工。

## 這是什麼
- 給親友一起排 12/31–1/2 跨年行程的手機網頁：時段裡放「吃的／玩的／節目」卡片，卡片可以按表情（👍 支持等五種）和留言；底部「藏寶庫」（2026-12-22 前叫「口袋」，程式裡仍叫 pocket）放還沒排時段的點子，已排的卡片點開按「丟進藏寶庫」就搬過去。免登入，拿到網址的人都能改。
- 四個分頁：「行程」（/newyear）、「誰幾點到」（/newyear/arrivals，兩天各幾點到）、「跨伴清單」（/newyear/cards，原本叫角色卡，程式裡叫 cards，三個關鍵字＋三題 2026 回顧；投影頁 /newyear/cards/screen）、「帳務」（/newyear/ledger，記誰付了什麼、自動算誰該給誰多少）。帳務按人頭分：一個名字就是一個人，畫面不要引導把一家寫成一個名字（Rax 2026-12-06「本來就是按人頭」）。
- 刪掉的卡片、時段、支出會先進「最近刪除」（資料表 `ny_trash`），頁面最下面任何人都能按「復原」。
- 「誰幾點到」與跨伴清單共用一層資料存取：`lib/newyear/records.ts`＋`use-records.ts`，各自的欄位在 `arrivals.ts`、`cards.ts`。再加「一個人一筆」的功能照這個做。
- 正式網址：https://xinpo-sanxing-2027.vercel.app （根目錄會轉到 /newyear）。Vercel 專案 `xinpo-sanxing-2027`（issacbyming's projects）。
- 程式：`app/(newyear)`、`components/newyear`、`lib/newyear`。
- 畫面上的字都在 `lib/newyear/i18n.ts`，中文（zh）與法文（fr）兩份（Rax 2026-12-06 要給說法文的親友用）。新加或改一句字，兩份都要改；少一份 type-check 會失敗。頁首的鈕切換語言，記在這支手機；`?lang=fr` 的連結打開就是法文。
- 使用者打的內容（卡片標題、時段名稱、留言、支出名稱）由 AI 自動翻譯（Rax 2026-12-09「新增或修改時由 AI 自動翻譯、存進資料庫、雙向」）：譯文當主文字、下面一行小字附原文；人名、「最近刪除」、編輯表單維持原文。
  - 表 `ny_translations`（主鍵 kind＋ref_id，`source` 是翻譯當下的原文，和現在的字不同就算過期、會重翻）；路由 `app/api/newyear/translate/route.ts` 只收 `{refs:[{kind,id}]}`、原文自己從資料庫讀；邏輯在 `lib/newyear/translate-core.ts`，測試 `node scripts/newyear-translate-test.mjs`。
  - 每日上限：過去 24 小時 600 筆，超過回 429。函式時間上限 60 秒寫在 `vercel.json`（這版 Next 不認 `export const maxDuration`）。
  - 需要 Vercel 的伺服器端環境變數 `ANTHROPIC_API_KEY`（可選 `NY_TRANSLATE_MODEL`）；沒設定就回 503、網站照常只是不翻。本機模式（沒有 Supabase）不翻譯。

## 資料庫
- 借用 Vercel 上的 Supabase「ai-service-live-feedback」（Rax「AI 時代服務思考」課的現場回饋工具在用）。環境變數由 Vercel 的 Storage 連線自動帶入，不用手動設。
- 跨年網站只用 `ny_` 開頭的表：`ny_slots`、`ny_items`、`ny_comments`、`ny_reactions`、`ny_trash`（最近刪除）、`ny_people`、`ny_expenses`（帳務）、`ny_translations`（自動翻譯）、`ny_arrivals`（誰幾點到）、`ny_cards`（跨伴清單），由 `supabase/migrations/` 依檔名順序建立。
- 那個資料庫原有的表（sessions、responses、speaker_state、analysis_runs、rate_hits）全部開 RLS、沒有任何開放規則，公開金鑰讀不到。**不要動它們、不要替它們加 policy。**
- 免費方案約 7 天沒人用會暫停：到 Vercel → Storage → ai-service-live-feedback 按 Resume，資料不會不見。

## 怎麼部署
- Vercel 專案有連 GitHub：推到 main（或合併 PR 進 main）就會自動重建正式網址；推別的分支只會建一份預覽，不影響正式網址。併進 main 前照否決清單先問 Rax。
- 要手動部署時：在 main 的資料夾 `vercel link --yes --project xinpo-sanxing-2027 --scope issacbymings-projects`，再 `vercel deploy --prod --yes`。
- **有新的 migration 時，先在正式資料庫執行 migration，再併進 main。** 反過來的話，新程式找不到新表（例如沒有 `ny_trash` 時，刪除會整個失敗）。執行前後都比對原有 5 張表的筆數。
- 部署後 `curl` 正式網址確認回 200、有這次改的內容。
- 改了 `NEXT_PUBLIC_` 開頭的環境變數要重新部署才生效。
- 改動後跑：`pnpm type-check`、`pnpm lint`、`pnpm build`。

## 否決清單（Rax 說過不要的，整個產品都適用）
- 【2026-11-26】不要暫停或刪除任何 Supabase 專案（其他網站在用）。檢查方式：Vercel → Storage 兩個資料庫都還在、狀態 Available。
- 【2026-11-27】不要用 supabase-blue-flame（dreamtraveler-club 的資料庫）：Rax 說 dreamtraveler-club 不要在這裡。檢查方式：`vercel integration list --all` 裡 supabase-blue-flame 只連 dreamtraveler-club。
- 【2026-11-27】借用的資料庫裡「AI 時代服務思考」的資料要保留：不刪、不改那邊原有的表。檢查方式：跑 migration 前後，原有 5 張表的筆數一樣。
- 【2026-11-26】要不要開 PR 併進 main，先問 Rax（2026-11-27 Rax 已同意這一次合併；之後別的分支要併，一樣先問）。
- 【2026-11-27】卡片上不用「誰帶」「誰負責」，改叫「提議者」（Rax：有些東西不是用帶的）。檢查方式：`grep -rn -e 誰帶 -e 誰負責 components lib app` 沒有輸出。

## 交付前必測（曾經壞過的）
- 本機測試寫進正式資料庫（2026-12-22：下載的 `.env.production.local` 留在專案裡，`next build` 就接上正式站；當場清掉）→ 連線檔不要放在專案資料夾；跑會寫資料的測試前，畫面上要看得到「目前是單機試用」，看不到就停。
- 跨伴清單幫忙隨機寫的內容，只在最後註明「亂寫的」會讓人當真（Rax 2026-12-22）→ 測法：`is_sample` 的卡在清單要有「待本人更新」標籤，投影只有名字與「等本人來寫」；按「我來寫」表單是空白的（範例只當灰字），存檔後標籤消失、內容沒有殘留隨機寫的字。
- 舊卡片不知道怎麼放進藏寶庫（功能藏在「編輯」的選單裡）→ 測法：點開任一張排在時段裡的卡片，面板上要直接看到「丟進藏寶庫」；按了卡片連同留言移到底部，上方有「復原」（2026-12-22 加入）。
- 頁面出現「目前是單機試用」黃框 → 代表沒接上資料庫。測法：打開正式網址，頁首不該有那個黃框（2026-11-27 加入）。
- 兩支手機看到的內容不同步 → 測法：開兩個分頁，一邊新增卡片、按表情、留言，另一邊不重新整理也要出現；測完刪掉測試資料（2026-11-27 加入）。
- 一張卡片的面板開著時點下一張，新面板的標題與表情跑到畫面上方看不到（電腦上先按過 Esc 也會）→ 測法：同一時段放 3 張各有 4 則留言的卡片，點第 1 張、按個表情、按 Esc、點第 2 張、再點第 3 張，第 3 張的表情列要在畫面內；手機寬度 375px 也測一次（2026-11-27 加入）。
- 刪卡片不直覺（原本要點卡片→編輯→刪除）→ 測法：點開任一張卡片，面板最下面一排要有紅字「刪除這項」；按下會先跳確認視窗，按取消不刪；口袋裡的卡片也一樣（2026-11-27 加入）。
- 刪錯時段或卡片救不回來（2026-12-05 妹妹誤刪宜蘭的「中午」）→ 測法：在本機刪一個裡面有卡片的時段，上方要出現「已刪除…」＋「復原」，按了時段與卡片都回到原位；再刪一次、把其中一張卡移到別的時段，從頁面最下面「最近刪除」復原，那張卡要留在新時段、提示要說明。刪一張有留言的卡片，從「最近刪除」復原後留言與表情都在（2026-12-05 加入）。
- 【2026-12-23】「誰幾點到」一人只有一格補充，寫給 12/31 的話也出現在宜蘭那天 → 補充一天一格；兩天各寫不同的補充，確認只出現在自己那天。宜蘭那天選單要有「跟大家一起從新坡過去」。
