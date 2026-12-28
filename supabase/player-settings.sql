-- Add seller-configurable playback preferences to each MVP Live Shop.
-- Additive only: does not touch any printing-app tables.
alter table public.mls_shops
  add column if not exists player_settings jsonb not null
  default '{"autoplay":true,"autoAudio":false,"loop":true,"controls":true,"playbackRate":1}'::jsonb;
