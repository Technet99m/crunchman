import { create } from 'zustand'
import type { DataSource, SourceType, CsvConfig, ApiConfig, DbConfig } from '@crunchman/core'

type CreateSourceInput = {
  projectId: string
  name: string
  type: SourceType
  config: CsvConfig | ApiConfig | DbConfig
}

interface SourceState {
  sources: DataSource[]
  init: () => Promise<void>
  createSource: (input: CreateSourceInput) => Promise<DataSource>
  updateSource: (id: string, updates: { name?: string; config?: DataSource['config'] }) => Promise<void>
  deleteSource: (id: string) => Promise<void>
}

export const useSourceStore = create<SourceState>()((set) => ({
  sources: [],

  init: async () => {
    const res = await fetch('/api/sources')
    const json = await res.json() as { ok: boolean; sources: DataSource[] }
    if (json.ok) set({ sources: json.sources })
  },

  createSource: async (input) => {
    const res = await fetch('/api/sources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    const json = await res.json() as { ok: boolean; source: DataSource }
    if (!json.ok) throw new Error('Failed to create source')
    set((s) => ({ sources: [...s.sources, json.source] }))
    return json.source
  },

  updateSource: async (id, updates) => {
    const res = await fetch(`/api/sources/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
    const json = await res.json() as { ok: boolean; source: DataSource }
    if (!json.ok) throw new Error('Failed to update source')
    set((s) => ({ sources: s.sources.map((src) => (src.id === id ? json.source : src)) }))
  },

  deleteSource: async (id) => {
    const res = await fetch(`/api/sources/${id}`, { method: 'DELETE' })
    const json = await res.json() as { ok: boolean }
    if (!json.ok) throw new Error('Failed to delete source')
    set((s) => ({ sources: s.sources.filter((src) => src.id !== id) }))
  },
}))
