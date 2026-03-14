import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatNumber } from '@/lib/utils'

interface DataPreviewTableProps {
  columns: string[]
  rows: Record<string, unknown>[]
}

export function DataPreviewTable({ columns, rows }: DataPreviewTableProps) {
  if (columns.length === 0) return null

  return (
    <div className="rounded-md border max-h-80 overflow-auto w-full">
      <Table className="min-w-full">
        <TableHeader className="sticky top-0 bg-muted">
          <TableRow>
            {columns.map((col) => (
              <TableHead key={col} className="whitespace-nowrap font-mono text-xs">
                {col}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={i}>
              {columns.map((col) => (
                <TableCell key={col} className="font-mono text-xs whitespace-nowrap max-w-48 truncate">
                  {row[col] == null ? (
                    <span className="text-muted-foreground italic">null</span>
                  ) : (() => {
                    const v = row[col]
                    const n = typeof v === 'number' ? v : Number(v)
                    return !isNaN(n) && String(v).trim() !== ''
                      ? formatNumber(n)
                      : String(v)
                  })()}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
