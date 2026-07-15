import { createClient } from "@/lib/supabase/server";

export type Celebration = {
  id: string;
  name: string;
  photo_url: string | null;
  kind: "birthday" | "anniversary";
  /** Days until the event. 0 = today. */
  daysAway: number;
  /** Only for anniversaries — how many years they're marking. */
  years?: number;
};

/** How far ahead to look. */
const WINDOW_DAYS = 14;

/**
 * Days from today until the next occurrence of a month/day, ignoring year.
 * Rolls over the new year, so 28 Dec -> 2 Jan is 5 days, not -361.
 */
function daysUntilAnnual(month: number, day: number, from: Date): number {
  const year = from.getFullYear();
  const thisYear = new Date(year, month - 1, day);
  const target = thisYear >= startOfDay(from) ? thisYear : new Date(year + 1, month - 1, day);
  return Math.round((startOfDay(target).getTime() - startOfDay(from).getTime()) / 86_400_000);
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Parse a 'YYYY-MM-DD' date column without timezone drift. */
function parseDateParts(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return { year: +m[1], month: +m[2], day: +m[3] };
}

export default async function CelebrationsBanner() {
  const supabase = await createClient();
  const today = new Date();

  const { data } = await supabase
    .from("profiles")
    .select("id, name, photo_url, birthday, member_since, is_active")
    .eq("is_active", true);

  const rows = (data ?? []) as {
    id: string; name: string; photo_url: string | null;
    birthday: string | null; member_since: string | null;
  }[];

  const items: Celebration[] = [];

  for (const p of rows) {
    if (p.birthday) {
      const d = parseDateParts(p.birthday);
      if (d) {
        const daysAway = daysUntilAnnual(d.month, d.day, today);
        if (daysAway <= WINDOW_DAYS) {
          items.push({ id: `${p.id}-bd`, name: p.name, photo_url: p.photo_url, kind: "birthday", daysAway });
        }
      }
    }

    if (p.member_since) {
      const d = parseDateParts(p.member_since);
      if (d) {
        const daysAway = daysUntilAnnual(d.month, d.day, today);
        if (daysAway <= WINDOW_DAYS) {
          // Which anniversary is this? Account for the roll-over case.
          const occursNextYear = daysAway > 0 &&
            new Date(today.getFullYear(), d.month - 1, d.day) < startOfDay(today);
          const years = (today.getFullYear() + (occursNextYear ? 1 : 0)) - d.year;
          if (years >= 1) {
            items.push({
              id: `${p.id}-anniv`, name: p.name, photo_url: p.photo_url,
              kind: "anniversary", daysAway, years,
            });
          }
        }
      }
    }
  }

  if (items.length === 0) return null;

  items.sort((a, b) => a.daysAway - b.daysAway || a.name.localeCompare(b.name));
  const todayItems = items.filter((i) => i.daysAway === 0);
  const upcoming = items.filter((i) => i.daysAway > 0);

  return (
    <section className="mb-6 bg-paper border-[1.5px] border-graphite rounded-y2k shadow-bub-4 overflow-hidden">
      <div className="px-5 py-3 bg-bubblegum border-b-[1.5px] border-graphite flex items-center gap-2 flex-wrap">
        <span className="text-lg leading-none">🎉</span>
        <h2 className="font-serif text-lg font-semibold">Celebrations</h2>
        {todayItems.length > 0 && (
          <span className="text-[10px] tracking-[0.1em] uppercase font-bold px-2 py-0.5 rounded-full bg-graphite text-paper">
            {todayItems.length} today
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {todayItems.length > 0 && (
          <div className="flex flex-wrap gap-2.5">
            {todayItems.map((c) => (
              <CelebrationCard key={c.id} c={c} featured />
            ))}
          </div>
        )}

        {upcoming.length > 0 && (
          <div>
            {todayItems.length > 0 && (
              <div className="text-[10px] tracking-[0.18em] uppercase font-bold text-ink-soft mb-2">
                Coming up
              </div>
            )}
            <div className="flex flex-wrap gap-2.5">
              {upcoming.map((c) => (
                <CelebrationCard key={c.id} c={c} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function CelebrationCard({ c, featured }: { c: Celebration; featured?: boolean }) {
  const isBirthday = c.kind === "birthday";
  const emoji = isBirthday ? "🎂" : "⭐";
  const label = isBirthday
    ? "Birthday"
    : `${c.years} year${c.years === 1 ? "" : "s"} at DSV`;
  const when =
    c.daysAway === 0 ? "Today!" :
    c.daysAway === 1 ? "Tomorrow" :
    `in ${c.daysAway} days`;

  return (
    <div
      className={`flex items-center gap-2.5 pl-2 pr-3.5 py-2 rounded-full border-[1.5px] border-graphite ${
        featured
          ? isBirthday
            ? "bg-bubblegum shadow-y2k-2"
            : "bg-goldrush shadow-y2k-2"
          : "bg-cream"
      }`}
    >
      <div className="w-8 h-8 rounded-full border-[1.5px] border-graphite overflow-hidden bg-paper shrink-0 flex items-center justify-center">
        {c.photo_url ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={c.photo_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="font-serif font-bold text-sm">{c.name.slice(0, 1).toUpperCase()}</span>
        )}
      </div>
      <div className="min-w-0">
        <div className="font-bold text-sm leading-tight truncate max-w-[180px]">
          {emoji} {c.name}
        </div>
        <div className="text-[11px] text-ink-soft leading-tight">
          {label} · <span className={featured ? "font-bold text-graphite" : ""}>{when}</span>
        </div>
      </div>
    </div>
  );
}
