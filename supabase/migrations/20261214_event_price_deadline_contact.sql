-- Early price with a real deadline (price_change_at), the price after it, and public contact details for the event page
alter table events add column if not exists price_change_at timestamptz;
alter table events add column if not exists price_onsite_late int;
alter table events add column if not exists price_online_late int;
-- public_settings "contact": { whatsapp, email, tiktok, instagram, followers, intl }
-- public_site() also returns price_change_at, price_onsite_late, price_online_late (see live function)
