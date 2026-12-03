import { useEffect, useState } from "react"

// Devuelve `value` con retraso: solo cambia cuando deja de cambiar durante `delay` ms.
// Útil para no lanzar una petición por cada tecla pulsada.
export function useDebouncedValue<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return debounced
}
