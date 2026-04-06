-- ============================================
-- FIX v2: Allow trip creator to see their trip
-- Run this in Supabase SQL Editor
-- ============================================

-- Drop and recreate trips SELECT policy to also allow creator
drop policy if exists "Trip members can view trips" on public.trips;

create policy "Trip members can view trips"
  on public.trips for select
  to authenticated
  using (
    created_by = auth.uid()
    or public.is_trip_member(id, auth.uid())
  );
