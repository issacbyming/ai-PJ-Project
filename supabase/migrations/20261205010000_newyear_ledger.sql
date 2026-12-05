-- 跨年行程共編（/newyear/ledger）：帳務。
-- 一家人出遊時記「誰付了什麼、多少錢、哪些人要分」，網頁自動算出最後誰該給誰多少。
-- 和前面的 migration 一樣沒有登入機制：拿到網址的人都能改，只開放這兩張表，並限制欄位長度與金額範圍。
-- 刪掉的支出放進既有的 ny_trash（kind = 'expense'），可以從「最近刪除」復原。

-- 一起分帳的人：一筆可以是一個人，也可以是一家（例如「成/寧」）
create table if not exists public.ny_people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 20),
  -- 列出來的順序，小的在前
  sort double precision not null default 0,
  created_at timestamptz not null default now()
);

-- 支出：一筆是「誰付了什麼、多少錢、哪些人要分」
create table if not exists public.ny_expenses (
  id uuid primary key default gen_random_uuid(),
  -- 花在什麼，例如「烤肉的肉」
  title text not null check (char_length(title) between 1 and 40),
  -- 新台幣整數
  amount integer not null check (amount between 1 and 1000000),
  -- 誰付的；還有支出記在這個人身上時，不能刪這個人
  payer_id uuid not null references public.ny_people (id) on delete restrict,
  -- 要分這筆的人。新增時預設勾選當下全部的人，存明確的名單，之後加人不會改到舊帳
  split_ids uuid[] not null check (cardinality(split_ids) >= 1),
  -- 記這筆的那支手機記住的名字，可以是空字串
  who text not null default '' check (char_length(who) <= 20),
  created_at timestamptz not null default now()
);

create index if not exists ny_expenses_created_at_idx on public.ny_expenses (created_at desc);

alter table public.ny_people enable row level security;
alter table public.ny_expenses enable row level security;

create policy "ny_people: anyone with the link can edit"
  on public.ny_people for all to anon, authenticated
  using (true) with check (true);

create policy "ny_expenses: anyone with the link can edit"
  on public.ny_expenses for all to anon, authenticated
  using (true) with check (true);

grant select, insert, update, delete on public.ny_people to anon, authenticated;
grant select, insert, update, delete on public.ny_expenses to anon, authenticated;

-- 有人記帳、改帳、加人時，其他人的畫面即時更新
alter publication supabase_realtime add table public.ny_people;
alter publication supabase_realtime add table public.ny_expenses;
