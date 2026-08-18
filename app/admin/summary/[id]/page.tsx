import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import EmployeeDetail, { type LedgerRow, type OrderRow } from "./EmployeeDetail";

export const dynamic = "force-dynamic";

const POINT_TO_PHP = 5;

export default async function EmployeeSummaryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [profileRes, activityRes, historicalRes, ordersRes, categoriesRes] = await Promise.all([
    supabase.from("profiles").select("id, name, email, role, is_active, photo_url").eq("id", id).single(),
    supabase
      .from("point_activities")
      .select("id, category_id, points, note, created_at, awarded_by")
      .eq("employee_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("historical_year_points")
      .select("year, points")
      .eq("employee_id", id)
      .order("year"),
    supabase
      .from("redemption_orders")
      .select("id, item_name, item_icon, points_spent, peso_value, status, created_at, admin_note")
      .eq("employee_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("point_categories").select("id, name"),
  ]);

  if (profileRes.error || !profileRes.data) notFound();

  const profile = profileRes.data;
  const categoryName = new Map(
    ((categoriesRes.data ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]),
  );

  const activities = (activityRes.data ?? []) as {
    id: string; category_id: string; points: number; note: string | null; created_at: string;
  }[];
  const historical = (historicalRes.data ?? []) as { year: number; points: number }[];
  const orders = (ordersRes.data ?? []) as OrderRow[];

  // Build a unified ledger: carryover snapshots + every portal activity
  const ledger: LedgerRow[] = [];

  for (const h of historical) {
    if (h.points === 0) continue;
    ledger.push({
      id: `carry-${h.year}`,
      date: `${h.year}-01-01`,
      dateLabel: `${h.year} carryover`,
      category: "Prior-year carryover",
      note: `Remaining points carried over from ${h.year}`,
      points: h.points,
      isCarryover: true,
    });
  }
  for (const a of activities) {
    ledger.push({
      id: a.id,
      date: a.created_at,
      dateLabel: new Date(a.created_at).toLocaleDateString("en-US", {
        year: "numeric", month: "short", day: "numeric",
      }),
      category: categoryName.get(a.category_id) ?? a.category_id,
      note: a.note ?? "",
      points: a.points,
      isCarryover: false,
    });
  }
  // Newest first, but carryover (dated Jan 1 of its year) sorts naturally by year
  ledger.sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime());

  const carryoverTotal = historical.reduce((s, h) => s + h.points, 0);
  const earnedTotal = activities.reduce((s, a) => s + a.points, 0);
  const creditedTotal = carryoverTotal + earnedTotal;
  const redeemedTotal = orders
    .filter((o) => o.status !== "rejected")
    .reduce((s, o) => s + o.points_spent, 0);
  const balance = creditedTotal - redeemedTotal;

  return (
    <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8">
      <Link href="/admin/summary" className="text-sm text-bronze font-bold hover:underline">
        ← Back to summary
      </Link>

      <EmployeeDetail
        profile={profile}
        ledger={ledger}
        orders={orders}
        totals={{
          carryover: carryoverTotal,
          earned: earnedTotal,
          credited: creditedTotal,
          redeemed: redeemedTotal,
          balance,
        }}
        pointToPhp={POINT_TO_PHP}
      />
    </main>
  );
}
