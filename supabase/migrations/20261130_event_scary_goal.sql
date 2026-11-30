-- "Do the scary thing" answers saved with each ticket (goal column holds the scary thing itself).
alter table public.event_registrations
  add column if not exists scary_fear text,
  add column if not exists scary_level smallint check (scary_level between 1 and 10),
  add column if not exists scary_proof text,
  add column if not exists scary_by text;
