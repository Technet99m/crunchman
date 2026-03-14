import { z } from 'zod'

export const SourceTypeSchema = z.enum(['csv', 'api_get', 'db'])
export type SourceType = z.infer<typeof SourceTypeSchema>

export const ColumnTypeSchema = z.enum(['string', 'number', 'boolean', 'date', 'unknown'])
export type ColumnType = z.infer<typeof ColumnTypeSchema>

export const ColumnSchemaSchema = z.object({
  name: z.string(),
  type: ColumnTypeSchema,
  nullable: z.boolean(),
  sampleValues: z.array(z.unknown()),
  overrideName: z.string().optional(),
  overrideType: ColumnTypeSchema.optional(),
})
export type ColumnSchema = z.infer<typeof ColumnSchemaSchema>

export const CsvConfigSchema = z.object({
  path: z.string(),
})
export type CsvConfig = z.infer<typeof CsvConfigSchema>

export const ApiConfigSchema = z.object({
  url: z.string().url(),
  headers: z.record(z.string()),
  queryParams: z.record(z.string()).optional().default({}),
})
export type ApiConfig = z.infer<typeof ApiConfigSchema>

export const DbConfigSchema = z.object({
  connectionString: z.string(),
  tables: z.array(z.string()),
})
export type DbConfig = z.infer<typeof DbConfigSchema>

export const DataSourceSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  name: z.string().min(1),
  type: SourceTypeSchema,
  config: z.union([CsvConfigSchema, ApiConfigSchema, DbConfigSchema]),
  schema: z.array(ColumnSchemaSchema).nullable(),
  sampledAt: z.string().datetime().nullable(),
})
export type DataSource = z.infer<typeof DataSourceSchema>
