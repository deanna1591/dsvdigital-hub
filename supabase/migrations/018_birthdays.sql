-- =====================================================
-- Migration 018: Birthdays
--
-- The portal already awards a 'birthday' point category (100 pts) and
-- the feed policy exposes birthday/anniversary milestones — but there
-- was nowhere to record WHEN someone's birthday is.
--
-- Adds profiles.birthday so the Today page can show a celebrations
-- banner. Work anniversaries come from the existing member_since.
--
-- Year is stored but never displayed — we only ever read month/day, so
-- nobody's age is on show. Admins can enter 1900-05-14 if the real year
-- isn't known or isn't wanted.
-- =====================================================

alter table public.profiles
  add column if not exists birthday date;

comment on column public.profiles.birthday is
  'Date of birth. Only month/day are ever surfaced in the UI (celebrations banner) — the year is never displayed.';

-- Speeds up the "whose birthday is coming up" lookup on /today
create index if not exists profiles_birthday_month_day_idx
  on public.profiles (
    (extract(month from birthday)),
    (extract(day from birthday))
  )
  where birthday is not null;

create index if not exists profiles_member_since_month_day_idx
  on public.profiles (
    (extract(month from member_since)),
    (extract(day from member_since))
  )
  where member_since is not null;
