import { useEffect, useState, type ReactNode } from "react"
import { ThemeContext, type Theme } from "./use-theme"

// Prefijo propio: localStorage es por origen y el dominio puede alojar otras apps.
const STORAGE_KEY = "proyecto-disco.theme"
const OLD_STORAGE_KEY = "proyecto-disco-theme" // clave anterior: se lee como respaldo

function readStoredTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(OLD_STORAGE_KEY)
  return stored === "light" || stored === "dark" || stored === "winamp" || stored === "system" ? stored : "system"
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Función inicializadora de useState: se ejecuta una sola vez, al montar.
  const [theme, setThemeState] = useState<Theme>(readStoredTheme)

  // useEffect sincroniza React con algo externo (aquí, la clase `dark` de <html>).
  // Se vuelve a ejecutar cuando cambia `theme`.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const isWinamp = theme === "winamp"
      // winamp es un tema oscuro: lleva `dark` (para las variantes dark:) y además `theme-winamp`.
      const isDark = isWinamp || theme === "dark" || (theme === "system" && media.matches)
      document.documentElement.classList.toggle("dark", isDark)
      document.documentElement.classList.toggle("theme-winamp", isWinamp)
      // <meta name="theme-color"> tiñe la barra del navegador/PWA. En index.html hay dos (con
      // `media`, según el tema del sistema); aquí se fijan ambas al fondo activo para que
      // también valga cuando el usuario elige un tema distinto al del sistema.
      const color = isWinamp ? "#3a3a48" : isDark ? "#0b0b0a" : "#f4f1ea"
      document
        .querySelectorAll('meta[name="theme-color"]')
        .forEach((meta) => meta.setAttribute("content", color))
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
