import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/me";
import ActivityTable from "@/app/dashboard/components/ActivityTable";
import MyPointsSummary, { type YearRow } from "./MyPointsSummary";
import type { PointActivity, PointCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

// The portal went live in 2026. Earlier years come from the matrix
// snapshot in historical_year_points.
const LIVE_YEAR = 2026;
const FIRST_YEAR = 2023;

export default async function PointsPage() {
  const { me, userId } = await getCurrentUser();
  const supabase = await createClient();

  const [activityRes, categoriesRes, historicalRes] = await Promise.all([
    supabase
      .from("point_activities")
      .select("*")
      .eq("employee_id", userId)
      .order("created_at", { ascending: false }),
    supabase.from("point_categories").select("*"),
    supabase
      .from("historical_year_points")
      .select("year, points")
      .eq("employee_id", userId),
  ]);

  const activity = (activityRes.data ?? []) as PointActivity[];
  const categories = (categoriesRes.data ?? []) as PointCategory[];
  const historical = (historicalRes.data ?? []) as { year: number; points: number }[];

  // Points earned in the live year, straight from this employee's activity
  const earnedLiveYear = activity
    .filter((a) => new Date(a.created_at).getUTCFullYear() === LIVE_YEAR)
    .reduce((sum, a) => sum + a.points, 0);

  // Build one row per year: snapshots for past years, live sum for LIVE_YEAR
  const years: YearRow[] = [];
  for (let y = FIRST_YEAR; y <= LIVE_YEAR; y++) {
    if (y === LIVE_YEAR) {
      years.push({ year: y, points: earnedLiveYear, isLive: true });
    } else {
      const snapshot = historical.find((h) => h.year === y);
      years.push({ year: y, points: snapshot?.points ?? 0, isLive: false });
    }
  }

  return (
    <>
      <MyPointsSummary
        years={years}
        credited={me.credited_total}
        redeemed={me.redeemed_total}
        balance={me.balance}
      />
      <h2 className="font-serif text-xl font-semibold mb-3">Activity history</h2>
      <ActivityTable activity={activity} categories={categories} />
    </>
  );
}
