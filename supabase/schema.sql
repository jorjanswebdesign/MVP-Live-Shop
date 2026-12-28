create table shops (id uuid primary key default gen_random_uuid(), owner_id uuid not null unique references auth.users on delete cascade,
 name text not null check (name<>''), slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'), logo_url text, gcash_qr_url text,
 live_url text, live_title text, is_live boolean not null default false, pinned_product_id uuid);
create table products (id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops on delete cascade,
 code text not null, name text not null, price numeric(10,2) not null check (price>=0), stock int not null default 0 check (stock>=0),
 photo_url text, archived boolean not null default false, created_at timestamptz default now());
alter table shops add foreign key (pinned_product_id) references products on delete set null;
create table orders (id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops on delete cascade,
 product_id uuid not null references products, buyer_name text not null check (length(buyer_name) between 1 and 80),
 phone text not null check (phone ~ '^09[0-9]{9}$'), qty int not null check (qty between 1 and 10), total numeric(12,2),
 receipt_path text not null, status text not null default 'pending' check (status in ('pending','paid','cancelled')), created_at timestamptz default now());
create table messages (id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops on delete cascade,
 name text not null check (length(name) between 1 and 30), body text not null check (length(body) between 1 and 200), created_at timestamptz default now());

-- server sets total and status, and reserves stock
create function place_order() returns trigger language plpgsql security definer set search_path=public as $$
declare p products;
begin
 update products set stock=stock-new.qty where id=new.product_id and shop_id=new.shop_id and not archived and stock>=new.qty returning * into p;
 if not found then raise exception 'Not enough stock'; end if;
 new.total:=p.price*new.qty; new.status:='pending'; new.created_at:=now(); return new;
end $$;
create trigger place_order before insert on orders for each row execute function place_order();
create function restock() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if old.status<>'pending' then raise exception 'Order already closed'; end if;
 if new.status='cancelled' then update products set stock=stock+old.qty where id=old.product_id; end if;
 return new;
end $$;
create trigger restock before update on orders for each row execute function restock();

create function owns(s uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from shops where id=s and owner_id=auth.uid()) $$;
alter table shops enable row level security; alter table products enable row level security;
alter table orders enable row level security; alter table messages enable row level security;
create policy "read shops" on shops for select using (true);
create policy "insert shop" on shops for insert with check (owner_id=auth.uid());
create policy "update shop" on shops for update using (owner_id=auth.uid()) with check (owner_id=auth.uid() and (pinned_product_id is null or exists(select 1 from products p where p.id=pinned_product_id and p.shop_id=shops.id)));
create policy "delete shop" on shops for delete using (owner_id=auth.uid());
create policy "read products" on products for select using (true);
create policy "owner products" on products for all using (owns(shop_id)) with check (owns(shop_id));
create policy "insert order" on orders for insert with check (true);
create policy "owner reads orders" on orders for select using (owns(shop_id));
create policy "owner updates orders" on orders for update using (owns(shop_id));
revoke update on orders from anon, authenticated; grant update (status) on orders to authenticated;
create policy "read chat" on messages for select using (true);
create policy "send chat" on messages for insert with check (true);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
 ('public','public',true,5242880,'{image/jpeg,image/png,image/webp}'),
 ('receipts','receipts',false,5242880,'{image/jpeg,image/png,image/webp}');
create policy "owner uploads" on storage.objects for insert to authenticated with check (bucket_id='public' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "buyer uploads receipt" on storage.objects for insert with check (bucket_id='receipts' and exists(select 1 from public.shops s where s.id::text=(storage.foldername(objects.name))[1]));
create policy "owner reads receipt" on storage.objects for select to authenticated using (bucket_id='receipts' and exists(select 1 from public.shops s where s.owner_id=auth.uid() and s.id::text=(storage.foldername(objects.name))[1]));

alter publication supabase_realtime add table shops, products, orders, messages;
