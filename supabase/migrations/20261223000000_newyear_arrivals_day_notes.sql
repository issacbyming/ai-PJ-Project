-- 誰幾點到：補充改成兩天各一格，宜蘭那天多一個「跟大家一起過去」。

-- 既有的 note 當第一天的補充；note2 是第二天（宜蘭三星）的補充
alter table public.ny_arrivals add column if not exists note2 text not null default ''
  check (char_length(note2) <= 100);

-- day2 多收 group：跟大家一起從新坡過去，不用填幾點到
alter table public.ny_arrivals drop constraint if exists ny_arrivals_day2_check;
alter table public.ny_arrivals add constraint ny_arrivals_day2_check
  check (day2 ~ '^(|tbd|no|group|([01][0-9]|2[0-3]):[0-5][0-9])$');

-- 第二天的補充也要自動翻譯
alter table public.ny_translations drop constraint if exists ny_translations_kind_check;
alter table public.ny_translations add constraint ny_translations_kind_check
  check (kind in ('item', 'slot', 'comment', 'expense', 'arrival', 'arrival-2',
                  'card-k1', 'card-k2', 'card-k3', 'card-a1', 'card-a2', 'card-a3'));
