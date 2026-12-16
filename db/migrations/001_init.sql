-- Schema ban đầu (Postgres thuần, thay cho Supabase).
-- Giữ nguyên bảng/cột như supabase/schema.sql để UI không phải đổi kiểu dữ liệu.
-- Khác Supabase:
--   * profiles là bảng người dùng luôn (thêm password_hash), không còn auth.users.
--   * sessions: phiên đăng nhập (cookie chỉ giữ token, DB giữ sha256 của token).
--   * Không có RLS: phân quyền nằm ở server (src/lib/server/authz.ts).

create table profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  display_name text not null,
  avatar_url text,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table sessions (
  id text primary key,                       -- sha256(token) dạng hex
  user_id uuid not null references profiles(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index idx_sessions_user on sessions(user_id);
create index idx_sessions_expires on sessions(expires_at);

create table trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  cover_image text,
  start_date date not null,
  end_date date not null,
  expense_mode text not null default 'splitwise'
    check (expense_mode in ('splitwise', 'common_fund')),
  common_fund_initial numeric(14, 2) not null default 0,
  created_by uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'editor', 'viewer')),
  joined_at timestamptz not null default now(),
  unique (trip_id, user_id)
);

create table itinerary_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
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
  category text not null default 'other'
    check (category in ('transport', 'accommodation', 'activity', 'food', 'other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'VND',
  payer_id uuid not null references profiles(id) on delete cascade,
  category text not null default 'other'
    check (category in ('transport', 'accommodation', 'food', 'activity', 'shopping', 'other')),
  notes text,
  receipt_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references expenses(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  amount numeric(12, 2) not null,
  is_settled boolean not null default false,
  unique (expense_id, user_id)
);

create index idx_trip_members_trip on trip_members(trip_id);
create index idx_trip_members_user on trip_members(user_id);
create index idx_itinerary_trip_day on itinerary_items(trip_id, day_number, sort_order);
create index idx_expenses_trip on expenses(trip_id);
create index idx_expense_splits_expense on expense_splits(expense_id);

create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trips_updated_at before update on trips
  for each row execute function set_updated_at();
create trigger itinerary_items_updated_at before update on itinerary_items
  for each row execute function set_updated_at();
create trigger expenses_updated_at before update on expenses
  for each row execute function set_updated_at();
