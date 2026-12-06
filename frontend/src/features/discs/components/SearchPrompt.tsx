import type { CSSProperties, Ref } from "react"
import { cn } from "@/lib/utils"

interface SearchPromptProps {
  value: string
  onChange: (value: string) => void
  label: string
  /** Ref al <input> (en React 19 `ref` es una prop normal; la usa el atajo "/"). */
  inputRef?: Ref<HTMLInputElement>
  className?: string
}

// Buscador con aspecto de prompt de terminal: `> buscar…   [ / ]`.
// La caja dibuja el borde; el input va sin borde ni fondo y la caja se "enciende" con focus-within.
export function SearchPrompt({ value, onChange, label, inputRef, className }: SearchPromptProps) {
  return (
    <label
      className={cn(
        "flex h-9 items-center gap-2 border border-input bg-transparent px-3 transition-colors",
        "focus-within:border-ring",
        className,
      )}
    >
      <span aria-hidden className="text-primary">
        &gt;
      </span>
      <input
        ref={inputRef}
        type="search"
        aria-label={label}
        placeholder="buscar artista, título, año…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // caret-primary: cursor del color de acento. `caret-shape: block` (cursor de bloque, como
        // en una terminal) es mejora progresiva: los navegadores que no lo soportan lo ignoran y
        // usan el cursor de línea normal.
        style={{ caretShape: "block" } as CSSProperties}
        className="min-w-0 flex-1 bg-transparent font-mono text-sm caret-primary outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd aria-hidden className="hidden font-mono text-xs text-muted-foreground md:inline">
        [ / ]
      </kbd>
    </label>
  )
}
