import { Hono } from 'hono'
import { storage } from '../lib/storage'
import { log } from '../lib/logger'
import type { ChatMessage, SavedQuery } from '@crunchman/core'

export const queriesRoute = new Hono()

queriesRoute.get('/', async (c) => {
  const projectId = c.req.query('projectId')
  const queries = projectId
    ? await storage.queries.readForProject(projectId)
    : await storage.queries.readAll()
  return c.json({ ok: true, queries })
})

queriesRoute.post('/', async (c) => {
  const body = await c.req.json<{ projectId: string; name: string; code: string; conversation?: ChatMessage[] }>()
  if (!body.projectId || !body.name) {
    return c.json({ ok: false, error: 'projectId and name are required' }, 400)
  }

  const query: SavedQuery = {
    id: crypto.randomUUID(),
    projectId: body.projectId,
    name: body.name,
    code: body.code ?? '',
    lastResult: null,
    conversation: body.conversation ?? [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  await storage.queries.write(query)
  log.info('query created', { id: query.id, name: query.name })
  return c.json({ ok: true, query }, 201)
})

queriesRoute.patch('/:id', async (c) => {
  const { id } = c.req.param()
  const body = await c.req.json<Partial<Pick<SavedQuery, 'name' | 'code' | 'lastResult' | 'conversation'>>>()

  const query = await storage.queries.findById(id)
  if (!query) return c.json({ ok: false, error: 'not found' }, 404)

  const updated: SavedQuery = { ...query, ...body, updatedAt: new Date().toISOString() }
  await storage.queries.write(updated)
  return c.json({ ok: true, query: updated })
})

queriesRoute.delete('/:id', async (c) => {
  const { id } = c.req.param()
  const query = await storage.queries.findById(id)
  if (!query) return c.json({ ok: false, error: 'not found' }, 404)
  await storage.queries.delete(query.projectId, id)
  log.info('query deleted', { id })
  return c.json({ ok: true })
})
