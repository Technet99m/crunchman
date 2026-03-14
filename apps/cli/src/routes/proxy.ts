import { Hono } from 'hono'
import { log } from '../lib/logger'

export const proxyRoute = new Hono()

proxyRoute.post('/', async (c) => {
  const body = await c.req.json<{
    url: string
    headers?: Record<string, string>
    queryParams?: Record<string, string>
  }>()

  log.info('proxy request', { url: body.url, queryParams: body.queryParams })

  try {
    const url = new URL(body.url)

    if (body.queryParams) {
      for (const [k, v] of Object.entries(body.queryParams)) {
        url.searchParams.set(k, v)
      }
    }

    const init: RequestInit = { method: 'GET' }
    if (body.headers && Object.keys(body.headers).length > 0) {
      init.headers = body.headers
    }

    const response = await fetch(url.toString(), init)
    const contentType = response.headers.get('content-type') ?? ''

    log.info('proxy response', { url: url.toString(), status: response.status, contentType })

    const data = contentType.includes('application/json')
      ? await response.json()
      : await response.text()

    return c.json({ ok: true, status: response.status, data, contentType })
  } catch (e) {
    log.error('proxy failed', { url: body.url, error: e instanceof Error ? e.message : String(e) })
    return c.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
