-- MVP Live Shop isolated schema. Does not alter the printing app's existing tables.
create table mls_shops (id uuid primary key default gen_random_uuid(), owner_id uuid not null unique references auth.users on delete cascade,
 name text not null check (name<>''), slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'), logo_url text, gcash_qr_url text,
 live_url text, live_title text, is_live boolean not null default false, pinned_product_id uuid);
create table mls_products (id uuid primary key default gen_random_uuid(), shop_id uuid not null references mls_shops on delete cascade,
 code text not null, name text not null, price numeric(10,2) not null check (price>=0), stock int not null default 0 check (stock>=0),
 photo_url text, archived boolean not null default false, created_at timestamptz default now());
alter table mls_shops add foreign key (pinned_product_id) references mls_products on delete set null;
create table mls_orders (id uuid primary key default gen_random_uuid(), shop_id uuid not null references mls_shops on delete cascade,
 product_id uuid not null references mls_products, buyer_name text not null check (length(buyer_name) between 1 and 80),
 phone text not null check (phone ~ '^09[0-9]{9}$'), qty int not null check (qty between 1 and 10), total numeric(12,2),
 receipt_path text not null, status text not null default 'pending' check (status in ('pending','paid','cancelled')), created_at timestamptz default now());
create table mls_messages (id uuid primary key default gen_random_uuid(), shop_id uuid not null references mls_shops on delete cascade,
 name text not null check (length(name) between 1 and 30), body text not null check (length(body) between 1 and 200), created_at timestamptz default now());

-- server sets total and status, and reserves stock
create function mls_place_order() returns trigger language plpgsql security definer set search_path=public as $$
declare p mls_products;
begin
 update mls_products set stock=stock-new.qty where id=new.product_id and shop_id=new.shop_id and not archived and stock>=new.qty returning * into p;
 if not found then raise exception 'Not enough stock'; end if;
 new.total:=p.price*new.qty; new.status:='pending'; new.created_at:=now(); return new;
end $$;
create trigger mls_place_order before insert on mls_orders for each row execute function mls_place_order();
create function mls_restock() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if old.status<>'pending' then raise exception 'Order already closed'; end if;
 if new.status='cancelled' then update mls_products set stock=stock+old.qty where id=old.product_id; end if;
 return new;
end $$;
create trigger mls_restock before update on mls_orders for each row execute function mls_restock();

create function mls_owns(s uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from mls_shops where id=s and owner_id=auth.uid()) $$;
alter table mls_shops enable row level security; alter table mls_products enable row level security;
alter table mls_orders enable row level security; alter table mls_messages enable row level security;
create policy "read mls_shops" on mls_shops for select using (true);
create policy "mls insert shop" on mls_shops for insert with check (owner_id=auth.uid());
create policy "mls update shop" on mls_shops for update using (owner_id=auth.uid()) with check (owner_id=auth.uid() and (pinned_product_id is null or exists(select 1 from mls_products p where p.id=pinned_product_id and p.shop_id=mls_shops.id)));
create policy "mls delete shop" on mls_shops for delete using (owner_id=auth.uid());
create policy "read mls_products" on mls_products for select using (true);
create policy "owner mls_products" on mls_products for all using (mls_owns(shop_id)) with check (mls_owns(shop_id));
create policy "mls insert order" on mls_orders for insert with check (true);
create policy "owner reads mls_orders" on mls_orders for select using (mls_owns(shop_id));
create policy "owner updates mls_orders" on mls_orders for update using (mls_owns(shop_id));
revoke update on mls_orders from anon, authenticated; grant update (status) on mls_orders to authenticated;
create policy "mls read chat" on mls_messages for select using (true);
create policy "mls send chat" on mls_messages for insert with check (true);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
 ('mls-public','mls-public',true,5242880,'{image/jpeg,image/png,image/webp}'),
 ('mls-receipts','mls-receipts',false,5242880,'{image/jpeg,image/png,image/webp}') on conflict (id) do nothing;
create policy "mls owner uploads" on storage.objects for insert to authenticated with check (bucket_id='mls-public' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "mls buyer uploads receipt" on storage.objects for insert with check (bucket_id='mls-receipts' and exists(select 1 from public.mls_shops s where s.id::text=(storage.foldername(objects.name))[1]));
create policy "mls owner reads receipt" on storage.objects for select to authenticated using (bucket_id='mls-receipts' and exists(select 1 from public.mls_shops s where s.owner_id=auth.uid() and s.id::text=(storage.foldername(objects.name))[1]));

do $ begin alter publication supabase_realtime add table public.mls_shops; exception when duplicate_object then null; end $;
do $ begin alter publication supabase_realtime add table public.mls_products; exception when duplicate_object then null; end $;
do $ begin alter publication supabase_realtime add table public.mls_orders; exception when duplicate_object then null; end $;
do $ begin alter publication supabase_realtime add table public.mls_messages; exception when duplicate_object then null; end $;
