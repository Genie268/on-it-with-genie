alter table public.slot_bookings
  add column if not exists reminded_day timestamptz,
  add column if not exists reminded_genie_day timestamptz,
  add column if not exists reminded_genie_live timestamptz,
  add column if not exists client_invited_at timestamptz,
  add column if not exists cal_cancelled_at timestamptz;
-- sessions cancelled before this change are already dealt with
update public.slot_bookings set cal_cancelled_at = now() where status = 'cancelled' and cal_cancelled_at is null;
