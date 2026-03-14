import { storage } from './storage'
import type { CsvConfig, ApiConfig, DbConfig } from '@crunchman/core'

export type DatasetMap = Record<string, Record<string, unknown>[]>

export interface ExecuteResult {
  name: string
  datasets: DatasetMap
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/

function formatValue(value: unknown): unknown {
  if (typeof value === 'string' && ISO_DATE_RE.test(value)) {
    const d = new Date(value)
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    }
  }
  return value
}

function formatRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map((row) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k, formatValue(v)]))
  )
}

const MUTATION_CHECKS: { pattern: RegExp; label: string }[] = [
  // SQL mutations
  { pattern: /\b(INSERT|UPDATE|DELETE|DROP|TRUNCATE|ALTER|CREATE|GRANT|REVOKE)\b/i, label: 'SQL mutation keyword' },
  // HTTP mutations
  { pattern: /method\s*:\s*['"`](POST|PUT|PATCH|DELETE)['"`]/i, label: 'mutating HTTP method' },
  // File write / delete
  { pattern: /Bun\s*\.\s*write\b/, label: 'Bun.write (file write)' },
  { pattern: /\bfs\s*\.\s*(writeFile|appendFile|unlink|rmdir|mkdir|rename|copyFile|rm)\b/, label: 'fs file mutation' },
  { pattern: /\b(writeFileSync|appendFileSync|unlinkSync|rmdirSync|mkdirSync|rmSync)\b/, label: 'sync file mutation' },
  // Shell execution
  { pattern: /Bun\s*\.\s*\$/, label: 'Bun.$ shell execution' },
  { pattern: /\b(exec|execSync|spawnSync)\s*\(/, label: 'shell execution' },
  { pattern: /require\s*\(\s*['"`]child_process['"`]\s*\)/, label: 'child_process import' },
]

function validateCode(code: string): void {
  for (const { pattern, label } of MUTATION_CHECKS) {
    const match = code.match(pattern)
    if (match) {
      throw new Error(`Blocked: code contains a ${label} ("${match[0]}")`)
    }
  }
}

function extractName(code: string): string {
  const match = code.match(/export\s+const\s+name\s*=\s*["'`]([^"'`]+)["'`]/)
  return match ? match[1] : 'Untitled query'
}

export async function execute(code: string, projectId: string): Promise<ExecuteResult> {
  const sources = await storage.sources.readForProject(projectId)

  const sourcesObj: Record<string, unknown> = {}
  for (const source of sources) {
    if (source.type === 'db') {
      sourcesObj[source.name] = { connectionString: (source.config as DbConfig).connectionString }
    } else if (source.type === 'csv') {
      sourcesObj[source.name] = { path: (source.config as CsvConfig).path }
    } else if (source.type === 'api_get') {
      const c = source.config as ApiConfig
      sourcesObj[source.name] = { url: c.url, headers: c.headers }
    }
  }

  const name = extractName(code)

  const stripped = code
    .replace(/^export\s+const\s+name\s*=\s*["'`][^"'`]+["'`]\s*;?/m, '')
    .replace(/^declare\s+const\s+SOURCES[\s\S]*?;/m, '')
    .replace(/^export\s+(async\s+function\s+run)/m, '$1')

  validateCode(stripped)

  const runnable = [
    `const SOURCES = ${JSON.stringify(sourcesObj)};`,
    '',
    stripped,
    '',
    'const __result = await run();',
    'process.stdout.write(JSON.stringify(__result));',
    '',
  ].join('\n')

  const tmpFile = `/tmp/crunchman-run-${crypto.randomUUID()}.ts`
  await Bun.write(tmpFile, runnable)

  try {
    const proc = Bun.spawn(['bun', 'run', tmpFile], {
      stdout: 'pipe',
      stderr: 'pipe',
    })

    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])

    if (exitCode !== 0) {
      throw new Error(stderr.trim() || 'Execution failed with no output')
    }

    const raw = JSON.parse(stdout)

    // Normalise: accept both the new named-map shape and the legacy flat array
    let datasets: DatasetMap
    if (Array.isArray(raw)) {
      datasets = { results: formatRows(raw) }
    } else {
      datasets = Object.fromEntries(
        Object.entries(raw as DatasetMap).map(([k, rows]) => [k, formatRows(rows)])
      )
    }

    return { name, datasets }
  } finally {
    await Bun.$`rm -f ${tmpFile}`.quiet()
  }
}
