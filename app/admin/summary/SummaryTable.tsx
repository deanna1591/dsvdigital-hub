"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { SummaryRow } from "./page";

type SortKey = "name" | "y2023" | "y2024" | "y2025" | "y2026" | "credited" | "redeemed" | "available" | "owed_php";

export default function SummaryTable({
  rows,
  totals,
  pointToPhp,
}: {
  rows: SummaryRow[];
  totals: {
    y2023: number; y2024: number; y2025: number; y2026: number;
    credited: number; redeemed: number; available: number; owed_php: number;
  };
  pointToPhp: number;
}) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("available");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [hideInactive, setHideInactive] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [isLive, setIsLive] = useState(false);
  const router = useRouter();
  const refreshTimer = useRef<NodeJS.Timeout | null>(null);

  // Realtime subscription: re-fetch the page whenever a new
  // point_activity is inserted, updated, or deleted. Debounced
  // so a burst of inserts doesn't trigger 10 refreshes.
  useEffect(() => {
    const supabase = createClient();

    const debouncedRefresh = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => {
        router.refresh();
        setLastUpdate(new Date());
      }, 800);
    };

    const channel = supabase
      .channel("admin-summary-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "point_activities" },
        debouncedRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "historical_year_points" },
        debouncedRefresh,
      )
      .subscribe((status) => {
        setIsLive(status === "SUBSCRIBED");
      });

    // Also refresh whenever the tab regains focus (fallback if Realtime
    // missed a change while the tab was backgrounded)
    const onFocus = () => {
      router.refresh();
      setLastUpdate(new Date());
    };
    window.addEventListener("focus", onFocus);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, [router]);

  // When the parent server component re-fetches and new rows arrive,
  // bump the timestamp so the "updated Xs ago" stays current.
  useEffect(() => {
    setLastUpdate(new Date());
  }, [rows]);

  const filtered = useMemo(() => {
    let result = [...rows];
    if (hideInactive) result = result.filter((r) => r.is_active);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((r) => r.name.toLowerCase().includes(q));
    }
    result.sort((a, b) => {
      let aVal: string | number = a[sortKey];
      let bVal: string | number = b[sortKey];
      if (sortKey === "name") {
        aVal = (aVal as string).toLowerCase();
        bVal = (bVal as string).toLowerCase();
      }
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return result;
  }, [rows, search, sortKey, sortDir, hideInactive]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  }

  function downloadCSV() {
    const header = ["Name", "Role", "2023", "2024", "2025", "2026", "Credited", "Redeemed", "Available", "PHP Owed"];
    const lines = [header.join(",")];
    for (const r of filtered) {
      lines.push(
        [
          `"${r.name.replace(/"/g, '""')}"`,
          r.role,
          r.y2023,
          r.y2024,
          r.y2025,
          r.y2026,
          r.credited,
          r.redeemed,
          r.available,
          r.owed_php,
        ].join(","),
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dsv-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      {/* Live indicator */}
      <div className="mb-3 flex items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border-[1.5px] border-graphite font-bold ${
            isLive ? "bg-good/20 text-good" : "bg-line text-ink-soft"
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isLive ? "bg-good animate-pulse" : "bg-ink-soft"}`} />
          {isLive ? "Live" : "Offline"}
        </span>
        <span className="text-ink-soft">
          Last update: <RelativeTime date={lastUpdate} />
        </span>
        <button
          onClick={() => {
            router.refresh();
            setLastUpdate(new Date());
          }}
          className="ml-auto text-bronze font-bold underline-offset-2 hover:underline"
        >
          ↻ Refresh now
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <StatCard label="Total credited" value={totals.credited.toLocaleString()} accent="bg-bubblegum" />
        <StatCard label="Redeemed" value={totals.redeemed.toLocaleString()} accent="bg-cotton" />
        <StatCard label="Still available" value={totals.available.toLocaleString()} accent="bg-lavender" />
        <StatCard label="Peso still owed" value={`₱${totals.owed_php.toLocaleString()}`} accent="bg-goldrush" />
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex items-center gap-3 flex-wrap">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name…"
          className="input flex-1 max-w-xs text-sm"
        />
        <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={hideInactive}
            onChange={(e) => setHideInactive(e.target.checked)}
            className="w-4 h-4 accent-lavender"
          />
          Hide inactive
        </label>
        <button onClick={downloadCSV} className="btn btn-ghost text-xs ml-auto">
          ⬇ Export CSV
        </button>
      </div>

      {/* Table */}
      <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-y2k-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-cream border-b-[1.5px] border-graphite text-left">
              <Th onClick={() => toggleSort("name")} active={sortKey === "name"} dir={sortDir}>
                Employee
              </Th>
              <Th onClick={() => toggleSort("y2023")} active={sortKey === "y2023"} dir={sortDir} numeric>
                2023
              </Th>
              <Th onClick={() => toggleSort("y2024")} active={sortKey === "y2024"} dir={sortDir} numeric>
                2024
              </Th>
              <Th onClick={() => toggleSort("y2025")} active={sortKey === "y2025"} dir={sortDir} numeric>
                2025
              </Th>
              <Th onClick={() => toggleSort("y2026")} active={sortKey === "y2026"} dir={sortDir} numeric>
                2026
              </Th>
              <Th onClick={() => toggleSort("credited")} active={sortKey === "credited"} dir={sortDir} numeric>
                Credited
              </Th>
              <Th onClick={() => toggleSort("redeemed")} active={sortKey === "redeemed"} dir={sortDir} numeric>
                Redeemed
              </Th>
              <Th onClick={() => toggleSort("available")} active={sortKey === "available"} dir={sortDir} numeric>
                Available
              </Th>
              <Th onClick={() => toggleSort("owed_php")} active={sortKey === "owed_php"} dir={sortDir} numeric>
                ₱ Owed
              </Th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-ink-soft italic">
                  No matches
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr
                  key={r.id}
                  className={`border-b border-line hover:bg-cream/40 ${
                    !r.is_active ? "opacity-50" : ""
                  }`}
                >
                  <td className="px-3 py-2 font-medium">
                    <Link href={`/admin/summary/${r.id}`} className="text-graphite hover:text-bronze hover:underline underline-offset-2">
                      {r.name}
                    </Link>
                    {r.role === "admin" && (
                      <span className="ml-1.5 text-[9px] tracking-[0.1em] uppercase font-bold px-1.5 py-0.5 rounded-full bg-graphite text-paper align-middle">
                        Admin
                      </span>
                    )}
                  </td>
                  <Cell value={r.y2023} />
                  <Cell value={r.y2024} />
                  <Cell value={r.y2025} />
                  <Cell value={r.y2026} highlight />
                  <td className="px-3 py-2 text-right tabular-nums">
                    {r.credited.toLocaleString()}
                  </td>
                  <td className={`px-3 py-2 text-right tabular-nums ${r.redeemed > 0 ? "text-error" : "text-ink-faint"}`}>
                    {r.redeemed > 0 ? `−${r.redeemed.toLocaleString()}` : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-bold">
                    {r.available.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-bold text-bronze">
                    ₱{r.owed_php.toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-graphite text-paper border-t-[1.5px] border-graphite font-bold">
              <td className="px-3 py-2.5">Totals (visible rows)</td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {filtered.reduce((s, r) => s + r.y2023, 0).toLocaleString()}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {filtered.reduce((s, r) => s + r.y2024, 0).toLocaleString()}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {filtered.reduce((s, r) => s + r.y2025, 0).toLocaleString()}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {filtered.reduce((s, r) => s + r.y2026, 0).toLocaleString()}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {filtered.reduce((s, r) => s + r.credited, 0).toLocaleString()}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                −{filtered.reduce((s, r) => s + r.redeemed, 0).toLocaleString()}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {filtered.reduce((s, r) => s + r.available, 0).toLocaleString()}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                ₱{filtered.reduce((s, r) => s + r.owed_php, 0).toLocaleString()}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="text-[11px] text-ink-faint italic mt-3">
        Credited = all points ever granted (carryover + earned). Available = credited minus
        redemptions, and is what each person can still spend. ₱ Owed = available × ₱{pointToPhp}.
        2026 updates in real time; prior years are carried-over snapshots from the matrix.
      </p>
    </div>
  );
}

function Th({
  onClick,
  active,
  dir,
  numeric,
  children,
}: {
  onClick: () => void;
  active: boolean;
  dir: "asc" | "desc";
  numeric?: boolean;
  children: React.ReactNode;
}) {
  return (
    <th
      onClick={onClick}
      className={`px-3 py-2.5 text-[11px] tracking-[0.1em] uppercase font-bold cursor-pointer hover:bg-cotton/50 ${
        numeric ? "text-right" : ""
      }`}
    >
      {children}
      {active && <span className="ml-1">{dir === "asc" ? "↑" : "↓"}</span>}
    </th>
  );
}

function Cell({ value, highlight }: { value: number; highlight?: boolean }) {
  return (
    <td
      className={`px-3 py-2 text-right tabular-nums ${
        value === 0 ? "text-ink-faint" : highlight ? "font-bold text-bronze" : ""
      }`}
    >
      {value === 0 ? "—" : value.toLocaleString()}
    </td>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className={`${accent} border-[1.5px] border-graphite rounded-y2k p-3 shadow-y2k-2`}>
      <div className="text-[10px] tracking-[0.15em] uppercase font-bold">{label}</div>
      <div className="font-serif text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}

function RelativeTime({ date }: { date: Date }) {
  const [text, setText] = useState(() => formatRelative(date));

  useEffect(() => {
    const tick = () => setText(formatRelative(date));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [date]);

  return <span>{text}</span>;
}

function formatRelative(d: Date): string {
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return d.toLocaleTimeString();
}
