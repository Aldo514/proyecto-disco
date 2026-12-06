import { useEffect, useRef } from "react"

interface UseHotkeyOptions {
  /** Si es false el atajo no escucha (por defecto true). */
  enabled?: boolean
}

// Un diálogo abierto de base-ui lleva role="dialog"/"alertdialog" y el atributo data-open.
const OPEN_DIALOG = '[role="dialog"][data-open], [role="alertdialog"][data-open]'
// Elementos donde el usuario está escribiendo: ahí las teclas son texto, no atajos.
const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

/**
 * Atajo de teclado global (escucha `keydown` en `window`).
 *
 * - `key`: valor de `KeyboardEvent.key` ("/", "n", "ArrowLeft", "Escape"…) o una lista de ellos.
 *   Las letras se comparan sin distinguir mayúsculas (así `n` funciona con Bloq Mayús).
 * - `handler`: se llama con el evento; el hook ya ha hecho `preventDefault()`.
 * - `options.enabled`: permite activar/desactivar el atajo según el estado de la pantalla.
 *
 * El evento se IGNORA (no se llama al handler ni se hace preventDefault) si:
 *   - lleva ctrl, meta o alt (para no pisar Ctrl+F, Alt+Flecha, etc.);
 *   - el foco está en input, textarea, select o [contenteditable] (salvo con `Escape`);
 *   - hay un diálogo abierto (modal). Con `Escape` ya no se exceptúa: lo gestiona el propio diálogo.
 *   - solo con `Escape`: el evento ya fue cancelado (`defaultPrevented`) o hay un menú/select
 *     abierto (`[data-popup-open]`), porque ese `Escape` es para cerrarlo, no para el atajo.
 *   - es una repetición por mantener la tecla pulsada.
 *
 * Detalle: el handler se guarda en una ref para poder pasar una función nueva en cada render
 * sin tener que volver a suscribir el listener.
 */
export function useHotkey(
  key: string | string[],
  handler: (e: KeyboardEvent) => void,
  options: UseHotkeyOptions = {},
) {
  const { enabled = true } = options
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })

  // Clave estable para las dependencias del efecto aunque se pase un array nuevo cada render.
  const keys = (Array.isArray(key) ? key : [key]).join("\u0000")

  useEffect(() => {
    if (!enabled) return
    const wanted = keys.split("\u0000").map((k) => k.toLowerCase())

    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (!wanted.includes(e.key.toLowerCase())) return
      if (e.key === "Escape") {
        // Ese Escape suele ser para cerrar un popup abierto, no para el atajo.
        if (e.defaultPrevented || document.querySelector("[data-popup-open]")) return
      } else {
        const target = e.target instanceof Element ? e.target : null
        if (target?.closest(EDITABLE)) return
      }
      if (document.querySelector(OPEN_DIALOG)) return
      e.preventDefault()
      handlerRef.current(e)
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [keys, enabled])
}
