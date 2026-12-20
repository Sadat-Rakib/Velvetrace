// Keeps the public demo looking current. Demo sites are seeded once
// with dated traffic; every day this moves all of their dated rows
// forward so the newest row sits at "now" again, and charts never go
// quiet. Only sites listed in DEMO_WEBSITE_IDS are touched.
import { prisma } from "./db";

export function demoWebsiteIds() {
  return (process.env.DEMO_WEBSITE_IDS || "")
    .split(",").map((id) => id.trim())
    .filter((id) => /^[0-9a-f-]{36}$/i.test(id));
}

export async function refreshDemoData() {
  const ids = demoWebsiteIds();
  if (!ids.length) return { shifted: 0, tables: 0, reason: "DEMO_WEBSITE_IDS is not set" };
  // Every table with a website_id column and a created_at timestamp.
  const tables = await prisma.$queryRaw<{ table_name: string }[]>`
    select c1.table_name from information_schema.columns c1
    join information_schema.columns c2
      on c2.table_name = c1.table_name and c2.table_schema = c1.table_schema and c2.column_name = 'created_at'
    where c1.table_schema = current_schema() and c1.column_name = 'website_id'
      and c2.data_type like 'timestamp%'`;
  const newest = await prisma.$queryRaw<{ max: Date | null }[]>`
    select max(created_at) as max from website_event where website_id = any(${ids}::uuid[])`;
  const max = newest[0]?.max;
  if (!max) return { shifted: 0, tables: 0, reason: "no demo events" };
  const shiftMs = Date.now() - new Date(max).getTime() - 5 * 60_000;
  if (shiftMs < 60 * 60_000) return { shifted: 0, tables: tables.length, reason: "already current" };
  const seconds = Math.floor(shiftMs / 1000);
  let shifted = 0;
  for (const { table_name } of tables) {
    if (!/^[a-z0-9_]+$/.test(table_name)) continue;
    shifted += await prisma.$executeRawUnsafe(
      `update "${table_name}" set created_at = created_at + ($1 || ' seconds')::interval where website_id = any($2::uuid[])`,
      String(seconds), ids,
    );
  }
  return { shifted, tables: tables.length, seconds };
}
