// Runs the real migration in an in-memory Postgres (PGlite) and checks the access rules
// from SPEC §4 / §7 as different users, the way PostgREST would (role + JWT claims).
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
let db: PGlite;

const A = "00000000-0000-4000-8000-00000000000a"; // member
const B = "00000000-0000-4000-8000-00000000000b"; // member
const M = "00000000-0000-4000-8000-00000000000c"; // moderator
const X = "00000000-0000-4000-8000-0000000000ff"; // signed in with Google but no campus profile (e.g. gmail)

/** Run `fn` as a signed-in user inside a transaction that is always rolled back unless keep=true. */
async function as<T>(uid: string, fn: (tx: Transaction) => Promise<T>, keep = false): Promise<T> {
  let out: T;
  const ROLLBACK = new Error("rollback");
  try {
    await db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: "authenticated" })]);
      await tx.exec(`set local role authenticated`);
      out = await fn(tx);
      if (!keep) throw ROLLBACK;
    });
  } catch (e) {
    if (e !== ROLLBACK) throw e;
  }
  return out!;
}

async function newItem(tx: Transaction, owner: string, over: Record<string, unknown> = {}) {
  const v = {
    kind: "found",
    title: "Blue Milton bottle",
    category: "Water bottle",
    location: "Library",
    event_date: "2026-01-01",
    kept_at: "Library desk",
    contact: "98000 00000",
    owner_id: owner,
    ...over,
  };
  const cols = Object.keys(v);
  const res = await tx.query<{ id: string; ticket: string; status: string }>(
    `insert into public.items (${cols.join(",")}) values (${cols.map((_, i) => "$" + (i + 1)).join(",")}) returning id, ticket, status`,
    Object.values(v),
  );
  return res.rows[0];
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(path.join(root, "tests/db/supabase-stubs.sql"), "utf8"));
  const dir = path.join(root, "supabase/migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(path.join(dir, f), "utf8"));
  await db.exec(`
    insert into auth.users (id, email) values
      ('${A}', 'a@iimk.ac.in'), ('${B}', 'b@iimk.ac.in'), ('${M}', 'm@iimk.ac.in'), ('${X}', 'x@gmail.com');
    insert into public.profiles (id, email, name, phone, role) values
      ('${A}', 'a@iimk.ac.in', 'Asha', '90000 11111', 'member'),
      ('${B}', 'b@iimk.ac.in', 'Bilal', '90000 22222', 'member'),
      ('${M}', 'm@iimk.ac.in', 'Meera', null, 'moderator');
  `);
});

describe("migration", () => {
  it("applies and seeds campus lists", async () => {
    const r = await db.query<{ list: string; n: number }>(`select list, count(*)::int n from public.campus_lists group by list order by list`);
    expect(r.rows).toEqual([
      { list: "category", n: 17 },
      { list: "kept_at", n: 7 },
      { list: "location", n: 17 },
    ]);
    const b = await db.query(`select public from storage.buckets where id = 'item-photos'`);
    expect(b.rows).toEqual([{ public: false }]);
  });
});

describe("ticket generator", () => {
  it("produces unique LF-XXXXX tags", async () => {
    const r = await db.query<{ t: string }>(`select public.generate_ticket() t from generate_series(1, 500)`);
    const tags = r.rows.map((x) => x.t);
    expect(tags.every((t) => /^LF-[0-9A-Z]{5}$/.test(t))).toBe(true);
    expect(new Set(tags).size).toBeGreaterThan(495);
  });
  it("is set on insert, ignores a client-chosen value and never changes", async () => {
    await as(A, async (tx) => {
      const it = await newItem(tx, A, { ticket: "LF-AAAAA" });
      expect(it.ticket).toMatch(/^LF-[0-9A-Z]{5}$/);
      expect(it.status).toBe("open");
      await expect(tx.query(`update public.items set ticket = 'LF-ZZZZZ' where id = $1`, [it.id])).rejects.toThrow(/can't be changed/);
    });
  });
});

describe("items RLS and rules", () => {
  it("a member can only post as themselves", async () => {
    await as(A, async (tx) => {
      await expect(newItem(tx, B)).rejects.toThrow(/row-level security/);
    });
  });

  it("acceptance test 10: member B can't edit or delete A's post; a moderator can remove it", async () => {
    const it = await as(A, (tx) => newItem(tx, A), true);
    await as(B, async (tx) => {
      const up = await tx.query(`update public.items set title = 'hacked' where id = $1`, [it.id]);
      expect(up.affectedRows).toBe(0);
      const del = await tx.query(`delete from public.items where id = $1`, [it.id]);
      expect(del.affectedRows).toBe(0);
      const st = await tx.query(`update public.items set status = 'returned' where id = $1`, [it.id]);
      expect(st.affectedRows).toBe(0);
    });
    const still = await db.query<{ title: string; status: string }>(`select title, status from public.items where id = $1`, [it.id]);
    expect(still.rows[0]).toEqual({ title: "Blue Milton bottle", status: "open" });

    await as(M, async (tx) => {
      await expect(tx.query(`update public.items set title = 'x' where id = $1`, [it.id])).rejects.toThrow(/only change the status/);
    });
    await as(M, async (tx) => {
      const r = await tx.query(`update public.items set status = 'removed' where id = $1`, [it.id]);
      expect(r.affectedRows).toBe(1);
    }, true);

    // Removed posts disappear for members (404) but moderators still see them.
    const forB = await as(B, (tx) => tx.query(`select id from public.items where id = $1`, [it.id]));
    expect(forB.rows).toHaveLength(0);
    const forM = await as(M, (tx) => tx.query(`select id from public.items where id = $1`, [it.id]));
    expect(forM.rows).toHaveLength(1);
    // And the owner can't quietly reopen it.
    await as(A, async (tx) => {
      await expect(tx.query(`update public.items set status = 'open' where id = $1`, [it.id])).rejects.toThrow(/closed by a moderator/);
    });
  });

  it("the owner can't mark their own post removed", async () => {
    await as(A, async (tx) => {
      const it = await newItem(tx, A);
      await expect(tx.query(`update public.items set status = 'removed' where id = $1`, [it.id])).rejects.toThrow(/Only moderators/);
    });
  });

  it("returned sets resolved_at and reopen clears it", async () => {
    await as(A, async (tx) => {
      const it = await newItem(tx, A);
      await tx.query(`update public.items set status = 'returned' where id = $1`, [it.id]);
      let r = await tx.query<{ resolved_at: Date | null }>(`select resolved_at from public.items where id = $1`, [it.id]);
      expect(r.rows[0].resolved_at).not.toBeNull();
      await tx.query(`update public.items set status = 'open' where id = $1`, [it.id]);
      r = await tx.query(`select resolved_at from public.items where id = $1`, [it.id]);
      expect(r.rows[0].resolved_at).toBeNull();
    });
  });

  it("acceptance tests 2 & 3: found needs kept-at, no future dates, values from the lists", async () => {
    await as(A, async (tx) => {
      await expect(newItem(tx, A, { kept_at: null })).rejects.toThrow(/found_needs_kept_at/);
    });
    await as(A, async (tx) => {
      await expect(newItem(tx, A, { event_date: "2999-01-01" })).rejects.toThrow(/future/);
    });
    await as(A, async (tx) => {
      await expect(newItem(tx, A, { category: "Spaceship" })).rejects.toThrow(/category/);
    });
  });

  it("lost posts drop kept-at / verification; found posts drop reward", async () => {
    await as(A, async (tx) => {
      const l = await newItem(tx, A, { kind: "lost", kept_at: "Library desk", verify_question: "q", reward: "Chai" });
      const r = await tx.query(`select kept_at, verify_question, reward from public.items where id = $1`, [l.id]);
      expect(r.rows[0]).toEqual({ kept_at: null, verify_question: null, reward: "Chai" });
    });
  });

  it("rate limit: 10 posts per user per day", async () => {
    await as(B, async (tx) => {
      for (let i = 0; i < 10; i++) await newItem(tx, B);
      await expect(newItem(tx, B)).rejects.toThrow(/up to 10 reports a day/);
    });
  });

  it("an account without a campus profile sees and posts nothing", async () => {
    await as(X, async (tx) => {
      const r = await tx.query(`select id from public.items`);
      expect(r.rows).toHaveLength(0);
      await expect(newItem(tx, X)).rejects.toThrow();
    });
  });
});

describe("replies", () => {
  it("acceptance test 7: B can reply 'mine' on A's found item, A can't reply to their own, nobody once returned", async () => {
    const it = await as(A, (tx) => newItem(tx, A), true);
    await as(B, async (tx) => {
      const r = await tx.query<{ type: string }>(
        `insert into public.responses (item_id, author_id, type, note, contact) values ($1, $2, 'seen', 'Has my initials', '9') returning type`,
        [it.id, B],
      );
      expect(r.rows[0].type).toBe("mine"); // set from the item kind
    });
    await as(A, async (tx) => {
      await expect(
        tx.query(`insert into public.responses (item_id, author_id, type, note, contact) values ($1, $2, 'mine', 'x', '9')`, [it.id, A]),
      ).rejects.toThrow(/row-level security/);
    });
    await as(A, (tx) => tx.query(`update public.items set status = 'returned' where id = $1`, [it.id]), true);
    await as(B, async (tx) => {
      await expect(
        tx.query(`insert into public.responses (item_id, author_id, type, note, contact) values ($1, $2, 'mine', 'x', '9')`, [it.id, B]),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it("authors withdraw their own; only moderators can remove others'", async () => {
    const it = await as(A, (tx) => newItem(tx, A), true);
    const rep = await as(
      B,
      async (tx) =>
        (await tx.query<{ id: string }>(
          `insert into public.responses (item_id, author_id, type, note, contact) values ($1, $2, 'mine', 'mine!', '9') returning id`,
          [it.id, B],
        )).rows[0],
      true,
    );
    await as(A, async (tx) => {
      expect((await tx.query(`delete from public.responses where id = $1`, [rep.id])).affectedRows).toBe(0);
      expect((await tx.query(`update public.responses set removed_at = now() where id = $1`, [rep.id])).affectedRows).toBe(0);
    });
    await as(M, async (tx) => {
      await expect(tx.query(`update public.responses set note = 'edited' where id = $1`, [rep.id])).rejects.toThrow(/can't be edited/);
    });
    await as(M, async (tx) => {
      expect((await tx.query(`update public.responses set removed_at = now() where id = $1`, [rep.id])).affectedRows).toBe(1);
    });
    await as(B, async (tx) => {
      expect((await tx.query(`delete from public.responses where id = $1`, [rep.id])).affectedRows).toBe(1);
    });
  });
});

describe("item reads (new-reply badge)", () => {
  it("mark_item_seen upserts only the caller's row", async () => {
    const it = await as(A, (tx) => newItem(tx, A), true);
    await as(A, async (tx) => {
      await tx.query(`select public.mark_item_seen($1)`, [it.id]);
      await tx.query(`select public.mark_item_seen($1)`, [it.id]);
      const r = await tx.query(`select user_id from public.item_reads where item_id = $1`, [it.id]);
      expect(r.rows).toEqual([{ user_id: A }]);
    });
    await as(B, async (tx) => {
      await expect(tx.query(`insert into public.item_reads (item_id, user_id) values ($1, $2)`, [it.id, A])).rejects.toThrow(/row-level security/);
    });
  });
});

describe("profiles privacy", () => {
  it("members see names but not other people's phone or email", async () => {
    await as(B, async (tx) => {
      const r = await tx.query(`select id, name from public.profiles order by name`);
      expect(r.rows.length).toBe(3);
    });
    await as(B, async (tx) => {
      await expect(tx.query(`select phone from public.profiles`)).rejects.toThrow(/permission denied/);
    });
    await as(B, async (tx) => {
      await expect(tx.query(`select email from public.profiles`)).rejects.toThrow(/permission denied/);
    });
    await as(B, async (tx) => {
      const me = await tx.query(`select phone, email from public.get_my_profile()`);
      expect(me.rows).toEqual([{ phone: "90000 22222", email: "b@iimk.ac.in" }]);
    });
  });
  it("users can't change their own role; only admins can change roles", async () => {
    await as(B, async (tx) => {
      await expect(tx.query(`update public.profiles set role = 'admin' where id = $1`, [B])).rejects.toThrow(/permission denied/);
    });
    await as(B, async (tx) => {
      await expect(tx.query(`select public.set_user_role($1, 'moderator')`, [A])).rejects.toThrow(/Only admins/);
    });
    await as(B, async (tx) => {
      const r = await tx.query(`update public.profiles set phone = '1' where id = $1`, [A]);
      expect(r.affectedRows).toBe(0);
    });
  });
});

describe("storage policies", () => {
  it("uploads only into your own folder", async () => {
    await as(A, async (tx) => {
      await tx.query(`insert into storage.objects (bucket_id, name) values ('item-photos', $1)`, [`${A}/p.jpg`]);
      await expect(tx.query(`insert into storage.objects (bucket_id, name) values ('item-photos', $1)`, [`${B}/p.jpg`])).rejects.toThrow(
        /row-level security/,
      );
    });
  });
});
