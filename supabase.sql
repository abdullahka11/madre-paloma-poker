
create extension if not exists pgcrypto;

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  iban text,
  preferred_payment text,
  token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text,
  notes text,
  status text not null default 'live' check (status in ('live','finished')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  cashout numeric not null default 0,
  seat_no int,
  unique(game_id,player_id)
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  request_type text not null default 'buyin',
  amount numeric not null check(amount>0),
  payment_type text not null default 'minus' check(payment_type in ('minus','cash')),
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  kind text not null default 'buyin',
  amount numeric not null check(amount>0),
  payment_type text not null default 'minus' check(payment_type in ('minus','cash')),
  request_id uuid references public.requests(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.players enable row level security;
alter table public.games enable row level security;
alter table public.game_players enable row level security;
alter table public.requests enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "public players access" on public.players;
create policy "public players access" on public.players for all using (true) with check (true);
drop policy if exists "public games access" on public.games;
create policy "public games access" on public.games for all using (true) with check (true);
drop policy if exists "public game_players access" on public.game_players;
create policy "public game_players access" on public.game_players for all using (true) with check (true);
drop policy if exists "public requests access" on public.requests;
create policy "public requests access" on public.requests for all using (true) with check (true);
drop policy if exists "public transactions access" on public.transactions;
create policy "public transactions access" on public.transactions for all using (true) with check (true);

alter publication supabase_realtime add table public.requests;
alter publication supabase_realtime add table public.transactions;
