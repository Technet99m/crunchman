import { create } from 'zustand'
import type { Project } from '@crunchman/core'

interface ProjectState {
  projects: Project[]
  init: () => Promise<void>
  createProject: (name: string) => Promise<Project>
  renameProject: (id: string, name: string) => Promise<void>
  deleteProject: (id: string) => Promise<void>
}

export const useProjectStore = create<ProjectState>()((set) => ({
  projects: [],

  init: async () => {
    const res = await fetch('/api/projects')
    const json = await res.json() as { ok: boolean; projects: Project[] }
    if (json.ok) set({ projects: json.projects })
  },

  createProject: async (name) => {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    const json = await res.json() as { ok: boolean; project: Project }
    if (!json.ok) throw new Error('Failed to create project')
    set((s) => ({ projects: [...s.projects, json.project] }))
    return json.project
  },

  renameProject: async (id, name) => {
    const res = await fetch(`/api/projects/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    const json = await res.json() as { ok: boolean; project: Project }
    if (!json.ok) throw new Error('Failed to rename project')
    set((s) => ({ projects: s.projects.map((p) => (p.id === id ? json.project : p)) }))
  },

  deleteProject: async (id) => {
    const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' })
    const json = await res.json() as { ok: boolean }
    if (!json.ok) throw new Error('Failed to delete project')
    set((s) => ({ projects: s.projects.filter((p) => p.id !== id) }))
  },
}))
