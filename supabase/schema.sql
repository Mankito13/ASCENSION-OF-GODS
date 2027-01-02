-- ============================================================================
-- ASCENSION OF GODS — Supabase PostgreSQL Production Schema (Phase 2)
-- Supports: Android (Google Play Store), Web Shop (Wompi/MercadoPago/Stripe),
--           and PC (Steam / Epic Games Store) with Cross-Save & RLS Security.
--
-- How to apply:
--   1. Create a free project at https://supabase.com
--   2. Enable "Anonymous Sign-Ins" & "Email" in Authentication -> Providers
--   3. Paste this entire file into SQL Editor -> Run
--   4. Copy your Project URL & anon key into `.env` (see `.env.example`)
-- ============================================================================

-- 1) Public player profile & human-friendly Player ID (e.g. AOG-7F4K-92Q1)
create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  player_code text not null unique,
  email text,
  display_name text not null default 'Héroe del Panteón',
  platform_origin text not null default 'web',
  play_games_id text unique,
  steam_id text unique,
  epic_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.player_profiles add column if not exists email text;

-- 2) Authoritative Cloud Save blob (offline-first sync with monotonic save_revision)
create table if not exists public.player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 2,
  save_revision integer not null default 1,
  save_data jsonb not null,
  entitlements jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3) Verified purchase receipts (Google Play Billing, RevenueCat, Web Shop, Steam, Epic)
--    Unique constraint on (provider, external_tx_id) guarantees idempotency (no double-grants!).
create table if not exists public.purchase_receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null, -- 'google_play' | 'revenuecat' | 'web_wompi' | 'web_mercadopago' | 'web_stripe' | 'steam' | 'epic'
  external_tx_id text not null,
  product_id text not null,
  amount_cents integer not null default 0,
  currency text not null default 'USD',
  status text not null default 'verified', -- 'verified' | 'refunded' | 'revoked'
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  unique (provider, external_tx_id)
);

-- 4) Player Inbox: delivers Web Shop purchases, creator gifts & compensation packs directly into the Lobby!
create table if not exists public.player_inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null default 'web_shop', -- 'web_shop' | 'promo' | 'support' | 'event'
  title text not null,
  description text not null default '',
  reward_payload jsonb not null, -- e.g. { "essence": 3200, "godId": "kronar", "removeAds": true }
  claimed boolean not null default false,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_player_inbox_unclaimed
  on public.player_inbox (user_id, claimed, created_at desc);

-- 5) Server-side Promotional Codes (optional for launch events / community testers)
create table if not exists public.promo_codes (
  code text primary key,
  title text not null,
  reward_payload jsonb not null,
  max_uses integer,
  used_count integer not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.promo_redemptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null references public.promo_codes(code) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (user_id, code)
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — Players can ONLY access their own data!
-- ============================================================================
alter table public.player_profiles enable row level security;
alter table public.player_saves enable row level security;
alter table public.purchase_receipts enable row level security;
alter table public.player_inbox enable row level security;
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;

-- player_profiles policies
drop policy if exists "Users view own profile" on public.player_profiles;
create policy "Users view own profile" on public.player_profiles
  for select using (auth.uid() = user_id);

drop policy if exists "Users insert own profile" on public.player_profiles;
create policy "Users insert own profile" on public.player_profiles
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users update own profile" on public.player_profiles;
create policy "Users update own profile" on public.player_profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users delete own profile" on public.player_profiles;
create policy "Users delete own profile" on public.player_profiles
  for delete using (auth.uid() = user_id);

-- player_saves policies
drop policy if exists "Users view own save" on public.player_saves;
create policy "Users view own save" on public.player_saves
  for select using (auth.uid() = user_id);

drop policy if exists "Users upsert own save" on public.player_saves;
create policy "Users upsert own save" on public.player_saves
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users update own save" on public.player_saves;
create policy "Users update own save" on public.player_saves
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users delete own save" on public.player_saves;
create policy "Users delete own save" on public.player_saves
  for delete using (auth.uid() = user_id);

-- purchase_receipts: read-only for the player (inserts happen via Edge Functions / webhooks with service_role!)
drop policy if exists "Users view own receipts" on public.purchase_receipts;
create policy "Users view own receipts" on public.purchase_receipts
  for select using (auth.uid() = user_id);

-- player_inbox: users can read their own inbox and mark items claimed
drop policy if exists "Users view own inbox" on public.player_inbox;
create policy "Users view own inbox" on public.player_inbox
  for select using (auth.uid() = user_id);

drop policy if exists "Users claim own inbox" on public.player_inbox;
create policy "Users claim own inbox" on public.player_inbox
  for update using (auth.uid() = user_id and claimed = false)
  with check (auth.uid() = user_id and claimed = true);

-- promo_redemptions: users can read their own redemptions
drop policy if exists "Users view own promo redemptions" on public.promo_redemptions;
create policy "Users view own promo redemptions" on public.promo_redemptions
  for select using (auth.uid() = user_id);

-- ============================================================================
-- EXPLICIT TABLE GRANTS (Mandatory in Supabase 2026+ Data API defaults)
-- PostgreSQL verifies GRANT privileges BEFORE evaluating RLS policies;
-- without these grants, PostgREST returns HTTP 403 (SQLSTATE 42501).
-- ============================================================================
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on public.player_profiles to authenticated;
grant select, insert, update, delete on public.player_saves to authenticated;
grant select on public.purchase_receipts to authenticated;
grant select, update on public.player_inbox to authenticated;
grant select on public.promo_codes to authenticated;
grant select on public.promo_redemptions to authenticated;

grant all on public.player_profiles,
  public.player_saves,
  public.purchase_receipts,
  public.player_inbox,
  public.promo_codes,
  public.promo_redemptions
to service_role;

-- Server-side Promo Code Redemption RPC (enforces active flag, expiry, max_uses & 1x per user)
create or replace function public.redeem_promo_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(trim(coalesce(p_code, '')), '\s+', '', 'g'));
  v_promo record;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error_code', 'unauthenticated');
  end if;
  if v_code = '' then
    return jsonb_build_object('ok', false, 'error_code', 'empty_code');
  end if;

  select * into v_promo
  from public.promo_codes
  where upper(regexp_replace(trim(code), '\s+', '', 'g')) = v_code
  for update;
  if not found or not v_promo.active then
    return jsonb_build_object('ok', false, 'error_code', 'not_found');
  end if;
  if v_promo.expires_at is not null and v_promo.expires_at < now() then
    return jsonb_build_object('ok', false, 'error_code', 'expired');
  end if;
  if v_promo.max_uses is not null and v_promo.used_count >= v_promo.max_uses then
    return jsonb_build_object('ok', false, 'error_code', 'max_uses_reached');
  end if;
  if exists (select 1 from public.promo_redemptions where user_id = v_uid and code = v_promo.code) then
    return jsonb_build_object('ok', false, 'error_code', 'already_redeemed');
  end if;

  insert into public.promo_redemptions (user_id, code) values (v_uid, v_promo.code);
  update public.promo_codes set used_count = used_count + 1 where code = v_promo.code;

  return jsonb_build_object(
    'ok', true,
    'code', v_promo.code,
    'title', v_promo.title,
    'reward', v_promo.reward_payload
  );
end;
$$;

grant execute on function public.redeem_promo_code(text) to authenticated;

-- ============================================================================
-- VERSION 2.0.0 · SEASON I ("ECLIPSE DEL OLIMPO") — SKINS, WEAPON SKINS,
-- EMBLEMS, AMBROSIA & BATTLE PASS TRACKING (7 SKINS TOTAL: 2 BP + 5 STORE)
-- Safe & idempotent: can be executed repeatedly on existing production DBs!
-- Automatically extracts owned skins, weapon skins, emblems, Ambrosia balance
-- & Battle Pass state whenever any player syncs `public.player_saves`.
-- ============================================================================

alter table public.player_saves
  add column if not exists ambrosia_fragments integer not null default 0,
  add column if not exists battle_pass_premium boolean not null default false,
  add column if not exists battle_pass_level integer not null default 1,
  add column if not exists unlocked_skins text[] not null default array[]::text[],
  add column if not exists unlocked_weapon_skins text[] not null default array[]::text[],
  add column if not exists unlocked_emblems text[] not null default array[]::text[];

create index if not exists idx_player_saves_bp_premium
  on public.player_saves (battle_pass_premium) where battle_pass_premium = true;

-- 6) Normalized relational table of every Skin owned by each player (queryable directly in Table Editor!)
-- Supports all 7 Season I skins:
--   Battle Pass Exclusives: aurelius_eclipse_solar (Lv.1), aurelius_eclipse_astral (Lv.30 Prestige)
--   Store Skins: aurelius_eclipse_imperial ($2.99 / 140 ✦), seleneira_eclipse, nyxario_eclipse,
--                vulkanox_eclipse, petalia_eclipse ($4.99 / 200 ✦)
create table if not exists public.player_skins (
  user_id uuid not null references auth.users(id) on delete cascade,
  skin_id text not null,
  god_id text not null default '',
  source text not null default 'cloud_save', -- 'cloud_save' | 'battle_pass' | 'store' | 'admin_gift'
  unlocked_at timestamptz not null default now(),
  primary key (user_id, skin_id)
);

create index if not exists idx_player_skins_skin_id on public.player_skins (skin_id);
create index if not exists idx_player_skins_user_id on public.player_skins (user_id);

alter table public.player_skins enable row level security;

drop policy if exists "Users view own skins" on public.player_skins;
create policy "Users view own skins" on public.player_skins
  for select using (auth.uid() = user_id);

drop policy if exists "Users insert own skins" on public.player_skins;
create policy "Users insert own skins" on public.player_skins
  for insert with check (auth.uid() = user_id);

grant select, insert on public.player_skins to authenticated;
grant all on public.player_skins to service_role;

-- BEFORE trigger on player_saves: keeps summary columns in sync with save_data JSONB
create or replace function public.sync_player_saves_season_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_skins text[];
  v_weapon_skins text[];
  v_emblems text[];
begin
  new.ambrosia_fragments := greatest(0, coalesce((new.save_data->>'ambrosiaFragments')::integer, 0));
  new.battle_pass_premium := coalesce((new.save_data->'battlePass'->>'premium')::boolean, false);
  new.battle_pass_level := greatest(1, least(30, coalesce((new.save_data->'battlePass'->>'level')::integer, 1)));

  select coalesce(array_agg(k order by k), array[]::text[])
  into v_skins
  from jsonb_each(coalesce(new.save_data->'unlockedSkins', '{}'::jsonb)) as e(k, v)
  where v = 'true'::jsonb;

  select coalesce(array_agg(k order by k), array[]::text[])
  into v_weapon_skins
  from jsonb_each(coalesce(new.save_data->'unlockedWeaponSkins', '{}'::jsonb)) as e(k, v)
  where v = 'true'::jsonb;

  select coalesce(array_agg(k order by k), array[]::text[])
  into v_emblems
  from jsonb_each(coalesce(new.save_data->'unlockedEmblems', '{}'::jsonb)) as e(k, v)
  where v = 'true'::jsonb;

  new.unlocked_skins := coalesce(v_skins, array[]::text[]);
  new.unlocked_weapon_skins := coalesce(v_weapon_skins, array[]::text[]);
  new.unlocked_emblems := coalesce(v_emblems, array[]::text[]);
  return new;
end;
$$;

drop trigger if exists trg_player_saves_season_columns on public.player_saves;
create trigger trg_player_saves_season_columns
  before insert or update of save_data on public.player_saves
  for each row execute function public.sync_player_saves_season_columns();

-- AFTER trigger on player_saves: mirrors unlocked skins into relational public.player_skins table
create or replace function public.sync_player_skins_from_save()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_skin text;
  v_god text;
  v_src text;
begin
  foreach v_skin in array coalesce(new.unlocked_skins, array[]::text[]) loop
    v_god := split_part(v_skin, '_', 1);
    v_src := case
      when v_skin in ('aurelius_eclipse_solar', 'aurelius_eclipse_astral') then 'battle_pass'
      else 'store'
    end;
    insert into public.player_skins (user_id, skin_id, god_id, source)
    values (new.user_id, v_skin, v_god, v_src)
    on conflict (user_id, skin_id) do nothing;
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_sync_player_skins_from_save on public.player_saves;
create trigger trg_sync_player_skins_from_save
  after insert or update of unlocked_skins on public.player_saves
  for each row execute function public.sync_player_skins_from_save();

-- Safe idempotent backfill for all existing player_saves rows
update public.player_saves set save_data = save_data where save_data is not null;

notify pgrst, 'reload schema';

