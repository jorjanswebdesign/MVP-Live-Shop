-- MVP Live Shop customer accounts and buyer dashboard
-- Additive migration; keeps seller accounts and existing seller dashboard separate.

create table if not exists public.mls_customer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  avatar_url text,
  updated_at timestamptz not null default now()
);

alter table public.mls_customer_profiles enable row level security;
drop policy if exists "customers read own profile" on public.mls_customer_profiles;
create policy "customers read own profile" on public.mls_customer_profiles
  for select to authenticated using (id = auth.uid());
drop policy if exists "customers insert own profile" on public.mls_customer_profiles;
create policy "customers insert own profile" on public.mls_customer_profiles
  for insert to authenticated with check (id = auth.uid());
drop policy if exists "customers update own profile" on public.mls_customer_profiles;
create policy "customers update own profile" on public.mls_customer_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

alter table public.mls_orders
  add column if not exists customer_id uuid references auth.users(id) on delete set null;

drop policy if exists "mls insert order" on public.mls_orders;
create policy "authenticated customer places order" on public.mls_orders
  for insert to authenticated
  with check (customer_id = auth.uid());

drop policy if exists "customer reads own orders" on public.mls_orders;
create policy "customer reads own orders" on public.mls_orders
  for select to authenticated
  using (customer_id = auth.uid());

-- Public avatar URLs are intended for display; uploads remain restricted to the owner folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mls-customer-avatars', 'mls-customer-avatars', true, 5242880, '{image/jpeg,image/png,image/webp}')
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = '{image/jpeg,image/png,image/webp}';

drop policy if exists "customer avatar owner upload" on storage.objects;
create policy "customer avatar owner upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'mls-customer-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "customer avatar owner update" on storage.objects;
create policy "customer avatar owner update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'mls-customer-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'mls-customer-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "customer avatar owner delete" on storage.objects;
create policy "customer avatar owner delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'mls-customer-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

grant select, insert, update on public.mls_customer_profiles to authenticated;
grant select, insert on public.mls_orders to authenticated;
