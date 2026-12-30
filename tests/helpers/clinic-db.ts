// The real migrations in an in-memory Postgres, plus a small stand-in for the Supabase client,
// so tests can run the shipped data store against the real database rules without any keys.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { ClinicRepository } from "@saarthi/core/store/clinic-repository";
import { createSupabaseRepository } from "@saarthi/core/store/supabase-repository";
import type { StaffRole } from "@saarthi/core/types";

const migrations = path.resolve(import.meta.dirname, "..", "..", "supabase", "migrations");

/** Runs the migrations from one name up to, but not including, another. */
export async function applyMigrations(db: PGlite, from: string, before = "~") {
  for (const file of fs.readdirSync(migrations).filter((f) => f >= from && f < before).sort()) {
    await db.exec(fs.readFileSync(path.join(migrations, file), "utf8"));
  }
}

/** An empty database with the migrations applied, all of them unless told where to stop, ready to be used as a signed-in person. */
export async function openDatabase(before?: string) {
  const db = new PGlite({ extensions: { btree_gist, pgcrypto } });
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    grant usage on schema auth to authenticated;
    create function auth.jwt() returns jsonb language sql stable
      as $$ select nullif(current_setting('request.jwt', true), '')::jsonb $$;
  `);
  // The July beta migration predates Clerk and must not be applied; see supabase/README.md.
  await applyMigrations(db, "202612", before);
  await db.exec("set role authenticated");
  return db;
}

type Row = Record<string, unknown>;
type Reply = { data: unknown; error: { message: string; code?: string } | null };

/** The part of the Supabase client the app uses, signed in as one person. */
export function clientFor(db: PGlite, id: string, email: string | null = `${id}@example.com`) {
  const run = async (sql: string, params: unknown[]): Promise<{ rows: Row[]; error: Reply["error"] }> => {
    try {
      const rows = await db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt', $1, true)", [JSON.stringify(email ? { sub: id, email } : { sub: id })]);
        return (await tx.query<{ row: Row }>(sql, params)).rows.map((r) => r.row);
      });
      return { rows, error: null };
    } catch (cause) {
      const { message, code } = cause as { message: string; code?: string };
      return { rows: [], error: { message, code } };
    }
  };

  const from = (table: string) => {
    let write: { kind: "insert" | "update" | "upsert"; values: Row } | null = null;
    let wantsRows = false;
    let removing = false;
    let one: "single" | "maybe" | null = null;
    let tail = "";
    const where: string[] = [];
    const params: unknown[] = [];
    const change = (kind: "insert" | "update" | "upsert") => (values: Row) => {
      write = { kind, values };
      return query;
    };
    const execute = async (): Promise<Reply> => {
      const filter = where.length ? ` where ${where.join(" and ")}` : "";
      let sql = `select to_jsonb(q) as row from (select * from ${table}${filter}${tail}) q`;
      if (write) {
        const cols = Object.keys(write.values).join(", ");
        params.push(JSON.stringify(write.values));
        const source = `select ${cols} from jsonb_populate_record(null::${table}, $${params.length}::jsonb)`;
        const body = write.kind === "update"
          ? `update ${table} set (${cols}) = (${source})${filter}`
          : `insert into ${table} (${cols}) ${source}${write.kind === "upsert"
            ? ` on conflict (clinic_id) do update set (${cols}) = (select ${cols.split(", ").map((c) => `excluded.${c}`).join(", ")})` : ""}`;
        // Like the real API, rows come back only when asked for, because reading them needs its own permission.
        sql = wantsRows ? `with q as (${body} returning *) select to_jsonb(q) as row from q` : body;
      }
      if (removing) sql = `delete from ${table}${filter}`;
      const { rows, error } = await run(sql, params);
      if (error) return { data: null, error };
      if (!one) return { data: rows, error: null };
      if (one === "single" && rows.length !== 1) {
        return { data: null, error: { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" } };
      }
      return { data: rows[0] ?? null, error: null };
    };
    const query = {
      insert: change("insert"), update: change("update"), upsert: change("upsert"),
      delete() { removing = true; return query; },
      select() { wantsRows = true; return query; },
      eq(column: string, value: unknown) { params.push(value); where.push(`${column} = $${params.length}`); return query; },
      gt(column: string, value: unknown) { params.push(value); where.push(`${column} > $${params.length}`); return query; },
      order(column: string, { ascending = true } = {}) { tail += ` order by ${column} ${ascending ? "asc" : "desc"}`; return query; },
      limit(count: number) { tail += ` limit ${count}`; return query; },
      single() { one = "single"; return query; },
      maybeSingle() { one = "maybe"; return query; },
      then: (done: (reply: Reply) => unknown, fail?: (cause: unknown) => unknown) => execute().then(done, fail),
    };
    return query;
  };
  const rpc = async (name: string, args: Row): Promise<Reply> => {
    const keys = Object.keys(args);
    const call = keys.map((key, i) => `${key} => $${i + 1}`).join(", ");
    const { rows, error } = await run(`select to_jsonb(r) as row from ${name}(${call}) r`, Object.values(args));
    return { data: error ? null : (rows[0] ?? null), error };
  };
  return { from, rpc } as unknown as SupabaseClient;
}

export type Person = { repo: ClinicRepository; actor: { id: string; name: string; role: StaffRole; isOwner: boolean; isDoctor: boolean } };

/** Opens the app as this person, exactly as the browser would after signing in. */
export function signIn(db: PGlite, id: string, email?: string | null) {
  return createSupabaseRepository(clientFor(db, id, email), { fullName: `Name of ${id}`, email: email ?? `${id}@example.com` });
}

/** A clinic owned by "owner", with one invited person for each role asked for. */
export async function openClinic(...roles: StaffRole[]) {
  const db = await openDatabase();
  const enter = async (id: string, repo = signIn(db, id)): Promise<Person> => {
    const res = await repo.loadAll();
    assert.ok(res.ok, res.ok ? "" : res.error);
    const { role, isOwner, isDoctor } = res.data.workspace;
    return { repo, actor: { id, name: `Name of ${id}`, role, isOwner, isDoctor } };
  };
  const ownerRepo = signIn(db, "owner");
  assert.ok((await ownerRepo.createClinic({ clinicName: "Suresh Skin Clinic", isDoctor: false })).ok);
  const owner = await enter("owner", ownerRepo);
  const staff: Person[] = [];
  for (const role of roles) {
    const id = role.toLowerCase();
    assert.ok((await owner.repo.inviteStaff(`${id}@example.com`, role, owner.actor)).ok);
    staff.push(await enter(id));
  }
  return { db, owner, staff, enter };
}
