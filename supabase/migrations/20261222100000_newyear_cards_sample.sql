-- 跨伴清單：這張是不是先幫忙隨機寫的範例（還沒有人改過）。
-- 本人存檔後變成 false；範例在清單上標「待本人更新」，投影只顯示名字。
alter table public.ny_cards add column if not exists is_sample boolean not null default false;
