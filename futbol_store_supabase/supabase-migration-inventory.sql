-- FÚTBOL STORE: inventario por talle + historial de movimientos.
-- Ejecutar una sola vez (es idempotente en sus objetos principales) en Supabase > SQL Editor.
-- No elimina products.stock ni products.sizes: stock queda como total sincronizado.

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  stock integer not null default 0 check (stock >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_variants_unique_size unique (product_id, size)
);

create index if not exists product_variants_product_idx
  on public.product_variants(product_id);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  size text not null,
  movement_type text not null check (movement_type in ('initial','adjustment','restock','sale','removed')),
  quantity_change integer not null,
  stock_after integer not null check (stock_after >= 0),
  reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists stock_movements_product_date_idx
  on public.stock_movements(product_id, created_at desc);

alter table public.product_variants enable row level security;
alter table public.stock_movements enable row level security;

grant select on public.product_variants to anon, authenticated;
grant insert, update, delete on public.product_variants to authenticated;
grant select on public.stock_movements to authenticated;

drop policy if exists "Public can view variants of active products" on public.product_variants;
create policy "Public can view variants of active products"
on public.product_variants for select to anon, authenticated
using (exists (
  select 1 from public.products p
  where p.id = product_variants.product_id and p.active = true
));

drop policy if exists "Admins can manage product variants" on public.product_variants;
create policy "Admins can manage product variants"
on public.product_variants for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can view stock movements" on public.stock_movements;
create policy "Admins can view stock movements"
on public.stock_movements for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Actualiza la fecha de modificación de la variante.
create or replace function public.set_variant_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists product_variants_set_updated_at on public.product_variants;
create trigger product_variants_set_updated_at
before update on public.product_variants
for each row execute function public.set_variant_updated_at();

-- Registra cada alta, ajuste o eliminación de stock. SECURITY DEFINER permite
-- que el trigger escriba el historial respetando que los clientes no puedan hacerlo directamente.
create or replace function public.record_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  delta integer;
  kind text;
  resulting_stock integer;
  product_ref uuid;
  variant_ref uuid;
  size_ref text;
begin
  if tg_op = 'INSERT' then
    delta := new.stock;
    kind := 'initial';
    resulting_stock := new.stock;
    product_ref := new.product_id;
    variant_ref := new.id;
    size_ref := new.size;
  elsif tg_op = 'UPDATE' then
    delta := new.stock - old.stock;
    if delta = 0 and new.size = old.size then
      return new;
    end if;
    kind := case when delta > 0 then 'restock' else 'adjustment' end;
    resulting_stock := new.stock;
    product_ref := new.product_id;
    variant_ref := new.id;
    size_ref := new.size;
  else
    delta := -old.stock;
    kind := 'removed';
    resulting_stock := 0;
    product_ref := old.product_id;
    variant_ref := null; -- la variante ya fue eliminada cuando se ejecuta AFTER DELETE
    size_ref := old.size;
  end if;

  insert into public.stock_movements
    (product_id, variant_id, size, movement_type, quantity_change, stock_after, reason, created_by)
  values
    (product_ref, variant_ref, size_ref, kind, delta, resulting_stock,
     case when tg_op = 'UPDATE' then 'Edición manual de inventario'
          when tg_op = 'INSERT' then 'Alta de talle en inventario'
          else 'Eliminación de talle' end,
     auth.uid());

  if tg_op = 'DELETE' then
    return old;
  else
    return new;
  end if;
end;
$$;

drop trigger if exists product_variants_record_movement on public.product_variants;
create trigger product_variants_record_movement
after insert or update or delete on public.product_variants
for each row execute function public.record_stock_movement();

-- Mantiene products.stock como total de las variantes para compatibilidad con
-- otras partes de la app o integraciones que todavía lean el campo antiguo.
create or replace function public.sync_product_stock_from_variants()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  target_id uuid;
begin
  if tg_op = 'DELETE' then target_id := old.product_id; else target_id := new.product_id; end if;
  update public.products p
  set stock = coalesce((select sum(v.stock) from public.product_variants v where v.product_id = target_id), 0)
  where p.id = target_id;
  if tg_op = 'DELETE' then
    return old;
  else
    return new;
  end if;
end;
$$;

drop trigger if exists product_variants_sync_product_stock on public.product_variants;
create trigger product_variants_sync_product_stock
after insert or update or delete on public.product_variants
for each row execute function public.sync_product_stock_from_variants();

-- IMPORTANTE: no se distribuye automáticamente el stock antiguo entre talles,
-- porque no hay forma segura de saber cuántas unidades reales hay de cada uno.
-- Cargar manualmente las variantes de cada producto desde el panel de administración.
