-- KreyaJewel360 integration (additive only — does not change existing catalog behaviour)

-- Optional mapping on sellable colour variants (leave blank = never touched by Kreya stock sync)
alter table public.product_color_variants
  add column if not exists kreya_sku text not null default '';

alter table public.product_color_variants
  add column if not exists kreya_inventory_id bigint;

create index if not exists product_color_variants_kreya_sku_idx
  on public.product_color_variants (kreya_sku)
  where kreya_sku <> '';

create index if not exists product_color_variants_kreya_inventory_idx
  on public.product_color_variants (kreya_inventory_id)
  where kreya_inventory_id is not null;

-- Order sync bookkeeping (Velvet order remains source of truth either way)
alter table public.orders
  add column if not exists kreya_order_id text;

alter table public.orders
  add column if not exists kreya_order_no text;

alter table public.orders
  add column if not exists kreya_sync_status text not null default '';

alter table public.orders
  add column if not exists kreya_sync_error text not null default '';

alter table public.orders
  add column if not exists kreya_synced_at timestamptz;

-- Inventory sync cursor (incremental pull from Kreya)
create table if not exists public.kreya_sync_state (
  id text primary key default 'default' check (id = 'default'),
  inventory_updated_since timestamptz,
  last_inventory_sync_at timestamptz,
  last_inventory_result jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.kreya_sync_state (id)
values ('default')
on conflict (id) do nothing;

alter table public.kreya_sync_state enable row level security;

insert into public.schema_migrations (id) values ('017_kreya_integration')
on conflict (id) do nothing;
