const POINT_TO_PHP = 5;

export type YearRow = { year: number; points: number; isLive: boolean };

export default function MyPointsSummary({
  years,
  credited,
  redeemed,
  balance,
}: {
  years: YearRow[];
  credited: number;
  redeemed: number;
  balance: number;
}) {
  const hasCarryover = years.some((y) => !y.isLive && y.points > 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
      {/* Spendable balance */}
      <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-[4px_4px_0_#E6ABE1] p-5 sm:p-6">
        <span className="text-[10px] tracking-[0.2em] uppercase text-ink-soft font-bold">
          Available to spend
        </span>
        <div className="flex items-baseline gap-2 mt-1 flex-wrap">
          <strong className="font-serif text-4xl font-bold">{balance.toLocaleString()}</strong>
          <span className="text-sm font-bold text-ink-soft">points</span>
          <span className="text-sm text-bronze font-bold ml-auto">
            ≈ ₱{(balance * POINT_TO_PHP).toLocaleString()}
          </span>
        </div>

        <dl className="mt-4 pt-4 border-t border-line space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Total points credited</dt>
            <dd className="font-bold tabular-nums">{credited.toLocaleString()} pts</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">Redeemed</dt>
            <dd className={`font-bold tabular-nums ${redeemed > 0 ? "text-error" : "text-ink-faint"}`}>
              {redeemed > 0 ? `−${redeemed.toLocaleString()}` : "0"} pts
            </dd>
          </div>
          <div className="flex justify-between pt-1.5 border-t-[1.5px] border-graphite font-bold">
            <dt>Available</dt>
            <dd className="font-serif text-base tabular-nums">{balance.toLocaleString()} pts</dd>
          </div>
        </dl>

        <p className="text-[11px] text-ink-faint italic mt-3">
          {hasCarryover
            ? "Includes points carried over from previous years — they never expire. Pending orders are already deducted."
            : "Spend these in the Catalog. Pending orders are already deducted."}
        </p>
      </div>

      {/* Points by year */}
      <div className="bg-paper border-[1.5px] border-graphite rounded-y2k shadow-[4px_4px_0_#E8B044] p-5 sm:p-6">
        <span className="text-[10px] tracking-[0.2em] uppercase text-ink-soft font-bold">
          Where your points came from
        </span>
        <h2 className="font-serif text-xl font-semibold mt-0.5 mb-3">Points by year</h2>

        <table className="w-full text-sm">
          <tbody>
            {years.map((y) => (
              <tr key={y.year} className="border-b border-line last:border-0">
                <td className="py-2 font-bold">
                  {y.year}
                  {y.isLive && (
                    <span className="ml-1.5 text-[9px] tracking-[0.1em] uppercase font-bold px-1.5 py-0.5 rounded-full bg-bubblegum border border-graphite align-middle">
                      Live
                    </span>
                  )}
                </td>
                <td className="py-2 text-right tabular-nums">
                  {y.points === 0 ? (
                    <span className="text-ink-faint">—</span>
                  ) : (
                    <strong>{y.points.toLocaleString()} pts</strong>
                  )}
                </td>
                <td className="py-2 text-right tabular-nums text-ink-soft w-24">
                  {y.points === 0 ? "" : `₱${(y.points * POINT_TO_PHP).toLocaleString()}`}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-[1.5px] border-graphite font-bold">
              <td className="pt-2.5">Total credited</td>
              <td className="pt-2.5 text-right tabular-nums font-serif text-base">
                {credited.toLocaleString()} pts
              </td>
              <td className="pt-2.5 text-right tabular-nums text-bronze font-serif text-base">
                ₱{(credited * POINT_TO_PHP).toLocaleString()}
              </td>
            </tr>
          </tfoot>
        </table>

        <p className="text-[11px] text-ink-faint italic mt-3">
          {hasCarryover
            ? "Earlier years are carried over from the points matrix and are still yours to spend. Valued at ₱5 per point."
            : "Valued at ₱5 per point."}
        </p>
      </div>
    </div>
  );
}
