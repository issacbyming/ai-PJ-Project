-- 跨年行程共編：誰幾點到（/newyear/arrivals）、角色卡（/newyear/cards）。

-- 誰哪一天、幾點會到。
-- 一個人一筆，兩天的時間放在同一筆。和前面的 migration 一樣沒有登入機制，並限制欄位長度。
-- 刪掉的登記放進既有的 ny_trash（kind = 'arrival'），可以從「最近刪除」復原。

create table if not exists public.ny_arrivals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  -- 第一天（12/31 新坡）、第二天（1/1 宜蘭三星）：
  -- 空字串還沒決定、tbd 會來但時間未定、no 不會來、HH:MM 幾點到
  day1 text not null default '' check (day1 ~ '^(|tbd|no|([01][0-9]|2[0-3]):[0-5][0-9])$'),
  day2 text not null default '' check (day2 ~ '^(|tbd|no|([01][0-9]|2[0-3]):[0-5][0-9])$'),
  -- 補充，例如「搭高鐵，要人接」
  note text not null default '' check (char_length(note) <= 100),
  created_at timestamptz not null default now()
);

alter table public.ny_arrivals enable row level security;

create policy "ny_arrivals: anyone with the link can edit"
  on public.ny_arrivals for all to anon, authenticated
  using (true) with check (true);

grant select, insert, update, delete on public.ny_arrivals to anon, authenticated;

-- 有人登記或修改時，其他人的畫面即時更新
alter publication supabase_realtime add table public.ny_arrivals;

-- 角色卡：一個人一張，三個關鍵字（k1–k3）與三題 2026 回顧（a1–a3，可以空著）。
-- 刪掉的放進 ny_trash（kind = 'card'）
create table if not exists public.ny_cards (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  k1 text not null default '' check (char_length(k1) <= 20),
  k2 text not null default '' check (char_length(k2) <= 20),
  k3 text not null default '' check (char_length(k3) <= 20),
  a1 text not null default '' check (char_length(a1) <= 80),
  a2 text not null default '' check (char_length(a2) <= 80),
  a3 text not null default '' check (char_length(a3) <= 80),
  created_at timestamptz not null default now()
);

alter table public.ny_cards enable row level security;

create policy "ny_cards: anyone with the link can edit"
  on public.ny_cards for all to anon, authenticated
  using (true) with check (true);

grant select, insert, update, delete on public.ny_cards to anon, authenticated;

-- 投影的畫面靠這個即時更新
alter publication supabase_realtime add table public.ny_cards;

-- 登記的補充、角色卡的六格也要能自動翻譯：翻譯表多收這幾種
alter table public.ny_translations drop constraint if exists ny_translations_kind_check;
alter table public.ny_translations add constraint ny_translations_kind_check
  check (kind in ('item', 'slot', 'comment', 'expense', 'arrival',
                  'card-k1', 'card-k2', 'card-k3', 'card-a1', 'card-a2', 'card-a3'));
