-- Thông báo đẩy: thiết bị đã bật, loại thông báo mỗi người tắt, và nhật ký nhắc theo giờ để không gửi trùng.

create table push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
create index idx_push_subscriptions_user on push_subscriptions(user_id);

create table notify_prefs (
  user_id uuid primary key references profiles(id) on delete cascade,
  off text[] not null default '{}'
);

create table notify_log (
  trip_id uuid not null references trips(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null,
  sent_on date not null,
  primary key (trip_id, user_id, kind, sent_on)
);
