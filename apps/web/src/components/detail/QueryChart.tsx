import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'

export type ChartType = 'bar' | 'line' | 'pie'

interface QueryChartProps {
  type: ChartType
  rows: Record<string, unknown>[]
}

const COLORS = ['#6366f1', '#22d3ee', '#f59e0b', '#10b981', '#f43f5e', '#8b5cf6', '#14b8a6', '#fb923c']

function detectColumns(rows: Record<string, unknown>[]) {
  if (rows.length === 0) return { labelKey: '', numericKeys: [] as string[] }
  const keys = Object.keys(rows[0])
  const numericKeys = keys.filter((k) => rows.every((r) => r[k] == null || typeof r[k] === 'number' || !isNaN(Number(r[k]))))
  const labelKey = keys.find((k) => !numericKeys.includes(k)) ?? keys[0]
  return { labelKey, numericKeys: numericKeys.filter((k) => k !== labelKey) }
}

function normalize(rows: Record<string, unknown>[], numericKeys: string[]) {
  return rows.map((r) => {
    const out: Record<string, unknown> = { ...r }
    for (const k of numericKeys) out[k] = r[k] == null ? null : Number(r[k])
    return out
  })
}

export function QueryChart({ type, rows }: QueryChartProps) {
  const { labelKey, numericKeys } = detectColumns(rows)
  if (!labelKey || numericKeys.length === 0) {
    return <p className="text-sm text-muted-foreground py-8 text-center">No numeric columns to chart.</p>
  }

  const data = normalize(rows, numericKeys)

  if (type === 'pie') {
    const key = numericKeys[0]
    return (
      <ResponsiveContainer width="100%" height={400}>
        <PieChart>
          <Pie data={data} dataKey={key} nameKey={labelKey} cx="50%" cy="50%" outerRadius={150} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    )
  }

  const ChartComp = type === 'line' ? LineChart : BarChart

  return (
    <ResponsiveContainer width="100%" height={400}>
      <ChartComp data={data} margin={{ top: 8, right: 24, bottom: 24, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
        <XAxis dataKey={labelKey} tick={{ fontSize: 11 }} tickLine={false} angle={-35} textAnchor="end" height={60} interval="preserveStartEnd" />
        <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ fontSize: 12 }} />
        {numericKeys.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {numericKeys.map((k, i) =>
          type === 'line'
            ? <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i % COLORS.length]} dot={false} strokeWidth={2} />
            : <Bar key={k} dataKey={k} fill={COLORS[i % COLORS.length]} radius={[3, 3, 0, 0]} />
        )}
      </ChartComp>
    </ResponsiveContainer>
  )
}
