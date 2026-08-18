import { createClient } from "@/lib/supabase/server";
import SummaryTable from "./SummaryTable";

export const dynamic = "force-dynamic";

const POINT_TO_PHP = 5; // Conversion rate from the matrix sheet

export type SummaryRow = {
  id: string;
  name: string;
  is_active: boolean;
  /** Access level only — admins are employees too and appear in this list. */
  role: "employee" | "admin";
  y2023: number;
  y2024: number;
  y2025: number;
  y2026: number;
  /** carryover + earned, before redemptions */
  credited: number;
  /** committed to orders (excludes rejected) */
  redeemed: number;
  /** credited - redeemed: what they can still spend */
  available: number;
  /** available * PHP rate: what the company still owes */
  owed_php: number;
};

export default async function AdminSummaryPage() {
  const supabase = await createClient();

  const [profilesRes, historicalRes, currentYearRes, ordersRes] = await Promise.all([
    supabase.from("profiles").select("id, name, is_active, role").order("name"),
    supabase.from("historical_year_points").select("employee_id, year, points"),
    supabase
      .from("point_activities")
      .select("employee_id, points, created_at")
      .gte("created_at", "2026-01-01")
      .lt("created_at", "2027-01-01"),
    supabase
      .from("redemption_orders")
      .select("employee_id, points_spent, status")
      .neq("status", "rejected"),
  ]);

  const profiles = profilesRes.data ?? [];
  const historical = historicalRes.data ?? [];
  const current = currentYearRes.data ?? [];
  const orders = ordersRes.data ?? [];

  // Everyone on the team appears here. `role` is an access level, not an
  // employment status — admins earn and redeem points like anyone else.
  const rows: SummaryRow[] = profiles
    .map((p: { id: string; name: string; is_active: boolean; role: "employee" | "admin" }) => {
      const yearSum = (yr: number) =>
        historical
          .filter((h: { employee_id: string; year: number }) => h.employee_id === p.id && h.year === yr)
          .reduce((sum: number, h: { points: number }) => sum + h.points, 0);

      const y2023 = yearSum(2023);
      const y2024 = yearSum(2024);
      const y2025 = yearSum(2025);
      const y2026 = current
        .filter((c: { employee_id: string }) => c.employee_id === p.id)
        .reduce((sum: number, c: { points: number }) => sum + c.points, 0);

      const redeemed = orders
        .filter((o: { employee_id: string }) => o.employee_id === p.id)
        .reduce((sum: number, o: { points_spent: number }) => sum + o.points_spent, 0);

      const credited = y2023 + y2024 + y2025 + y2026;
      const available = credited - redeemed;

      return {
        id: p.id,
        name: p.name,
        is_active: p.is_active,
        role: p.role,
        y2023,
        y2024,
        y2025,
        y2026,
        credited,
        redeemed,
        available,
        owed_php: available * POINT_TO_PHP,
      };
    });

  const totals = rows.reduce(
    (acc, r) => ({
      y2023: acc.y2023 + r.y2023,
      y2024: acc.y2024 + r.y2024,
      y2025: acc.y2025 + r.y2025,
      y2026: acc.y2026 + r.y2026,
      credited: acc.credited + r.credited,
      redeemed: acc.redeemed + r.redeemed,
      available: acc.available + r.available,
      owed_php: acc.owed_php + r.owed_php,
    }),
    { y2023: 0, y2024: 0, y2025: 0, y2026: 0, credited: 0, redeemed: 0, available: 0, owed_php: 0 },
  );

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="font-serif text-3xl font-semibold">Summary of points</h1>
        <p className="text-sm text-ink-soft mt-1">
          Remaining (unredeemed) points per employee, per year — mirrors the matrix sheet&apos;s
          &ldquo;Summary of Points 2023-2026&rdquo; tab. Prior years are carried-over snapshots and
          are still spendable; 2026 is live from this portal. Redemptions draw against the combined
          pool. Peso liability is what&apos;s still owed, at ₱{POINT_TO_PHP} per point.
          Click any name for a full point-by-point history and their redeemed items.
        </p>
      </div>

      <SummaryTable rows={rows} totals={totals} pointToPhp={POINT_TO_PHP} />
    </main>
  );
}
