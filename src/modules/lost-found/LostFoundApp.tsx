"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/client";
import { unclaimedDays } from "@/lib/lost-found/format";
import { ItemDetail } from "./ItemDetail";
import { ReportForm } from "./ReportForm";
import { Sheet } from "./Sheet";
import { StatsView } from "./StatsView";
import { TagCard } from "./TagCard";
import { ITEM_COLUMNS, type Item, type Kind, type Lists, type Me, type ReplyMeta } from "./types";

const BASE = "/lost-found";
const TABS = [
  ["open", "All open"],
  ["lost", "Lost"],
  ["found", "Found"],
  ["returned", "Returned"],
  ["mine", "My posts"],
  ["stats", "Stats"],
] as const;
type Tab = (typeof TABS)[number][0];

type Route =
  | { view: "board" | "mine" | "stats" }
  | { view: "new"; kind: Kind }
  | { view: "item" | "edit"; ticket: string };

function parseRoute(path: string, kindParam: string | null): Route {
  const rest = path.startsWith(BASE) ? path.slice(BASE.length) : "";
  let m: RegExpExecArray | null;
  if ((m = /^\/item\/([^/]+)\/edit\/?$/.exec(rest))) return { view: "edit", ticket: decodeURIComponent(m[1]).toUpperCase() };
  if ((m = /^\/item\/([^/]+)\/?$/.exec(rest))) return { view: "item", ticket: decodeURIComponent(m[1]).toUpperCase() };
  if (/^\/new\/?$/.test(rest)) return { view: "new", kind: kindParam === "found" ? "found" : "lost" };
  if (/^\/mine\/?$/.test(rest)) return { view: "mine" };
  if (/^\/stats\/?$/.test(rest)) return { view: "stats" };
  return { view: "board" };
}

/** Client-side navigation that keeps the board mounted (Next syncs usePathname with pushState). */
function go(url: string, replace = false) {
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}

const PHOTO_TTL = 60 * 60 * 12; // signed photo URLs last 12 hours

export function LostFoundApp({ me, lists }: { me: Me; lists: Lists }) {
  const sb = getBrowserClient();
  const pathname = usePathname();
  const params = useSearchParams();
  const route = parseRoute(pathname, params.get("kind"));

  const [items, setItems] = useState<Item[] | null>(null);
  const [replyMeta, setReplyMeta] = useState<ReplyMeta[]>([]);
  const [reads, setReads] = useState<Record<string, string>>({});
  const [names, setNames] = useState<Record<string, string>>({ [me.id]: me.name });
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<Item | null>(null); // item opened by link that isn't on the board list
  const [missing, setMissing] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [, setClock] = useState(0);
  const [toastMsg, setToastMsg] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [tab, setTab] = useState<Tab>(route.view === "mine" ? "mine" : route.view === "stats" ? "stats" : "open");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [loc, setLoc] = useState("");

  const namesRef = useRef(names);
  const photosRef = useRef(photos);
  useEffect(() => {
    namesRef.current = names;
    photosRef.current = photos;
  }, [names, photos]);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(""), 2800);
  }, []);

  const fillNamesAndPhotos = useCallback(
    async (list: Item[], metas: { author_id: string }[]) => {
      const ids = new Set<string>();
      list.forEach((i) => ids.add(i.owner_id));
      metas.forEach((r) => ids.add(r.author_id));
      const needNames = [...ids].filter((id) => !(id in namesRef.current));
      const needPhotos = [...new Set(list.map((i) => i.photo_path).filter((p): p is string => !!p && !(p in photosRef.current)))];
      const [n, p] = await Promise.all([
        needNames.length ? sb.from("profiles").select("id,name").in("id", needNames) : Promise.resolve({ data: [] }),
        needPhotos.length ? sb.storage.from("item-photos").createSignedUrls(needPhotos, PHOTO_TTL) : Promise.resolve({ data: [] }),
      ]);
      if (n.data?.length) setNames((s) => ({ ...s, ...Object.fromEntries((n.data as { id: string; name: string }[]).map((r) => [r.id, r.name])) }));
      const pd = (p.data ?? []) as { path: string | null; signedUrl: string }[];
      if (pd.length) setPhotos((s) => ({ ...s, ...Object.fromEntries(pd.filter((x) => x.path && x.signedUrl).map((x) => [x.path!, x.signedUrl])) }));
    },
    [sb],
  );

  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      sb.from("items").select(ITEM_COLUMNS).in("status", ["open", "returned"]).order("created_at", { ascending: false }).limit(2000),
      sb.from("responses").select("id,item_id,author_id,created_at").is("removed_at", null).limit(20000),
      sb.from("item_reads").select("item_id,last_seen_at").eq("user_id", me.id),
    ]);
    if (a.error) {
      setLoadError("Can't reach the board right now. It keeps trying in the background; check your connection.");
      return;
    }
    setLoadError("");
    const list = (a.data ?? []) as Item[];
    const metas = (b.data ?? []) as ReplyMeta[];
    setItems(list);
    setReplyMeta(metas);
    if (c.data) setReads(Object.fromEntries((c.data as { item_id: string; last_seen_at: string }[]).map((r) => [r.item_id, r.last_seen_at])));
    fillNamesAndPhotos(list, metas);
  }, [sb, me.id, fillNamesAndPhotos]);

  // Initial load, live updates (Supabase Realtime), and a slow refresh for relative times.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    let t: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        load();
        setRefreshKey((k) => k + 1);
      }, 250);
    };
    const channel = sb
      .channel("lost-found-board")
      .on("postgres_changes", { event: "*", schema: "public", table: "items" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "responses" }, schedule)
      .subscribe();
    const tick = setInterval(() => {
      setClock((x) => x + 1);
      if (document.visibilityState === "visible") load();
    }, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") schedule();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(t);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVis);
      sb.removeChannel(channel);
    };
  }, [sb, load]);

  // Keep the tab in step with /lost-found/mine and /lost-found/stats.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (route.view === "mine" || route.view === "stats") setTab(route.view);
  }, [route.view]);

  // Item opened by link that isn't in the open/returned list (e.g. a moderator viewing a removed post).
  const routeTicket = route.view === "item" || route.view === "edit" ? route.ticket : null;
  const inList = routeTicket ? items?.find((i) => i.ticket === routeTicket) : undefined;
  useEffect(() => {
    if (!routeTicket || !items || inList) return;
    let live = true;
    sb.from("items")
      .select(ITEM_COLUMNS)
      .eq("ticket", routeTicket)
      .maybeSingle()
      .then(({ data }) => {
        if (!live) return;
        if (data) {
          setExtra(data as Item);
          fillNamesAndPhotos([data as Item], []);
        } else setMissing(routeTicket);
      });
    return () => {
      live = false;
    };
  }, [sb, routeTicket, items, inList, fillNamesAndPhotos, refreshKey]);

  const all = useMemo(() => items ?? [], [items]);
  const current = routeTicket ? inList ?? (extra?.ticket === routeTicket ? extra : null) : null;

  const baseUrl = tab === "mine" ? BASE + "/mine" : tab === "stats" ? BASE + "/stats" : BASE;
  const closeSheet = useCallback(() => go(baseUrl), [baseUrl]);
  const openItem = useCallback((ticket: string) => go(`${BASE}/item/${ticket}`), []);

  // Counts and badges
  const replyCount = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of replyMeta) m[r.item_id] = (m[r.item_id] ?? 0) + 1;
    return m;
  }, [replyMeta]);
  const freshCount = useMemo(() => {
    const m: Record<string, number> = {};
    const byId = new Map(all.map((i) => [i.id, i]));
    for (const r of replyMeta) {
      const it = byId.get(r.item_id);
      if (!it || it.owner_id !== me.id || r.author_id === me.id) continue;
      if (r.created_at > (reads[it.id] ?? it.created_at)) m[it.id] = (m[it.id] ?? 0) + 1;
    }
    return m;
  }, [replyMeta, all, reads, me.id]);

  const counts = {
    open: all.filter((i) => i.status === "open").length,
    lost: all.filter((i) => i.kind === "lost" && i.status === "open").length,
    found: all.filter((i) => i.kind === "found" && i.status === "open").length,
    returned: all.filter((i) => i.status === "returned").length,
    mine: all.filter((i) => i.owner_id === me.id).length,
  };
  const oldCount = all.filter((i) => unclaimedDays(i) > 0).length;

  const query = q.trim().toLowerCase();
  const shown = all.filter((it) => {
    if (tab === "open" && it.status !== "open") return false;
    if (tab === "lost" && !(it.kind === "lost" && it.status === "open")) return false;
    if (tab === "found" && !(it.kind === "found" && it.status === "open")) return false;
    if (tab === "returned" && it.status !== "returned") return false;
    if (tab === "mine" && it.owner_id !== me.id) return false;
    if (cat && it.category !== cat) return false;
    if (loc && it.location !== loc) return false;
    if (query) {
      const hay = [it.title, it.description, it.category, it.location, it.spot, it.ticket, it.kept_at].join(" ").toLowerCase();
      if (!query.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });

  // Prefill "How to reach you": profile phone / room, else the last contact used on this device.
  const [storedContact, setStoredContact] = useState("");
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStoredContact(localStorage.getItem("lf-contact") || "");
    } catch {}
  }, [refreshKey]);
  const defaultContact = me.phone || me.hostel_room || storedContact;

  const loaded = items !== null;

  // ---------- sheet ----------
  let sheet: React.ReactNode = null;
  if (route.view === "new") {
    sheet = (
      <Sheet title="New report" onClose={closeSheet}>
        <ReportForm
          key={"new-" + route.kind}
          me={me}
          lists={lists}
          initialKind={route.kind}
          defaultContact={defaultContact}
          onCancel={closeSheet}
          onSaved={(ticket) => {
            toast("Posted as " + ticket);
            go(`${BASE}/item/${ticket}`, true);
            load();
          }}
        />
      </Sheet>
    );
  } else if (routeTicket) {
    const title = route.view === "edit" ? "Edit " + routeTicket : routeTicket;
    let body: React.ReactNode;
    if (current && route.view === "edit" && current.owner_id === me.id) {
      body = (
        <ReportForm
          key={"edit-" + current.id}
          me={me}
          lists={lists}
          initialKind={current.kind}
          existing={current}
          existingPhotoUrl={current.photo_path ? photos[current.photo_path] : null}
          defaultContact={defaultContact}
          onCancel={() => go(`${BASE}/item/${current.ticket}`, true)}
          onSaved={(ticket) => {
            toast("Changes saved");
            go(`${BASE}/item/${ticket}`, true);
            load();
          }}
        />
      );
    } else if (current) {
      body = (
        <ItemDetail
          key={current.id}
          it={current}
          all={all}
          me={me}
          photoUrl={current.photo_path ? photos[current.photo_path] ?? null : null}
          names={names}
          defaultContact={defaultContact}
          refreshKey={refreshKey}
          onOpen={openItem}
          onEdit={() => go(`${BASE}/item/${current.ticket}/edit`)}
          onClosed={closeSheet}
          onChanged={() => {
            load();
            setRefreshKey((k) => k + 1);
          }}
          onSeen={(id, at) => setReads((s) => ({ ...s, [id]: at > (s[id] ?? "") ? at : s[id] }))}
          toast={toast}
        />
      );
    } else if (missing === routeTicket) {
      body = <div className="notice">That post isn&apos;t on the board anymore. It may have been deleted or removed.</div>;
    } else {
      body = <div className="notice">Loading…</div>;
    }
    sheet = (
      <Sheet title={title} onClose={closeSheet}>
        {body}
      </Sheet>
    );
  }

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <span className="eyebrow">IIM Kozhikode · Campus board</span>
          <h1>
            Lost <span className="amp">&amp;</span> Found
          </h1>
        </div>
        <div className="actions">
          <button className="btn lost" type="button" onClick={() => go(`${BASE}/new?kind=lost`)}>
            Report lost item
          </button>
          <button className="btn found" type="button" onClick={() => go(`${BASE}/new?kind=found`)}>
            Report found item
          </button>
        </div>
      </header>

      <section className="stats" aria-label="Board summary">
        <div className="stat l">
          <b>{loaded ? counts.lost : "–"}</b>
          <span>Open lost reports</span>
        </div>
        <div className="stat f">
          <b>{loaded ? counts.found : "–"}</b>
          <span>Found items waiting</span>
        </div>
        <div className="stat">
          <b>{loaded ? counts.returned : "–"}</b>
          <span>Returned to owners</span>
        </div>
        <div className="stat">
          <b>{loaded ? oldCount : "–"}</b>
          <span>Unclaimed 30+ days</span>
        </div>
      </section>

      <section className="filters" aria-label="Filters">
        <div className="seg" role="group" aria-label="Show">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={tab === k}
              onClick={() => {
                setTab(k);
                if (k === "mine" || k === "stats") go(`${BASE}/${k}`);
                else if (pathname.startsWith(BASE + "/mine") || pathname.startsWith(BASE + "/stats")) go(BASE);
              }}
            >
              {label}
              {loaded && k !== "stats" ? <span className="count">{counts[k]}</span> : null}
            </button>
          ))}
        </div>
        <div className="row" hidden={tab === "stats"}>
          <input
            className="input search"
            type="search"
            placeholder="Search: black bottle, ID card, AirPods…"
            aria-label="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select className="input" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            {lists.category.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select className="input" aria-label="Location" value={loc} onChange={(e) => setLoc(e.target.value)}>
            <option value="">All locations</option>
            {lists.location.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </section>

      <main aria-live="polite">
        {loadError && !loaded ? (
          <div className="notice">{loadError}</div>
        ) : !loaded ? (
          <div className="notice">Loading the board…</div>
        ) : tab === "stats" ? (
          <StatsView items={all} />
        ) : !all.length ? (
          <div className="empty">
            <div>
              <h2>Nothing on the board yet</h2>
              <p>
                Lost something on campus or picked something up? Post the first report with “Report lost item” or “Report found
                item” above. Each post gets a tag number you can share in your section group.
              </p>
            </div>
            <TagCard
              example
              photoUrl={null}
              it={{
                ticket: "LF-EXAMP",
                kind: "found",
                status: "open",
                title: "Blue Milton water bottle",
                category: "Water bottle",
                location: "Library",
                spot: "2nd floor reading hall",
                event_date: new Date().toISOString().slice(0, 10),
                kept_at: "Library desk",
                created_at: new Date().toISOString(),
              }}
            />
          </div>
        ) : !shown.length ? (
          <div className="notice">
            {tab === "mine" && !counts.mine && !query && !cat && !loc
              ? "You haven't posted anything yet. Use “Report lost item” or “Report found item” above."
              : "No posts match these filters. Try another tab, or clear the search and filters."}
          </div>
        ) : (
          <div className="grid">
            {shown.map((it) => (
              <TagCard
                key={it.id}
                it={it}
                photoUrl={it.photo_path ? photos[it.photo_path] : null}
                replies={replyCount[it.id] ?? 0}
                fresh={freshCount[it.id] ?? 0}
                onOpen={() => openItem(it.ticket)}
              />
            ))}
          </div>
        )}
        {loadError && loaded ? (
          <div className="notice warn" style={{ marginTop: 12 }}>
            {loadError}
          </div>
        ) : null}
      </main>

      <section className="guide" aria-label="How returns work">
        <div>
          <h3>Lost something?</h3>
          <p>
            Post it with where and when you last had it. Matching found items appear on your post, and finders can reply to it
            directly.
          </p>
        </div>
        <div>
          <h3>Found something?</h3>
          <p>
            Say where it is kept now. Hand phones, laptops, wallets and ID cards to the security office at the main gate if you
            can&apos;t hold them safely.
          </p>
        </div>
        <div>
          <h3>Before handing over</h3>
          <p>
            Ask the claimant to describe something only the owner would know. Mark the post returned once it&apos;s back so the
            board stays current.
          </p>
        </div>
      </section>

      {sheet}
      {toastMsg ? (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </div>
  );
}
