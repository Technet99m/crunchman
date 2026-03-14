import { useState } from 'react'
import { Braces, Copy, Check, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { DataSource } from '@crunchman/core'

interface ContextExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sources: DataSource[]
}

export function ContextExportDialog({ open, onOpenChange, sources }: ContextExportDialogProps) {
  const [context, setContext] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  async function fetchContext() {
    setLoading(true)
    setError(null)
    setContext(null)
    try {
      const res = await fetch('/api/context/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sources }),
      })
      const json = await res.json() as { ok: boolean; context?: string; error?: string }
      if (!json.ok) throw new Error(json.error ?? 'Unknown error')
      setContext(json.context ?? '')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy() {
    if (!context) return
    await navigator.clipboard.writeText(context)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next)
    if (!next) {
      setContext(null)
      setError(null)
    }
  }

  // Auto-fetch when dialog opens
  const handleOpen = (next: boolean) => {
    handleOpenChange(next)
    if (next && !context && !loading) fetchContext()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent className="max-w-3xl h-[80vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <Braces className="h-4 w-4" />
              AI Context Export
            </DialogTitle>
            <div className="flex items-center gap-2 pr-8">
              <Button size="sm" variant="outline" onClick={fetchContext} disabled={loading}>
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Refresh'}
              </Button>
              <Button size="sm" onClick={handleCopy} disabled={!context}>
                {copied ? (
                  <><Check className="h-3.5 w-3.5 mr-1.5" />Copied</>
                ) : (
                  <><Copy className="h-3.5 w-3.5 mr-1.5" />Copy</>
                )}
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {sources.length} source{sources.length !== 1 ? 's' : ''} · CSV headers + sample rows, API response (arrays truncated to 3), DB schema
          </p>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0">
          <div className="p-6">
            {loading && (
              <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm">Fetching context…</span>
              </div>
            )}
            {error && (
              <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}
            {context !== null && !loading && (
              <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap break-words">
                {context}
              </pre>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
