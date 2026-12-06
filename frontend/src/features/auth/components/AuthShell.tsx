import type { ReactNode } from "react"
import { AsciiLogo } from "@/components/brand/AsciiLogo"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface AuthShellProps {
  title: string
  description?: string
  children: ReactNode
  /** Enlaces secundarios bajo el formulario ("¿No tienes cuenta? Regístrate"). */
  footer?: ReactNode
}

// Marco común de las páginas públicas: logo y tarjeta centrada.
export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-4 py-6 sm:max-w-md sm:py-12">

      <div className="flex justify-center">
        {/* En pantallas estrechas, el texto en la fuente display en lugar del logo ASCII. */}
        <span role="img" aria-label="Proyecto Disco" className="font-display text-4xl leading-none sm:hidden">
          proyecto disco
        </span>
        <AsciiLogo size="lg" className="hidden sm:block" />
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
