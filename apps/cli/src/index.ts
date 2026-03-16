import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/bun'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { proxyRoute } from './routes/proxy'
import { dbRoute } from './routes/db'
import { csvRoute } from './routes/csv'
import { contextRoute } from './routes/context'
import { projectsRoute } from './routes/projects'
import { sourcesRoute } from './routes/sources'
import { executeRoute } from './routes/execute'
import { queriesRoute } from './routes/queries'
import { chatRoute } from './routes/chat'
import { log } from './lib/logger'

function stripWrappingQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"'))
    || (value.startsWith('\'') && value.endsWith('\''))
  ) {
    return value.slice(1, -1)
  }
  return value
}

function loadEnvFromFile(filePath: string): boolean {
  if (!existsSync(filePath)) return false
  const raw = readFileSync(filePath, 'utf8')
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const normalized = trimmed.startsWith('export ') ? trimmed.slice('export '.length).trim() : trimmed
    const separator = normalized.indexOf('=')
    if (separator <= 0) continue
    const key = normalized.slice(0, separator).trim()
    if (!key || process.env[key] != null) continue
    const value = normalized.slice(separator + 1).trim()
    process.env[key] = stripWrappingQuotes(value)
  }
  return true
}

function bootstrapEnv() {
  const envCandidates = [
    join(process.cwd(), '.env'),
    join(import.meta.dir, '..', '.env'),
    join(import.meta.dir, '..', '..', '..', '.env'),
  ]

  let loadedFromFile = false
  for (const envPath of envCandidates) {
    loadedFromFile = loadEnvFromFile(envPath) || loadedFromFile
  }

  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.AI_GATEWAY_API_KEY) {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = process.env.AI_GATEWAY_API_KEY
  }

  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    log.warn('GOOGLE_GENERATIVE_AI_API_KEY is not set; /api/chat with google models will fail')
  } else if (loadedFromFile) {
    log.info('Loaded AI environment variables from .env')
  }
}

bootstrapEnv()

const app = new Hono()

app.use('*', cors())

app.use('*', async (c, next) => {
  const start = Date.now()
  await next()
  const ms = Date.now() - start
  log.info(`${c.req.method} ${c.req.path} → ${c.res.status} (${ms}ms)`)
})

app.get('/health', (c) => c.json({ status: 'ok', version: '0.0.1' }))

app.route('/api/projects', projectsRoute)
app.route('/api/sources', sourcesRoute)
app.route('/api/execute', executeRoute)
app.route('/api/queries', queriesRoute)
app.route('/api/proxy', proxyRoute)
app.route('/api/db', dbRoute)
app.route('/api/csv', csvRoute)
app.route('/api/context', contextRoute)
app.route('/api/chat', chatRoute)

// Serve built frontend (production). API routes above take priority.
const webDist = join(import.meta.dir, '..', '..', '..', 'apps', 'web', 'dist')
if (existsSync(webDist)) {
  app.use('/*', serveStatic({ root: webDist }))
  app.use('/*', serveStatic({ path: join(webDist, 'index.html') }))
}

const server = Bun.serve({
  port: 3001,
  fetch: app.fetch,
})

log.info(`CrunchMan v0.0.1 — http://localhost:${server.port}`)
