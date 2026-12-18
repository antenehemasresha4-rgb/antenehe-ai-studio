-- Consolidated Supabase schema for Antenehe AI STUDIO account access.
-- Apply once to a fresh Supabase project. The live project has already received
-- the equivalent incremental migrations; do not re-apply this file to it.

create schema if not exists private;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member','owner')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null check (feature in ('text','image','video','voice','sfx')),
  usage_date date not null default ((now() at time zone 'UTC')::date),
  used integer not null default 0 check (used >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id,feature,usage_date)
);

create table if not exists private.owner_allowlist (
  email text primary key,
  created_at timestamptz not null default now(),
  constraint owner_allowlist_email_lowercase check (email = lower(email))
);

revoke all on schema private from public,anon,authenticated;
grant usage on schema private to service_role;
revoke all on table public.profiles from public,anon,authenticated;
revoke all on table public.ai_usage_daily from public,anon,authenticated;
grant all on table public.profiles to service_role;
grant all on table public.ai_usage_daily to service_role;
revoke all on table private.owner_allowlist from public,anon,authenticated;
grant all on table private.owner_allowlist to service_role;

alter table public.profiles enable row level security;
alter table public.ai_usage_daily enable row level security;

-- Add the owner's verified email to this private allowlist using the Supabase
-- SQL Editor in the project dashboard. Do not commit owner email addresses to
-- this public repository. The current live project has already been configured.

create or replace function private.sync_studio_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := 'member';
begin
  if new.email_confirmed_at is not null
     and new.email is not null
     and exists (
       select 1 from private.owner_allowlist a
       where a.email = lower(new.email)
     ) then
    v_role := 'owner';
  end if;

  insert into public.profiles(id,role,updated_at)
  values(new.id,v_role,now())
  on conflict(id) do update
    set role=excluded.role,updated_at=now();

  return new;
end;
$$;

revoke all on function private.sync_studio_profile_role() from public,anon,authenticated;
drop trigger if exists on_auth_user_created_studio_profile on auth.users;
drop trigger if exists sync_studio_profile_role on auth.users;
create trigger sync_studio_profile_role
after insert or update of email,email_confirmed_at on auth.users
for each row execute function private.sync_studio_profile_role();

create or replace function public.get_my_studio_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_features jsonb;
begin
  if v_uid is null then raise exception 'authentication required'; end if;

  select role into v_role from public.profiles where id=v_uid;
  if not found then raise exception 'studio profile not found'; end if;

  select coalesce(jsonb_object_agg(f.feature,jsonb_build_object(
    'daily_limit',case when v_role='owner' then -1 else f.daily_limit end,
    'used',coalesce(u.used,0),
    'remaining',case when v_role='owner' then -1 else greatest(f.daily_limit-coalesce(u.used,0),0) end
  )),'{}'::jsonb)
  into v_features
  from (values ('text',5),('image',2),('video',1),('voice',3),('sfx',3)) as f(feature,daily_limit)
  left join public.ai_usage_daily u
    on u.user_id=v_uid and u.feature=f.feature
   and u.usage_date=(now() at time zone 'UTC')::date;

  return jsonb_build_object('user_id',v_uid,'role',v_role,'features',v_features,'usage_date',(now() at time zone 'UTC')::date);
end;
$$;

create or replace function public.consume_my_ai_quota(p_feature text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_limit integer;
  v_used integer;
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  v_limit := case p_feature
    when 'text' then 5 when 'image' then 2 when 'video' then 1
    when 'voice' then 3 when 'sfx' then 3 else null
  end;
  if v_limit is null then raise exception 'unsupported feature'; end if;

  select role into v_role from public.profiles where id=v_uid;
  if not found then raise exception 'studio profile not found'; end if;
  if v_role='owner' then
    return jsonb_build_object('allowed',true,'role','owner','feature',p_feature,'daily_limit',-1,'used',0,'remaining',-1);
  end if;

  insert into public.ai_usage_daily(user_id,feature,usage_date,used,updated_at)
  values(v_uid,p_feature,(now() at time zone 'UTC')::date,1,now())
  on conflict(user_id,feature,usage_date)
  do update set used=public.ai_usage_daily.used+1,updated_at=now()
  where public.ai_usage_daily.used<v_limit
  returning used into v_used;

  if v_used is null then
    select used into v_used from public.ai_usage_daily
    where user_id=v_uid and feature=p_feature
      and usage_date=(now() at time zone 'UTC')::date;
    return jsonb_build_object('allowed',false,'role',v_role,'feature',p_feature,'daily_limit',v_limit,'used',coalesce(v_used,0),'remaining',0);
  end if;

  return jsonb_build_object('allowed',true,'role',v_role,'feature',p_feature,'daily_limit',v_limit,'used',v_used,'remaining',greatest(v_limit-v_used,0));
end;
$$;

create or replace function public.consume_ai_quota(p_user_id uuid,p_feature text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_limit integer;
  v_used integer;
begin
  if p_user_id is null then raise exception 'user id is required'; end if;
  v_limit := case p_feature
    when 'text' then 5 when 'image' then 2 when 'video' then 1
    when 'voice' then 3 when 'sfx' then 3 else null
  end;
  if v_limit is null then raise exception 'unsupported feature'; end if;

  select role into v_role from public.profiles where id=p_user_id;
  if not found then raise exception 'studio profile not found'; end if;
  if v_role='owner' then
    return jsonb_build_object('allowed',true,'role','owner','feature',p_feature,'daily_limit',-1,'used',0,'remaining',-1);
  end if;

  insert into public.ai_usage_daily(user_id,feature,usage_date,used,updated_at)
  values(p_user_id,p_feature,(now() at time zone 'UTC')::date,1,now())
  on conflict(user_id,feature,usage_date)
  do update set used=public.ai_usage_daily.used+1,updated_at=now()
  where public.ai_usage_daily.used<v_limit
  returning used into v_used;

  if v_used is null then
    select used into v_used from public.ai_usage_daily
    where user_id=p_user_id and feature=p_feature
      and usage_date=(now() at time zone 'UTC')::date;
    return jsonb_build_object('allowed',false,'role',v_role,'feature',p_feature,'daily_limit',v_limit,'used',coalesce(v_used,0),'remaining',0);
  end if;

  return jsonb_build_object('allowed',true,'role',v_role,'feature',p_feature,'daily_limit',v_limit,'used',v_used,'remaining',greatest(v_limit-v_used,0));
end;
$$;

create or replace function public.release_ai_quota(p_user_id uuid,p_feature text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null or p_feature not in ('text','image','video','voice','sfx') then
    raise exception 'invalid quota release';
  end if;
  update public.ai_usage_daily
  set used=greatest(used-1,0),updated_at=now()
  where user_id=p_user_id and feature=p_feature
    and usage_date=(now() at time zone 'UTC')::date and used>0;
end;
$$;

create or replace function public.release_my_ai_quota(p_feature text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  if p_feature not in ('text','image','video','voice','sfx') then raise exception 'unsupported feature'; end if;
  update public.ai_usage_daily
  set used=greatest(used-1,0),updated_at=now()
  where user_id=v_uid and feature=p_feature
    and usage_date=(now() at time zone 'UTC')::date and used>0;
end;
$$;

-- Legacy auth.uid()-scoped RPCs are not used by the browser or Edge Functions.
-- Keep them unavailable to every API role; server quota access uses explicit
-- user IDs through the service-role-only consume_ai_quota/release_ai_quota RPCs.
revoke all on function public.get_my_studio_status() from public,anon,authenticated,service_role;
revoke all on function public.consume_my_ai_quota(text) from public,anon,authenticated,service_role;

revoke all on function public.consume_ai_quota(uuid,text) from public,anon,authenticated;
grant execute on function public.consume_ai_quota(uuid,text) to service_role;

revoke all on function public.release_ai_quota(uuid,text) from public,anon,authenticated;
grant execute on function public.release_ai_quota(uuid,text) to service_role;

revoke all on function public.release_my_ai_quota(text) from public,anon,authenticated,service_role;


-- Public guest usage counters. Only a keyed SHA-256 IP digest is stored.
create table if not exists private.ai_guest_usage_daily (
  ip_hash text not null check (length(ip_hash)=64),
  feature text not null check (feature in ('text','image','video','voice','sfx')),
  usage_date date not null default ((now() at time zone 'UTC')::date),
  used integer not null default 0 check (used>=0),
  updated_at timestamptz not null default now(),
  primary key(ip_hash,feature,usage_date)
);
revoke all on table private.ai_guest_usage_daily from public,anon,authenticated;
grant all on table private.ai_guest_usage_daily to service_role;

create or replace function public.consume_guest_ai_quota(p_ip_hash text,p_feature text)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare v_limit integer; v_used integer;
begin
  if p_ip_hash is null or length(p_ip_hash)<>64 or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid guest fingerprint';
  end if;
  v_limit := case p_feature
    when 'text' then 1 when 'image' then 1 when 'video' then 1
    when 'voice' then 1 when 'sfx' then 1 else null
  end;
  if v_limit is null then raise exception 'unsupported feature'; end if;

  insert into private.ai_guest_usage_daily(ip_hash,feature,usage_date,used,updated_at)
  values(p_ip_hash,p_feature,(now() at time zone 'UTC')::date,1,now())
  on conflict(ip_hash,feature,usage_date)
  do update set used=private.ai_guest_usage_daily.used+1,updated_at=now()
  where private.ai_guest_usage_daily.used<v_limit
  returning used into v_used;

  if v_used is null then
    select used into v_used from private.ai_guest_usage_daily
    where ip_hash=p_ip_hash and feature=p_feature
      and usage_date=(now() at time zone 'UTC')::date;
    return jsonb_build_object('allowed',false,'role','guest','feature',p_feature,'daily_limit',v_limit,'used',coalesce(v_used,0),'remaining',0);
  end if;

  return jsonb_build_object('allowed',true,'role','guest','feature',p_feature,'daily_limit',v_limit,'used',v_used,'remaining',greatest(v_limit-v_used,0));
end;
$$;

create or replace function public.release_guest_ai_quota(p_ip_hash text,p_feature text)
returns void
language plpgsql
security definer
set search_path=''
as $$
begin
  if p_ip_hash is null or length(p_ip_hash)<>64 or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid guest fingerprint';
  end if;
  if p_feature not in ('text','image','video','voice','sfx') then raise exception 'unsupported feature'; end if;
  update private.ai_guest_usage_daily
  set used=greatest(used-1,0),updated_at=now()
  where ip_hash=p_ip_hash and feature=p_feature
    and usage_date=(now() at time zone 'UTC')::date and used>0;
end;
$$;

revoke all on function public.consume_guest_ai_quota(text,text) from public,anon,authenticated;
grant execute on function public.consume_guest_ai_quota(text,text) to service_role;
revoke all on function public.release_guest_ai_quota(text,text) from public,anon,authenticated;
grant execute on function public.release_guest_ai_quota(text,text) to service_role;
