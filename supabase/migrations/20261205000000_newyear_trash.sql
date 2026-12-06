-- 跨年行程共編（/newyear）：「最近刪除」。
-- 刪掉卡片、時段（之後還有帳務的支出）之前，先把原本的樣子存一份在這裡，
-- 任何人都能從「最近刪除」按「復原」放回去。復原之後這一筆就刪掉。
-- 和前面的 migration 一樣沒有登入機制，只開放這張表，並限制欄位長度。

create table if not exists public.ny_trash (
  id uuid primary key default gen_random_uuid(),
  -- item：卡片；slot：時段；其他頁面（例如帳務）用自己的代號
  kind text not null check (char_length(kind) between 1 and 20),
  -- 列表上顯示的名稱，例如卡片標題、時段名稱
  label text not null check (char_length(label) between 1 and 80),
  -- 刪的人在這台手機記住的名字，可以是空字串
  who text not null default '' check (char_length(who) <= 20),
  -- 復原需要的全部資料（卡片連同留言與表情；時段連同原本在裡面的卡片代號）
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists ny_trash_created_at_idx on public.ny_trash (created_at desc);

alter table public.ny_trash enable row level security;

create policy "ny_trash: anyone with the link can edit"
  on public.ny_trash for all to anon, authenticated
  using (true) with check (true);

grant select, insert, update, delete on public.ny_trash to anon, authenticated;

-- 有人刪除或復原時，其他人的「最近刪除」即時更新
alter publication supabase_realtime add table public.ny_trash;
