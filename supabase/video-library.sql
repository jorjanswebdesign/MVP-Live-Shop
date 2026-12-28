-- Run this migration in Supabase SQL Editor. Safe to rerun.
-- Adds a public read-only gallery for videos belonging to a shop.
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
drop policy if exists "mls videos public gallery read" on public.mls_videos;
create policy "mls videos public gallery read" on public.mls_videos for select to anon, authenticated
  using (exists (select 1 from public.mls_shops s where s.id=shop_id));
drop policy if exists "mls videos owner insert" on public.mls_videos;
create policy "mls videos owner insert" on public.mls_videos for insert to authenticated
  with check (exists (select 1 from public.mls_shops s where s.id=shop_id and s.owner_id=auth.uid()));
drop policy if exists "mls videos owner delete" on public.mls_videos;
create policy "mls videos owner delete" on public.mls_videos for delete to authenticated
  using (exists (select 1 from public.mls_shops s where s.id=shop_id and s.owner_id=auth.uid()));

create or replace function public.mls_limit_shop_videos() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.shop_id::text, 0));
  if (select count(*) from public.mls_videos where shop_id=new.shop_id) >= 5 then
    raise exception 'A shop can store up to 5 videos. Delete one before uploading another.';
  end if;
  return new;
end $$;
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
