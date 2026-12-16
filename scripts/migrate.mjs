#!/usr/bin/env node
// Áp dụng các file db/migrations/*.sql chưa chạy, theo thứ tự tên file.
// Mỗi file chạy trong 1 transaction; bảng schema_migrations ghi file đã chạy.
// Khóa advisory để 2 tiến trình khởi động cùng lúc không chạy chồng.
//
//   DATABASE_URL=postgres://... node scripts/migrate.mjs
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.env.MIGRATIONS_DIR ?? path.resolve(here, "../db/migrations");
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[migrate] thiếu DATABASE_URL");
  process.exit(1);
}

const LOCK_KEY = 7_221_001; // số tùy ý, riêng cho app này

const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
  await sql`select pg_advisory_lock(${LOCK_KEY})`;
  await sql`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `;
  const done = new Set(
    (await sql`select name from schema_migrations`).map((r) => r.name)
  );
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

  let applied = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    const body = await readFile(path.join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into schema_migrations (name) values (${file})`;
    });
    console.log(`[migrate] đã áp dụng ${file}`);
    applied++;
  }
  console.log(
    applied ? `[migrate] xong (${applied} file mới)` : "[migrate] DB đã mới nhất"
  );
} catch (err) {
  console.error("[migrate] lỗi:", err);
  process.exitCode = 1;
} finally {
  await sql`select pg_advisory_unlock(${LOCK_KEY})`.catch(() => {});
  await sql.end({ timeout: 5 });
}
