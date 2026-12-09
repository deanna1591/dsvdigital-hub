import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import TeamList from "./TeamList";

export const dynamic = "force-dynamic";

export type Employee = {
  id: string;
  name: string;
  email: string | null;
  photo_url: string | null;
  role: "employee" | "admin";
  company_client: string | null;
  employment_status: string | null;
  phone: string | null;
  birthday: string | null;
  member_since: string | null;
  is_active: boolean;
  created_at: string;
};

export default async function AdminTeamPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  const employees = (data ?? []) as Employee[];

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-serif text-3xl font-semibold">Team</h1>
          <p className="text-sm text-ink-soft mt-1">
            Add new employees and manage existing profiles. Adding someone creates
            their account instantly and gives you a password to hand over.
          </p>
        </div>
        <a
          href="/admin/team/bulk"
          className="text-xs font-bold text-graphite border-[1.5px] border-graphite rounded-full px-3 py-1.5 bg-paper hover:bg-cream"
        >
          📊 Bulk invite (CSV)
        </a>
      </div>

      <TeamList employees={employees} currentUserId={user.id} />
    </main>
  );
}
