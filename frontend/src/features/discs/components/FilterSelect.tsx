import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"

interface Option {
  value: string
  label: string
}

interface FilterSelectProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly Option[]
  className?: string
  labelClassName?: string
}

// Select de base-ui con etiqueta. `items` permite que <SelectValue/> muestre la etiqueta
// (y no el valor interno) del elemento elegido.
export function FilterSelect({ id, label, value, onChange, options, className, labelClassName }: FilterSelectProps) {
  return (
    <div className={className}>
      <Label htmlFor={id} className={cn("mb-1.5 block text-xs text-muted-foreground", labelClassName)}>
        {label}
      </Label>
      <Select items={options} value={value} onValueChange={(v) => onChange(v ?? "")}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
