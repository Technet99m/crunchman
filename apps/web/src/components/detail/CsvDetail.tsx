import { useState } from 'react'
import { useForm } from 'react-hook-form'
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { DataPreviewTable } from './DataPreviewTable'
import { useSourceStore } from '@/store/sourceStore'
import type { DataSource } from '@crunchman/core'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  path: z.string().min(1, 'File path is required'),
})
type FormValues = z.infer<typeof schema>

interface PreviewData {
  columns: string[]
  rows: Record<string, unknown>[]
}

interface CsvDetailProps {
  source: DataSource
}

export function CsvDetail({ source }: CsvDetailProps) {
  const updateSource = useSourceStore((s) => s.updateSource)
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)

  const config = source.config as { path: string }
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: source.name, path: config.path },
  })

  const onSubmit = async (values: FormValues) => {
    await updateSource(source.id, { name: values.name, config: { path: values.path } })
    form.reset(values)
  }

  const handleLoadPreview = async () => {
    const { path } = form.getValues()
    if (!path) return
    setIsLoadingPreview(true)
    setPreviewError(null)
    setPreview(null)

    try {
      const res = await fetch('/api/csv/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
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
            <Badge variant="secondary">CSV</Badge>
            <Button type="submit" size="sm" disabled={!form.formState.isDirty}>
              Save
            </Button>
          </div>

          <div className="px-6 py-6 space-y-6">
            {/* File configuration */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                File Configuration
              </h3>
              <Separator />
              <FormField
                control={form.control}
                name="path"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>File path</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="/data/orders.csv" className="font-mono" />
                    </FormControl>
                    <FormDescription>
                      Absolute path on the machine running the Crunchman CLI.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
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
                  Enter a file path and click Load preview.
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
