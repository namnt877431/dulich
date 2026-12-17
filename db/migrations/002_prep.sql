-- Tab "Chuẩn bị": đồ cần mang và lưu ý của chuyến đi. Chỉ thêm bảng mới nên bản app cũ vẫn chạy được.

-- kind = 'each'  : mỗi người tự mang, ai xong người nấy đánh dấu
-- kind = 'shared': đồ chung, chỉ cần một người mang (assignee_id)
create table packing_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  title text not null,
  kind text not null check (kind in ('each', 'shared')),
  assignee_id uuid references profiles(id) on delete set null,
  created_by uuid references profiles(id) on delete set null,
  -- clock_timestamp() để các món thêm cùng lúc vẫn giữ đúng thứ tự
  created_at timestamptz not null default clock_timestamp()
);
create index idx_packing_items_trip on packing_items(trip_id, created_at);

create table packing_checks (
  item_id uuid not null references packing_items(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  checked_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

-- scope = 'before': lưu ý trước khi đi, tự ẩn khỏi Tổng quan từ ngày khởi hành
-- scope = 'trip'  : hiện suốt chuyến
create table trip_notes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  body text not null,
  scope text not null default 'trip' check (scope in ('before', 'trip')),
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_trip_notes_trip on trip_notes(trip_id, created_at);

create trigger trip_notes_updated_at before update on trip_notes
  for each row execute function set_updated_at();
