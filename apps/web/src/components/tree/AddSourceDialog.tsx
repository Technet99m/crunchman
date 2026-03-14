import { useState, type FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSourceStore } from '@/store/sourceStore'
import type { SourceType } from '@crunchman/core'

interface AddSourceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
}

export function AddSourceDialog({ open, onOpenChange, projectId }: AddSourceDialogProps) {
  const [type, setType] = useState<SourceType>('csv')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Data Source</DialogTitle>
        </DialogHeader>
        <Tabs value={type} onValueChange={(v) => setType(v as SourceType)}>
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="csv">CSV File</TabsTrigger>
            <TabsTrigger value="api_get">API GET</TabsTrigger>
            <TabsTrigger value="db">Database</TabsTrigger>
          </TabsList>
          <TabsContent value="csv" key="csv">
            <CsvForm projectId={projectId} onDone={() => onOpenChange(false)} />
          </TabsContent>
          <TabsContent value="api_get" key="api_get">
            <ApiForm projectId={projectId} onDone={() => onOpenChange(false)} />
          </TabsContent>
          <TabsContent value="db" key="db">
            <DbForm projectId={projectId} onDone={() => onOpenChange(false)} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

function CsvForm({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const [name, setName] = useState('')
  const [path, setPath] = useState('')
  const createSource = useSourceStore((s) => s.createSource)
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !path.trim()) return
    const source = await createSource({ projectId, name: name.trim(), type: 'csv', config: { path: path.trim() } })
    onDone()
    navigate({ to: '/projects/$projectId/sources/$sourceId', params: { projectId, sourceId: source.id } })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label>Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="orders" autoFocus />
      </div>
      <div className="space-y-2">
        <Label>File path</Label>
        <Input value={path} onChange={(e) => setPath(e.target.value)} placeholder="/data/orders.csv" className="font-mono" />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={!name.trim() || !path.trim()}>Add Source</Button>
      </DialogFooter>
    </form>
  )
}

function ApiForm({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const createSource = useSourceStore((s) => s.createSource)
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !url.trim()) return
    const source = await createSource({
      projectId,
      name: name.trim(),
      type: 'api_get',
      config: { url: url.trim(), headers: {}, queryParams: {} },
    })
    onDone()
    navigate({ to: '/projects/$projectId/sources/$sourceId', params: { projectId, sourceId: source.id } })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label>Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="payments-api" autoFocus />
      </div>
      <div className="space-y-2">
        <Label>URL</Label>
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://api.example.com/data" className="font-mono" />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={!name.trim() || !url.trim()}>Add Source</Button>
      </DialogFooter>
    </form>
  )
}

function DbForm({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const [name, setName] = useState('')
  const [connectionString, setConnectionString] = useState('')
  const createSource = useSourceStore((s) => s.createSource)
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !connectionString.trim()) return
    const source = await createSource({
      projectId,
      name: name.trim(),
      type: 'db',
      config: { connectionString: connectionString.trim(), tables: [] },
    })
    onDone()
    navigate({ to: '/projects/$projectId/sources/$sourceId', params: { projectId, sourceId: source.id } })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label>Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="customers-db" autoFocus />
      </div>
      <div className="space-y-2">
        <Label>Connection string</Label>
        <Input
          type="password"
          value={connectionString}
          onChange={(e) => setConnectionString(e.target.value)}
          placeholder="postgresql://user:pass@host/db"
          className="font-mono"
        />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={!name.trim() || !connectionString.trim()}>Add Source</Button>
      </DialogFooter>
    </form>
  )
}
