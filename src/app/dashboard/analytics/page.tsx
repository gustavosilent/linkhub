import { Icon } from "@/components/Icon";
import { PlatformIcon } from "@/components/PlatformIcon";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";

export const metadata = { title: "Analytics · LinkHub" };

interface Stat { page_id: string; link_id: string; day: string; clicks: number }
interface DeviceRow { device: string; clicks: number }
interface CountryRow { country: string; clicks: number }

export default async function Analytics() {
  const { user } = await requireUser();
  const { pages, rows, links, devices, countries } = await asUser(user.id, async (db) => {
    const { rows: pages } = await db.query<{ id: string; title: string }>(
      "select id, title from pages where owner_id = $1",
      [user.id],
    );
    const { rows } = await db.query<Stat>(
      "select page_id, link_id, day::text as day, clicks::int as clicks from click_stats(30)",
    );
    // RLS also exposes OTHER people's published links, so scope explicitly to the caller's pages.
    const { rows: links } = await db.query<{ id: string; label: string; platform: string; page_id: string }>(
      "select id, label, platform, page_id from links where page_id = any($1::uuid[])",
      [pages.map((p) => p.id)],
    );
    const { rows: devices } = await db.query<DeviceRow>(
      `select device, count(*)::int as clicks from clicks
        where ts >= now() - interval '30 days' group by device order by clicks desc`,
    );
    const { rows: countries } = await db.query<CountryRow>(
      `select country, count(*)::int as clicks from clicks
        where ts >= now() - interval '30 days' and country is not null
        group by country order by clicks desc limit 8`,
    );
    return { pages, rows, links, devices, countries };
  });

  const pageTitle = new Map(pages.map((p) => [p.id, p.title]));
  const linkInfo = new Map(links.map((l) => [l.id, l]));

  const total = rows.reduce((n, r) => n + Number(r.clicks), 0);
  const byLink = new Map<string, number>();
  const byDay = new Map<string, number>();
  for (const r of rows) {
    byLink.set(r.link_id, (byLink.get(r.link_id) ?? 0) + Number(r.clicks));
    byDay.set(r.day, (byDay.get(r.day) ?? 0) + Number(r.clicks));
  }
  const top = [...byLink].sort((a, b) => b[1] - a[1]).slice(0, 20);
  const maxLinkClicks = Math.max(1, top[0]?.[1] ?? 1);
  const days = [...byDay].sort((a, b) => a[0].localeCompare(b[0]));
  const maxDay = Math.max(1, ...days.map((d) => d[1]));
  const peakDay = days.reduce<[string, number] | null>((best, cur) => (!best || cur[1] > best[1] ? cur : best), null);
  const topDevice = devices[0] ? devices[0].device : "—";
  const totalDeviceClicks = Math.max(1, devices.reduce((n, d) => n + d.clicks, 0));

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1.5">
        <h1 className="heading text-3xl font-extrabold">Analytics</h1>
        <p className="muted flex flex-wrap items-center gap-1.5">
          <Icon name="shield" size={14} className="text-[var(--teal)]" />
          Last 30 days · privacy-first counts with zero IP addresses or cookies.
        </p>
      </div>

      {/* KPI Strip */}
      <dl className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="activity" size={14} className="text-[var(--accent)]" /> 30-day clicks
          </dt>
          <dd className="mt-1.5 font-mono text-3xl font-bold tabular-nums">{total}</dd>
        </div>
        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="link" size={14} className="text-[var(--teal)]" /> Active links
          </dt>
          <dd className="mt-1.5 font-mono text-3xl font-bold tabular-nums">{byLink.size}</dd>
        </div>
        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="sparkles" size={14} className="text-amber-600 dark:text-amber-400" /> Peak day
          </dt>
          <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {peakDay ? `${peakDay[1]} clicks` : "—"}
          </dd>
          {peakDay && <p className="font-mono text-[11px] text-[var(--ink-muted)]">{peakDay[0]}</p>}
        </div>
        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="globe" size={14} className="text-sky-600 dark:text-sky-400" /> Top device
          </dt>
          <dd className="mt-1.5 font-display text-2xl font-bold capitalize">{topDevice}</dd>
        </div>
      </dl>

      {/* Daily Activity Bar Chart */}
      <section aria-label="Clicks per day" className="card flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="heading text-lg font-bold">Daily click trend</h2>
          {days.length > 0 && (
            <span className="font-mono text-xs text-[var(--ink-muted)]">
              {days[0][0]} → {days[days.length - 1][0]}
            </span>
          )}
        </div>
        {days.length === 0 ? (
          <div className="card-muted p-8 text-center">
            <p className="muted">No clicks recorded in the last 30 days. Share your LinkHub URL to see traffic appear here.</p>
          </div>
        ) : (
          <div className="flex h-44 items-end gap-1.5 pt-2">
            {days.map(([day, n]) => (
              <div key={day} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${day}: ${n} clicks`}>
                <span className="font-mono text-[10px] font-semibold text-[var(--ink-muted)] opacity-0 transition group-hover:opacity-100">
                  {n}
                </span>
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-[#e04f2f] to-[#f59e0b] transition group-hover:opacity-90"
                  style={{ height: `${Math.max(6, (n / maxDay) * 85)}%` }}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Device + Country Breakdown */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card flex flex-col gap-3 p-5">
          <h2 className="heading text-lg font-bold">By device</h2>
          {devices.length === 0 ? (
            <p className="muted">No device data yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {devices.map((d) => {
                const pct = Math.round((d.clicks / totalDeviceClicks) * 100);
                return (
                  <li key={d.device} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold capitalize">{d.device}</span>
                      <span className="font-mono text-xs text-[var(--ink-muted)]">
                        {d.clicks} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div className="h-full rounded-full bg-[var(--teal)]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card flex flex-col gap-3 p-5">
          <h2 className="heading text-lg font-bold">Top countries</h2>
          {countries.length === 0 ? (
            <p className="muted">No country breakdown yet.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {countries.map((c) => (
                <li
                  key={c.country}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
                >
                  <span className="font-mono font-bold">{c.country}</span>
                  <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-xs text-[var(--ink-muted)]">
                    {c.clicks}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Top Links Table */}
      <section className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="heading text-lg font-bold">Top performing links</h2>
        {top.length === 0 ? (
          <p className="muted">No link clicks yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-sm">
              <thead className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                <tr>
                  <th className="pb-2.5 font-semibold">Link</th>
                  <th className="pb-2.5 font-semibold">Hub</th>
                  <th className="pb-2.5 text-right font-semibold">Clicks</th>
                </tr>
              </thead>
              <tbody>
                {top.map(([id, n]) => {
                  const l = linkInfo.get(id);
                  const pct = Math.max(4, Math.round((n / maxLinkClicks) * 100));
                  return (
                    <tr key={id} className="border-b border-[var(--border)]/60 last:border-0">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <PlatformIcon platform={l?.platform ?? "other"} size={30} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{l?.label ?? "(deleted link)"}</p>
                            <div className="mt-1 h-1.5 w-full max-w-44 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                              <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        {l && (
                          <span className="chip bg-[var(--surface-muted)] text-[var(--ink-muted)]">
                            {pageTitle.get(l.page_id) ?? ""}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right font-mono text-sm font-bold tabular-nums">{n}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
