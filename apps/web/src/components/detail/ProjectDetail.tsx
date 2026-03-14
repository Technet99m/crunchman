import { useState, type FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Plus, FileText, Globe, Database, Braces, BarChart2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { AddSourceDialog } from '@/components/tree/AddSourceDialog'
import { ContextExportDialog } from '@/components/detail/ContextExportDialog'
import { NewQueryDialog } from '@/components/detail/NewQueryDialog'
import { useProjectStore } from '@/store/projectStore'
import { useSourceStore } from '@/store/sourceStore'
import { useQueryStore } from '@/store/queryStore'
import type { Project, DataSource } from '@crunchman/core'

const sourceTypeLabel: Record<DataSource['type'], string> = {
  csv: 'CSV',
  api_get: 'API GET',
  db: 'Database',
}
const sourceIcons = {
  csv: FileText,
  api_get: Globe,
  db: Database,
}

interface ProjectDetailProps {
  project: Project
}

export function ProjectDetail({ project }: ProjectDetailProps) {
  const [name, setName] = useState(project.name)
  const [addSourceOpen, setAddSourceOpen] = useState(false)
  const [contextOpen, setContextOpen] = useState(false)
  const [newQueryOpen, setNewQueryOpen] = useState(false)
  const renameProject = useProjectStore((s) => s.renameProject)
  const allSources = useSourceStore((s) => s.sources)
  const allQueries = useQueryStore((s) => s.queries)
  const sources = allSources.filter((src) => src.projectId === project.id)
  const queries = allQueries.filter((q) => q.projectId === project.id)
  const navigate = useNavigate()

  const isDirty = name.trim() !== project.name

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (name.trim() && isDirty) await renameProject(project.id, name.trim())
  }

  return (
    <>
      <div className="flex h-full flex-col overflow-auto">
        {/* Header */}
        <div className="border-b px-6 py-4">
          <form onSubmit={handleSave} className="flex items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="project-name" className="text-xs text-muted-foreground uppercase tracking-wider">
                Project
              </Label>
              <Input
                id="project-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-lg font-semibold border-none shadow-none px-1 h-auto focus-visible:ring-0"
              />
            </div>
            <Button type="submit" size="sm" disabled={!isDirty || !name.trim()}>
              Save
            </Button>
          </form>
          <p className="mt-1 text-xs text-muted-foreground">
            Created {new Date(project.createdAt).toLocaleDateString()} ·{' '}
            Updated {new Date(project.updatedAt).toLocaleDateString()}
          </p>
        </div>

        {/* Sources */}
        <div className="px-6 pt-6 pb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Data Sources ({sources.length})
          </h2>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setContextOpen(true)} disabled={sources.length === 0}>
              <Braces className="mr-2 h-4 w-4" />
              AI Context
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAddSourceOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add source
            </Button>
          </div>
        </div>
        <Separator />
        <div className="px-6 py-4">
          {sources.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-muted-foreground">No data sources yet.</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setAddSourceOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add your first source
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sources.map((source) => {
                const Icon = sourceIcons[source.type]
                return (
                  <Card
                    key={source.id}
                    className="cursor-pointer transition-colors hover:bg-accent"
                    onClick={() => navigate({ to: '/projects/$projectId/sources/$sourceId', params: { projectId: project.id, sourceId: source.id } })}
                  >
                    <CardContent className="p-4 flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-background">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{source.name}</p>
                        <Badge variant="secondary" className="mt-1 text-xs">{sourceTypeLabel[source.type]}</Badge>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        {/* Queries */}
        <div className="px-6 pt-4 pb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Queries ({queries.length})
          </h2>
          <Button size="sm" variant="outline" onClick={() => setNewQueryOpen(true)} disabled={sources.length === 0}>
            <Plus className="mr-2 h-4 w-4" />
            New query
          </Button>
        </div>
        <Separator />
        <div className="px-6 py-4">
          {queries.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-muted-foreground">No queries yet.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {queries.map((query) => (
                <Card
                  key={query.id}
                  className="cursor-pointer transition-colors hover:bg-accent"
                  onClick={() => navigate({ to: '/projects/$projectId/queries/$queryId', params: { projectId: project.id, queryId: query.id } })}
                >
                  <CardContent className="p-4 flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-background">
                      <BarChart2 className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{query.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {query.lastResult
                          ? `${Object.keys(query.lastResult).length} dataset${Object.keys(query.lastResult).length !== 1 ? 's' : ''}`
                          : 'Not run yet'}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <AddSourceDialog open={addSourceOpen} onOpenChange={setAddSourceOpen} projectId={project.id} />
      <ContextExportDialog open={contextOpen} onOpenChange={setContextOpen} sources={sources} />
      <NewQueryDialog open={newQueryOpen} onOpenChange={setNewQueryOpen} projectId={project.id} />
    </>
  )
}
