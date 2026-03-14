import { Hono } from 'hono'
import { listTables, previewTable } from '../lib/db'
import { log } from '../lib/logger'

export const dbRoute = new Hono()

dbRoute.post('/tables', async (c) => {
  const { connectionString } = await c.req.json<{ connectionString: string }>()

  if (!connectionString) {
    return c.json({ ok: false, error: 'connectionString is required' }, 400)
  }

  log.info('db list tables')

  try {
    const tables = await listTables(connectionString)
    log.info('db list tables ok', { count: tables.length })
    return c.json({ ok: true, tables })
  } catch (e) {
    log.error('db list tables failed', { error: e instanceof Error ? e.message : String(e) })
    return c.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500)
  }
})

dbRoute.post('/preview', async (c) => {
  const body = await c.req.json<{ connectionString: string; table: string }>()

  if (!body.connectionString || !body.table) {
    log.warn('db preview missing params', { hasConnectionString: !!body.connectionString, hasTable: !!body.table })
    return c.json({ ok: false, error: 'connectionString and table are required' }, 400)
  }

  log.info('db preview', { table: body.table })

  try {
    const result = await previewTable(body.connectionString, body.table)
    log.info('db preview ok', { table: body.table, rows: result.rows.length, columns: result.columns.length })
    return c.json({ ok: true, ...result })
  } catch (e) {
    log.error('db preview failed', { table: body.table, error: e instanceof Error ? e.message : String(e) })
    return c.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
