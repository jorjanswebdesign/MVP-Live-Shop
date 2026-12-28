-- Run this migration in Supabase SQL Editor. Safe to rerun.
-- Adds a private seller video library. Public shops only play the seller-selected live_url.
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
-- Remove the old public gallery policy if it exists; only the shop owner may list library videos.
drop policy if exists "mls videos public gallery read" on public.mls_videos;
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
