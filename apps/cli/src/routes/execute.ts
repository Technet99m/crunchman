import { Hono } from 'hono'
import { execute } from '../lib/executor'
import { storage } from '../lib/storage'
import { log } from '../lib/logger'

export const executeRoute = new Hono()

executeRoute.post('/', async (c) => {
  const { code, projectId, queryId } = await c.req.json<{ code: string; projectId: string; queryId?: string }>()

  if (!code?.trim()) return c.json({ ok: false, error: 'code is required' }, 400)
  if (!projectId) return c.json({ ok: false, error: 'projectId is required' }, 400)

  log.info('execute', { projectId, queryId })

  try {
    const cleanCode = code.trim().replace(/^```(?:typescript|ts)?\n?/, '').replace(/\n?```$/, '')
    const result = await execute(cleanCode, projectId)

    if (queryId) {
      const query = await storage.queries.findById(queryId)
      if (query) {
        await storage.queries.write({
          ...query,
          lastResult: result.datasets,
          updatedAt: new Date().toISOString(),
        })
      }
    }

    log.info('execute ok', { projectId, datasets: Object.keys(result.datasets).length })
    return c.json({ ok: true, name: result.name, datasets: result.datasets })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    log.error('execute failed', { projectId, error: message })
    return c.json({ ok: false, error: message }, 500)
  }
})
