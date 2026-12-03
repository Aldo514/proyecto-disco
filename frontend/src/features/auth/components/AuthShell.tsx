import { Disc3 } from "lucide-react"
import type { ReactNode } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface AuthShellProps {
  title: string
  description?: string
  children: ReactNode
  /** Enlaces secundarios bajo el formulario ("¿No tienes cuenta? Regístrate"). */
  footer?: ReactNode
}

// Marco común de las páginas públicas: logo + tarjeta centrada.
export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-4 py-6 sm:py-12">
      <div className="flex items-center justify-center gap-2 font-semibold tracking-tight">
        <Disc3 className="size-7 text-primary" aria-hidden />
        <span className="text-xl">Proyecto Disco</span>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-4">{children}</CardContent>
      </Card>
      {footer && <div className="space-y-1 text-center text-sm text-muted-foreground">{footer}</div>}
    </div>
  )
}
