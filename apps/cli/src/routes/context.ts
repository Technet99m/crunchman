import { Hono } from 'hono'
import Papa from 'papaparse'
import { getTableSchema } from '../lib/db'
import { log } from '../lib/logger'
import type { DataSource } from '@crunchman/core'

export const contextRoute = new Hono()

/** Recursively truncate all arrays in a value to at most `max` elements. */
function truncateArrays(value: unknown, max = 3): unknown {
  if (Array.isArray(value)) {
    const truncated = value.slice(0, max).map((item) => truncateArrays(item, max))
    const omitted = value.length - truncated.length
    return omitted > 0 ? [...truncated, `... (${omitted} more items omitted)`] : truncated
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, truncateArrays(v, max)])
    )
  }
  return value
}

async function buildCsvContext(name: string, path: string): Promise<string> {
  const file = Bun.file(path)
  const exists = await file.exists()
  if (!exists) return `[CSV: "${name}"]\nERROR: File not found at ${path}\n`

  const text = await file.text()
  const result = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    preview: 4,
    skipEmptyLines: true,
  })

  const columns = result.meta.fields ?? []
  const rows = result.data.slice(0, 3)

  const lines: string[] = [
    `[CSV: "${name}"]`,
    `Access via: SOURCES["${name}"].path`,
    `Columns (${columns.length}): ${columns.join(', ')}`,
    `Sample rows (showing up to 3):`,
  ]

  if (rows.length > 0) {
    const colWidths = columns.map((col) =>
      Math.max(col.length, ...rows.map((r) => String(r[col] ?? '').length))
    )
    const header = columns.map((col, i) => col.padEnd(colWidths[i])).join(' | ')
    const divider = colWidths.map((w) => '-'.repeat(w)).join('-+-')
    lines.push(header, divider)
    for (const row of rows) {
      lines.push(columns.map((col, i) => String(row[col] ?? '').padEnd(colWidths[i])).join(' | '))
    }
  }

  return lines.join('\n')
}

async function buildApiContext(
  name: string,
  url: string,
  headers: Record<string, string>,
  queryParams?: Record<string, string>
): Promise<string> {
  const lines: string[] = [
    `[API: "${name}"]`,
    `Access via: SOURCES["${name}"].url, SOURCES["${name}"].headers`,
  ]

  if (Object.keys(headers).length > 0) {
    lines.push(`Required headers: ${Object.keys(headers).join(', ')}`)
  }

  try {
    const reqUrl = new URL(url)
    if (queryParams) {
      for (const [k, v] of Object.entries(queryParams)) reqUrl.searchParams.set(k, v)
    }
    const res = await fetch(reqUrl.toString(), {
      method: 'GET',
      headers: Object.keys(headers).length > 0 ? headers : undefined,
    })
    const contentType = res.headers.get('content-type') ?? ''
    const raw = contentType.includes('application/json') ? await res.json() : await res.text()
    const truncated = truncateArrays(raw)
    lines.push(`Status: ${res.status}`)
    lines.push('Sample response (arrays truncated to 3 items):')
    lines.push(JSON.stringify(truncated, null, 2))
  } catch (e) {
    lines.push(`ERROR fetching: ${e instanceof Error ? e.message : String(e)}`)
  }

  return lines.join('\n')
}

async function buildDbContext(
  name: string,
  connectionString: string,
  tables: string[]
): Promise<string> {
  const lines: string[] = [
    `[DB: "${name}"]`,
    `Access via: SOURCES["${name}"].connectionString`,
    `Tables (${tables.length}):`,
  ]

  for (const table of tables) {
    try {
      const schema = await getTableSchema(connectionString, table)
      const cols = schema
        .map((c) => `${c.name}: ${c.type}${c.enumValues?.length ? ` [${c.enumValues.join(' | ')}]` : ''}${c.nullable ? '?' : ''}`)
        .join(', ')
      lines.push(`  ${table} (${cols})`)
    } catch (e) {
      lines.push(`  ${table} (ERROR: ${e instanceof Error ? e.message : String(e)})`)
    }
  }

  return lines.join('\n')
}

export function buildSourcesDeclaration(sources: DataSource[]): string {
  const entries = sources.map((source) => {
    if (source.type === 'csv') {
      return `  "${source.name}": { path: string }`
    } else if (source.type === 'api_get') {
      return `  "${source.name}": { url: string; headers: Record<string, string> }`
    } else {
      return `  "${source.name}": { connectionString: string }`
    }
  })

  return [
    '```typescript',
    'declare const SOURCES: {',
    ...entries,
    '}',
    '```',
  ].join('\n')
}

export const SYSTEM_PREAMBLE = `\
You are a data analyst assistant. The user will describe a query or analysis in plain language and you must respond with a single TypeScript module that answers it.

## Runtime
- Bun (ESM only — no require(), no CommonJS)
- All imports must use ESM syntax at the top of the file

## Available packages
- \`postgres\` — for PostgreSQL and MySQL connections
- \`papaparse\` — for reading CSV files
- \`bun:sqlite\` — built-in SQLite driver (import { Database } from 'bun:sqlite')

## Accessing data sources
All source credentials and paths are injected at runtime via a global \`SOURCES\` constant. Never hardcode connection strings, file paths, or URLs — always read them from \`SOURCES\`.`

export const SOURCES_USAGE = `\
Usage per source type:
- DB (PostgreSQL): \`const sql = postgres(SOURCES["name"].connectionString)\`
- DB (SQLite): \`const db = new Database(SOURCES["name"].connectionString)\`
- CSV: \`const text = await Bun.file(SOURCES["name"].path).text()\`
- API: \`fetch(SOURCES["name"].url, { headers: SOURCES["name"].headers })\`

## Function contract
You must export two things:

1. A name for this query as a short, descriptive title (3-6 words):
\`\`\`typescript
export const name = "Total weight by org per week"
\`\`\`

2. An async function named \`run\`:
\`\`\`typescript
export async function run(): Promise<Record<string, Record<string, unknown>[]>>
\`\`\`

The return value is a named map of datasets. Each key is a short dataset name, each value is an array of row objects.
Use multiple datasets when the result has distinct shapes — for example scalars vs time-series:
\`\`\`typescript
return {
  summary: [{ total_weight: 1823.4, avg_weight: 45.2, deviation: 12.3 }],
  weekly: [
    { week: "2025-11-03", total_weight: 210.5 },
    ...
  ]
}
\`\`\`
Use a single dataset (e.g. \`{ results: [...] }\`) when all rows have the same shape.

Rules:
- Every dataset value must be an array of plain objects
- Must clean up connections/resources before returning (use try/finally)
- Do not log to stdout
- Do not hardcode any credentials, paths, or URLs — use SOURCES
- Do not use top-level await outside the function body
- No comments of any kind — no //, no /\* \*/, no JSDoc, no SQL comments (-- or /* */)`

export async function buildSourceContextSections(sources: DataSource[]): Promise<string> {
  const sections: string[] = []
  for (const source of sources) {
    try {
      let section: string
      if (source.type === 'csv') {
        const config = source.config as { path: string }
        section = await buildCsvContext(source.name, config.path)
      } else if (source.type === 'api_get') {
        const config = source.config as { url: string; headers: Record<string, string>; queryParams?: Record<string, string> }
        section = await buildApiContext(source.name, config.url, config.headers, config.queryParams)
      } else if (source.type === 'db') {
        const config = source.config as { connectionString: string; tables: string[] }
        section = await buildDbContext(source.name, config.connectionString, config.tables)
      } else {
        section = `[Unknown source type: ${(source as DataSource).type}]`
      }
      sections.push(section)
    } catch (e) {
      sections.push(`[ERROR: ${e instanceof Error ? e.message : String(e)}]`)
    }
  }
  return sections.join('\n\n')
}

contextRoute.post('/export', async (c) => {
  const body = await c.req.json<{ sources: DataSource[] }>()

  if (!Array.isArray(body.sources) || body.sources.length === 0) {
    return c.json({ ok: false, error: 'sources array is required' }, 400)
  }

  log.info('context export', { count: body.sources.length })

  const sourceSections: string[] = ['## DATA SOURCES', '']

  for (const source of body.sources) {
    try {
      let section: string

      if (source.type === 'csv') {
        const config = source.config as { path: string }
        section = await buildCsvContext(source.name, config.path)
      } else if (source.type === 'api_get') {
        const config = source.config as { url: string; headers: Record<string, string>; queryParams?: Record<string, string> }
        section = await buildApiContext(source.name, config.url, config.headers, config.queryParams)
      } else if (source.type === 'db') {
        const config = source.config as { connectionString: string; tables: string[] }
        section = await buildDbContext(source.name, config.connectionString, config.tables)
      } else {
        section = `[Unknown source type: ${(source as DataSource).type}]`
      }

      sourceSections.push(section, '')
    } catch (e) {
      log.error('context build failed for source', { name: source.name, error: e instanceof Error ? e.message : String(e) })
      sourceSections.push(`[ERROR building context for "${source.name}": ${e instanceof Error ? e.message : String(e)}]`, '')
    }
  }

  const sourcesDecl = buildSourcesDeclaration(body.sources)
  const context = [
    SYSTEM_PREAMBLE,
    '',
    sourcesDecl,
    '',
    SOURCES_USAGE,
    '',
    sourceSections.join('\n'),
  ].join('\n')

  log.info('context export ok', { length: context.length })
  return c.json({ ok: true, context })
})
