import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useQueryStore } from '@/store/queryStore'

interface NewQueryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
}

export function NewQueryDialog({ open, onOpenChange, projectId }: NewQueryDialogProps) {
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const createQuery = useQueryStore((s) => s.createQuery)
  const navigate = useNavigate()

  const handleClose = (next: boolean) => {
    onOpenChange(next)
    if (!next) setPrompt('')
  }

  const handleSubmit = async () => {
    if (!prompt.trim() || loading) return
    setLoading(true)
    try {
      const query = await createQuery({
        projectId,
        name: 'New query',
        code: '',
        conversation: [{ role: 'user', content: prompt.trim(), timestamp: new Date().toISOString() }],
      })
      handleClose(false)
      navigate({ to: '/projects/$projectId/queries/$queryId', params: { projectId, queryId: query.id } })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New Query</DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Describe what you want to analyze. AI will generate the query code.
          </p>
        </DialogHeader>
        <textarea
          className="w-full rounded-md border bg-muted/40 p-3 text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          placeholder="e.g. Show total sales by month for the last year"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit()
          }}
          rows={4}
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => handleClose(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!prompt.trim() || loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating…
              </>
            ) : (
              'Ask AI'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
