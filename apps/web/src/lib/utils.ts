import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatNumber(n: number): string {
  if (!isFinite(n)) return String(n)
  if (n === 0) return '0'

  const abs = Math.abs(n)

  // Treat as integer if fractional part is negligible
  const isInt = Number.isInteger(n) || Math.abs(n - Math.round(n)) < abs * 1e-9

  if (isInt) {
    const int = Math.round(n)
    const absInt = Math.abs(int)
    if (absInt >= 1_000_000) return (int / 1_000_000).toPrecision(5).replace(/\.?0+$/, '') + 'M'
    if (absInt >= 10_000)    return (int / 1_000).toPrecision(5).replace(/\.?0+$/, '') + 'K'
    return int.toLocaleString()
  }

  if (abs >= 1_000_000) return (n / 1_000_000).toPrecision(5).replace(/\.?0+$/, '') + 'M'
  if (abs >= 10_000)    return (n / 1_000).toPrecision(5).replace(/\.?0+$/, '') + 'K'

  return parseFloat(n.toPrecision(5)).toString()
}
