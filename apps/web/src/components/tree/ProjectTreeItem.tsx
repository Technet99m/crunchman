import { useState } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { ChevronRight, MoreHorizontal, Plus, Folder } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuAction,
  SidebarMenuSub,
} from '@/components/ui/sidebar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SourceTreeItem } from './SourceTreeItem'
import { QueryTreeItem } from './QueryTreeItem'
import { RenameDialog } from './RenameDialog'
import { DeleteDialog } from './DeleteDialog'
import { AddSourceDialog } from './AddSourceDialog'
import { useProjectStore } from '@/store/projectStore'
import { useSourceStore } from '@/store/sourceStore'
import { useQueryStore } from '@/store/queryStore'
import type { Project } from '@crunchman/core'

interface ProjectTreeItemProps {
  project: Project
}

export function ProjectTreeItem({ project }: ProjectTreeItemProps) {
  const [dialog, setDialog] = useState<'rename' | 'delete' | 'addSource' | null>(null)
  const [isOpen, setIsOpen] = useState(true)

  const renameProject = useProjectStore((s) => s.renameProject)
  const deleteProject = useProjectStore((s) => s.deleteProject)
  const allSources = useSourceStore((s) => s.sources)
  const sources = allSources.filter((src) => src.projectId === project.id)
  const allQueries = useQueryStore((s) => s.queries)
  const queries = allQueries.filter((q) => q.projectId === project.id)
  const navigate = useNavigate()
  const routerState = useRouterState()
  const isActive = routerState.location.pathname.startsWith(`/projects/${project.id}`)

  const handleDelete = async () => {
    await deleteProject(project.id)
    if (isActive) navigate({ to: '/' })
    setDialog(null)
  }

  return (
    <>
      <Collapsible open={isOpen} onOpenChange={setIsOpen} className="group/collapsible">
        <SidebarMenuItem>
          <CollapsibleTrigger asChild>
            <SidebarMenuButton
              isActive={isActive}
              onClick={() => navigate({ to: '/projects/$projectId', params: { projectId: project.id } })}
              className="cursor-pointer"
              tooltip={project.name}
            >
              <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]/collapsible:rotate-90" />
              <Folder className="h-4 w-4 shrink-0" />
              <span className="truncate">{project.name}</span>
            </SidebarMenuButton>
          </CollapsibleTrigger>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuAction showOnHover>
                <MoreHorizontal className="h-4 w-4" />
                <span className="sr-only">Project options</span>
              </SidebarMenuAction>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start">
              <DropdownMenuItem onClick={() => setDialog('addSource')}>
                <Plus className="mr-2 h-4 w-4" />
                Add source
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setDialog('rename')}>Rename</DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setDialog('delete')}
                className="text-destructive focus:text-destructive"
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <CollapsibleContent>
            <SidebarMenuSub>
              {sources.map((source) => (
                <SourceTreeItem key={source.id} source={source} />
              ))}
              {queries.map((query) => (
                <QueryTreeItem key={query.id} query={query} />
              ))}
            </SidebarMenuSub>
          </CollapsibleContent>
        </SidebarMenuItem>
      </Collapsible>

      <RenameDialog
        open={dialog === 'rename'}
        onOpenChange={(open) => !open && setDialog(null)}
        currentName={project.name}
        onRename={(name) => renameProject(project.id, name)}
        title="Rename project"
      />
      <DeleteDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => !open && setDialog(null)}
        name={project.name}
        description="This will permanently delete the project and all its data sources."
        onDelete={handleDelete}
      />
      <AddSourceDialog
        open={dialog === 'addSource'}
        onOpenChange={(open) => !open && setDialog(null)}
        projectId={project.id}
      />
    </>
  )
}
