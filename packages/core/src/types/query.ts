import { z } from 'zod'

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  timestamp: z.string().datetime(),
})
export type ChatMessage = z.infer<typeof ChatMessageSchema>

export const SavedQuerySchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  name: z.string(),
  code: z.string(),
  lastResult: z.record(z.array(z.record(z.unknown()))).nullable(),
  conversation: z.array(ChatMessageSchema).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})
export type SavedQuery = z.infer<typeof SavedQuerySchema>
