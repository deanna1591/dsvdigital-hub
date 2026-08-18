"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { revokePointActivity } from "../../actions";

export type LedgerRow = {
  id: string;
  date: string;
  dateLabel: string;
  category: string;
  note: string;
  points: number;
  isCarryover: boolean;
};

export type OrderRow = {
  id: string;
  item_name: string;
  item_icon: string;
  points_spent: number;
  peso_value: number;
  status: "pending" | "processing" | "delivered" | "rejected";
  created_at: string;
  admin_note: string | null;
};

type Profile = {
  id: string;
  name: string;
  email: string | null;
  role: "employee" | "admin";
  is_active: boolean;
  photo_url: string | null;
};

type Totals = {
  carryover: number;
  earned: number;
  credited: number;
  redeemed: number;
  balance: number;
};

export default function EmployeeDetail({
  profile,
  ledger,
  orders,
  totals,
  pointToPhp,
}: {
  profile: Profile;
  ledger: LedgerRow[];
  orders: OrderRow[];
  totals: Totals;
  pointToPhp: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  function revoke(row: LedgerRow) {
    if (row.isCarryover) return;
    setBanner(null);
    const msg =
      `Revoke ${row.points} pts from ${profile.name}?\n\n` +
      `${row.category} — ${row.dateLabel}\n` +
      `${row.note ? `"${row.note}"\n` : ""}` +
      `\nTheir balance drops by ${row.points} immediately. This can't be undone.`;
    if (!confirm(msg)) return;

    startTransition(async () => {
      const res = await revokePointActivity(row.id);
      if ("error" in res) {
        setBanner({ kind: "err", msg: res.error });
      } else {
        setBanner({ kind: "ok", msg: `Successful — revoked ${res.points} pts from ${profile.name}.` });
        router.refresh();
      }
    });
  }

  function downloadCSV() {
    const header = ["Date", "Type", "Category", "Note", "Points", "PHP"];
    const rows = ledger.map((r) => [
      r.isCarryover ? r.dateLabel : new Date(r.date).toLocaleDateString("en-US"),
      r.isCarryover ? "Carryover" : "Earned",
      r.category,
      (r.note || "").replace(/"/g, '""'),
      r.points,
      r.points * pointToPhp,
    ]);
    // Redemptions as negative lines
    for (const o of orders) {
      if (o.status === "rejected") continue;
      rows.push([
        new Date(o.created_at).toLocaleDateString("en-US"),
        "Redeemed",
        o.item_name,
        `Order ${o.status}`,
        -o.points_spent,
        -o.peso_value,
      ]);
    }
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c)}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profile.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-points-detail.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mt-4">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <div className="w-14 h-14 rounded-full border-[1.5px] border-graphite overflow-hidden bg-cream shrink-0 flex items-center justify-center">
          {profile.photo_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={profile.photo_url} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="font-serif font-bold text-xl">{profile.name.slice(0, 1)}</span>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-serif text-2xl font-semibold">{profile.name}</h1>
            {profile.role === "admin" && (
              <span className="text-[9px] tracking-[0.1em] uppercase font-bold px-1.5 py-0.5 rounded-full bg-graphite text-paper">
                Admin
              </span>
            )}
            {!profile.is_active && (
              <span className="text-[9px] tracking-[0.1em] uppercase font-bold px-1.5 py-0.5 rounded-full bg-error/20 text-error border border-error">
                Inactive
              </span>
            )}
          </div>
          {profile.email && <p className="text-sm text-ink-soft">{profile.email}</p>}
        </div>
      </div>

      {banner && (
        <div
          className={`mb-4 p-3 rounded-y2k border-[1.5px] text-sm font-medium ${
            banner.kind === "ok"
              ? "bg-good/10 border-good text-good"
              : "bg-error/10 border-error text-error"
          }`}
        >
          {banner.kind === "ok" ? "✓ " : "⚠️ "}
          {banner.msg}
        </div>
      )}

      {/* Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-6">
        <Stat label="Carryover" value={totals.carryover} accent="bg-lavender" />
        <Stat label="Earned" value={totals.earned} accent="bg-bubblegum" />
        <Stat label="Credited" value={totals.credited} accent="bg-cotton" />
        <Stat label="Redeemed" value={totals.redeemed} accent="bg-cream" negative />
        <Stat label="Balance" value={totals.balance} accent="bg-goldrush" php={totals.balance * pointToPhp} />
      </div>

      {/* Points ledger */}
      <div className="flex items-baseline justify-between mb-3 flex-wrap gap-2">
        <h2 className="font-serif text-xl font-semibold">Points history</h2>
        <button onClick={downloadCSV} className="btn btn-ghost text-xs">
          ⬇ Download detail CSV
        </button>
      </div>

      {ledger.length === 0 ? (
        <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-y2k p-8 text-center text-ink-faint text-sm mb-8">
          No points yet.
        </div>
      ) : (
        <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-y2k overflow-x-auto mb-8">
          <table className="w-full">
            <thead className="bg-cream border-b-[1.5px] border-graphite">
              <tr>
                <Th>Date</Th>
                <Th>Category</Th>
                <Th>Note</Th>
                <Th className="text-right">Points</Th>
                <Th className="text-right pr-5">Action</Th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((r, i) => (
                <tr key={r.id} className={i > 0 ? "border-t border-line" : ""}>
                  <Td className="whitespace-nowrap text-ink-soft">{r.dateLabel}</Td>
                  <Td>
                    {r.category}
                    {r.isCarryover && (
                      <span className="ml-1.5 text-[9px] tracking-[0.1em] uppercase font-bold px-1.5 py-0.5 rounded-full bg-lavender/40 border border-line align-middle">
                        Carryover
                      </span>
                    )}
                  </Td>
                  <Td className="text-ink-soft max-w-[320px]">
                    <span className="line-clamp-2">{r.note || "—"}</span>
                  </Td>
                  <Td className="text-right whitespace-nowrap">
                    <strong className={r.points > 0 ? "text-good" : "text-ink-faint"}>
                      {r.points > 0 ? `+${r.points}` : "0"}
                    </strong>
                  </Td>
                  <Td className="text-right pr-5">
                    {r.isCarryover ? (
                      <span className="text-[11px] text-ink-faint italic" title="Carryover snapshots can't be revoked here">
                        —
                      </span>
                    ) : (
                      <button
                        onClick={() => revoke(r)}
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
      )}

      {/* Redemptions */}
      <h2 className="font-serif text-xl font-semibold mb-3">Redeemed items</h2>
      {orders.length === 0 ? (
        <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-y2k p-8 text-center text-ink-faint text-sm">
          No redemptions yet.
        </div>
      ) : (
        <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-y2k overflow-x-auto">
          <table className="w-full">
            <thead className="bg-cream border-b-[1.5px] border-graphite">
              <tr>
                <Th>Date</Th>
                <Th>Item</Th>
                <Th className="text-right">Points</Th>
                <Th className="text-right">PHP</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o, i) => (
                <tr key={o.id} className={i > 0 ? "border-t border-line" : ""}>
                  <Td className="whitespace-nowrap text-ink-soft">
                    {new Date(o.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                  </Td>
                  <Td><span className="mr-1.5">{o.item_icon}</span><strong>{o.item_name}</strong></Td>
                  <Td className="text-right whitespace-nowrap">
                    <span className={o.status === "rejected" ? "text-ink-faint line-through" : "text-error"}>
                      −{o.points_spent}
                    </span>
                  </Td>
                  <Td className="text-right whitespace-nowrap text-ink-soft">₱{o.peso_value.toLocaleString()}</Td>
                  <Td><StatusPill status={o.status} /></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {orders.some((o) => o.status === "rejected") && (
        <p className="text-[11px] text-ink-faint italic mt-2">
          Rejected orders are shown struck through and don&apos;t count against the balance.
        </p>
      )}
    </div>
  );
}

function Stat({
  label, value, accent, php, negative,
}: {
  label: string; value: number; accent: string; php?: number; negative?: boolean;
}) {
  return (
    <div className={`${accent} border-[1.5px] border-graphite rounded-y2k p-3`}>
      <div className="text-[9px] tracking-[0.15em] uppercase font-bold text-ink-soft">{label}</div>
      <div className="font-serif text-xl font-bold tabular-nums">
        {negative && value > 0 ? "−" : ""}{value.toLocaleString()}
      </div>
      {php !== undefined && <div className="text-[11px] text-bronze font-bold">₱{php.toLocaleString()}</div>}
    </div>
  );
}

function StatusPill({ status }: { status: OrderRow["status"] }) {
  const map: Record<OrderRow["status"], string> = {
    pending: "pill-pending",
    processing: "pill-processing",
    delivered: "pill-delivered",
    rejected: "pill-rejected",
  };
  return <span className={`pill ${map[status]}`}>{status}</span>;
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
