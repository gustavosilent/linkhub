import { PlatformIcon } from "@/components/PlatformIcon";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";

export const metadata = { title: "CLICKS — LINKHUB" };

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
  const topDevice = devices[0] ? devices[0].device.toUpperCase() : "—";
  const totalDeviceClicks = Math.max(1, devices.reduce((n, d) => n + d.clicks, 0));

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <p className="kicker">
          <span className="text-[#FF2A1F]">02</span> / ANALYTICS · LAST 30 DAYS · ZERO COOKIES
        </p>
        <h1 className="poster text-5xl sm:text-6xl">
          CLICKS<span className="text-[#FF2A1F]">.</span>
        </h1>
      </div>

      {/* Exposed 4-cell KPI Grid */}
      <dl className="grid grid-cols-2 border border-[var(--line)] lg:grid-cols-4">
        {[
          ["01", "TOTAL CLICKS", total],
          ["02", "ACTIVE LINKS", byLink.size],
          ["03", "PEAK DAY", peakDay ? peakDay[1] : "—"],
          ["04", "TOP DEVICE", topDevice],
        ].map(([num, label, val], i) => (
          <div
            key={label}
            className={`bg-[var(--surface)] p-5 ${
              i < 3 ? "border-b border-[var(--line)] lg:border-r lg:border-b-0" : ""
            } ${i === 0 || i === 2 ? "border-r" : ""}`}
          >
            <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              <span className="text-[#FF2A1F]">{num}</span> / {label}
            </dt>
            <dd className="mt-2 font-display text-4xl font-black uppercase tabular-nums text-[#F4F2EE]">
              {val}
            </dd>
          </div>
        ))}
      </dl>

      {/* Daily Trend */}
      <section aria-label="Clicks per day" className="frame flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="kicker text-[#F4F2EE]">DAILY TREND</h2>
          {days.length > 0 && (
            <span className="font-mono text-[11px] text-[var(--ink-dim)]">
              {days[0][0]} → {days[days.length - 1][0]}
            </span>
          )}
        </div>
        {days.length === 0 ? (
          <p className="muted py-8 text-center">NO CLICKS RECORDED.</p>
        ) : (
          <div className="flex h-44 items-end gap-1.5 border-b border-[var(--line)] pb-px">
            {days.map(([day, n]) => {
              const isPeak = peakDay && day === peakDay[0];
              return (
                <div
                  key={day}
                  title={`${day}: ${n}`}
                  className={`flex-1 transition ${isPeak ? "bg-[#FF2A1F]" : "bg-[#F4F2EE] hover:bg-[#FF2A1F]"}`}
                  style={{ height: `${Math.max(5, (n / maxDay) * 100)}%` }}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Device + Country */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="frame flex flex-col gap-4 p-6">
          <h2 className="kicker text-[#F4F2EE]">BY DEVICE</h2>
          {devices.length === 0 ? (
            <p className="muted">—</p>
          ) : (
            <ul className="flex flex-col gap-3.5">
              {devices.map((d) => {
                const pct = Math.round((d.clicks / totalDeviceClicks) * 100);
                return (
                  <li key={d.device} className="flex flex-col gap-1.5">
                    <div className="flex justify-between font-mono text-xs uppercase">
                      <span className="font-semibold text-[#F4F2EE]">{d.device}</span>
                      <span className="text-[var(--ink-muted)]">{d.clicks} [{pct}%]</span>
                    </div>
                    <div className="h-[3px] w-full bg-[var(--surface-2)]">
                      <div className="h-full bg-[#F4F2EE]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="frame flex flex-col gap-4 p-6">
          <h2 className="kicker text-[#F4F2EE]">TOP COUNTRIES</h2>
          {countries.length === 0 ? (
            <p className="muted">—</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {countries.map((c) => (
                <li key={c.country} className="border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 font-mono text-xs">
                  <span className="font-bold text-[#F4F2EE]">{c.country}</span>
                  <span className="ml-2 text-[var(--ink-muted)]">[{c.clicks}]</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Top Links */}
      <section className="flex flex-col gap-3">
        <h2 className="kicker border-b border-[var(--line)] pb-2.5 text-[#F4F2EE]">TOP LINKS</h2>
        {top.length === 0 ? (
          <p className="muted py-4">NO LINK CLICKS YET.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] font-mono text-xs">
              <thead className="border-b border-[var(--line)] text-left text-[10px] uppercase tracking-[0.14em] text-[var(--ink-dim)]">
                <tr>
                  <th className="py-2.5 font-semibold">LINK</th>
                  <th className="py-2.5 font-semibold">HUB</th>
                  <th className="py-2.5 text-right font-semibold">CLICKS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {top.map(([id, n]) => {
                  const l = linkInfo.get(id);
                  const pct = Math.max(4, Math.round((n / maxLinkClicks) * 100));
                  return (
                    <tr key={id}>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <PlatformIcon platform={l?.platform ?? "other"} size={28} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[#F4F2EE]">{l?.label ?? "(DELETED)"}</p>
                            <div className="mt-1 h-[2px] w-full max-w-48 bg-[var(--surface-2)]">
                              <div className="h-full bg-[#FF2A1F]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-[var(--ink-muted)]">
                        {l ? pageTitle.get(l.page_id) ?? "" : ""}
                      </td>
                      <td className="py-3 text-right text-sm font-bold tabular-nums text-[#F4F2EE]">{n}</td>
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
