-- Elite Life OS v2 Schema

-- 1. User Settings & Global State
create table if not exists public.user_profiles (
  user_id uuid references auth.users on delete cascade primary key,
  active_week integer default 1,
  streak_days integer default 0,
  last_active date default CURRENT_DATE,
  settings jsonb default '{}'::jsonb,
  updated_at timestamptz default timezone('utc', now())
);

-- 2. Activity Logs (normalized tracking)
create table if not exists public.activity_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  activity_type varchar not null, -- 'swim', 'body', 'b2', 'swim_sess', 'body_day'
  item_id varchar not null,
  value numeric default 1,
  logged_date date default CURRENT_DATE,
  created_at timestamptz default timezone('utc', now()),
  unique (user_id, activity_type, item_id, logged_date)
);

-- 3. Backlog Tasks
create table if not exists public.backlog_tasks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  task_id varchar not null,
  task_label varchar not null,
  task_kind varchar not null,
  original_day varchar not null,
  status varchar default 'pending', -- 'pending', 'done', 'dismissed'
  created_at timestamptz default timezone('utc', now()),
  updated_at timestamptz default timezone('utc', now())
);

-- Enable RLS
alter table public.user_profiles enable row level security;
alter table public.activity_logs enable row level security;
alter table public.backlog_tasks enable row level security;

-- Policies for authenticated users to access only their data
create policy "Users can view their own profile" on public.user_profiles for select using (auth.uid() = user_id);
create policy "Users can update their own profile" on public.user_profiles for update using (auth.uid() = user_id);
create policy "Users can insert their own profile" on public.user_profiles for insert with check (auth.uid() = user_id);

create policy "Users can view their own logs" on public.activity_logs for select using (auth.uid() = user_id);
create policy "Users can insert their own logs" on public.activity_logs for insert with check (auth.uid() = user_id);
create policy "Users can update their own logs" on public.activity_logs for update using (auth.uid() = user_id);

create policy "Users can view their own backlog" on public.backlog_tasks for select using (auth.uid() = user_id);
create policy "Users can insert their own backlog" on public.backlog_tasks for insert with check (auth.uid() = user_id);
create policy "Users can update their own backlog" on public.backlog_tasks for update using (auth.uid() = user_id);
