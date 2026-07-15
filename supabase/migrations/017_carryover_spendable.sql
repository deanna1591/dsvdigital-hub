-- =====================================================
-- Migration 017: Prior-year points are spendable
--
-- Migration 015 introduced historical_year_points as a display-only
-- snapshot, deliberately excluded from the spendable balance.
--
-- That was wrong. The matrix sheet's per-year figures are REMAINING
-- (unredeemed) points — money the company still owes. An employee
-- carrying 590 points from 2025 can spend them.
--
-- This redefines employee_balances so the carryover counts:
--
--   balance = carryover_total + earned_total - redeemed_total
--
-- where:
--   carryover_total = sum(historical_year_points)   [2023-2025 snapshots]
--   earned_total    = sum(point_activities)         [2026 onward, live]
--   redeemed_total  = sum(redemption_orders)        [excluding rejected]
--
-- The snapshots stay immutable — they record where the carryover came
-- from. Redemptions draw against the combined pool, so we never have to
-- decide which year a given order "used up".
-- =====================================================

create or replace view public.employee_balances as
select
  p.id,
  p.name,
  p.role,
  p.is_active,

  -- Prior-year remaining points carried over from the matrix
  coalesce((
    select sum(points) from public.historical_year_points
    where employee_id = p.id
  ), 0) as carryover_total,

  -- Points earned inside the portal
  coalesce((
    select sum(points) from public.point_activities
    where employee_id = p.id
  ), 0) as earned_total,

  -- Points committed to orders (pending + approved + delivered)
  coalesce((
    select sum(points_spent) from public.redemption_orders
    where employee_id = p.id and status != 'rejected'
  ), 0) as redeemed_total,

  -- Everything they were ever credited, before redemptions
  coalesce((
    select sum(points) from public.historical_year_points
    where employee_id = p.id
  ), 0)
  + coalesce((
    select sum(points) from public.point_activities
    where employee_id = p.id
  ), 0) as credited_total,

  -- Spendable now
  coalesce((
    select sum(points) from public.historical_year_points
    where employee_id = p.id
  ), 0)
  + coalesce((
    select sum(points) from public.point_activities
    where employee_id = p.id
  ), 0)
  - coalesce((
    select sum(points_spent) from public.redemption_orders
    where employee_id = p.id and status != 'rejected'
  ), 0) as balance

from public.profiles p;

comment on view public.employee_balances is
  'Per-employee point balance. Carryover (prior-year remaining from the matrix) plus points earned in the portal, minus everything committed to redemption orders. All prior-year points are live and spendable.';
