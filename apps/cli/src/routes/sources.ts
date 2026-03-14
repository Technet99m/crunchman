import { Hono } from 'hono'
import { storage } from '../lib/storage'
import { log } from '../lib/logger'
import type { DataSource } from '@crunchman/core'

export const sourcesRoute = new Hono()

sourcesRoute.get('/', async (c) => {
  const projectId = c.req.query('projectId')
  const sources = projectId
    ? await storage.sources.readForProject(projectId)
    : await storage.sources.readAll()
  return c.json({ ok: true, sources })
})

sourcesRoute.post('/', async (c) => {
  const body = await c.req.json<Omit<DataSource, 'id' | 'schema' | 'sampledAt'>>()
  if (!body.projectId || !body.name || !body.type || !body.config) {
    return c.json({ ok: false, error: 'projectId, name, type, and config are required' }, 400)
  }

  const source: DataSource = {
    id: crypto.randomUUID(),
    projectId: body.projectId,
    name: body.name,
    type: body.type,
    config: body.config,
    schema: null,
    sampledAt: null,
  }
  await storage.sources.write(source)
  log.info('source created', { id: source.id, name: source.name })
  return c.json({ ok: true, source }, 201)
})

sourcesRoute.patch('/:id', async (c) => {
  const { id } = c.req.param()
  const updates = await c.req.json<{ name?: string; config?: DataSource['config'] }>()

  const source = await storage.sources.findById(id)
  if (!source) return c.json({ ok: false, error: 'not found' }, 404)

  const updated = { ...source, ...updates }
  await storage.sources.write(updated)
  log.info('source updated', { id })
  return c.json({ ok: true, source: updated })
})

sourcesRoute.delete('/:id', async (c) => {
  const { id } = c.req.param()
  const source = await storage.sources.findById(id)
  if (!source) return c.json({ ok: false, error: 'not found' }, 404)
  await storage.sources.delete(source.projectId, id)
  log.info('source deleted', { id })
  return c.json({ ok: true })
})
