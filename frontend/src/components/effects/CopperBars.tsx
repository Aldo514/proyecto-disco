import { useEffect, useRef } from "react"

interface CopperBarsProps {
  /** Alto del canvas en píxeles CSS. */
  height?: number
  className?: string
}

const BAR_HEIGHT = 4
const BAR_COUNT = 4

// Analizador de espectro (tema retro): ancho de cada columna, hueco entre columnas y alto de
// cada "LED" (segmento) con su separación.
const COLUMN_WIDTH = 6
const COLUMN_GAP = 4
const SEGMENT_HEIGHT = 2
const SEGMENT_GAP = 1
const PEAK_FALL = 0.0012 // cuánto cae el pico por milisegundo (fracción del alto: ~1 s de arriba abajo)

// Banda animada de la cabecera. Según el tema dibuja una de dos cosas:
// - "copper bars": 4 barras horizontales que ondulan en seno (estilo de los demos clásicos).
// - en el tema retro (clase `theme-winamp` en <html>): un analizador de espectro como el de los
//   reproductores de los 90, con columnas por segmentos (verde abajo, amarillo y naranja arriba)
//   y un "pico" gris que se queda arriba un momento y cae despacio.
//
// Conceptos usados:
// - <canvas>: lienzo de píxeles sobre el que se dibuja con código (ctx.fillRect, etc.).
// - requestAnimationFrame: pide al navegador llamar a una función antes del siguiente repintado
//   (~60 veces/s) y se detiene sola si la pestaña no se ve.
// - devicePixelRatio: en pantallas densas 1 px CSS son 2 o 3 píxeles reales; se escala el canvas
//   para que no se vea borroso.
// - No hay audio real: la altura de cada columna es una suma de senos con frecuencias propias de
//   cada columna, que da un movimiento irregular parecido al de la música sin coste de cálculo.
export function CopperBars({ height = 40, className }: CopperBarsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let colors: string[] = []
    let spectrum = false
    let width = 0
    let frame = 0
    // Estado del analizador: altura del pico de cada columna (0..1) e instante del último dibujo.
    let peaks: number[] = []
    let lastTime = 0

    // Lee --copper-1..4 del CSS: así siguen el tema sin duplicar colores aquí.
    // En el tema retro son verde, amarillo, naranja y verde oscuro.
    const readTheme = () => {
      const root = document.documentElement
      const style = getComputedStyle(root)
      colors = Array.from({ length: BAR_COUNT }, (_, i) => style.getPropertyValue(`--copper-${i + 1}`).trim())
      spectrum = root.classList.contains("theme-winamp")
    }

    const drawCopper = (t: number) => {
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

    // Número "aleatorio" fijo (0..1) para la columna i y el parámetro k: siempre da lo mismo para
    // los mismos valores, así cada columna tiene su propio ritmo estable entre fotogramas.
    const hash = (i: number, k: number) => {
      const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
      return v - Math.floor(v)
    }

    // Nivel (0..1) de la columna i en el instante t. Cada columna mezcla tres senos con
    // frecuencias y fases PROPIAS (sacadas de hash), sin relación con sus vecinas: así no se
    // forma una onda que parezca desplazarse hacia un lado y las alturas varían mucho de una
    // columna a la siguiente. Las de la izquierda ("graves") tienden a ser algo más altas.
    const level = (i: number, count: number, t: number) => {
      let wave = 0
      for (let k = 0; k < 3; k++) {
        const speed = 2 + hash(i, k) * 7 // entre 2 y 9 rad/s
        const phase = hash(i, k + 3) * Math.PI * 2
        wave += Math.sin(t * speed + phase)
      }
      const normalized = (wave / 3 + 1) / 2 // de -3..3 a 0..1
      const bass = 1 - (i / count) * 0.3
      // Elevar al cuadrado separa más las alturas: muchas columnas bajas y algunas muy altas.
      return Math.min(1, Math.max(0.06, normalized * normalized * 1.6 * bass))
    }

    const drawSpectrum = (t: number, dt: number) => {
      // Mismo ancho que el contenido de la página (max-w-6xl = 1152 px con px-4 = 16 px a cada
      // lado), para que el analizador quede alineado con la cabecera y no ocupe todo el ancho.
      const area = Math.min(width, 1152) - 32
      const count = Math.max(1, Math.floor((area + COLUMN_GAP) / (COLUMN_WIDTH + COLUMN_GAP)))
      if (peaks.length !== count) peaks = new Array<number>(count).fill(0)
      const step = SEGMENT_HEIGHT + SEGMENT_GAP
      const segments = Math.floor(height / step)
      // Centra el conjunto de columnas en el ancho disponible.
      const offset = Math.floor((width - (count * (COLUMN_WIDTH + COLUMN_GAP) - COLUMN_GAP)) / 2)

      for (let i = 0; i < count; i++) {
        const lit = Math.round(level(i, count, t) * segments)
        const x = offset + i * (COLUMN_WIDTH + COLUMN_GAP)
        for (let s = 0; s < lit; s++) {
          // El color depende de la altura del segmento, no de la columna: verde abajo,
          // amarillo hacia el 60 % y naranja en lo más alto.
          const fraction = s / segments
          ctx.fillStyle = fraction < 0.6 ? colors[0] : fraction < 0.85 ? colors[1] : colors[2]
          ctx.fillRect(x, height - (s + 1) * step + SEGMENT_GAP, COLUMN_WIDTH, SEGMENT_HEIGHT)
        }
        // Pico: sube de golpe con la columna y baja poco a poco.
        const current = lit / segments
        peaks[i] = Math.max(current, peaks[i] - PEAK_FALL * dt)
        const peakSegment = Math.min(segments - 1, Math.round(peaks[i] * segments))
        if (peakSegment > 0) {
          ctx.fillStyle = "#c0c0d0"
          ctx.fillRect(x, height - (peakSegment + 1) * step + SEGMENT_GAP, COLUMN_WIDTH, SEGMENT_HEIGHT)
        }
      }
    }

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height)
      const still = reducedMotion.matches
      const t = still ? 0 : time / 1000
      const dt = lastTime ? Math.min(100, time - lastTime) : 0
      lastTime = time
      if (spectrum) drawSpectrum(t, still ? 0 : dt)
      else drawCopper(t)
    }

    const stop = () => {
      cancelAnimationFrame(frame)
      frame = 0
      lastTime = 0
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

    readTheme()
    resize()
    sync()

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    // Cambiar de tema alterna clases en <html>: se relee la paleta y el modo de dibujo.
    const classObserver = new MutationObserver(() => {
      readTheme()
      peaks = []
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
