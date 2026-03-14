import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { FileText, Globe, Database, MoreHorizontal } from 'lucide-react'
import {
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarMenuAction,
} from '@/components/ui/sidebar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { RenameDialog } from './RenameDialog'
import { DeleteDialog } from './DeleteDialog'
import { useSourceStore } from '@/store/sourceStore'
import type { DataSource } from '@crunchman/core'

const sourceIcons = {
  csv: FileText,
  api_get: Globe,
  db: Database,
}

interface SourceTreeItemProps {
  source: DataSource
}

export function SourceTreeItem({ source }: SourceTreeItemProps) {
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)
  const updateSource = useSourceStore((s) => s.updateSource)
  const deleteSource = useSourceStore((s) => s.deleteSource)
  const navigate = useNavigate()
  const routerState = useRouterState()
  const isActive = routerState.location.pathname.includes(`/sources/${source.id}`)

  const Icon = sourceIcons[source.type]

  const handleDelete = async () => {
    await deleteSource(source.id)
    if (isActive) {
      navigate({ to: '/projects/$projectId', params: { projectId: source.projectId } })
    }
    setDialog(null)
  }

  return (
    <>
      <SidebarMenuSubItem>
        <SidebarMenuSubButton asChild isActive={isActive} className="group/item">
          <Link
            to="/projects/$projectId/sources/$sourceId"
            params={{ projectId: source.projectId, sourceId: source.id }}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{source.name}</span>
          </Link>
        </SidebarMenuSubButton>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuAction showOnHover>
              <MoreHorizontal className="h-4 w-4" />
              <span className="sr-only">Source options</span>
            </SidebarMenuAction>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start">
            <DropdownMenuItem onClick={() => setDialog('rename')}>Rename</DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setDialog('delete')}
              className="text-destructive focus:text-destructive"
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuSubItem>

      <RenameDialog
        open={dialog === 'rename'}
        onOpenChange={(open) => !open && setDialog(null)}
        currentName={source.name}
        onRename={(name) => updateSource(source.id, { name })}
        title="Rename source"
      />
      <DeleteDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => !open && setDialog(null)}
        name={source.name}
        description="This will permanently delete this data source and cannot be undone."
        onDelete={handleDelete}
      />
    </>
  )
}
