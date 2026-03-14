import { X, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface KVPair {
  key: string
  value: string
}

interface KeyValueEditorProps {
  pairs: KVPair[]
  onChange: (pairs: KVPair[]) => void
  keyPlaceholder?: string
  valuePlaceholder?: string
  addLabel?: string
  disabled?: boolean
}

export function KeyValueEditor({
  pairs,
  onChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  addLabel = 'Add',
  disabled = false,
}: KeyValueEditorProps) {
  const update = (index: number, field: keyof KVPair, value: string) => {
    onChange(pairs.map((p, i) => (i === index ? { ...p, [field]: value } : p)))
  }

  return (
    <div className="space-y-2">
      {pairs.map((pair, i) => (
        <div key={i} className="flex gap-2">
          <Input
            placeholder={keyPlaceholder}
            value={pair.key}
            onChange={(e) => update(i, 'key', e.target.value)}
            disabled={disabled}
            className="font-mono text-sm"
          />
          <Input
            placeholder={valuePlaceholder}
            value={pair.value}
            onChange={(e) => update(i, 'value', e.target.value)}
            disabled={disabled}
            className="font-mono text-sm"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onChange(pairs.filter((_, idx) => idx !== i))}
            disabled={disabled}
            className="shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange([...pairs, { key: '', value: '' }])}
        disabled={disabled}
        className="w-full"
      >
        <Plus className="mr-2 h-4 w-4" />
        {addLabel}
      </Button>
    </div>
  )
}
