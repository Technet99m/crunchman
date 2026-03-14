import { drizzle } from 'drizzle-orm/postgres-js'
import { drizzle as mysqlDrizzle } from 'drizzle-orm/mysql2'
import { sql } from 'drizzle-orm'
import postgres from 'postgres'
import { createConnection } from 'mysql2/promise'
import { Database } from 'bun:sqlite'

export interface PreviewResult {
  columns: string[]
  rows: Record<string, unknown>[]
}

type DbType = 'pg' | 'mysql' | 'sqlite'

function detect(conn: string): DbType {
  if (conn.startsWith('postgresql://') || conn.startsWith('postgres://')) return 'pg'
  if (conn.startsWith('mysql://')) return 'mysql'
  return 'sqlite'
}

/** Strip characters that have no place in a SQL identifier. */
function sanitize(name: string): string {
  return name.replace(/[^\w.]/g, '')
}

function parseSqlitePath(conn: string): string {
  return conn.replace(/^sqlite:(\/\/\/?)/, '')
}

function parseMySqlEnumValues(columnType: string): string[] {
  const match = columnType.match(/^enum\((.*)\)$/i)
  if (!match) return []
  return match[1]
    .split(',')
    .map((part) => part.trim())
    .map((part) => part.replace(/^'/, '').replace(/'$/, ''))
    .filter(Boolean)
}

export interface ColumnDef {
  name: string
  type: string
  nullable: boolean
  enumValues?: string[]
}

export async function listTables(connectionString: string): Promise<string[]> {
  const type = detect(connectionString)

  if (type === 'pg') {
    const client = postgres(connectionString, { max: 1, connect_timeout: 10 })
    const db = drizzle(client)
    try {
      const result = await db.execute(
        sql.raw(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`)
      )
      return ([...result] as Record<string, unknown>[]).map((r) => r.table_name as string)
    } finally {
      await client.end({ timeout: 5 })
    }
  }

  if (type === 'mysql') {
    const connection = await createConnection(connectionString)
    const db = mysqlDrizzle(connection)
    try {
      const result = await db.execute(
        sql.raw(`SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' ORDER BY table_name`)
      )
      const rows = (Array.isArray(result) ? result[0] : result) as unknown as Record<string, unknown>[]
      return rows.map((r) => r.table_name as string)
    } finally {
      await connection.end()
    }
  }

  const path = parseSqlitePath(connectionString)
  const sqlite = new Database(path, { readonly: true })
  try {
    const rows = sqlite.query(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`).all() as { name: string }[]
    return rows.map((r) => r.name)
  } finally {
    sqlite.close()
  }
}

export async function getTableSchema(connectionString: string, table: string): Promise<ColumnDef[]> {
  const type = detect(connectionString)
  const safe = sanitize(table)

  if (type === 'pg') {
    const client = postgres(connectionString, { max: 1, connect_timeout: 10 })
    const db = drizzle(client)
    try {
      const result = await db.execute(
        sql.raw(`SELECT column_name, data_type, udt_name, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${safe}' ORDER BY ordinal_position`)
      )
      const rows = [...result] as Record<string, unknown>[]
      const userDefinedTypes = [...new Set(
        rows
          .filter((r) => (r.data_type as string) === 'USER-DEFINED' && typeof r.udt_name === 'string')
          .map((r) => r.udt_name as string)
      )]

      const enumValuesByType = new Map<string, string[]>()
      for (const udtName of userDefinedTypes) {
        const enumResult = await db.execute(
          sql.raw(
            `SELECT e.enumlabel FROM pg_catalog.pg_type t JOIN pg_catalog.pg_enum e ON e.enumtypid = t.oid JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace WHERE t.typname = '${sanitize(udtName)}' AND n.nspname = 'public' ORDER BY e.enumsortorder`
          )
        )
        const enumRows = [...enumResult] as Record<string, unknown>[]
        enumValuesByType.set(
          udtName,
          enumRows
            .map((row) => row.enumlabel)
            .filter((label): label is string => typeof label === 'string')
        )
      }

      return rows.map((r) => {
        const dataType = r.data_type as string
        const udtName = r.udt_name as string | undefined
        const enumValues = dataType === 'USER-DEFINED' && udtName ? enumValuesByType.get(udtName) ?? [] : []
        return {
          name: r.column_name as string,
          type: dataType === 'USER-DEFINED' && udtName ? udtName : dataType,
          nullable: (r.is_nullable as string) === 'YES',
          ...(enumValues.length > 0 && { enumValues }),
        }
      })
    } finally {
      await client.end({ timeout: 5 })
    }
  }

  if (type === 'mysql') {
    const connection = await createConnection(connectionString)
    const db = mysqlDrizzle(connection)
    try {
      const result = await db.execute(
        sql.raw(`SELECT column_name, data_type, column_type, is_nullable FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = '${safe}' ORDER BY ordinal_position`)
      )
      const rows = (Array.isArray(result) ? result[0] : result) as unknown as Record<string, unknown>[]
      return rows.map((r) => ({
        name: r.column_name as string,
        type: r.data_type as string,
        nullable: (r.is_nullable as string) === 'YES',
        ...(
          (r.data_type as string).toLowerCase() === 'enum'
            ? { enumValues: parseMySqlEnumValues(String(r.column_type ?? '')) }
            : {}
        ),
      }))
    } finally {
      await connection.end()
    }
  }

  const path = parseSqlitePath(connectionString)
  const sqlite = new Database(path, { readonly: true })
  try {
    const rows = sqlite.query(`PRAGMA table_info("${safe}")`).all() as { name: string; type: string; notnull: number }[]
    return rows.map((r) => ({ name: r.name, type: r.type || 'TEXT', nullable: r.notnull === 0 }))
  } finally {
    sqlite.close()
  }
}

export async function previewTable(connectionString: string, table: string): Promise<PreviewResult> {
  const type = detect(connectionString)
  const safe = sanitize(table)

  // ── PostgreSQL via drizzle-orm/postgres-js ────────────────────────────────
  if (type === 'pg') {
    const client = postgres(connectionString, { max: 1, connect_timeout: 10 })
    const db = drizzle(client)
    try {
      const result = await db.execute(sql.raw(`SELECT * FROM "${safe}" LIMIT 50`))
      // postgres-js RowList extends ReadonlyArray
      const rows = [...result] as Record<string, unknown>[]
      return { columns: rows.length > 0 ? Object.keys(rows[0]) : [], rows }
    } finally {
      await client.end({ timeout: 5 })
    }
  }

  // ── MySQL via drizzle-orm/mysql2 ──────────────────────────────────────────
  if (type === 'mysql') {
    const connection = await createConnection(connectionString)
    const db = mysqlDrizzle(connection)
    try {
      // mysql2 execute returns [rows, fields]; drizzle wraps the same shape
      const result = await db.execute(sql.raw(`SELECT * FROM \`${safe}\` LIMIT 50`))
      const rows = (Array.isArray(result) ? result[0] : result) as unknown as Record<string, unknown>[]
      return { columns: rows.length > 0 ? Object.keys(rows[0]) : [], rows }
    } finally {
      await connection.end()
    }
  }

  // ── SQLite via bun:sqlite (built-in) ──────────────────────────────────────
  const path = parseSqlitePath(connectionString)
  const sqlite = new Database(path, { readonly: true })
  try {
    const rows = sqlite.query(`SELECT * FROM "${safe}" LIMIT 50`).all() as Record<string, unknown>[]
    return { columns: rows.length > 0 ? Object.keys(rows[0]) : [], rows }
  } finally {
    sqlite.close()
  }
}
