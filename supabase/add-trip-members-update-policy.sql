-- Cho phép chủ chuyến cập nhật role (editor/viewer) của thành viên.
-- Chạy trong Supabase SQL Editor nếu project chưa có policy UPDATE trên trip_members.

drop policy if exists "Trip owners can update trip members" on public.trip_members;

create policy "Trip owners can update trip members"
  on public.trip_members for update to authenticated
  using (public.is_trip_owner(trip_id, auth.uid()))
  with check (public.is_trip_owner(trip_id, auth.uid()));
