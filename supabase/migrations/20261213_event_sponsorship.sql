-- Sponsored seats: people pay for seats Genie gives to people who can't afford one.
create table if not exists event_sponsorships (
  id uuid primary key default gen_random_uuid(),
  event text not null,
  name text not null,
  email text not null,
  phone text,
  location text,
  seats int not null check (seats > 0 and seats <= 50),
  amount int not null default 0,          -- naira paid for these seats
  pay_ref text unique,
  status text not null default 'pending', -- pending | confirmed
  paid_at timestamptz,
  registration_id uuid,                   -- set when bought together with the sponsor's own ticket
  created_at timestamptz not null default now()
);
create index if not exists event_sponsorships_event on event_sponsorships(event, status);
alter table event_sponsorships enable row level security;

-- People asking for a sponsored seat
create table if not exists sponsor_requests (
  id uuid primary key default gen_random_uuid(),
  event text not null,
  name text not null,
  email text not null,
  phone text,
  location text,
  reason text,
  status text not null default 'open',    -- open | given | closed
  registration_id uuid,
  created_at timestamptz not null default now(),
  unique (event, email)
);
alter table sponsor_requests enable row level security;

-- A pass Genie gave out from the sponsored pool
alter table event_registrations add column if not exists sponsored boolean not null default false;
