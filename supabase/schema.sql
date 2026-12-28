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

alter publication supabase_realtime add table public.mls_shops;
alter publication supabase_realtime add table public.mls_products;
alter publication supabase_realtime add table public.mls_orders;
alter publication supabase_realtime add table public.mls_messages;


-- Uploaded seller videos: additive setup for MVP Live Shop.
create table if not exists public.mls_videos (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.mls_shops(id) on delete cascade,
  title text not null check (length(title) between 1 and 100),
  storage_path text not null unique,
  public_url text not null,
  duration_seconds integer not null check (duration_seconds between 1 and 600),
  created_at timestamptz not null default now()
);
create index if not exists mls_videos_shop_created_idx on public.mls_videos(shop_id, created_at desc);
alter table public.mls_videos enable row level security;
drop policy if exists "mls videos owner read" on public.mls_videos;
create policy "mls videos owner read" on public.mls_videos for select to authenticated
  using (exists (select 1 from public.mls_shops s where s.id=shop_id and s.owner_id=auth.uid()));
drop policy if exists "mls videos owner insert" on public.mls_videos;
create policy "mls videos owner insert" on public.mls_videos for insert to authenticated
  with check (exists (select 1 from public.mls_shops s where s.id=shop_id and s.owner_id=auth.uid()));
drop policy if exists "mls videos owner delete" on public.mls_videos;
create policy "mls videos owner delete" on public.mls_videos for delete to authenticated
  using (exists (select 1 from public.mls_shops s where s.id=shop_id and s.owner_id=auth.uid()));

-- Enforce the five-video quota per client account (shop owner), not just per row/session.
-- This remains account-scoped even if an account is later allowed to own multiple shops.
create or replace function public.mls_limit_shop_videos() returns trigger
language plpgsql security definer set search_path=public as $mls_limit$
declare
  v_owner_id uuid;
  v_video_count integer;
begin
  select s.owner_id into v_owner_id
  from public.mls_shops s
  where s.id = new.shop_id;

  if v_owner_id is null or v_owner_id is distinct from auth.uid() then
    raise exception 'You can only upload videos to your own client account.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));

  select count(*) into v_video_count
  from public.mls_videos v
  join public.mls_shops s on s.id = v.shop_id
  where s.owner_id = v_owner_id;

  if v_video_count >= 5 then
    raise exception 'A client account can store up to 5 videos. Delete one before uploading another.';
  end if;

  return new;
end $mls_limit$;
drop trigger if exists mls_video_limit on public.mls_videos;
create trigger mls_video_limit before insert on public.mls_videos
for each row execute function public.mls_limit_shop_videos();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('mls-videos','mls-videos',true,52428800,'{video/mp4,video/webm,video/quicktime}')
on conflict (id) do update set public=true, file_size_limit=52428800,
  allowed_mime_types='{video/mp4,video/webm,video/quicktime}';
drop policy if exists "mls video owner upload" on storage.objects;
create policy "mls video owner upload" on storage.objects for insert to authenticated
with check (bucket_id='mls-videos' and (storage.foldername(name))[1]=auth.uid()::text
  and exists (select 1 from public.mls_shops s where s.id::text=(storage.foldername(name))[2] and s.owner_id=auth.uid()));
drop policy if exists "mls video owner delete" on storage.objects;
create policy "mls video owner delete" on storage.objects for delete to authenticated
using (bucket_id='mls-videos' and (storage.foldername(name))[1]=auth.uid()::text
  and exists (select 1 from public.mls_shops s where s.id::text=(storage.foldername(name))[2] and s.owner_id=auth.uid()));
