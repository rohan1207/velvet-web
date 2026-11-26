-- Per-colour heroes + swatches on jewellery sets (card badges like products)

alter table public.product_sets
  add column if not exists colour_variants jsonb not null default '[]'::jsonb;

comment on column public.product_sets.colour_variants is
  '[{ id, label, swatch, heroUrl, gallery, isPrimary }] — set card colour badges + heroes.';

insert into public.schema_migrations (id) values ('016_set_colour_variants')
on conflict (id) do nothing;
