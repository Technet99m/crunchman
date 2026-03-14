import { createFileRoute } from '@tanstack/react-router'
import { EmptyDetail } from '@/components/detail/EmptyDetail'

export const Route = createFileRoute('/')({
  component: EmptyDetail,
})
