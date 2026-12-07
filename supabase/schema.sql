-- Roc AI: video projects and credits (safe to run more than once)
create table if not exists public.roc_wallet (
  user_id uuid primary key references auth.users(id) on delete cascade,
  credits int not null default 0 check (credits >= 0),
  updated_at timestamptz not null default now()
);
create table if not exists public.roc_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt text not null,
  style text not null default 'cinema',
  ratio text not null default '9:16',
  seconds int not null default 10,
  voice jsonb,                          -- {lang, name} or null
  title text,
  status text not null default 'planning', -- planning | rendering | merging | voicing | done | failed
  scenes jsonb not null default '[]',   -- [{visual, narration, req, status, url}]
  audio jsonb,                          -- {req, status, url}
  merge jsonb,                          -- {req, status, url}
  final jsonb,                          -- {req, status, url}
  video_url text,
  cost int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists roc_projects_user on public.roc_projects (user_id, created_at desc);

alter table public.roc_wallet enable row level security;
alter table public.roc_projects enable row level security;
-- people read only their own rows; every change goes through the "roc" Edge Function (service role)
drop policy if exists "roc wallet read own" on public.roc_wallet;
create policy "roc wallet read own" on public.roc_wallet for select using (auth.uid() = user_id);
drop policy if exists "roc projects read own" on public.roc_projects;
create policy "roc projects read own" on public.roc_projects for select using (auth.uid() = user_id);
drop policy if exists "roc projects delete own" on public.roc_projects;
create policy "roc projects delete own" on public.roc_projects for delete using (auth.uid() = user_id);

-- To give yourself credits (1 credit = 1 second of video), run with your e-mail:
--   insert into public.roc_wallet (user_id, credits)
--   select id, 300 from auth.users where email = 'YOUR@EMAIL'
--   on conflict (user_id) do update set credits = public.roc_wallet.credits + 300;
