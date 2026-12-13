-- Keep the venue private until people have a ticket. The public feed sends only the area.
alter table events add column if not exists venue_private boolean not null default false;
alter table events add column if not exists venue_area text;
-- public_site(): venue, venue_short, address and maps are null when venue_private (see the live function)
