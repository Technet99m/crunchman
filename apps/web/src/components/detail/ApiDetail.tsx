import { useState } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Play, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { KeyValueEditor, type KVPair } from './KeyValueEditor'
import { DataPreviewTable } from './DataPreviewTable'
import { useSourceStore } from '@/store/sourceStore'
import type { DataSource, ApiConfig } from '@crunchman/core'

const kvPair = z.object({ key: z.string(), value: z.string() })

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  url: z.string().url('Must be a valid URL'),
  headers: z.array(kvPair),
  queryParams: z.array(kvPair),
})
type FormValues = z.infer<typeof schema>

interface PreviewData {
  columns: string[]
  rows: Record<string, unknown>[]
}

const toKVPairs = (record: Record<string, string> = {}): KVPair[] =>
  Object.entries(record).map(([key, value]) => ({ key, value }))

const fromKVPairs = (pairs: KVPair[]): Record<string, string> =>
  Object.fromEntries(pairs.filter((p) => p.key).map((p) => [p.key, p.value]))

interface ApiDetailProps {
  source: DataSource
}

export function ApiDetail({ source }: ApiDetailProps) {
  const updateSource = useSourceStore((s) => s.updateSource)
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)

  const config = source.config as ApiConfig
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: source.name,
      url: config.url,
      headers: toKVPairs(config.headers),
      queryParams: toKVPairs(config.queryParams ?? {}),
    },
  })

  const { fields: headerFields, replace: replaceHeaders } =
    useFieldArray({ control: form.control, name: 'headers' })
  const { fields: paramFields, replace: replaceParams } =
    useFieldArray({ control: form.control, name: 'queryParams' })

  const onSubmit = async (values: FormValues) => {
    await updateSource(source.id, {
      name: values.name,
      config: {
        url: values.url,
        headers: fromKVPairs(values.headers),
        queryParams: fromKVPairs(values.queryParams),
      },
    })
    form.reset(values)
  }

  const handleLoadPreview = async () => {
    const { url, headers, queryParams } = form.getValues()
    setIsLoadingPreview(true)
    setPreviewError(null)
    setPreview(null)

    try {
      const res = await fetch('/api/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          headers: fromKVPairs(headers),
          queryParams: fromKVPairs(queryParams),
        }),
      })

      const result = await res.json() as { ok: boolean; status: number; data: unknown; error?: string }

      if (!result.ok) {
        setPreviewError(result.error ?? `HTTP ${result.status}`)
        return
      }

      const data = result.data
      if (Array.isArray(data) && data.length > 0 && typeof data[0] === 'object') {
        const columns = Object.keys(data[0] as object)
        setPreview({ columns, rows: (data as Record<string, unknown>[]).slice(0, 50) })
      } else {
        setPreview({
          columns: ['response'],
          rows: [{ response: JSON.stringify(data, null, 2) }],
        })
      }
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : 'Request failed')
    } finally {
      setIsLoadingPreview(false)
    }
  }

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
            <Badge variant="secondary">API GET</Badge>
            <Button type="submit" size="sm" disabled={!form.formState.isDirty}>
              Save
            </Button>
          </div>

          <div className="px-6 py-6 space-y-6">
            {/* URL */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Request
              </h3>
              <Separator />
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>URL</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="https://api.example.com/data" className="font-mono" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </section>

            {/* Headers */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Headers
              </h3>
              <Separator />
              <KeyValueEditor
                pairs={headerFields.map((f) => ({ key: f.key as string, value: f.value as string }))}
                onChange={(pairs) => replaceHeaders(pairs)}
                keyPlaceholder="Header name"
                valuePlaceholder="Value"
                addLabel="Add header"
              />
            </section>

            {/* Query params */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Query Parameters
              </h3>
              <Separator />
              <KeyValueEditor
                pairs={paramFields.map((f) => ({ key: f.key as string, value: f.value as string }))}
                onChange={(pairs) => replaceParams(pairs)}
                keyPlaceholder="Parameter"
                valuePlaceholder="Value"
                addLabel="Add parameter"
              />
            </section>

            {/* Preview */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Preview
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleLoadPreview}
                  disabled={isLoadingPreview}
                >
                  {isLoadingPreview ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="mr-2 h-4 w-4" />
                  )}
                  Load preview
                </Button>
              </div>
              <Separator />

              {previewError && (
                <p className="text-sm text-destructive">{previewError}</p>
              )}

              {!preview && !previewError && (
                <p className="text-sm text-muted-foreground">
                  Click Load preview to fetch and display data.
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
