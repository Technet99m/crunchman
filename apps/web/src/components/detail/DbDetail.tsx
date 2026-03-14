import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Play, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { DataPreviewTable } from './DataPreviewTable'
import { useSourceStore } from '@/store/sourceStore'
import type { DataSource, DbConfig } from '@crunchman/core'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  connectionString: z.string().min(1, 'Connection string is required'),
})
type FormValues = z.infer<typeof schema>

interface PreviewData {
  columns: string[]
  rows: Record<string, unknown>[]
}

interface DbDetailProps {
  source: DataSource
}

export function DbDetail({ source }: DbDetailProps) {
  const updateSource = useSourceStore((s) => s.updateSource)
  const config = source.config as DbConfig

  const [allTables, setAllTables] = useState<string[]>([])
  const [selectedTables, setSelectedTables] = useState<Set<string>>(new Set(config.tables))
  const [isFetchingTables, setIsFetchingTables] = useState(false)
  const [fetchTablesError, setFetchTablesError] = useState<string | null>(null)

  const [selectedTable, setSelectedTable] = useState<string>(config.tables[0] ?? '')
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: source.name,
      connectionString: config.connectionString,
    },
  })

  const onSubmit = async (values: FormValues) => {
    const tables = [...selectedTables]
    await updateSource(source.id, {
      name: values.name,
      config: { connectionString: values.connectionString, tables },
    })
    if (tables.length > 0 && !tables.includes(selectedTable)) {
      setSelectedTable(tables[0])
    }
    form.reset(values)
  }

  const handleFetchTables = async () => {
    const { connectionString } = form.getValues()
    if (!connectionString) return

    setIsFetchingTables(true)
    setFetchTablesError(null)

    try {
      const res = await fetch('/api/db/tables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionString }),
      })
      const result = await res.json() as { ok: boolean; tables: string[]; error?: string }
      if (!result.ok) throw new Error(result.error ?? 'Failed to fetch tables')

      setAllTables(result.tables)
      // Default: select all
      setSelectedTables(new Set(result.tables))
      if (result.tables.length > 0) setSelectedTable(result.tables[0])
      form.trigger()
    } catch (e) {
      setFetchTablesError(e instanceof Error ? e.message : 'Failed to fetch tables')
    } finally {
      setIsFetchingTables(false)
    }
  }

  const toggleTable = (table: string) => {
    setSelectedTables((prev) => {
      const next = new Set(prev)
      if (next.has(table)) next.delete(table)
      else next.add(table)
      return next
    })
    form.trigger()
  }

  const toggleAll = () => {
    if (selectedTables.size === allTables.length) {
      setSelectedTables(new Set())
    } else {
      setSelectedTables(new Set(allTables))
    }
    form.trigger()
  }

  const handleLoadPreview = async () => {
    if (!selectedTable) return
    setIsLoadingPreview(true)
    setPreviewError(null)
    setPreview(null)

    const { connectionString } = form.getValues()

    try {
      const res = await fetch('/api/db/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionString, table: selectedTable }),
      })
      const result = await res.json() as { ok: boolean; columns: string[]; rows: Record<string, unknown>[]; error?: string }
      if (!result.ok) throw new Error(result.error ?? 'Preview failed')
      setPreview({ columns: result.columns, rows: result.rows })
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : 'Preview failed')
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const tableOptions = allTables.length > 0 ? allTables : config.tables
  const allSelected = allTables.length > 0 && selectedTables.size === allTables.length

  return (
    <ScrollArea className="h-full">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col">
          {/* Header */}
          <div className="border-b px-6 py-4 flex items-end gap-3">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="flex-1 space-y-1">
                  <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">
                    Source name
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      className="text-lg font-semibold border-none shadow-none px-1 h-auto focus-visible:ring-0"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Badge variant="secondary">Database</Badge>
            <Button type="submit" size="sm" disabled={!form.formState.isDirty && [...selectedTables].sort().join() === [...config.tables].sort().join()}>
              Save
            </Button>
          </div>

          <div className="px-6 py-6 space-y-6">
            {/* Connection */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Connection
              </h3>
              <Separator />

              <FormField
                control={form.control}
                name="connectionString"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Connection string</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        placeholder="postgresql://user:pass@host:5432/db"
                        className="font-mono"
                      />
                    </FormControl>
                    <FormDescription>Stored locally. Never sent to any server.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </section>

            {/* Tables */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tables
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleFetchTables}
                  disabled={isFetchingTables || !form.watch('connectionString')}
                >
                  {isFetchingTables
                    ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    : <RefreshCw className="mr-2 h-3.5 w-3.5" />}
                  {allTables.length > 0 ? 'Refresh' : 'Fetch tables'}
                </Button>
              </div>
              <Separator />

              {fetchTablesError && (
                <p className="text-sm text-destructive">{fetchTablesError}</p>
              )}

              {allTables.length === 0 && !fetchTablesError && (
                <p className="text-sm text-muted-foreground">
                  {config.tables.length > 0
                    ? `${config.tables.length} table${config.tables.length !== 1 ? 's' : ''} saved. Click Fetch tables to reload from the database.`
                    : 'Click Fetch tables to discover tables from the database.'}
                </p>
              )}

              {allTables.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-xs text-muted-foreground">
                      {selectedTables.size} of {allTables.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={toggleAll}
                      className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                    >
                      {allSelected ? 'Deselect all' : 'Select all'}
                    </button>
                  </div>
                  <div className="rounded-md border divide-y max-h-56 overflow-y-auto">
                    {allTables.map((table) => (
                      <label
                        key={table}
                        className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-accent text-sm font-mono"
                      >
                        <input
                          type="checkbox"
                          checked={selectedTables.has(table)}
                          onChange={() => toggleTable(table)}
                          className="accent-primary"
                        />
                        {table}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Preview */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Preview
                </h3>
                <div className="flex items-center gap-2">
                  <Select
                    value={selectedTable}
                    onValueChange={setSelectedTable}
                    disabled={tableOptions.length === 0}
                  >
                    <SelectTrigger className="w-44 h-8 text-sm">
                      <SelectValue placeholder="Select table" />
                    </SelectTrigger>
                    <SelectContent>
                      {tableOptions.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleLoadPreview}
                    disabled={!selectedTable || isLoadingPreview}
                  >
                    {isLoadingPreview ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="mr-2 h-4 w-4" />
                    )}
                    Load preview
                  </Button>
                </div>
              </div>
              <Separator />

              {previewError && (
                <p className="text-sm text-destructive">{previewError}</p>
              )}

              {!preview && !previewError && (
                <p className="text-sm text-muted-foreground">
                  {tableOptions.length === 0
                    ? 'Fetch tables above, then load a preview.'
                    : 'Select a table and click Load preview.'}
                </p>
              )}

              {preview && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">
                    {preview.rows.length} rows · {preview.columns.length} columns
                  </p>
                  <DataPreviewTable columns={preview.columns} rows={preview.rows} />
                </div>
              )}
            </section>
          </div>
        </form>
      </Form>
    </ScrollArea>
  )
}
