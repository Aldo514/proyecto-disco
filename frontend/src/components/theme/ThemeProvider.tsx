import { useEffect, useState, type ReactNode } from "react"
import { ThemeContext, type Theme } from "./use-theme"

// Prefijo propio: localStorage es por origen y el dominio puede alojar otras apps.
const STORAGE_KEY = "proyecto-disco.theme"
const OLD_STORAGE_KEY = "proyecto-disco-theme" // clave anterior: se lee como respaldo

function readStoredTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(OLD_STORAGE_KEY)
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system"
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Función inicializadora de useState: se ejecuta una sola vez, al montar.
  const [theme, setThemeState] = useState<Theme>(readStoredTheme)

  // useEffect sincroniza React con algo externo (aquí, la clase `dark` de <html>).
  // Se vuelve a ejecutar cuando cambia `theme`.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const isDark = theme === "dark" || (theme === "system" && media.matches)
      document.documentElement.classList.toggle("dark", isDark)
    }
    apply()
    // En modo "sistema" reaccionamos si el usuario cambia el tema del sistema operativo.
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [theme])

  const setTheme = (next: Theme) => {
    localStorage.setItem(STORAGE_KEY, next)
    setThemeState(next)
  }

  return <ThemeContext value={{ theme, setTheme }}>{children}</ThemeContext>
}
