-- Run this in your Supabase SQL editor to set up the database

-- Transactions table
create table public.transactions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  type text check (type in ('income', 'expense')) not null,
  amount numeric(10, 2) not null,
  category text check (category in (
    'Food', 'Rent', 'Entertainment', 'Transport', 'Shopping',
    'Health', 'Education', 'Utilities', 'Savings', 'Other',
    'Salary', 'Freelance', 'Investment'
  )) not null,
  description text,
  date timestamptz default now() not null,
  created_at timestamptz default now()
);

-- Budgets table
create table public.budgets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  category text check (category in (
    'Food', 'Rent', 'Entertainment', 'Transport', 'Shopping',
    'Health', 'Education', 'Utilities', 'Savings', 'Other'
  )) not null,
  "limit" numeric(10, 2) not null,
  month int check (month between 1 and 12) not null,
  year int not null,
  created_at timestamptz default now(),
  unique (user_id, category, month, year)
);

-- Profiles table
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text,
  monthly_income numeric(10, 2) default 0,
  savings_goal numeric(10, 2) default 0,
  currency text default 'USD',
  fixed_expenses jsonb default '[]',
  onboarding_complete boolean default false,
  updated_at timestamptz default now()
);

-- Row Level Security
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.profiles enable row level security;

-- RLS Policies: users can only access their own data
create policy "Users can manage their own transactions"
  on public.transactions for all
  using (auth.uid() = user_id);

create policy "Users can manage their own budgets"
  on public.budgets for all
  using (auth.uid() = user_id);

create policy "Users can manage their own profile"
  on public.profiles for all
  using (auth.uid() = user_id);
