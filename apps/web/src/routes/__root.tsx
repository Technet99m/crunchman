import { createRootRoute, Outlet } from '@tanstack/react-router'
import { useEffect } from 'react'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppSidebar } from '@/components/tree/AppSidebar'
import { useProjectStore } from '@/store/projectStore'
import { useSourceStore } from '@/store/sourceStore'
import { useQueryStore } from '@/store/queryStore'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  const initProjects = useProjectStore((s) => s.init)
  const initSources = useSourceStore((s) => s.init)
  const initQueries = useQueryStore((s) => s.init)

  useEffect(() => {
    initProjects()
    initSources()
    initQueries()
  }, [])

  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="flex flex-col h-screen overflow-hidden">
          <header className="flex h-10 shrink-0 items-center border-b px-3">
            <SidebarTrigger className="-ml-1" />
          </header>
          <main className="flex-1 overflow-hidden">
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
