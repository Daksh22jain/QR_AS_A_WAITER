-- ============================================================================
-- QR Restaurant SaaS - Multi-Tenant Schema, RLS Policies, Realtime & Storage
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
create type public.restaurant_status as enum ('pending', 'active', 'suspended');
create type public.staff_role as enum ('owner', 'admin', 'kitchen');
create type public.order_status as enum (
  'pending_payment',
  'placed',
  'accepted',
  'preparing',
  'ready',
  'served',
  'cancelled'
);
create type public.payment_method as enum ('online', 'cash');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');

-- ----------------------------------------------------------------------------
-- Tables
-- ----------------------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  address text,
  phone text,
  logo_url text,
  cover_url text,
  currency text not null default 'INR',
  tax_rate numeric(5, 2) not null default 5.00 check (tax_rate >= 0 and tax_rate <= 50),
  status public.restaurant_status not null default 'pending',
  owner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create table public.restaurant_staff (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  full_name text not null,
  role public.staff_role not null default 'kitchen',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, email),
  unique (restaurant_id, user_id)
);

create table public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number text not null,
  table_code text not null,
  capacity int not null default 4 check (capacity > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, table_code),
  unique (restaurant_id, table_number)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text,
  price_paise int not null check (price_paise >= 0),
  image_url text,
  is_veg boolean not null default true,
  is_available boolean not null default true,
  prep_time_mins int not null default 15 check (prep_time_mins >= 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid references public.restaurant_tables(id) on delete set null,
  table_number_snapshot text,
  order_number text not null,
  guest_session_id text not null,
  customer_name text,
  customer_phone text,
  special_instructions text,
  status public.order_status not null default 'placed',
  payment_method public.payment_method not null default 'cash',
  payment_status public.payment_status not null default 'pending',
  subtotal_paise int not null check (subtotal_paise >= 0),
  tax_paise int not null default 0 check (tax_paise >= 0),
  total_paise int not null check (total_paise >= 0),
  razorpay_order_id text,
  razorpay_payment_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,
  unit_price_paise int not null check (unit_price_paise >= 0),
  quantity int not null check (quantity > 0),
  notes text,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,
  razorpay_order_id text,
  razorpay_payment_id text unique,
  razorpay_signature text,
  amount_paise int not null check (amount_paise >= 0),
  status public.payment_status not null default 'pending',
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------
create index idx_restaurants_slug on public.restaurants(slug);
create index idx_restaurants_status on public.restaurants(status);
create index idx_staff_restaurant_user on public.restaurant_staff(restaurant_id, user_id);
create index idx_staff_email on public.restaurant_staff(email);
create index idx_tables_restaurant on public.restaurant_tables(restaurant_id);
create index idx_categories_restaurant on public.categories(restaurant_id, sort_order);
create index idx_menu_items_restaurant on public.menu_items(restaurant_id, category_id, is_available);
create index idx_orders_restaurant_status on public.orders(restaurant_id, status, created_at desc);
create index idx_orders_guest_session on public.orders(guest_session_id, created_at desc);
create index idx_orders_razorpay_order on public.orders(razorpay_order_id);
create index idx_order_items_order on public.order_items(order_id);
create index idx_payments_order on public.payments(order_id);

-- ----------------------------------------------------------------------------
-- Triggers (updated_at)
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_restaurants_updated_at
before update on public.restaurants
for each row execute function public.handle_updated_at();

create trigger set_menu_items_updated_at
before update on public.menu_items
for each row execute function public.handle_updated_at();

create trigger set_orders_updated_at
before update on public.orders
for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- Security Definer RLS Helpers (Prevents RLS recursion)
-- ----------------------------------------------------------------------------
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.platform_admins
    where user_id = auth.uid()
  );
$$;

create or replace function public.is_restaurant_member(
  p_restaurant_id uuid,
  p_roles public.staff_role[] default array['owner', 'admin', 'kitchen']::public.staff_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.restaurant_staff rs
    where rs.restaurant_id = p_restaurant_id
      and rs.user_id = auth.uid()
      and rs.is_active = true
      and rs.role = any(p_roles)
  );
$$;

-- ----------------------------------------------------------------------------
-- Enable Row Level Security
-- ----------------------------------------------------------------------------
alter table public.restaurants enable row level security;
alter table public.platform_admins enable row level security;
alter table public.restaurant_staff enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;

-- ----------------------------------------------------------------------------
-- RLS Policies
-- ----------------------------------------------------------------------------

-- platform_admins
create policy "Super admins can view platform_admins"
on public.platform_admins for select
using (public.is_super_admin());

-- restaurants
create policy "Public can read active restaurants"
on public.restaurants for select
using (status = 'active');

create policy "Members can read their own restaurant"
on public.restaurants for select
using (public.is_restaurant_member(id));

create policy "Super admins have full access to restaurants"
on public.restaurants for all
using (public.is_super_admin())
with check (public.is_super_admin());

create policy "Owners and admins can update their restaurant"
on public.restaurants for update
using (public.is_restaurant_member(id, array['owner', 'admin']::public.staff_role[]))
with check (public.is_restaurant_member(id, array['owner', 'admin']::public.staff_role[]));

-- restaurant_staff
create policy "Members can view staff in their restaurant"
on public.restaurant_staff for select
using (public.is_restaurant_member(restaurant_id) or user_id = auth.uid());

create policy "Owners and admins can manage restaurant staff"
on public.restaurant_staff for all
using (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]))
with check (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]));

create policy "Super admins can manage all staff"
on public.restaurant_staff for all
using (public.is_super_admin())
with check (public.is_super_admin());

-- restaurant_tables
create policy "Public can read active tables of active restaurants"
on public.restaurant_tables for select
using (
  is_active = true
  and exists (
    select 1 from public.restaurants r
    where r.id = restaurant_id and r.status = 'active'
  )
);

create policy "Members can view all tables of their restaurant"
on public.restaurant_tables for select
using (public.is_restaurant_member(restaurant_id));

create policy "Owners and admins can manage tables"
on public.restaurant_tables for all
using (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]))
with check (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]));

create policy "Super admins can manage all tables"
on public.restaurant_tables for all
using (public.is_super_admin())
with check (public.is_super_admin());

-- categories
create policy "Public can read active categories of active restaurants"
on public.categories for select
using (
  is_active = true
  and exists (
    select 1 from public.restaurants r
    where r.id = restaurant_id and r.status = 'active'
  )
);

create policy "Members can view all categories of their restaurant"
on public.categories for select
using (public.is_restaurant_member(restaurant_id));

create policy "Owners and admins can manage categories"
on public.categories for all
using (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]))
with check (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]));

create policy "Super admins can manage all categories"
on public.categories for all
using (public.is_super_admin())
with check (public.is_super_admin());

-- menu_items
create policy "Public can read available menu items of active restaurants"
on public.menu_items for select
using (
  exists (
    select 1 from public.restaurants r
    where r.id = restaurant_id and r.status = 'active'
  )
);

create policy "Members can view all menu items of their restaurant"
on public.menu_items for select
using (public.is_restaurant_member(restaurant_id));

create policy "Staff can update availability or manage menu items"
on public.menu_items for all
using (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]))
with check (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]));

create policy "Super admins can manage all menu items"
on public.menu_items for all
using (public.is_super_admin())
with check (public.is_super_admin());

-- orders (Guest creation & guest reads go through validated Next.js API routes; staff use RLS directly)
create policy "Restaurant staff can view their restaurant orders"
on public.orders for select
using (public.is_restaurant_member(restaurant_id));

create policy "Restaurant staff can update their restaurant orders"
on public.orders for update
using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));

create policy "Super admins can manage all orders"
on public.orders for all
using (public.is_super_admin())
with check (public.is_super_admin());

-- order_items
create policy "Restaurant staff can view their restaurant order items"
on public.order_items for select
using (public.is_restaurant_member(restaurant_id));

create policy "Super admins can manage all order items"
on public.order_items for all
using (public.is_super_admin())
with check (public.is_super_admin());

-- payments
create policy "Restaurant owners and admins can view their payments"
on public.payments for select
using (public.is_restaurant_member(restaurant_id, array['owner', 'admin']::public.staff_role[]));

create policy "Super admins can manage all payments"
on public.payments for all
using (public.is_super_admin())
with check (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Realtime Publication
-- ----------------------------------------------------------------------------
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;

-- ----------------------------------------------------------------------------
-- Storage Bucket for Menu Images & Restaurant Branding
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('menu-images', 'menu-images', true)
on conflict (id) do nothing;

create policy "Public can view menu images"
on storage.objects for select
using (bucket_id = 'menu-images');

create policy "Restaurant admins can upload menu images to their folder"
on storage.objects for insert
with check (
  bucket_id = 'menu-images'
  and auth.role() = 'authenticated'
  and public.is_restaurant_member(
    (storage.foldername(name))[1]::uuid,
    array['owner', 'admin']::public.staff_role[]
  )
);

create policy "Restaurant admins can update their menu images"
on storage.objects for update
using (
  bucket_id = 'menu-images'
  and auth.role() = 'authenticated'
  and public.is_restaurant_member(
    (storage.foldername(name))[1]::uuid,
    array['owner', 'admin']::public.staff_role[]
  )
);

create policy "Restaurant admins can delete their menu images"
on storage.objects for delete
using (
  bucket_id = 'menu-images'
  and auth.role() = 'authenticated'
  and public.is_restaurant_member(
    (storage.foldername(name))[1]::uuid,
    array['owner', 'admin']::public.staff_role[]
  )
);
