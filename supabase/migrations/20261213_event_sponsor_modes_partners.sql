-- Sponsored seats can be in the room or online; sponsors can show their first name on the sponsor wall
alter table event_sponsorships add column if not exists mode text not null default 'onsite';
alter table event_sponsorships add column if not exists show_name boolean not null default true;
-- Businesses / organisations who want to sponsor or partner
create table if not exists partner_requests (
  id uuid primary key default gen_random_uuid(),
  event text,
  name text not null,
  organization text,
  email text not null,
  phone text,
  message text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table partner_requests enable row level security;
