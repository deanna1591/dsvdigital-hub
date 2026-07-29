-- =====================================================
-- Migration 020: Allow zero-point missions
--
-- missions.points had check (points > 0), which blocked admins from
-- creating just-for-fun missions worth no points. daily_sparks.points
-- already had no such constraint, so sparks only needed the app-level
-- change — but missions needs the DB constraint relaxed.
--
-- Negatives are still disallowed. Approving a zero-point mission skips
-- the point_activities insert entirely (that table keeps its
-- check(points > 0)), so the ledger stays clean.
--
-- The original constraint was declared inline and unnamed, so Postgres
-- auto-named it. This finds and drops whichever CHECK constraint governs
-- missions.points, then adds a named one allowing >= 0.
-- =====================================================

do $$
declare
  con_name text;
begin
  -- Find any CHECK constraint on public.missions that references "points"
  for con_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'missions'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%points%'
  loop
    execute format('alter table public.missions drop constraint %I', con_name);
    raise notice 'Dropped constraint %', con_name;
  end loop;

  alter table public.missions
    add constraint missions_points_check check (points >= 0);
  raise notice 'Added missions_points_check (points >= 0)';
end $$;

-- Verify
select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.missions'::regclass and contype = 'c';
