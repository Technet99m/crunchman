import { Hono } from 'hono'
import { storage } from '../lib/storage'
import { log } from '../lib/logger'
import type { Project } from '@crunchman/core'

export const projectsRoute = new Hono()

projectsRoute.get('/', async (c) => {
  const projects = await storage.projects.readIndex()
  return c.json({ ok: true, projects })
})

projectsRoute.post('/', async (c) => {
  const { name } = await c.req.json<{ name: string }>()
  if (!name?.trim()) return c.json({ ok: false, error: 'name is required' }, 400)

  const project: Project = {
    id: crypto.randomUUID(),
    name: name.trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  await storage.projects.writeProject(project)
  await storage.projects.updateIndex((projects) => [...projects, project])
  log.info('project created', { id: project.id, name: project.name })
  return c.json({ ok: true, project }, 201)
})

projectsRoute.patch('/:id', async (c) => {
  const { id } = c.req.param()
  const { name } = await c.req.json<{ name: string }>()
  if (!name?.trim()) return c.json({ ok: false, error: 'name is required' }, 400)

  let updated: Project | null = null
  await storage.projects.updateIndex((projects) => {
    const idx = projects.findIndex((p) => p.id === id)
    if (idx === -1) return projects
    const next = [...projects]
    next[idx] = { ...next[idx], name: name.trim(), updatedAt: new Date().toISOString() }
    updated = next[idx]
    return next
  })
  if (!updated) return c.json({ ok: false, error: 'not found' }, 404)
  await storage.projects.writeProject(updated)
  log.info('project renamed', { id })
  return c.json({ ok: true, project: updated })
})

projectsRoute.delete('/:id', async (c) => {
  const { id } = c.req.param()
  let found = false
  await storage.projects.updateIndex((projects) => {
    const next = projects.filter((p) => p.id !== id)
    found = next.length < projects.length
    return next
  })
  if (!found) return c.json({ ok: false, error: 'not found' }, 404)
  await storage.projects.deleteProject(id)
  log.info('project deleted', { id })
  return c.json({ ok: true })
})
