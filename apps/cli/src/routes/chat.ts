import { Hono } from 'hono'
import { generateText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { google } from '@ai-sdk/google'
import { storage } from '../lib/storage'
import { log } from '../lib/logger'
import {
  buildSourcesDeclaration,
  buildSourceContextSections,
  SYSTEM_PREAMBLE,
  SOURCES_USAGE,
} from './context'

export const chatRoute = new Hono()

const DEFAULT_MODEL = 'google/gemini-2.5-flash'

function resolveModel(modelId: string) {
  if (modelId.startsWith('google/')) return google(modelId.slice('google/'.length))
  if (modelId.startsWith('anthropic/')) return anthropic(modelId.slice('anthropic/'.length))
  // fallback: treat as google
  return google(modelId)
}

const CHAT_INSTRUCTIONS = `\
When the user describes what they want to analyze or provides feedback on a previous query, respond with ONLY the TypeScript module code — no explanations, no markdown code blocks, no prose.

Always output a complete, working module. If the user requests changes, regenerate the entire module incorporating their feedback.`

chatRoute.post('/', async (c) => {
  const body = await c.req.json<{
    projectId: string
    model?: string
    thinking?: boolean
    messages: Array<{ role: 'user' | 'assistant'; content: string }>
  }>()

  if (!body.projectId || !Array.isArray(body.messages) || body.messages.length === 0) {
    return c.json({ ok: false, error: 'projectId and messages are required' }, 400)
  }

  const sources = await storage.sources.readForProject(body.projectId)
  if (sources.length === 0) {
    return c.json({ ok: false, error: 'No sources found for this project' }, 400)
  }

  const sourceSections = await buildSourceContextSections(sources)
  const sourcesDecl = buildSourcesDeclaration(sources)

  const systemPrompt = [
    SYSTEM_PREAMBLE,
    '',
    sourcesDecl,
    '',
    SOURCES_USAGE,
    '',
    '## DATA SOURCES',
    '',
    sourceSections,
    '',
    CHAT_INSTRUCTIONS,
  ].join('\n')

  const modelId = body.model ?? DEFAULT_MODEL
  const thinking = body.thinking ?? false
  log.info('chat generate', { projectId: body.projectId, model: modelId, thinking, messages: body.messages.length })

  try {
    const result = await generateText({
      model: resolveModel(modelId),
      system: systemPrompt,
      messages: body.messages,
      ...(thinking && {
        providerOptions: {
          google: { thinkingConfig: { thinkingBudget: 8192 } },
          anthropic: { thinking: { type: 'enabled', budgetTokens: 8000 } },
        },
      }),
    })

    const raw = result.text.trim()
    const code = raw.replace(/^```(?:typescript|ts)?\n?/, '').replace(/\n?```$/, '')
    log.info('chat generate ok', { codeLength: code.length })
    return c.json({ ok: true, code })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    log.error('chat generate failed', { error: message })
    return c.json({ ok: false, error: message }, 500)
  }
})
