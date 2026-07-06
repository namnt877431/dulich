-- ============================================
-- TRAVEL PLANNER DATABASE SCHEMA
-- ============================================

-- Enable UUID generation
create extension if not exists "uuid-ossp";

-- ============================================
-- TABLES
-- ============================================

create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null unique,
  display_name text not null,
  avatar_url text,
  created_at timestamptz default now() not null
);

create table public.trips (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  cover_image text,
  start_date date not null,
  end_date date not null,
  expense_mode text check (expense_mode in ('splitwise', 'common_fund')) default 'splitwise' not null,
  common_fund_initial numeric(14, 2) default 0 not null,
  created_by uuid references public.profiles(id) on delete cascade not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table public.trip_members (
  id uuid default uuid_generate_v4() primary key,
  trip_id uuid references public.trips(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role text check (role in ('owner', 'editor', 'viewer')) default 'viewer' not null,
  joined_at timestamptz default now() not null,
  unique(trip_id, user_id)
);

create table public.itinerary_items (
  id uuid default uuid_generate_v4() primary key,
  trip_id uuid references public.trips(id) on delete cascade not null,
  day_number integer not null,
  sort_order integer not null,
  title text not null,
  description text,
  location_name text,
  latitude double precision,
  longitude double precision,
  google_maps_url text,
  start_time time,
  end_time time,
  category text check (category in ('transport', 'accommodation', 'activity', 'food', 'other')) default 'other' not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table public.expenses (
  id uuid default uuid_generate_v4() primary key,
  trip_id uuid references public.trips(id) on delete cascade not null,
  title text not null,
  amount numeric(12, 2) not null check (amount > 0),
  currency text default 'VND' not null,
  payer_id uuid references public.profiles(id) on delete cascade not null,
  category text check (category in ('transport', 'accommodation', 'food', 'activity', 'shopping', 'other')) default 'other' not null,
  notes text,
  receipt_url text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table public.expense_splits (
  id uuid default uuid_generate_v4() primary key,
  expense_id uuid references public.expenses(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  amount numeric(12, 2) not null,
  is_settled boolean default false not null,
  unique(expense_id, user_id)
);

-- ============================================
-- INDEXES
-- ============================================

create index idx_trip_members_trip on public.trip_members(trip_id);
create index idx_trip_members_user on public.trip_members(user_id);
create index idx_itinerary_trip_day on public.itinerary_items(trip_id, day_number, sort_order);
create index idx_expenses_trip on public.expenses(trip_id);
create index idx_expense_splits_expense on public.expense_splits(expense_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.itinerary_items enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;

-- Helper functions (security definer to bypass RLS and avoid recursion)
create or replace function public.is_trip_member(p_trip_id uuid, p_user_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_user_id
  );
$$;

create or replace function public.is_trip_owner_or_editor(p_trip_id uuid, p_user_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_user_id and role in ('owner', 'editor')
  );
$$;

create or replace function public.is_trip_owner(p_trip_id uuid, p_user_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_user_id and role = 'owner'
  );
$$;

-- Profiles
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select to authenticated using (true);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);

-- Trips
create policy "Trip members can view trips"
  on public.trips for select to authenticated
  using (public.is_trip_member(id, auth.uid()) or created_by = auth.uid());

create policy "Authenticated users can create trips"
  on public.trips for insert to authenticated
  with check (auth.uid() = created_by);

create policy "Trip owners/editors can update trips"
  on public.trips for update to authenticated
  using (public.is_trip_owner_or_editor(id, auth.uid()));

create policy "Trip owners can delete trips"
  on public.trips for delete to authenticated
  using (public.is_trip_owner(id, auth.uid()));

-- Trip Members
create policy "Trip members can view other members"
  on public.trip_members for select to authenticated
  using (public.is_trip_member(trip_id, auth.uid()));

create policy "Trip owners/editors can add members"
  on public.trip_members for insert to authenticated
  with check (
    public.is_trip_owner_or_editor(trip_id, auth.uid())
    or (user_id = auth.uid() and role = 'owner')
  );

create policy "Trip owners can remove members"
  on public.trip_members for delete to authenticated
  using (public.is_trip_owner(trip_id, auth.uid()) or user_id = auth.uid());

create policy "Trip owners can update trip members"
  on public.trip_members for update to authenticated
  using (public.is_trip_owner(trip_id, auth.uid()))
  with check (public.is_trip_owner(trip_id, auth.uid()));

-- Itinerary Items
create policy "Trip members can view itinerary"
  on public.itinerary_items for select to authenticated
  using (public.is_trip_member(trip_id, auth.uid()));

create policy "Trip owners/editors can manage itinerary"
  on public.itinerary_items for insert to authenticated
  with check (public.is_trip_owner_or_editor(trip_id, auth.uid()));

create policy "Trip owners/editors can update itinerary"
  on public.itinerary_items for update to authenticated
  using (public.is_trip_owner_or_editor(trip_id, auth.uid()));

create policy "Trip owners/editors can delete itinerary items"
  on public.itinerary_items for delete to authenticated
  using (public.is_trip_owner_or_editor(trip_id, auth.uid()));

-- Expenses
create policy "Trip members can view expenses"
  on public.expenses for select to authenticated
  using (public.is_trip_member(trip_id, auth.uid()));

create policy "Trip members can create expenses"
  on public.expenses for insert to authenticated
  with check (public.is_trip_owner_or_editor(trip_id, auth.uid()));

create policy "Expense payers/owners can update expenses"
  on public.expenses for update to authenticated
  using (payer_id = auth.uid() or public.is_trip_owner(trip_id, auth.uid()));

create policy "Expense payers/owners can delete expenses"
  on public.expenses for delete to authenticated
  using (payer_id = auth.uid() or public.is_trip_owner(trip_id, auth.uid()));

-- Expense Splits
create policy "Trip members can view expense splits"
  on public.expense_splits for select to authenticated
  using (exists (
    select 1 from public.expenses
    where expenses.id = expense_splits.expense_id
    and public.is_trip_member(expenses.trip_id, auth.uid())
  ));

create policy "Trip members can manage expense splits"
  on public.expense_splits for insert to authenticated
  with check (exists (
    select 1 from public.expenses
    where expenses.id = expense_splits.expense_id
    and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())
  ));

create policy "Trip members can update expense splits"
  on public.expense_splits for update to authenticated
  using (exists (
    select 1 from public.expenses
    where expenses.id = expense_splits.expense_id
    and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())
  ));

create policy "Trip members can delete expense splits"
  on public.expense_splits for delete to authenticated
  using (exists (
    select 1 from public.expenses
    where expenses.id = expense_splits.expense_id
    and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())
  ));

-- ============================================
-- FUNCTIONS
-- ============================================

-- Auto-update updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger on_trip_updated
  before update on public.trips
  for each row execute function public.handle_updated_at();

create trigger on_itinerary_updated
  before update on public.itinerary_items
  for each row execute function public.handle_updated_at();

create trigger on_expense_updated
  before update on public.expenses
  for each row execute function public.handle_updated_at();

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Enable realtime
alter publication supabase_realtime add table public.itinerary_items;
alter publication supabase_realtime add table public.expenses;
alter publication supabase_realtime add table public.expense_splits;
alter publication supabase_realtime add table public.trip_members;
