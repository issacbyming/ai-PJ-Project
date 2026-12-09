-- 跨年行程共編（/newyear）：大家打的內容的自動翻譯（中文 ⇄ 法文）。
-- 有人新增或修改卡片標題、時段名稱、留言、帳務的支出名稱之後，
-- 網站的伺服器（/api/newyear/translate）請 AI 翻好，存在這裡；畫面顯示譯文、下面一行小字附原文。
-- 一筆內容只存一份翻譯：原文改了，就用新的翻譯蓋掉舊的。
-- 只新增這張表，不動任何既有的表。和前面的 migration 一樣沒有登入機制，並限制欄位長度。

create table if not exists public.ny_translations (
  -- 翻的是哪一種內容：item 卡片標題、slot 時段名稱、comment 留言、expense 支出名稱
  kind text not null check (kind in ('item', 'slot', 'comment', 'expense')),
  -- 那一筆內容的 id（ny_items、ny_slots、ny_comments、ny_expenses 的 id）
  ref_id uuid not null,
  -- 翻譯當下的原文；畫面上的原文和這個不一樣，就代表翻譯過期了
  source text not null check (char_length(source) between 1 and 2000),
  -- 原文的語言：zh 繁體中文、fr 法文、other 不必翻（英文、人名、表情符號、數字等）
  source_lang text not null check (source_lang in ('zh', 'fr', 'other')),
  -- 譯文；原文那個語言的欄位是 null，不必翻的兩欄都是 null
  zh text null check (zh is null or char_length(zh) <= 2000),
  fr text null check (fr is null or char_length(fr) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (kind, ref_id)
);

-- 每日上限（過去 24 小時最多翻 600 筆）要數 updated_at
create index if not exists ny_translations_updated_at_idx
  on public.ny_translations (updated_at desc);

alter table public.ny_translations enable row level security;

create policy "ny_translations: anyone with the link can edit"
  on public.ny_translations for all to anon, authenticated
  using (true) with check (true);

grant select, insert, update, delete on public.ny_translations to anon, authenticated;

-- 翻好之後，其他人的畫面不用重新整理就換成譯文
alter publication supabase_realtime add table public.ny_translations;
