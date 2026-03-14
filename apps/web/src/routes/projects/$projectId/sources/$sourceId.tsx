import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { CsvDetail } from '@/components/detail/CsvDetail'
import { ApiDetail } from '@/components/detail/ApiDetail'
import { DbDetail } from '@/components/detail/DbDetail'
import { useSourceStore } from '@/store/sourceStore'

export const Route = createFileRoute('/projects/$projectId/sources/$sourceId')({
  component: SourcePage,
})

function SourcePage() {
  const { projectId, sourceId } = Route.useParams()
  const source = useSourceStore((s) => s.sources.find((src) => src.id === sourceId))
  const navigate = useNavigate()

  useEffect(() => {
    if (!source) navigate({ to: '/projects/$projectId', params: { projectId } })
  }, [source, navigate, projectId])

  if (!source) return null

  switch (source.type) {
    case 'csv':
      return <CsvDetail key={sourceId} source={source} />
    case 'api_get':
      return <ApiDetail key={sourceId} source={source} />
    case 'db':
      return <DbDetail key={sourceId} source={source} />
  }
}
