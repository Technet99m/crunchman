import { useState } from 'react'
import { Database } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CreateProjectDialog } from '@/components/tree/CreateProjectDialog'
import { useProjectStore } from '@/store/projectStore'

export function EmptyDetail() {
  const [createOpen, setCreateOpen] = useState(false)
  const hasProjects = useProjectStore((s) => s.projects.length > 0)

  return (
    <>
      <div className="flex h-full items-center justify-center">
        <div className="text-center space-y-4 max-w-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Database className="h-8 w-8 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-lg">
              {hasProjects ? 'Select an item' : 'Welcome to Crunchman'}
            </h3>
            <p className="text-sm text-muted-foreground">
              {hasProjects
                ? 'Choose a project or data source from the sidebar.'
                : 'Create a project to get started with AI-powered data queries.'}
            </p>
          </div>
          {!hasProjects && (
            <Button onClick={() => setCreateOpen(true)}>Create your first project</Button>
          )}
        </div>
      </div>
      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}
