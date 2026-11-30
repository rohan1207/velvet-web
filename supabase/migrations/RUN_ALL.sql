-- Velvet Shell commerce schema (Supabase Postgres)
-- Run in Supabase SQL Editor or via supabase db push

create extension if not exists "pgcrypto";

-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  first_name text default '',
  last_name text default '',
  phone text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text default 'Home',
  full_name text not null,
  phone text not null,
  line1 text not null,
  line2 text default '',
  city text not null,
  state text not null,
  postal text not null,
  country text not null default 'India',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists addresses_user_id_idx on public.addresses (user_id);

create table if not exists public.collections (
  slug text primary key,
  name text not null,
  line text default ''
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  collection_slug text references public.collections (slug),
  category text not null,
  price integer not null check (price >= 0),
  limited boolean not null default false,
  made_to_order boolean not null default false,
  badge text default '',
  description text default '',
  story text default '',
  care text default '',
  image_url text not null,
  hover_image_url text,
  details jsonb not null default '[]'::jsonb,
  gallery jsonb not null default '[]'::jsonb,
  metals jsonb not null default '[]'::jsonb,
  sizes jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category);
create index if not exists products_collection_idx on public.products (collection_slug);
create index if not exists products_active_idx on public.products (active);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  size text not null,
  metal text not null,
  price_override integer,
  created_at timestamptz not null default now(),
  unique (product_id, size, metal)
);

create table if not exists public.inventory (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  stock integer not null default 0 check (stock >= 0),
  reserved integer not null default 0 check (reserved >= 0),
  low_stock_threshold integer not null default 3,
  updated_at timestamptz not null default now()
);

create table if not exists public.wishlists (
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_slug text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, product_slug)
);

create type public.order_status as enum (
  'pending_payment',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded'
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references public.profiles (id) on delete set null,
  email text not null,
  status public.order_status not null default 'pending_payment',
  subtotal integer not null check (subtotal >= 0),
  shipping_fee integer not null default 0,
  total integer not null check (total >= 0),
  currency text not null default 'INR',
  shipping jsonb not null default '{}'::jsonb,
  razorpay_order_id text unique,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_id_idx on public.orders (user_id);
create index if not exists orders_status_idx on public.orders (status);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_slug text not null,
  product_name text not null,
  image_url text,
  size text not null,
  metal text not null,
  unit_price integer not null,
  qty integer not null check (qty > 0),
  line_total integer not null,
  variant_id uuid references public.product_variants (id) on delete set null
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);

create type public.payment_status as enum (
  'created',
  'authorized',
  'captured',
  'failed',
  'refunded'
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  razorpay_order_id text,
  razorpay_payment_id text unique,
  razorpay_signature text,
  amount integer not null,
  currency text not null default 'INR',
  status public.payment_status not null default 'created',
  raw jsonb default '{}'::jsonb,
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  slug text primary key,
  title text not null,
  eyebrow text default '',
  excerpt text default '',
  body jsonb not null default '[]'::jsonb,
  image_url text,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  image_url text not null,
  alt text default '',
  href text default '/',
  sort_order integer not null default 0,
  active boolean not null default true
);

-- Auto profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mark paid + decrement stock (idempotent via payments.idempotency_key)
create or replace function public.fulfill_paid_order(
  p_order_id uuid,
  p_payment_id text,
  p_signature text,
  p_idempotency_key text,
  p_raw jsonb default '{}'::jsonb
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_item record;
  v_available integer;
begin
  if exists (select 1 from public.payments where idempotency_key = p_idempotency_key) then
    select * into v_order from public.orders where id = p_order_id;
    return v_order;
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status = 'paid' then
    return v_order;
  end if;

  for v_item in
    select * from public.order_items where order_id = p_order_id
  loop
    if v_item.variant_id is null then
      continue;
    end if;

    select (stock - reserved) into v_available
    from public.inventory
    where variant_id = v_item.variant_id
    for update;

    if v_available is null then
      raise exception 'Missing inventory for variant %', v_item.variant_id;
    end if;

    if v_available < v_item.qty then
      raise exception 'Insufficient stock for %', v_item.product_slug;
    end if;

    update public.inventory
    set stock = stock - v_item.qty,
        updated_at = now()
    where variant_id = v_item.variant_id;
  end loop;

  update public.orders
  set status = 'paid',
      updated_at = now()
  where id = p_order_id
  returning * into v_order;

  insert into public.payments (
    order_id,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    amount,
    currency,
    status,
    raw,
    idempotency_key
  ) values (
    p_order_id,
    v_order.razorpay_order_id,
    p_payment_id,
    p_signature,
    v_order.total,
    v_order.currency,
    'captured',
    p_raw,
    p_idempotency_key
  );

  return v_order;
end;
$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.inventory enable row level security;
alter table public.wishlists enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.collections enable row level security;
alter table public.blog_posts enable row level security;
alter table public.banners enable row level security;

-- Public read catalog
create policy "Public read products" on public.products for select using (active = true);
create policy "Public read variants" on public.product_variants for select using (true);
create policy "Public read inventory" on public.inventory for select using (true);
create policy "Public read collections" on public.collections for select using (true);
create policy "Public read blogs" on public.blog_posts for select using (published_at is not null);
create policy "Public read banners" on public.banners for select using (active = true);

-- Profile: own row
create policy "Users read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);

-- Addresses
create policy "Users manage own addresses" on public.addresses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Wishlists
create policy "Users manage own wishlist" on public.wishlists
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Orders: read own
create policy "Users read own orders" on public.orders for select using (auth.uid() = user_id);
create policy "Users read own order items" on public.order_items for select
  using (exists (
    select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()
  ));
create policy "Users read own payments" on public.payments for select
  using (exists (
    select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()
  ));

-- Service role bypasses RLS for webhooks / admin inserts
-- Auth hardening: roles, phone lookup, password-reset OTP codes

alter table public.profiles
  add column if not exists role text not null default 'customer',
  add column if not exists full_name text default '',
  add column if not exists phone_normalized text default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_role_check'
  ) then
    alter table public.profiles
      add constraint profiles_role_check
      check (role in ('customer', 'admin'));
  end if;
end $$;

-- Keep first/last in sync when full_name is provided
update public.profiles
set full_name = trim(concat_ws(' ', nullif(first_name, ''), nullif(last_name, '')))
where coalesce(full_name, '') = ''
  and (coalesce(first_name, '') <> '' or coalesce(last_name, '') <> '');

create unique index if not exists profiles_phone_normalized_uidx
  on public.profiles (phone_normalized)
  where phone_normalized is not null and phone_normalized <> '';

create index if not exists profiles_email_lower_idx
  on public.profiles (lower(email));

create table if not exists public.password_reset_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists password_reset_codes_user_id_idx
  on public.password_reset_codes (user_id);

create index if not exists password_reset_codes_email_idx
  on public.password_reset_codes (lower(email));

alter table public.password_reset_codes enable row level security;
-- No public policies: only service role reads/writes OTP rows.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full text;
  v_first text;
  v_last text;
  v_phone text;
  v_phone_norm text;
  v_role text;
begin
  v_full := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), '');
  v_first := coalesce(nullif(trim(new.raw_user_meta_data->>'first_name'), ''), '');
  v_last := coalesce(nullif(trim(new.raw_user_meta_data->>'last_name'), ''), '');
  v_phone := coalesce(nullif(trim(new.raw_user_meta_data->>'phone'), ''), '');
  v_phone_norm := coalesce(nullif(trim(new.raw_user_meta_data->>'phone_normalized'), ''), '');
  v_role := coalesce(nullif(trim(new.raw_user_meta_data->>'role'), ''), 'customer');

  if v_full = '' and (v_first <> '' or v_last <> '') then
    v_full := trim(concat_ws(' ', nullif(v_first, ''), nullif(v_last, '')));
  end if;

  if v_first = '' and v_full <> '' then
    v_first := split_part(v_full, ' ', 1);
    v_last := nullif(trim(substr(v_full, length(v_first) + 1)), '');
  end if;

  if v_role not in ('customer', 'admin') then
    v_role := 'customer';
  end if;

  insert into public.profiles (
    id, email, first_name, last_name, full_name, phone, phone_normalized, role
  ) values (
    new.id,
    new.email,
    coalesce(v_first, ''),
    coalesce(v_last, ''),
    coalesce(v_full, ''),
    v_phone,
    v_phone_norm,
    v_role
  )
  on conflict (id) do update set
    email = excluded.email,
    first_name = coalesce(nullif(excluded.first_name, ''), public.profiles.first_name),
    last_name = coalesce(nullif(excluded.last_name, ''), public.profiles.last_name),
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    phone = coalesce(nullif(excluded.phone, ''), public.profiles.phone),
    phone_normalized = coalesce(nullif(excluded.phone_normalized, ''), public.profiles.phone_normalized),
    role = case
      when excluded.role = 'admin' then 'admin'
      else public.profiles.role
    end,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role check via security definer to avoid RLS recursion on profiles.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "Admins read profiles" on public.profiles;
create policy "Admins read profiles" on public.profiles
  for select using (public.is_admin());


-- 008_product_customization
-- Product customization prompts (admin-defined) + order line answers

alter table public.product_families
  add column if not exists customization_enabled boolean not null default false;

alter table public.product_families
  add column if not exists customization_fields jsonb not null default '[]'::jsonb;

comment on column public.product_families.customization_enabled is
  'When true, storefront asks shoppers for the fields in customization_fields.';

comment on column public.product_families.customization_fields is
  'Array of { id, label, inputType: text|number|textarea, required, placeholder }.';

alter table public.order_items
  add column if not exists customization jsonb not null default '[]'::jsonb;

comment on column public.order_items.customization is
  'Shopper answers: array of { id, label, value }.';


-- 009_finish_label
-- Separate metal finish from gem/stone colour on variants

alter table public.product_color_variants
  add column if not exists finish_label text not null default '925 Silver';

alter table public.product_families
  add column if not exists has_finish_variants boolean not null default false;

update public.product_color_variants
set finish_label = case
  when lower(coalesce(finish_label, '')) in ('925 silver', '18k gold-plated') then finish_label
  when lower(coalesce(color_label, '')) ~ 'gold' then '18K Gold-Plated'
  when lower(coalesce(color_label, '')) ~ 'silver|925|sterling' then '925 Silver'
  when lower(coalesce(material, '')) ~ 'gold' then '18K Gold-Plated'
  when lower(coalesce(material, '')) ~ 'silver|925|sterling' then '925 Silver'
  else '925 Silver'
end;

update public.product_color_variants
set
  color_label = 'Default',
  color_swatch = '#C5C5C5'
where lower(trim(color_label)) ~ '^(silver|gold|sterling[[:space:]]*silver|18k([[:space:]]*gold)?([[:space:]]*plated)?|925([[:space:]]*silver)?|s925)$';

update public.product_color_variants
set material = finish_label
where coalesce(trim(material), '') = ''
   or lower(material) ~ 'silver|gold|925|sterling|plated';

update public.product_families f
set has_finish_variants = true
where exists (
  select 1
  from public.product_color_variants v
  where v.family_id = f.id
  group by v.family_id
  having count(distinct v.finish_label) > 1
);

insert into public.schema_migrations (id) values ('009_finish_label')
on conflict (id) do nothing;

-- 011_order_item_sku
-- Persist product / variant identity on order lines for inventory & ops
alter table public.order_items
  add column if not exists sku text not null default '';

alter table public.order_items
  add column if not exists color_label text not null default '';

comment on column public.order_items.sku is
  'Catalogue SKU (e.g. LFJB0324) captured at checkout for inventory matching.';

comment on column public.order_items.color_label is
  'Colour / finish label of the variant at checkout (Gold, Silver, …).';

create index if not exists order_items_sku_idx on public.order_items (sku);

insert into public.schema_migrations (id) values ('011_order_item_sku')
on conflict (id) do nothing;

-- 014_gift_options
create table if not exists public.store_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.store_settings enable row level security;

drop policy if exists "Public read store settings" on public.store_settings;
create policy "Public read store settings"
  on public.store_settings for select
  using (true);

insert into public.store_settings (key, value)
values (
  'gift_options',
  '{
    "giftWrapEnabled": true,
    "giftWrapFee": 25,
    "giftWrapLabel": "Gift wrap?",
    "giftWrapDescription": "Ribbon-tied packaging — a soft finishing touch for someone special.",
    "messageEnabled": true,
    "messageLabel": "Add a custom message?",
    "messageDescription": "We will include a short note with your order.",
    "messageMaxLength": 200,
    "messagePlaceholder": "Write a short note…"
  }'::jsonb
)
on conflict (key) do nothing;

alter table public.orders
  add column if not exists gift_wrap boolean not null default false;

alter table public.orders
  add column if not exists gift_wrap_fee integer not null default 0
    check (gift_wrap_fee >= 0);

alter table public.orders
  add column if not exists gift_message text not null default '';

comment on column public.orders.gift_wrap is 'Whether gift wrap was selected at checkout.';
comment on column public.orders.gift_wrap_fee is 'INR fee charged for gift wrap (usually 25).';
comment on column public.orders.gift_message is 'Optional gift note included with the order.';

insert into public.schema_migrations (id) values ('014_gift_options')
on conflict (id) do nothing;

-- 015 homepage complete look (also in 015_homepage_complete_look.sql)
create table if not exists public.homepage_complete_look (
  id text primary key default 'default' check (id = 'default'),
  eyebrow text not null default 'The edit',
  title text not null default 'Shop the Complete Look',
  line text not null default 'Tap the lights on each look — then open the matching set beside it.',
  looks jsonb not null default '[]'::jsonb,
  featured_set_slugs jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.homepage_complete_look enable row level security;

drop policy if exists "Public read homepage complete look" on public.homepage_complete_look;
create policy "Public read homepage complete look"
  on public.homepage_complete_look for select
  using (true);

insert into public.schema_migrations (id) values ('015_homepage_complete_look')
on conflict (id) do nothing;

-- 016 set colour variants (also in 016_set_colour_variants.sql)
alter table public.product_sets
  add column if not exists colour_variants jsonb not null default '[]'::jsonb;

insert into public.schema_migrations (id) values ('016_set_colour_variants')
on conflict (id) do nothing;

-- 017 KreyaJewel360 (also in 017_kreya_integration.sql) — additive only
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

