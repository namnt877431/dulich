-- Trip expense mode: Splitwise-style splits vs common fund ("nồi cơm chung")
alter table public.trips
  add column if not exists common_fund_initial numeric(14, 2) default 0 not null;

alter table public.trips
  add column if not exists expense_mode text;

update public.trips
set expense_mode = coalesce(expense_mode, 'splitwise');

alter table public.trips
  alter column expense_mode set default 'splitwise';

alter table public.trips
  alter column expense_mode set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'trips_expense_mode_check'
  ) then
    alter table public.trips
      add constraint trips_expense_mode_check
      check (expense_mode in ('splitwise', 'common_fund'));
  end if;
end $$;
