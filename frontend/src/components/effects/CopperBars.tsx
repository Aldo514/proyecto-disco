import { useEffect, useRef } from "react"

interface CopperBarsProps {
  /** Alto del canvas en píxeles CSS. */
  height?: number
  className?: string
}

const BAR_HEIGHT = 4
const BAR_COUNT = 4

// Banda de 4 barras horizontales que ondulan en seno (estilo "copper bars" de los demos clásicos).
//
// Conceptos usados:
// - <canvas>: lienzo de píxeles sobre el que se dibuja con código (ctx.fillRect, etc.).
// - requestAnimationFrame: pide al navegador llamar a una función antes del siguiente repintado
//   (~60 veces/s) y se detiene sola si la pestaña no se ve.
// - devicePixelRatio: en pantallas densas 1 px CSS son 2 o 3 píxeles reales; se escala el canvas
//   para que no se vea borroso.
export function CopperBars({ height = 40, className }: CopperBarsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let colors: string[] = []
    let width = 0
    let frame = 0

    // Lee --copper-1..4 del CSS: así siguen el tema claro/oscuro sin duplicar colores aquí.
    const readColors = () => {
      const style = getComputedStyle(document.documentElement)
      colors = Array.from({ length: BAR_COUNT }, (_, i) => style.getPropertyValue(`--copper-${i + 1}`).trim())
    }

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height)
      const t = reducedMotion.matches ? 0 : time / 1000
      const slot = (height - BAR_HEIGHT) / 2 // recorrido vertical disponible
      for (let i = 0; i < BAR_COUNT; i++) {
        // Cada barra oscila con un desfase distinto; el seno va de -1 a 1.
        const wave = Math.sin(t * 1.6 + i * 0.7)
        const base = (i / (BAR_COUNT - 1)) * (height - BAR_HEIGHT)
        const y = base * 0.5 + slot * 0.5 + wave * slot * 0.5
        ctx.fillStyle = colors[i] || "currentColor"
        ctx.fillRect(0, Math.round(y), width, BAR_HEIGHT)
      }
    }

    const stop = () => {
      cancelAnimationFrame(frame)
      frame = 0
    }
    const loop = (time: number) => {
      draw(time)
      frame = requestAnimationFrame(loop)
    }
    // Arranca el bucle solo si procede: sin reduced-motion y con la pestaña visible.
    const sync = () => {
      stop()
      if (reducedMotion.matches || document.hidden) draw(0)
      else frame = requestAnimationFrame(loop)
    }

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      width = canvas.clientWidth
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0) // dibujar en px CSS
      if (!frame) draw(0)
    }

    readColors()
    resize()
    sync()

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    // Cambiar de tema alterna la clase `dark` en <html>: se relee la paleta.
    const classObserver = new MutationObserver(() => {
      readColors()
      if (!frame) draw(0)
    })
    classObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    document.addEventListener("visibilitychange", sync)
    reducedMotion.addEventListener("change", sync)

    return () => {
      stop()
      resizeObserver.disconnect()
      classObserver.disconnect()
      document.removeEventListener("visibilitychange", sync)
      reducedMotion.removeEventListener("change", sync)
    }
  }, [height])

  return <canvas ref={canvasRef} aria-hidden className={className} style={{ width: "100%", height, display: "block" }} />
}
