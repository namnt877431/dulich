import "server-only";
import postgres from "postgres";

/**
 * Kết nối Postgres dùng chung cho cả app (server only).
 *
 * Kiểu dữ liệu trả về được chỉnh cho giống PostgREST/Supabase trước đây,
 * để UI không phải đổi:
 *   date        → "YYYY-MM-DD" (chuỗi, không phải Date)
 *   timestamptz → chuỗi ISO 8601 ("2026-12-14T08:09:10.123Z")
 *   numeric     → number (tiền VND, đủ chính xác với numeric(14,2))
 *   int8        → number (count(*))
 */

function timestampToIso(raw: string): string {
  // Postgres text: "2026-12-14 15:09:10.123456+07" hoặc "...+05:30"
  let s = raw.replace(" ", "T");
  if (/[+-]\d\d$/.test(s)) s += ":00";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? raw : d.toISOString();
}

function createSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu biến môi trường DATABASE_URL");
  return postgres(url, {
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idle_timeout: 30,
    // Tắt prepared statement khi đứng sau PgBouncer (transaction mode) hoặc PGlite.
    prepare: process.env.DATABASE_PREPARE !== "false",
    onnotice: () => {},
    types: {
      dlDate: { from: [1082], parse: (x: string) => x },
      dlTimestamp: { from: [1114, 1184], parse: timestampToIso },
      dlNumeric: { from: [1700], parse: (x: string) => Number(x) },
      dlInt8: { from: [20], parse: (x: string) => Number(x) },
    },
  });
}

type Sql = ReturnType<typeof createSql>;

// Giữ 1 pool qua các lần hot-reload ở dev.
const g = globalThis as unknown as { __dulichSql?: Sql };

export function getSql(): Sql {
  if (!g.__dulichSql) g.__dulichSql = createSql();
  return g.__dulichSql;
}

export type { Sql };
