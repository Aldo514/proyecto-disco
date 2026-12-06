import { cn } from "@/lib/utils"

// Logo en bloques Unicode (█▀▄) de dos líneas. Se dibuja en un <pre> para respetar espacios y saltos.
const LOGO = `█▀█ █▀█ █▀█ █▄█ █▀▀ █▀▀ ▀█▀ █▀█   █▀▄ █ █▀ █▀▀ █▀█
█▀▀ █▀▄ █▄█  █  ██▄ █▄▄  █  █▄█   █▄▀ █ ▄█ █▄▄ █▄█`

// `role="img"` + `aria-label`: los lectores de pantalla leen "Proyecto Disco" en vez de los bloques.
export function AsciiLogo({ size = "sm", className }: { size?: "sm" | "lg"; className?: string }) {
  return (
    <pre
      role="img"
      aria-label="Proyecto Disco"
      className={cn(
        "font-display m-0 leading-[0.9] whitespace-pre select-none",
        size === "sm" ? "text-[15px]" : "text-[clamp(11px,3.2vw,16px)]",
        className,
      )}
    >
      {LOGO}
    </pre>
  )
}
