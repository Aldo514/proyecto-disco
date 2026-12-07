import { createContext, useContext } from "react"

export type Theme = "light" | "dark" | "winamp" | "system"

export interface ThemeContextValue {
  theme: Theme
  setTheme: (theme: Theme) => void
}

// Un Context de React permite compartir un valor con todo el árbol de componentes
// sin pasarlo por props. Aquí compartimos el tema actual y cómo cambiarlo.
export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme debe usarse dentro de <ThemeProvider>")
  return ctx
}
