import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { ProjectDetail } from '@/components/detail/ProjectDetail'
import { useProjectStore } from '@/store/projectStore'

export const Route = createFileRoute('/projects/$projectId/')({
  component: ProjectPage,
})

function ProjectPage() {
  const { projectId } = Route.useParams()
  const project = useProjectStore((s) => s.projects.find((p) => p.id === projectId))
  const navigate = useNavigate()

  useEffect(() => {
    if (!project) navigate({ to: '/' })
  }, [project, navigate])

  if (!project) return null

  return <ProjectDetail key={projectId} project={project} />
}
