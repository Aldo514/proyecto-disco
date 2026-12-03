import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, LogOut } from "lucide-react"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { useSearchParams } from "react-router"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { z } from "zod"
import { errorMessage } from "@/api/errors"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { discogsKeys } from "@/features/discogs/api"
import { DiscogsConnectionCard } from "@/features/discogs/DiscogsConnectionCard"
import { useChangePassword, useCurrentUser, useLogout } from "../api/auth"
import { applyAuthErrors } from "../apply-auth-errors"
import { FormError, TextField } from "../components/TextField"
import { passwordSchema } from "../schemas"

const schema = z
  .object({
    oldPassword: z.string().min(1, "Introduce tu contraseña actual"),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Repite la contraseña"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  })
type FormValues = z.infer<typeof schema>

function ChangePasswordCard() {
  const change = useChangePassword()
  const [formError, setFormError] = useState<string>()

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { oldPassword: "", newPassword: "", confirmPassword: "" },
  })

  async function onSubmit(values: FormValues) {
    setFormError(undefined)
    try {
      await change.mutateAsync({ oldPassword: values.oldPassword, newPassword: values.newPassword })
      toast.success("Contraseña actualizada")
      reset()
    } catch (err) {
      setFormError(
        applyAuthErrors(err, setError, { password: "newPassword", currentPassword: "oldPassword" }),
      )
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cambiar contraseña</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <TextField
            label="Contraseña actual"
            type="password"
            autoComplete="current-password"
            error={errors.oldPassword?.message}
            {...register("oldPassword")}
          />
          <TextField
            label="Nueva contraseña"
            type="password"
            autoComplete="new-password"
            error={errors.newPassword?.message}
            {...register("newPassword")}
          />
          <TextField
            label="Confirmar nueva contraseña"
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />
          <FormError message={formError} />
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
            Cambiar contraseña
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

// Mensajes por `reason` cuando el backend devuelve /profile?discogs=error&reason=...
const DISCOGS_ERRORS: Record<string, string> = {
  denied: "Has cancelado la autorización en Discogs",
  expired: "La autorización ha caducado, vuelve a intentarlo",
}

// Al volver de Discogs el backend redirige aquí con el resultado en la URL. Se muestra un toast
// una sola vez y se limpian los parámetros (replace) para que recargar la página no lo repita.
function useDiscogsRedirectResult() {
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  const result = params.get("discogs")
  const reason = params.get("reason")

  useEffect(() => {
    if (!result) return
    if (result === "connected") toast.success("Cuenta de Discogs conectada")
    else if (result === "error") toast.error(DISCOGS_ERRORS[reason ?? ""] ?? "No se pudo conectar con Discogs")
    else return
    void queryClient.invalidateQueries({ queryKey: discogsKeys.connection() })
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete("discogs")
        next.delete("reason")
        return next
      },
      { replace: true },
    )
  }, [result, reason, queryClient, setParams])
}

export function ProfilePage() {
  const { data: user } = useCurrentUser()
  const logout = useLogout()
  useDiscogsRedirectResult()

  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Mi perfil</h1>

      <Card>
        <CardHeader>
          <CardTitle>Cuenta</CardTitle>
          <CardDescription>Email con el que accedes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="break-all text-sm font-medium">{user?.email}</p>
          <Button
            variant="outline"
            disabled={logout.isPending}
            onClick={() => logout.mutate(undefined, { onError: (e) => toast.error(errorMessage(e)) })}
          >
            {logout.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <LogOut />}
            Cerrar sesión
          </Button>
        </CardContent>
      </Card>

      <ChangePasswordCard />
      <DiscogsConnectionCard />
    </div>
  )
}
