import "server-only"

import { Pool, type PoolClient } from "pg"

const globalForPg = globalThis as unknown as { pgPool?: Pool }

/** اتصال مباشر بالقاعدة: يتجاوز RLS، لذا يجب فحص الصلاحية قبل أي استخدام. */
export function getPool(): Pool {



const rawUrl = process.env.DATABASE_URL?.trim()
if (!rawUrl) {
  throw new Error("DATABASE_URL is missing")
}
// سيفشل هنا بوضوح إذا كان التنسيق غير صالح
new URL(rawUrl)



  if (!process.env.DATABASE_URL) throw new Error("Missing DATABASE_URL")
  return (globalForPg.pgPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
  }))
}

/** كل ما بداخل `work` يُحفظ معاً أو يُلغى معاً. */
export async function withTransaction<T>(
  work: (db: PoolClient) => Promise<T>
): Promise<T> {
  const db = await getPool().connect()
  try {
    await db.query("begin")
    const result = await work(db)
    await db.query("commit")
    return result
  } catch (error) {
    await db.query("rollback").catch(() => {})
    throw error
  } finally {
    db.release()
  }
}
