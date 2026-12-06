"use client";
import { useMemo, useState, type ReactNode } from "react";
import { boardStats, fmtDuration, pct, type SplitRow } from "@/lib/lost-found/stats";
import type { Item } from "./types";

const short = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function Legend() {
  return (
    <div className="legend" aria-hidden="true">
      <span>
        <i className="sw lost" /> Lost
      </span>
      <span>
        <i className="sw found" /> Found
      </span>
    </div>
  );
}

function Card({ title, sub, children, table }: { title: string; sub?: string; children: ReactNode; table: ReactNode }) {
  return (
    <section className="box chart">
      <div>
        <h3>{title}</h3>
        {sub ? <p className="hint">{sub}</p> : null}
      </div>
      {children}
      <details className="tbl">
        <summary>Show as table</summary>
        <div className="table-wrap">{table}</div>
      </details>
    </section>
  );
}

/** Horizontal bars, lost and found stacked, total at the end of each bar. */
function SplitBars({ rows }: { rows: SplitRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div className="hrow" key={r.label} tabIndex={0} data-tip={`${r.label}: ${r.lost} lost, ${r.found} found`}>
          <span className="hlabel">{r.label}</span>
          <span className="htrack">
            <span className="hfill" style={{ width: `${(r.total / max) * 100}%` }}>
              {r.lost ? <span className="seg-bar lost" style={{ flexGrow: r.lost }} /> : null}
              {r.found ? <span className="seg-bar found" style={{ flexGrow: r.found }} /> : null}
            </span>
            <span className="hval">{r.total}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** Single-series horizontal bars. */
function OneBars({ rows }: { rows: { label: string; value: number; text: string; tip: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div className="hrow" key={r.label} tabIndex={0} data-tip={r.tip}>
          <span className="hlabel">{r.label}</span>
          <span className="htrack">
            <span className="hfill" style={{ width: `${(r.value / max) * 100}%` }}>
              {r.value ? <span className="seg-bar one" style={{ flexGrow: 1 }} /> : null}
            </span>
            <span className="hval">{r.text}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function StatsView({ items }: { items: Item[] }) {
  const [now] = useState(() => Date.now());
  const s = useMemo(() => boardStats(items, now), [items, now]);
  const weekMax = Math.max(1, ...s.weeks.map((w) => Math.max(w.lost, w.found)));
  const change = s.postedLast7 - s.postedPrev7;

  if (!s.total) return <div className="notice">No posts yet, so there is nothing to count. Stats appear once people start posting.</div>;

  return (
    <div className="statsview">
      <section className="stats" aria-label="Key numbers">
        <div className="stat">
          <b>{pct(s.returnRate)}</b>
          <span>
            of posts end in a return ({s.returned} of {s.total})
          </span>
        </div>
        <div className="stat">
          <b>{fmtDuration(s.medianHoursToReturn)}</b>
          <span>typical time from post to return</span>
        </div>
        <div className="stat">
          <b>{s.postedLast7}</b>
          <span>
            posts in the last 7 days ({change === 0 ? "same as" : change > 0 ? `${change} more than` : `${-change} fewer than`} the week
            before)
          </span>
        </div>
        <div className="stat">
          <b>{s.foundWaiting14}</b>
          <span>found items waiting 14+ days</span>
        </div>
      </section>

      <div className="charts">
        <Card
          title="Posts per week"
          sub="New lost and found posts in each of the last 8 weeks."
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Week starting</th>
                  <th>Lost</th>
                  <th>Found</th>
                </tr>
              </thead>
              <tbody>
                {s.weeks.map((w) => (
                  <tr key={w.start.toISOString()}>
                    <td>{short(w.start)}</td>
                    <td>{w.lost}</td>
                    <td>{w.found}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <Legend />
          <div className="vchart">
            <span className="vmax" aria-hidden="true">
              {weekMax}
            </span>
            <div className="vcols">
              {s.weeks.map((w, i) => (
                <div
                  className="vcol"
                  key={w.start.toISOString()}
                  tabIndex={0}
                  data-tip={`${i === s.weeks.length - 1 ? "Last 7 days" : "Week of " + short(w.start)}: ${w.lost} lost, ${w.found} found`}
                >
                  <div className="vbars">
                    <span className="vbar lost" style={{ height: w.lost ? `max(3px, ${(w.lost / weekMax) * 100}%)` : 0 }} />
                    <span className="vbar found" style={{ height: w.found ? `max(3px, ${(w.found / weekMax) * 100}%)` : 0 }} />
                  </div>
                  <span className="vlabel">{i === s.weeks.length - 1 ? "Now" : short(w.start)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card
          title="What goes missing"
          sub="Categories with the most posts."
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Lost</th>
                  <th>Found</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {s.categories.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}</td>
                    <td>{r.lost}</td>
                    <td>{r.found}</td>
                    <td>{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <Legend />
          <SplitBars rows={s.categories} />
        </Card>

        <Card
          title="Hotspots"
          sub="Where things are lost and found most often."
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Place</th>
                  <th>Lost</th>
                  <th>Found</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {s.locations.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}</td>
                    <td>{r.lost}</td>
                    <td>{r.found}</td>
                    <td>{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <Legend />
          <SplitBars rows={s.locations} />
        </Card>

        <Card
          title="Return rate by category"
          sub="Share of posts marked returned. Categories with at least 2 posts."
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Returned</th>
                  <th>Posts</th>
                  <th>Rate</th>
                </tr>
              </thead>
              <tbody>
                {s.returnByCategory.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}</td>
                    <td>{r.returned}</td>
                    <td>{r.total}</td>
                    <td>{pct(r.rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          {s.returnByCategory.length ? (
            <OneBars
              rows={s.returnByCategory.map((r) => ({
                label: r.label,
                value: r.rate,
                text: pct(r.rate),
                tip: `${r.label}: ${r.returned} of ${r.total} posts returned`,
              }))}
            />
          ) : (
            <p className="hint">Not enough posts yet.</p>
          )}
        </Card>

        <Card
          title="Where found items are kept now"
          sub={`The ${s.openFound} found items still waiting for their owner.`}
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Kept at</th>
                  <th>Items</th>
                </tr>
              </thead>
              <tbody>
                {s.keptAt.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}</td>
                    <td>{r.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          {s.keptAt.length ? (
            <OneBars rows={s.keptAt.map((r) => ({ label: r.label, value: r.count, text: String(r.count), tip: `${r.label}: ${r.count} items` }))} />
          ) : (
            <p className="hint">No found items are waiting right now.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
