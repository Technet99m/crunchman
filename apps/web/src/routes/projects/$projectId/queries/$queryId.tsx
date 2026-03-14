import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState, useEffect, useRef } from 'react'
import { Loader2, Play, Code, Table2, BarChart2, TrendingUp, PieChart, Trash2, Send, Sparkles, Pencil, Check, X, RotateCcw } from 'lucide-react'
import { formatNumber, cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { DataPreviewTable } from '@/components/detail/DataPreviewTable'
import { QueryChart, type ChartType } from '@/components/detail/QueryChart'
import { useQueryStore } from '@/store/queryStore'
import { DeleteDialog } from '@/components/tree/DeleteDialog'
import type { ChatMessage } from '@crunchman/core'

export const Route = createFileRoute('/projects/$projectId/queries/$queryId')({
  component: () => {
    const { queryId } = Route.useParams()
    return <QueryPage key={queryId} />
  },
})

type ViewMode = 'table' | ChartType

const VIEW_MODES: { id: ViewMode; icon: typeof Table2; label: string }[] = [
  { id: 'table', icon: Table2, label: 'Table' },
  { id: 'bar', icon: BarChart2, label: 'Bar' },
  { id: 'line', icon: TrendingUp, label: 'Line' },
  { id: 'pie', icon: PieChart, label: 'Pie' },
]

type DatasetMap = Record<string, Record<string, unknown>[]>

function isScalar(rows: Record<string, unknown>[]): boolean {
  return rows.length === 1
}

function formatStatValue(v: unknown): string {
  if (v == null) return '—'
  const n = typeof v === 'number' ? v : Number(v)
  if (!isNaN(n) && String(v).trim() !== '') return formatNumber(n)
  return String(v)
}

function extractName(code: string): string {
  const match = code.match(/export\s+const\s+name\s*=\s*["'`]([^"'`]+)["'`]/)
  return match ? match[1] : 'Untitled query'
}

function KpiCards({ rows }: { rows: Record<string, unknown>[] }) {
  const row = rows[0]
  return (
    <div className="flex flex-wrap gap-4">
      {Object.entries(row).map(([key, value]) => (
        <div key={key} className="rounded-lg border bg-card px-6 py-4 min-w-36">
          <p className="text-xs text-muted-foreground uppercase tracking-wider truncate">{key.replace(/_/g, ' ')}</p>
          <p className="text-2xl font-semibold mt-1 tabular-nums">{formatStatValue(value)}</p>
        </div>
      ))}
    </div>
  )
}

function DatasetSection({ name, rows, view, onViewChange }: {
  name: string
  rows: Record<string, unknown>[]
  view: ViewMode
  onViewChange: (v: ViewMode) => void
}) {
  const scalar = isScalar(rows)
  const columns = rows.length > 0 ? Object.keys(rows[0]) : []

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          {name.replace(/_/g, ' ')}
        </h2>
        {!scalar && (
          <div className="flex items-center rounded-md border divide-x overflow-hidden">
            {VIEW_MODES.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                onClick={() => onViewChange(id)}
                className={`px-3 py-1.5 text-xs flex items-center gap-1.5 transition-colors ${view === id ? 'bg-muted font-medium' : 'hover:bg-muted/50'}`}
                title={label}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {scalar
        ? <KpiCards rows={rows} />
        : view === 'table'
          ? (
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{rows.length} row{rows.length !== 1 ? 's' : ''}</p>
              <DataPreviewTable columns={columns} rows={rows} />
            </div>
          )
          : <QueryChart type={view} rows={rows} />
      }
    </div>
  )
}

function QueryPage() {
  const { projectId, queryId } = Route.useParams()
  const navigate = useNavigate()
  const query = useQueryStore((s) => s.queries.find((q) => q.id === queryId))
  const updateQuery = useQueryStore((s) => s.updateQuery)
  const deleteQuery = useQueryStore((s) => s.deleteQuery)

  const [datasets, setDatasets] = useState<DatasetMap>(query?.lastResult ?? {})
  const [viewModes, setViewModes] = useState<Record<string, ViewMode>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [codeOpen, setCodeOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewCode, setPreviewCode] = useState('')
  const [code, setCode] = useState(query?.code ?? '')
  const [deleteOpen, setDeleteOpen] = useState(false)

  const [conversation, setConversation] = useState<ChatMessage[]>(query?.conversation ?? [])
  const [chatInput, setChatInput] = useState('')
  const [generating, setGenerating] = useState(false)
  const [model, setModel] = useState('google/gemini-2.5-flash')
  const [redoModel, setRedoModel] = useState('google/gemini-3-flash')
  const [thinking, setThinking] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingContent, setEditingContent] = useState('')
  const chatBottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!query) navigate({ to: '/projects/$projectId', params: { projectId } })
  }, [query, navigate, projectId])

  // Auto-generate on mount if code is empty and there's a pending user message
  useEffect(() => {
    if (!query) return
    const conv = query.conversation ?? []
    if (!query.code && conv.length > 0 && conv[conv.length - 1].role === 'user') {
      void triggerGenerate(conv)
    } else if (query.code && !query.lastResult) {
      void handleRun(query.code)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [conversation, generating])

  if (!query) return null

  const datasetEntries = Object.entries(datasets)
  const hasData = datasetEntries.length > 0

  const handleRun = async (codeToRun = code) => {
    if (!codeToRun.trim()) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeToRun, projectId, queryId }),
      })
      const json = await res.json() as { ok: boolean; datasets?: DatasetMap; error?: string }
      if (!json.ok) throw new Error(json.error ?? 'Execution failed')
      const result = json.datasets ?? {}
      setDatasets(result)
      await updateQuery(queryId, { lastResult: result })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  const triggerGenerate = async (messages: ChatMessage[], modelOverride?: string) => {
    setGenerating(true)
    setError(null)
    try {
      const selectedModel = modelOverride ?? model
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          model: selectedModel,
          thinking,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      })
      const json = await res.json() as { ok: boolean; code?: string; error?: string }
      if (!json.ok) throw new Error(json.error ?? 'Failed to generate query')

      const generatedCode = json.code!
      const aiMessage: ChatMessage = {
        role: 'assistant',
        content: generatedCode,
        timestamp: new Date().toISOString(),
      }
      const newConversation = [...messages, aiMessage]
      setConversation(newConversation)

      const newName = extractName(generatedCode)
      setCode(generatedCode)
      await updateQuery(queryId, { code: generatedCode, name: newName, conversation: newConversation })
      await handleRun(generatedCode)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setGenerating(false)
    }
  }

  const handleSendChat = async () => {
    if (!chatInput.trim() || generating) return
    const userMessage: ChatMessage = {
      role: 'user',
      content: chatInput.trim(),
      timestamp: new Date().toISOString(),
    }
    const newConversation = [...conversation, userMessage]
    setConversation(newConversation)
    setChatInput('')
    await updateQuery(queryId, { conversation: newConversation })
    await triggerGenerate(newConversation)
  }

  const handleApply = async (messageContent: string) => {
    const newName = extractName(messageContent)
    setCode(messageContent)
    await updateQuery(queryId, { code: messageContent, name: newName })
    await handleRun(messageContent)
  }

  const handlePreview = (messageContent: string) => {
    setPreviewCode(messageContent)
    setPreviewOpen(true)
  }

  const rollbackConversationTo = async (nextConversation: ChatMessage[]) => {
    setConversation(nextConversation)
    setEditingIndex(null)
    setEditingContent('')

    if (nextConversation.length === 0) {
      setCode('')
      setDatasets({})
      await updateQuery(queryId, { conversation: [], code: '', lastResult: null })
      return
    }

    const lastMessage = nextConversation[nextConversation.length - 1]
    if (lastMessage.role === 'assistant') {
      const newName = extractName(lastMessage.content)
      setCode(lastMessage.content)
      setDatasets({})
      await updateQuery(queryId, {
        conversation: nextConversation,
        code: lastMessage.content,
        name: newName,
        lastResult: null,
      })
      await handleRun(lastMessage.content)
      return
    }

    setCode('')
    setDatasets({})
    await updateQuery(queryId, { conversation: nextConversation, code: '', lastResult: null })
  }

  const handleDeleteMessage = async (index: number) => {
    if (generating || loading) return
    const nextConversation = conversation.slice(0, index)
    await rollbackConversationTo(nextConversation)
  }

  const handleStartEdit = (index: number) => {
    setEditingIndex(index)
    setEditingContent(conversation[index]?.content ?? '')
  }

  const handleCancelEdit = () => {
    setEditingIndex(null)
    setEditingContent('')
  }

  const handleSaveEdit = async () => {
    if (editingIndex == null || generating || loading) return
    const content = editingContent.trim()
    if (!content) return

    const baseConversation = conversation.slice(0, editingIndex + 1)
    const original = baseConversation[editingIndex]
    if (!original || original.role !== 'user') return

    const editedMessage: ChatMessage = {
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    }
    const nextConversation = [...baseConversation]
    nextConversation[editingIndex] = editedMessage

    await rollbackConversationTo(nextConversation)
    await triggerGenerate(nextConversation)
  }

  const handleRedoLastWithModel = async () => {
    if (generating || loading || conversation.length === 0) return
    const lastIndex = conversation.length - 1
    const lastMessage = conversation[lastIndex]
    if (lastMessage.role !== 'assistant') return
    const nextConversation = conversation.slice(0, lastIndex)
    if (nextConversation.length === 0) return
    await rollbackConversationTo(nextConversation)
    await triggerGenerate(nextConversation, redoModel)
  }

  const handleSaveCode = async () => {
    await updateQuery(queryId, { code })
    setCodeOpen(false)
    void handleRun(code)
  }

  const handleDelete = async () => {
    await deleteQuery(queryId)
    navigate({ to: '/projects/$projectId', params: { projectId } })
  }

  const setViewForDataset = (name: string, view: ViewMode) =>
    setViewModes((prev) => ({ ...prev, [name]: view }))

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b px-6 py-3 flex items-center justify-between shrink-0">
        <h1 className="font-semibold truncate">{query.name}</h1>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setCodeOpen(true)} disabled={!code}>
            <Code className="mr-2 h-4 w-4" />
            Edit code
          </Button>
          <Button size="sm" onClick={() => void handleRun()} disabled={loading || !code}>
            {loading
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Running</>
              : <><Play className="mr-2 h-4 w-4" />Run</>}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleteOpen(true)} className="text-muted-foreground hover:text-destructive">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Main content: results + chat panel */}
      <div className="flex flex-1 min-h-0">
        {/* Left: results */}
        <ScrollArea className="flex-1">
          <div className="p-6 space-y-8">
            {error && (
              <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 font-mono text-xs text-destructive whitespace-pre-wrap">
                {error}
              </div>
            )}

            {!hasData && !error && (
              <div className="flex items-center justify-center py-24 text-sm text-muted-foreground">
                {loading ? 'Running…' : generating ? 'Generating query…' : !code ? 'Waiting for AI…' : 'Click Run to execute the query.'}
              </div>
            )}

            {datasetEntries.map(([dsName, rows], i) => (
              <div key={dsName}>
                {i > 0 && <Separator className="mb-8" />}
                <DatasetSection
                  name={dsName}
                  rows={rows}
                  view={viewModes[dsName] ?? 'table'}
                  onViewChange={(v) => setViewForDataset(dsName, v)}
                />
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Right: chat panel */}
        <div className="w-80 border-l flex flex-col shrink-0 bg-background">
          <div className="px-3 py-2 border-b shrink-0 space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm font-medium">AI Chat</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="flex-1 rounded-md border bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="google/gemini-2.5-flash">Gemini 2.5 Flash</option>
                <option value="google/gemini-3-flash">Gemini 3 Flash</option>
                <option value="google/gemini-3.1-pro-preview">Gemini 3.1 Pro Preview</option>
              </select>
              <button
                onClick={() => setThinking((t) => !t)}
                className={cn(
                  'flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors shrink-0',
                  thinking ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted'
                )}
                title="Enable extended thinking"
              >
                <Sparkles className="h-3 w-3" />
                Think
              </button>
            </div>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-3 space-y-3">
              {conversation.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-8">
                  No messages yet.
                </p>
              )}
              {conversation.map((msg, i) => (
                <div key={i} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] space-y-1">
                      {editingIndex === i ? (
                        <div className="space-y-2">
                          <textarea
                            className="w-full text-sm resize-none rounded-md border bg-background px-3 py-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            rows={3}
                            disabled={generating || loading}
                          />
                          <div className="flex justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={handleCancelEdit}
                              disabled={generating || loading}
                              title="Cancel edit"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => void handleSaveEdit()}
                              disabled={!editingContent.trim() || generating || loading}
                              title="Save and regenerate"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-3 py-2 text-sm">
                            {msg.content}
                          </div>
                          <div className="flex justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground"
                              onClick={() => handleStartEdit(i)}
                              disabled={generating || loading}
                              title="Edit message and regenerate"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground"
                              onClick={() => void handleDeleteMessage(i)}
                              disabled={generating || loading}
                              title="Delete message and rollback"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="bg-muted rounded-2xl rounded-tl-sm px-3 py-2 text-sm max-w-[85%] space-y-2">
                      <p className="text-xs text-muted-foreground font-medium">Query generated</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full text-xs h-7"
                        onClick={() => void handleApply(msg.content)}
                        disabled={loading}
                      >
                        Apply this query
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="w-full text-xs h-7"
                        onClick={() => handlePreview(msg.content)}
                      >
                        Preview query (debug)
                      </Button>
                      {i !== conversation.length - 1 && (
                        <div className="flex justify-end">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground"
                            onClick={() => void handleDeleteMessage(i)}
                            disabled={generating || loading}
                            title="Delete message and rollback"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                      {i === conversation.length - 1 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] text-muted-foreground">Redo this answer with another model</p>
                          <div className="flex gap-1.5">
                            <select
                              value={redoModel}
                              onChange={(e) => setRedoModel(e.target.value)}
                              className="flex-1 rounded-md border bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                              disabled={generating || loading}
                            >
                              <option value="google/gemini-2.5-flash">Gemini 2.5 Flash</option>
                              <option value="google/gemini-3-flash">Gemini 3 Flash</option>
                              <option value="google/gemini-3.1-pro-preview">Gemini 3.1 Pro Preview</option>
                            </select>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs"
                              onClick={() => void handleRedoLastWithModel()}
                              disabled={generating || loading}
                              title="Regenerate last response with selected model"
                            >
                              <RotateCcw className="mr-1 h-3.5 w-3.5" />
                              Redo
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground"
                              onClick={() => void handleDeleteMessage(i)}
                              disabled={generating || loading}
                              title="Delete message and rollback"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {generating && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-2xl rounded-tl-sm px-3 py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>
          </ScrollArea>

          {/* Chat input */}
          <div className="border-t p-3 space-y-2 shrink-0">
            <textarea
              className="w-full text-sm resize-none rounded-md border bg-muted/40 px-3 py-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              placeholder="Ask AI to modify the query…"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void handleSendChat()
                }
              }}
              rows={3}
              disabled={generating}
            />
            <Button
              size="sm"
              className="w-full"
              onClick={() => void handleSendChat()}
              disabled={!chatInput.trim() || generating}
            >
              <Send className="mr-2 h-3.5 w-3.5" />
              Send
            </Button>
          </div>
        </div>
      </div>

      {/* Edit code dialog */}
      <Dialog open={codeOpen} onOpenChange={setCodeOpen}>
        <DialogContent className="max-w-3xl h-[80vh] flex flex-col gap-0 p-0">
          <DialogHeader className="px-6 py-4 border-b shrink-0">
            <DialogTitle>Edit code</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 min-h-0 p-6">
            <textarea
              className="w-full min-h-[500px] rounded-md border bg-muted/40 p-4 font-mono text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
            />
          </ScrollArea>
          <div className="px-6 py-4 border-t flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => { setCode(query.code); setCodeOpen(false) }}>Cancel</Button>
            <Button onClick={handleSaveCode}>Save & run</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-3xl h-[80vh] flex flex-col gap-0 p-0">
          <DialogHeader className="px-6 py-4 border-b shrink-0">
            <DialogTitle>Generated query preview (debug)</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 min-h-0 p-6">
            <textarea
              className="w-full min-h-[500px] rounded-md border bg-muted/40 p-4 font-mono text-sm resize-none focus-visible:outline-none"
              value={previewCode}
              readOnly
              spellCheck={false}
            />
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <DeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        name={query.name}
        description="This will permanently delete this query and its results."
        onDelete={handleDelete}
      />
    </div>
  )
}
