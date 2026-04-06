-- ============================================
-- FIX: Infinite recursion in trip_members RLS
-- Run this in Supabase SQL Editor
-- ============================================

-- Step 1: Create a security definer function to check membership without triggering RLS
create or replace function public.is_trip_member(p_trip_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id
    and user_id = p_user_id
  );
$$;

create or replace function public.is_trip_owner_or_editor(p_trip_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id
    and user_id = p_user_id
    and role in ('owner', 'editor')
  );
$$;

create or replace function public.is_trip_owner(p_trip_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id
    and user_id = p_user_id
    and role = 'owner'
  );
$$;

-- Step 2: Drop old policies that cause recursion
drop policy if exists "Trip members can view trips" on public.trips;
drop policy if exists "Authenticated users can create trips" on public.trips;
drop policy if exists "Trip owners/editors can update trips" on public.trips;
drop policy if exists "Trip owners can delete trips" on public.trips;

drop policy if exists "Trip members can view other members" on public.trip_members;
drop policy if exists "Trip owners/editors can add members" on public.trip_members;
drop policy if exists "Trip owners can remove members" on public.trip_members;

drop policy if exists "Trip members can view itinerary" on public.itinerary_items;
drop policy if exists "Trip owners/editors can manage itinerary" on public.itinerary_items;
drop policy if exists "Trip owners/editors can update itinerary" on public.itinerary_items;
drop policy if exists "Trip owners/editors can delete itinerary items" on public.itinerary_items;

drop policy if exists "Trip members can view expenses" on public.expenses;
drop policy if exists "Trip members can create expenses" on public.expenses;
drop policy if exists "Expense payers/owners can update expenses" on public.expenses;
drop policy if exists "Expense payers/owners can delete expenses" on public.expenses;

drop policy if exists "Trip members can view expense splits" on public.expense_splits;
drop policy if exists "Trip members can manage expense splits" on public.expense_splits;
drop policy if exists "Trip members can update expense splits" on public.expense_splits;
drop policy if exists "Trip members can delete expense splits" on public.expense_splits;

-- Step 3: Recreate policies using security definer functions (no recursion)

-- Trips
create policy "Trip members can view trips"
  on public.trips for select
  to authenticated
  using (public.is_trip_member(id, auth.uid()));

create policy "Authenticated users can create trips"
  on public.trips for insert
  to authenticated
  with check (auth.uid() = created_by);

create policy "Trip owners/editors can update trips"
  on public.trips for update
  to authenticated
  using (public.is_trip_owner_or_editor(id, auth.uid()));

create policy "Trip owners can delete trips"
  on public.trips for delete
  to authenticated
  using (public.is_trip_owner(id, auth.uid()));

-- Trip Members (NO self-reference now)
create policy "Trip members can view other members"
  on public.trip_members for select
  to authenticated
  using (public.is_trip_member(trip_id, auth.uid()));

create policy "Trip owners/editors can add members"
  on public.trip_members for insert
  to authenticated
  with check (
    public.is_trip_owner_or_editor(trip_id, auth.uid())
    or (user_id = auth.uid() and role = 'owner')
  );

create policy "Trip owners can remove members"
  on public.trip_members for delete
  to authenticated
  using (
    public.is_trip_owner(trip_id, auth.uid())
    or user_id = auth.uid()
  );

drop policy if exists "Trip owners can update trip members" on public.trip_members;

create policy "Trip owners can update trip members"
  on public.trip_members for update
  to authenticated
  using (public.is_trip_owner(trip_id, auth.uid()))
  with check (public.is_trip_owner(trip_id, auth.uid()));

-- Itinerary Items
create policy "Trip members can view itinerary"
  on public.itinerary_items for select
  to authenticated
  using (public.is_trip_member(trip_id, auth.uid()));

create policy "Trip owners/editors can manage itinerary"
  on public.itinerary_items for insert
  to authenticated
  with check (public.is_trip_owner_or_editor(trip_id, auth.uid()));

create policy "Trip owners/editors can update itinerary"
  on public.itinerary_items for update
  to authenticated
  using (public.is_trip_owner_or_editor(trip_id, auth.uid()));

create policy "Trip owners/editors can delete itinerary items"
  on public.itinerary_items for delete
  to authenticated
  using (public.is_trip_owner_or_editor(trip_id, auth.uid()));

-- Expenses
create policy "Trip members can view expenses"
  on public.expenses for select
  to authenticated
  using (public.is_trip_member(trip_id, auth.uid()));

create policy "Trip members can create expenses"
  on public.expenses for insert
  to authenticated
  with check (public.is_trip_owner_or_editor(trip_id, auth.uid()));

create policy "Expense payers/owners can update expenses"
  on public.expenses for update
  to authenticated
  using (
    payer_id = auth.uid()
    or public.is_trip_owner(trip_id, auth.uid())
  );

create policy "Expense payers/owners can delete expenses"
  on public.expenses for delete
  to authenticated
  using (
    payer_id = auth.uid()
    or public.is_trip_owner(trip_id, auth.uid())
  );

-- Expense Splits
create policy "Trip members can view expense splits"
  on public.expense_splits for select
  to authenticated
  using (
    exists (
      select 1 from public.expenses
      where expenses.id = expense_splits.expense_id
      and public.is_trip_member(expenses.trip_id, auth.uid())
    )
  );

create policy "Trip members can manage expense splits"
  on public.expense_splits for insert
  to authenticated
  with check (
    exists (
      select 1 from public.expenses
      where expenses.id = expense_splits.expense_id
      and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())
    )
  );

create policy "Trip members can update expense splits"
  on public.expense_splits for update
  to authenticated
  using (
    exists (
      select 1 from public.expenses
      where expenses.id = expense_splits.expense_id
      and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())
    )
  );

create policy "Trip members can delete expense splits"
  on public.expense_splits for delete
  to authenticated
  using (
    exists (
      select 1 from public.expenses
      where expenses.id = expense_splits.expense_id
      and public.is_trip_owner_or_editor(expenses.trip_id, auth.uid())
    )
  );
