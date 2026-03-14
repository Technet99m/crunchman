import { z } from 'zod'

export const ResultRowSchema = z.record(z.unknown())
export type ResultRow = z.infer<typeof ResultRowSchema>

export const ResultSetSchema = z.object({
  rows: z.array(ResultRowSchema),
  columns: z.array(z.string()),
})
export type ResultSet = z.infer<typeof ResultSetSchema>

export const ColumnSummarySchema = z.object({
  name: z.string(),
  type: z.string(),
  nullCount: z.number(),
  nullPct: z.number(),
  distinctCount: z.number(),
  min: z.number().optional(),
  max: z.number().optional(),
  mean: z.number().optional(),
  std: z.number().optional(),
})
export type ColumnSummary = z.infer<typeof ColumnSummarySchema>

export const ResultSummarySchema = z.object({
  rowCount: z.number(),
  columns: z.array(ColumnSummarySchema),
})
export type ResultSummary = z.infer<typeof ResultSummarySchema>
