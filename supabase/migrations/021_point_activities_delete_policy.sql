-- =====================================================
-- Migration 021: Let admins delete point activities (fix revoke)
--
-- BUG: revoking an award reported success but never removed the row,
-- so balances didn't change.
--
-- CAUSE: point_activities has RLS enabled with SELECT and INSERT
-- policies, but NO DELETE policy. Under RLS, a DELETE with no matching
-- policy silently affects zero rows and returns no error — so the
-- action's delete call "succeeded" while deleting nothing.
--
-- FIX: add a DELETE policy for admins. (Also an UPDATE policy for
-- admins, so future point corrections/edits don't hit the same wall.)
--
-- Employees still can't delete or edit their own point rows — only
-- admins, matching how awards are created.
-- =====================================================

drop policy if exists "admins delete activities" on public.point_activities;
create policy "admins delete activities" on public.point_activities
  for delete
  using (public.is_admin());

drop policy if exists "admins update activities" on public.point_activities;
create policy "admins update activities" on public.point_activities
  for update
  using (public.is_admin())
  with check (public.is_admin());
