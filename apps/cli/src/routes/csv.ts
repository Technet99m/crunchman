import { Hono } from 'hono'
import Papa from 'papaparse'
import { log } from '../lib/logger'

export const csvRoute = new Hono()

csvRoute.post('/preview', async (c) => {
  const { path } = await c.req.json<{ path: string }>()

  if (!path) {
    log.warn('csv preview missing path')
    return c.json({ ok: false, error: 'path is required' }, 400)
  }

  log.info('csv preview', { path })

  const file = Bun.file(path)
  const exists = await file.exists()
  if (!exists) {
    log.warn('csv file not found', { path })
    return c.json({ ok: false, error: `File not found: ${path}` }, 404)
  }

  try {
    const text = await file.text()

    const result = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      preview: 50,
      skipEmptyLines: true,
    })

    if (result.errors.length > 0 && result.data.length === 0) {
      log.error('csv parse failed', { path, error: result.errors[0].message })
      return c.json({ ok: false, error: result.errors[0].message }, 422)
    }

    const columns = (result.meta.fields ?? []).slice(0, 20)
    const rows = result.data.slice(0, 50)

    log.info('csv preview ok', { path, rows: rows.length, columns: columns.length })
    return c.json({ ok: true, columns, rows })
  } catch (e) {
    log.error('csv preview failed', { path, error: e instanceof Error ? e.message : String(e) })
    return c.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
