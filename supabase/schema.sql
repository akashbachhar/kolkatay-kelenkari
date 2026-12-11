-- Kolkatay Kelenkari: players, high scores, play time, daily and weekly leaderboards.
-- Paste the whole file into Supabase → SQL Editor → Run. Safe to run again.
--
-- The tables are closed to the public key: the game can only call the functions below
-- (security definer), so nobody can read PINs, edit scores directly or list other players' data.
-- Days and weeks are counted in Indian time (weeks start on Monday).

create extension if not exists pgcrypto with schema extensions;

create table if not exists players (
  id          bigint generated always as identity primary key,
  name        text not null check (name ~ '^[A-Za-z0-9_]{3,16}$'),
  pin_hash    text not null,
  best        int  not null default 0,          -- all-time high score
  best_at     timestamptz,
  play_secs   bigint not null default 0,         -- total time played (never shown to the player)
  logins      int  not null default 0,
  fails       int  not null default 0,           -- wrong PINs in a row
  locked_until timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists players_name_ci on players (lower(name));

create table if not exists sessions (               -- one row per login / visit
  token     uuid primary key default gen_random_uuid(),
  player_id bigint not null references players on delete cascade,
  started   timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  secs      int not null default 0                   -- time played in this session
);
create index if not exists sessions_player on sessions (player_id);

create table if not exists period_best (            -- best score per player per day ('d') and week ('w')
  player_id bigint not null references players on delete cascade,
  kind      char(1) not null check (kind in ('d','w')),
  start     date not null,
  best      int not null,
  at        timestamptz not null default now(),
  primary key (player_id, kind, start)
);
create index if not exists period_best_board on period_best (kind, start, best desc);

alter table players     enable row level security;
alter table sessions    enable row level security;
alter table period_best enable row level security;
revoke all on players, sessions, period_best from anon, authenticated;

-- helpers --------------------------------------------------------------------------------------
create or replace function kk_day() returns date language sql stable
  as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
create or replace function kk_week() returns date language sql stable
  as $$ select date_trunc('week', now() at time zone 'Asia/Kolkata')::date $$;

create or replace function kk_player(p_token uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select player_id from sessions where token = p_token and last_seen > now() - interval '30 days'
$$;
revoke execute on function kk_player(uuid) from public, anon, authenticated;

-- is a name free? ------------------------------------------------------------------------------
create or replace function name_free(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from players where lower(name) = lower(trim(p_name)))
$$;

-- register: name 3–16 letters/digits/_, PIN exactly 6 digits --------------------------------------
create or replace function register(p_name text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_id bigint; v_tok uuid; v_name text := trim(p_name);
begin
  if v_name !~ '^[A-Za-z0-9_]{3,16}$' then return json_build_object('error','bad_name'); end if;
  if p_pin !~ '^[0-9]{6}$' then return json_build_object('error','bad_pin'); end if;
  if exists (select 1 from players where lower(name) = lower(v_name)) then return json_build_object('error','taken'); end if;
  insert into players (name, pin_hash, logins) values (v_name, crypt(p_pin, gen_salt('bf', 8)), 1) returning id into v_id;
  insert into sessions (player_id) values (v_id) returning token into v_tok;
  return json_build_object('token', v_tok, 'name', v_name, 'best', 0);
exception when unique_violation then return json_build_object('error','taken');
end $$;

-- log in: 5 wrong PINs in a row lock the name for 10 minutes -----------------------------------------
create or replace function login(p_name text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare p players; v_tok uuid;
begin
  select * into p from players where lower(name) = lower(trim(p_name));
  if not found then return json_build_object('error','wrong'); end if;
  if p.locked_until > now() then return json_build_object('error','locked'); end if;
  if p.pin_hash <> crypt(coalesce(p_pin,''), p.pin_hash) then
    update players set fails = case when fails + 1 >= 5 then 0 else fails + 1 end,
      locked_until = case when fails + 1 >= 5 then now() + interval '10 minutes' else locked_until end
    where id = p.id;
    return json_build_object('error','wrong');
  end if;
  update players set fails = 0, locked_until = null, logins = logins + 1 where id = p.id;
  insert into sessions (player_id) values (p.id) returning token into v_tok;
  return json_build_object('token', v_tok, 'name', p.name, 'best', p.best);
end $$;

-- back on a later visit: the old token is swapped for a new session (each visit is its own row) --------
create or replace function resume(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare v_id bigint := kk_player(p_token); v_tok uuid; p players;
begin
  if v_id is null then return json_build_object('error','expired'); end if;
  select * into p from players where id = v_id;
  update players set logins = logins + 1 where id = v_id;
  insert into sessions (player_id) values (v_id) returning token into v_tok;
  return json_build_object('token', v_tok, 'name', p.name, 'best', p.best);
end $$;

-- every ~30 s while playing: seconds played since the last beat and the current score ---------------
create or replace function beat(p_token uuid, p_secs int, p_score int) returns json
language plpgsql security definer set search_path = public as $$
declare s sessions; v_secs int; v_score int := greatest(0, least(coalesce(p_score,0), 10000000)); v_best int;
begin
  select * into s from sessions where token = p_token and last_seen > now() - interval '30 days';
  if not found then return json_build_object('error','expired'); end if;
  -- never more than the real time since the last beat (+5 s slack), never more than 2 minutes at once
  v_secs := greatest(0, least(coalesce(p_secs,0), 120, ceil(extract(epoch from now() - s.last_seen))::int + 5));
  update sessions set secs = secs + v_secs, last_seen = now() where token = p_token;
  update players set play_secs = play_secs + v_secs,
    best = greatest(best, v_score), best_at = case when v_score > best then now() else best_at end
  where id = s.player_id returning best into v_best;
  if v_score > 0 then
    insert into period_best as b (player_id, kind, start, best) values (s.player_id, 'd', kk_day(), v_score), (s.player_id, 'w', kk_week(), v_score)
    on conflict (player_id, kind, start) do update set best = excluded.best, at = now() where b.best < excluded.best;
  end if;
  return json_build_object('best', v_best);
end $$;

create or replace function logout(p_token uuid) returns void
language sql security definer set search_path = public as $$
  update sessions set last_seen = now() - interval '31 days' where token = p_token
$$;

-- leaderboard: top 20 of today ('d') or this week ('w'), and the caller's own place ------------------
create or replace function board(p_kind text, p_token uuid default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_start date := case when p_kind = 'w' then kk_week() else kk_day() end;
        v_kind char(1) := case when p_kind = 'w' then 'w' else 'd' end;
        v_me bigint := case when p_token is null then null else kk_player(p_token) end;
        v_rows json; v_mine json;
begin
  with r as (
    select p.id, p.name, b.best, rank() over (order by b.best desc, b.at) as rank
    from period_best b join players p on p.id = b.player_id
    where b.kind = v_kind and b.start = v_start)
  select coalesce(json_agg(json_build_object('rank', rank, 'name', name, 'score', best) order by rank) filter (where rank <= 20), '[]'),
         (array_agg(json_build_object('rank', rank, 'name', name, 'score', best)) filter (where id = v_me))[1]
  into v_rows, v_mine from r;
  return json_build_object('rows', v_rows, 'me', v_mine);
end $$;

-- only these can be called with the public key
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function name_free(text), register(text, text), login(text, text), resume(uuid),
  beat(uuid, int, int), logout(uuid), board(text, uuid) to anon, authenticated;
