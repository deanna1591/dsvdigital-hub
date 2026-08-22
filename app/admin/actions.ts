"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const, supabase: null, user: null };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return { error: "Not authorized" as const, supabase: null, user: null };
  return { error: null, supabase, user };
}

export async function approveOrder(orderId: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  const { error } = await supabase
    .from("redemption_orders")
    .update({ status: "processing", approved_by: user!.id })
    .eq("id", orderId)
    .eq("status", "pending");

  if (error) return { error: error.message };
  revalidatePath("/admin");
}

export async function rejectOrder(orderId: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  const { error } = await supabase
    .from("redemption_orders")
    .update({ status: "rejected", approved_by: user!.id })
    .eq("id", orderId)
    .eq("status", "pending");

  if (error) return { error: error.message };
  revalidatePath("/admin");
}

export async function markDelivered(orderId: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  const { error } = await supabase
    .from("redemption_orders")
    .update({ status: "delivered" })
    .eq("id", orderId)
    .eq("status", "processing");

  if (error) return { error: error.message };
  revalidatePath("/admin");
}

export async function awardPoints({
  employeeId,
  categoryId,
  points,
  note,
}: {
  employeeId: string;
  categoryId: string;
  points: number;
  note: string;
}): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  if (!Number.isFinite(points) || points <= 0) return { error: "Points must be > 0" };

  const { error } = await supabase.from("point_activities").insert({
    employee_id: employeeId,
    category_id: categoryId,
    points,
    note: note || null,
    awarded_by: user!.id,
  });

  if (error) return { error: error.message };
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

/**
 * Revoke a point award — for awards made by mistake.
 *
 * Deletes the point_activities row outright, so the employee's balance
 * recalculates immediately via the employee_balances view. There's no
 * "negative points" row left behind; the award simply never happened.
 *
 * Guard: refuses to revoke an award that a spark claim, bingo claim,
 * slot spin, or mission submission is hanging off. Those points were
 * earned by the employee doing something, not typed in by an admin —
 * unpicking them would leave the claim orphaned and silently re-claimable.
 * Reject the underlying claim instead.
 */
export async function revokePointActivity(
  activityId: string,
): Promise<{ ok: true; points: number; name: string } | { error: string }> {
  const { error: authErr, supabase } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };
  if (!activityId) return { error: "Missing activity id" };

  // Load it first so we can report what was removed
  const { data: activity, error: fetchErr } = await supabase
    .from("point_activities")
    .select("id, points, employee_id, note")
    .eq("id", activityId)
    .single();

  if (fetchErr || !activity) return { error: "Award not found — it may already be revoked" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", activity.employee_id)
    .single();

  // Is anything referencing this award?
  const [sparkRes, bingoRes, slotRes, missionRes] = await Promise.all([
    supabase.from("daily_spark_claims").select("id", { count: "exact", head: true })
      .eq("awarded_activity_id", activityId),
    supabase.from("bingo_claims").select("id", { count: "exact", head: true })
      .eq("awarded_activity_id", activityId),
    supabase.from("slot_spins").select("id", { count: "exact", head: true })
      .eq("awarded_activity_id", activityId),
    supabase.from("mission_submissions").select("id", { count: "exact", head: true })
      .eq("awarded_activity_id", activityId),
  ]);

  const linked =
    (sparkRes.count ?? 0) + (bingoRes.count ?? 0) +
    (slotRes.count ?? 0) + (missionRes.count ?? 0);

  if (linked > 0) {
    const source =
      (sparkRes.count ?? 0) > 0 ? "a spark claim" :
      (bingoRes.count ?? 0) > 0 ? "a bingo claim" :
      (slotRes.count ?? 0) > 0 ? "a slot machine win" : "a mission submission";
    return {
      error: `These points came from ${source}, not a manual award. Reject that claim instead — revoking here would leave it orphaned.`,
    };
  }

  const { data: deleted, error: delErr } = await supabase
    .from("point_activities")
    .delete()
    .eq("id", activityId)
    .select("id");

  if (delErr) return { error: delErr.message };

  // Under RLS, a delete with no matching policy affects zero rows and
  // returns no error. Verify a row actually went, so we never report a
  // phantom success (this is what the missing DELETE policy caused).
  if (!deleted || deleted.length === 0) {
    return {
      error:
        "Couldn't remove the award — the database blocked the delete. " +
        "Make sure migration 021 (admin delete policy) has been run.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/summary");
  revalidatePath("/dashboard");
  revalidatePath("/today");
  revalidatePath("/rewards/points");

  return { ok: true, points: activity.points, name: profile?.name ?? "employee" };
}

export async function approveSubmission(submissionId: string, reviewNote: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  // Fetch submission + mission to get points + employee
  const { data: submission, error: subErr } = await supabase
    .from("mission_submissions")
    .select("*, mission:missions(*)")
    .eq("id", submissionId)
    .eq("status", "pending")
    .single();

  if (subErr || !submission) return { error: "Submission not found or already reviewed" };

  const mission = submission.mission as { title: string; points: number };

  // Zero-point missions are approved without a point_activities row —
  // same reasoning as sparks (the check(points > 0) constraint, and no
  // reason to log a 0-value award). The submission is still approved.
  let activityId: string | null = null;
  if (mission.points > 0) {
    const { data: activity, error: actErr } = await supabase
      .from("point_activities")
      .insert({
        employee_id: submission.employee_id,
        category_id: "engagement",
        points: mission.points,
        note: `Mission: ${mission.title}`,
        awarded_by: user!.id,
      })
      .select("id")
      .single();
    if (actErr || !activity) return { error: `Failed to award points: ${actErr?.message}` };
    activityId = activity.id;
  }

  // Update submission status
  const { error: updErr } = await supabase
    .from("mission_submissions")
    .update({
      status: "approved",
      reviewed_by: user!.id,
      review_note: reviewNote.trim() || null,
      awarded_activity_id: activityId,
    })
    .eq("id", submissionId);

  if (updErr) return { error: updErr.message };

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function rejectSubmission(submissionId: string, reviewNote: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  const { error } = await supabase
    .from("mission_submissions")
    .update({
      status: "rejected",
      reviewed_by: user!.id,
      review_note: reviewNote.trim() || null,
    })
    .eq("id", submissionId)
    .eq("status", "pending");

  if (error) return { error: error.message };
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

// ============ DAILY SPARK ADMIN ACTIONS ============

export async function approveSparkClaim(claimId: string, reviewNote: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  const { data: claim, error: cErr } = await supabase
    .from("daily_spark_claims")
    .select("*, spark:daily_sparks(*)")
    .eq("id", claimId)
    .eq("status", "pending")
    .single();
  if (cErr || !claim) return { error: "Claim not found or already reviewed" };

  const spark = claim.spark as { title: string; points: number };

  // Zero-point sparks are approved without a point_activities row.
  // (point_activities has check(points > 0), and a 0-value row would be
  // noise in the ledger anyway.) The claim is still marked approved so
  // the employee sees it went through.
  let activityId: string | null = null;
  if (spark.points > 0) {
    const { data: activity, error: actErr } = await supabase
      .from("point_activities")
      .insert({
        employee_id: claim.employee_id,
        category_id: "engagement",
        points: spark.points,
        note: `Daily Spark: ${spark.title}`,
        awarded_by: user!.id,
      })
      .select("id")
      .single();
    if (actErr || !activity) return { error: `Failed to award points: ${actErr?.message}` };
    activityId = activity.id;
  }

  const { error: updErr } = await supabase
    .from("daily_spark_claims")
    .update({
      status: "approved",
      reviewed_by: user!.id,
      review_note: reviewNote.trim() || null,
      awarded_activity_id: activityId,
    })
    .eq("id", claimId);
  if (updErr) return { error: updErr.message };

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function rejectSparkClaim(claimId: string, reviewNote: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  const { error } = await supabase
    .from("daily_spark_claims")
    .update({
      status: "rejected",
      reviewed_by: user!.id,
      review_note: reviewNote.trim() || null,
    })
    .eq("id", claimId)
    .eq("status", "pending");
  if (error) return { error: error.message };
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

// ============ BINGO ADMIN ACTIONS ============

export async function approveBingoClaim(claimId: string, reviewNote: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  const { data: claim, error: cErr } = await supabase
    .from("bingo_claims")
    .select("*, square:bingo_squares(label, points), event:bingo_events(title)")
    .eq("id", claimId)
    .eq("status", "pending")
    .single();
  if (cErr || !claim) return { error: "Claim not found or already reviewed" };

  const square = claim.square as { label: string; points: number };
  const event = claim.event as { title: string };

  const { data: activity, error: actErr } = await supabase
    .from("point_activities")
    .insert({
      employee_id: claim.employee_id,
      category_id: "engagement",
      points: square.points,
      note: `${event.title}: ${square.label}`,
      awarded_by: user!.id,
    })
    .select("id")
    .single();
  if (actErr || !activity) return { error: `Failed to award points: ${actErr?.message}` };

  const { error: updErr } = await supabase
    .from("bingo_claims")
    .update({
      status: "approved",
      reviewed_by: user!.id,
      review_note: reviewNote.trim() || null,
      awarded_activity_id: activity.id,
    })
    .eq("id", claimId);
  if (updErr) return { error: updErr.message };

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function rejectBingoClaim(claimId: string, reviewNote: string): Promise<{ error?: string } | void> {
  const { error: authErr, supabase, user } = await requireAdmin();
  if (authErr || !supabase) return { error: authErr || "Auth failed" };

  const { error } = await supabase
    .from("bingo_claims")
    .update({
      status: "rejected",
      reviewed_by: user!.id,
      review_note: reviewNote.trim() || null,
    })
    .eq("id", claimId)
    .eq("status", "pending");
  if (error) return { error: error.message };
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}
