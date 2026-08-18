"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { revokePointActivity } from "../actions";

export type RecentAward = {
  id: string;
  employee_name: string;
  category_name: string;
  points: number;
  note: string | null;
  created_at: string;
  /** true when a claim/spin/submission created this row */
  is_linked: boolean;
};

export default function RecentAwards({ awards }: { awards: RecentAward[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleRevoke(a: RecentAward) {
    setError(null);
    const when = new Date(a.created_at).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
    });
    const msg =
      `Revoke ${a.points} pts from ${a.employee_name}?\n\n` +
      `${a.category_name} — ${when}\n` +
      `${a.note ? `"${a.note}"\n` : ""}` +
      `\nTheir balance drops by ${a.points} immediately. This can't be undone — ` +
      `you'd have to award the points again.`;
    if (!confirm(msg)) return;

    startTransition(async () => {
      const res = await revokePointActivity(a.id);
      if ("error" in res) {
        setError(res.error);
      } else {
        setSuccess(`Successful — revoked ${res.points} pts from ${res.name}.`);
        router.refresh();
      }
    });
  }

  if (awards.length === 0) {
    return (
      <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-y2k-3 p-10 text-center text-ink-faint text-sm">
        No points awarded yet.
      </div>
    );
  }

  return (
    <>
      {success && (
        <div className="mb-3 p-3 bg-good/10 border-[1.5px] border-good text-good text-sm rounded-y2k font-medium flex items-start justify-between gap-3">
          <span>✓ {success}</span>
          <button onClick={() => setSuccess(null)} className="text-good/70 hover:text-good font-bold shrink-0" aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="mb-3 p-3 bg-error/10 border-[1.5px] border-error text-error text-sm rounded-y2k font-medium">
          ⚠️ {error}
        </div>
      )}

      <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-y2k-3 overflow-x-auto">
        <table className="w-full">
          <thead className="bg-cream border-b-[1.5px] border-graphite">
            <tr>
              <Th>Date</Th>
              <Th>Employee</Th>
              <Th>Category</Th>
              <Th>Note</Th>
              <Th className="text-right">Points</Th>
              <Th className="text-right pr-5">Action</Th>
            </tr>
          </thead>
          <tbody>
            {awards.map((a, i) => (
              <tr key={a.id} className={`hover:bg-cream/40 ${i > 0 ? "border-t border-line" : ""}`}>
                <Td className="text-ink-soft whitespace-nowrap">{fmtDate(a.created_at)}</Td>
                <Td><strong>{a.employee_name}</strong></Td>
                <Td>{a.category_name}</Td>
                <Td className="text-ink-soft max-w-[280px]">
                  <span className="line-clamp-1">{a.note || "—"}</span>
                </Td>
                <Td className="text-right whitespace-nowrap">
                  <strong className="text-good">+{a.points}</strong>
                </Td>
                <Td className="text-right pr-5">
                  {a.is_linked ? (
                    <span
                      className="text-[11px] text-ink-faint italic"
                      title="Earned from a claim or spin — reject that claim instead"
                    >
                      from claim
                    </span>
                  ) : (
                    <button
                      onClick={() => handleRevoke(a)}
                      disabled={pending}
                      className="text-xs font-bold text-error underline-offset-2 hover:underline disabled:opacity-50"
                    >
                      ↩ Revoke
                    </button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-ink-faint italic mt-2">
        Showing the 25 most recent awards. Revoking deletes the award outright — the balance
        recalculates instantly. Points earned from claims or spins show &ldquo;from claim&rdquo;;
        reject the claim itself to take those back.
      </p>
    </>
  );
}

function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <th className={`text-left px-4 py-3 text-[10px] tracking-[0.15em] uppercase font-bold text-ink-soft ${className}`}>
      {children}
    </th>
  );
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 text-sm align-middle ${className}`}>{children}</td>;
}
function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
