import { create } from 'zustand'
import type { ChatMessage, SavedQuery } from '@crunchman/core'

interface QueryState {
  queries: SavedQuery[]
  init: () => Promise<void>
  createQuery: (input: { projectId: string; name: string; code: string; conversation?: ChatMessage[] }) => Promise<SavedQuery>
  updateQuery: (id: string, updates: Partial<Pick<SavedQuery, 'name' | 'code' | 'lastResult' | 'conversation'>>) => Promise<void>
  deleteQuery: (id: string) => Promise<void>
}

export const useQueryStore = create<QueryState>()((set) => ({
  queries: [],

  init: async () => {
    const res = await fetch('/api/queries')
    const json = await res.json() as { ok: boolean; queries: SavedQuery[] }
    if (json.ok) set({ queries: json.queries })
  },

  createQuery: async (input) => {
    const res = await fetch('/api/queries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    const json = await res.json() as { ok: boolean; query: SavedQuery }
    if (!json.ok) throw new Error('Failed to create query')
    set((s) => ({ queries: [...s.queries, json.query] }))
    return json.query
  },

  updateQuery: async (id, updates) => {
    const res = await fetch(`/api/queries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
    const json = await res.json() as { ok: boolean; query: SavedQuery }
    if (!json.ok) throw new Error('Failed to update query')
    set((s) => ({ queries: s.queries.map((q) => (q.id === id ? json.query : q)) }))
  },

  deleteQuery: async (id) => {
    const res = await fetch(`/api/queries/${id}`, { method: 'DELETE' })
    const json = await res.json() as { ok: boolean }
    if (!json.ok) throw new Error('Failed to delete query')
    set((s) => ({ queries: s.queries.filter((q) => q.id !== id) }))
  },
}))
