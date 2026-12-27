-- Small Touches: the athlete's chosen Player Card colour (add-only).
-- Empty (null) = the card follows the app's colour scheme, as today.
alter table public.profiles add column if not exists card_accent text;
