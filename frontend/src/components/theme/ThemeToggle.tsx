import { Disc3, Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTheme, type Theme } from "./use-theme"

type CyclingTheme = Exclude<Theme, "system">

// Orden del ciclo y datos de cada tema (etiqueta para el aria-label e icono).
const CYCLE: CyclingTheme[] = ["light", "dark", "winamp"]
const INFO: Record<CyclingTheme, { label: string; icon: typeof Sun }> = {
  light: { label: "claro", icon: Sun },
  dark: { label: "oscuro", icon: Moon },
  winamp: { label: "retro", icon: Disc3 },
}

// Un solo botón que cicla claro -> oscuro -> retro -> claro. Internamente el tema se llama
// "winamp" (clase theme-winamp); al usuario se le muestra "retro" para no usar una marca ajena.
// "system" sigue existiendo como valor por defecto (sin elección guardada): se resuelve al tema
// claro/oscuro del sistema operativo y el ciclo continúa desde ahí. Al pulsar, se guarda una
// elección explícita; ya no se vuelve a "system" desde la interfaz.
export function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  const current: CyclingTheme =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme
  const next = CYCLE[(CYCLE.indexOf(current) + 1) % CYCLE.length]
  const { icon: Icon } = INFO[current]
  const text = `Tema: ${INFO[next].label}`

  return (
    // El icono muestra el tema actual; aria-label/title anuncian el que se activará al pulsar.
    <Button variant="ghost" size="icon" aria-label={text} title={text} onClick={() => setTheme(next)}>
      <Icon />
    </Button>
  )
}
