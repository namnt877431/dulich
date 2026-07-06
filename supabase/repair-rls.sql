-- ============================================
-- REPAIR: RLS functions, policies, and signup trigger
-- Idempotent — an toàn khi chạy lại nhiều lần.
-- Chạy toàn bộ file này trong Supabase mới → SQL Editor → Run.
-- ============================================

-- Bật RLS (phòng trường hợp chưa bật)
alter table public.profiles       enable row level security;
alter table public.trips          enable row level security;
alter table public.trip_members   enable row level security;
alter table public.itinerary_items enable row level security;
alter table public.expenses       enable row level security;
alter table public.expense_splits enable row level security;

-- ============================================
-- Helper functions (security definer, tránh đệ quy RLS)
-- ============================================
create or replace function public.is_trip_member(p_trip_id uuid, p_user_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_user_id);
$$;

create or replace function public.is_trip_owner_or_editor(p_trip_id uuid, p_user_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_user_id and role in ('owner','editor'));
$$;

create or replace function public.is_trip_owner(p_trip_id uuid, p_user_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_user_id and role = 'owner');
$$;

-- ============================================
-- PROFILES
-- ============================================
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);

-- ============================================
-- TRIPS
-- ============================================
drop policy if exists "Trip members can view trips" on public.trips;
create policy "Trip members can view trips"
  on public.trips for select to authenticated
  using (public.is_trip_member(id, auth.uid()) or created_by = auth.uid());

drop policy if exists "Authenticated users can create trips" on public.trips;
create policy "Authenticated users can create trips"
  on public.trips for insert to authenticated with check (auth.uid() = created_by);

drop policy if exists "Trip owners/editors can update trips" on public.trips;
create policy "Trip owners/editors can update trips"
  on public.trips for update to authenticated using (public.is_trip_owner_or_editor(id, auth.uid()));

drop policy if exists "Trip owners can delete trips" on public.trips;
create policy "Trip owners can delete trips"
  on public.trips for delete to authenticated using (public.is_trip_owner(id, auth.uid()));

-- ============================================
-- TRIP MEMBERS
-- ============================================
drop policy if exists "Trip members can view other members" on public.trip_members;
create policy "Trip members can view other members"
  on public.trip_members for select to authenticated using (public.is_trip_member(trip_id, auth.uid()));

drop policy if exists "Trip owners/editors can add members" on public.trip_members;
create policy "Trip owners/editors can add members"
  on public.trip_members for insert to authenticated
  with check (public.is_trip_owner_or_editor(trip_id, auth.uid()) or (user_id = auth.uid() and role = 'owner'));

drop policy if exists "Trip owners can remove members" on public.trip_members;
create policy "Trip owners can remove members"
  on public.trip_members for delete to authenticated
  using (public.is_trip_owner(trip_id, auth.uid()) or user_id = auth.uid());

drop policy if exists "Trip owners can update trip members" on public.trip_members;
create policy "Trip owners can update trip members"
  on public.trip_members for update to authenticated
  using (public.is_trip_owner(trip_id, auth.uid())) with check (public.is_trip_owner(trip_id, auth.uid()));

-- ============================================
-- ITINERARY ITEMS
-- ============================================
drop policy if exists "Trip members can view itinerary" on public.itinerary_items;
create policy "Trip members can view itinerary"
  on public.itinerary_items for select to authenticated using (public.is_trip_member(trip_id, auth.uid()));

drop policy if exists "Trip owners/editors can manage itinerary" on public.itinerary_items;
create policy "Trip owners/editors can manage itinerary"
  on public.itinerary_items for insert to authenticated with check (public.is_trip_owner_or_editor(trip_id, auth.uid()));

drop policy if exists "Trip owners/editors can update itinerary" on public.itinerary_items;
create policy "Trip owners/editors can update itinerary"
  on public.itinerary_items for update to authenticated using (public.is_trip_owner_or_editor(trip_id, auth.uid()));

drop policy if exists "Trip owners/editors can delete itinerary items" on public.itinerary_items;
create policy "Trip owners/editors can delete itinerary items"
  on public.itinerary_items for delete to authenticated using (public.is_trip_owner_or_editor(trip_id, auth.uid()));

-- ============================================
-- EXPENSES
-- ============================================
drop policy if exists "Trip members can view expenses" on public.expenses;
create policy "Trip members can view expenses"
  on public.expenses for select to authenticated using (public.is_trip_member(trip_id, auth.uid()));

drop policy if exists "Trip members can create expenses" on public.expenses;
create policy "Trip members can create expenses"
  on public.expenses for insert to authenticated with check (public.is_trip_owner_or_editor(trip_id, auth.uid()));

drop policy if exists "Expense payers/owners can update expenses" on public.expenses;
create policy "Expense payers/owners can update expenses"
  on public.expenses for update to authenticated using (payer_id = auth.uid() or public.is_trip_owner(trip_id, auth.uid()));

drop policy if exists "Expense payers/owners can delete expenses" on public.expenses;
create policy "Expense payers/owners can delete expenses"
  on public.expenses for delete to authenticated using (payer_id = auth.uid() or public.is_trip_owner(trip_id, auth.uid()));

-- ============================================
-- EXPENSE SPLITS
-- ============================================
drop policy if exists "Trip members can view expense splits" on public.expense_splits;
create policy "Trip members can view expense splits"
  on public.expense_splits for select to authenticated
  using (exists (select 1 from public.expenses where expenses.id = expense_splits.expense_id and public.is_trip_member(expenses.trip_id, auth.uid())));

drop policy if exists "Trip members can manage expense splits" on public.expense_splits;
create policy "Trip members can manage expense splits"
  on public.expense_splits for insert to authenticated
  with check (exists (select 1 from public.expenses where expenses.id = expense_splits.expense_id and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())));

drop policy if exists "Trip members can update expense splits" on public.expense_splits;
create policy "Trip members can update expense splits"
  on public.expense_splits for update to authenticated
  using (exists (select 1 from public.expenses where expenses.id = expense_splits.expense_id and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())));

drop policy if exists "Trip members can delete expense splits" on public.expense_splits;
create policy "Trip members can delete expense splits"
  on public.expense_splits for delete to authenticated
  using (exists (select 1 from public.expenses where expenses.id = expense_splits.expense_id and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())));

-- ============================================
-- Trigger tự tạo profile khi đăng ký
-- ============================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
