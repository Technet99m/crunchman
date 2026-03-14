import { useState } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { BarChart2, MoreHorizontal } from 'lucide-react'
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
import { useQueryStore } from '@/store/queryStore'
import type { SavedQuery } from '@crunchman/core'

interface QueryTreeItemProps {
  query: SavedQuery
}

export function QueryTreeItem({ query }: QueryTreeItemProps) {
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)
  const updateQuery = useQueryStore((s) => s.updateQuery)
  const deleteQuery = useQueryStore((s) => s.deleteQuery)
  const navigate = useNavigate()
  const routerState = useRouterState()
  const isActive = routerState.location.pathname.includes(`/queries/${query.id}`)

  const handleDelete = async () => {
    await deleteQuery(query.id)
    if (isActive) navigate({ to: '/projects/$projectId', params: { projectId: query.projectId } })
    setDialog(null)
  }

  return (
    <>
      <SidebarMenuSubItem>
        <SidebarMenuSubButton asChild isActive={isActive}>
          <Link
            to="/projects/$projectId/queries/$queryId"
            params={{ projectId: query.projectId, queryId: query.id }}
          >
            <BarChart2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{query.name}</span>
          </Link>
        </SidebarMenuSubButton>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuAction showOnHover>
              <MoreHorizontal className="h-4 w-4" />
              <span className="sr-only">Query options</span>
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
        currentName={query.name}
        onRename={(name) => updateQuery(query.id, { name })}
        title="Rename query"
      />
      <DeleteDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => !open && setDialog(null)}
        name={query.name}
        description="This will permanently delete this query and its results."
        onDelete={handleDelete}
      />
    </>
  )
}
