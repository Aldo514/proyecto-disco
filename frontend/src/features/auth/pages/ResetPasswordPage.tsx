import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Link, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"
import { z } from "zod"
import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useResetPassword } from "../api/auth"
import { applyAuthErrors } from "../apply-auth-errors"
import { AuthShell } from "../components/AuthShell"
import { FormError, TextField } from "../components/TextField"
import { passwordSchema } from "../schemas"

const schema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Repite la contraseña"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  })
type FormValues = z.infer<typeof schema>

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // El enlace del correo trae `email` y `code`; sin ellos no se puede restablecer nada.
  const email = params.get("email")
  const code = params.get("code")

  const reset = useResetPassword()
  const [formError, setFormError] = useState<string>()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  })

  if (!email || !code) {
    return (
      <AuthShell title="Enlace no válido">
        <p className="text-sm text-muted-foreground">
          El enlace para restablecer la contraseña no es válido o está incompleto. Solicita uno nuevo.
        </p>
        <Link to="/forgot-password" className={cn(buttonVariants(), "w-full")}>
          Solicitar un enlace nuevo
        </Link>
      </AuthShell>
    )
  }

  async function onSubmit(values: FormValues) {
    setFormError(undefined)
    try {
      await reset.mutateAsync({ email: email!, resetCode: code!, newPassword: values.newPassword })
      toast.success("Contraseña actualizada. Ya puedes iniciar sesión.")
      navigate("/login", { replace: true })
    } catch (err) {
      setFormError(applyAuthErrors(err, setError, { password: "newPassword" }))
    }
  }

  return (
    <AuthShell
      title="Nueva contraseña"
      description={email}
      footer={
        <p>
          <Link to="/login" className="hover:underline">
            Volver a iniciar sesión
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Nueva contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />
        <p className="-mt-2 text-xs text-muted-foreground">
          Mínimo 8 caracteres, con mayúscula, minúscula y número.
        </p>
        <TextField
          label="Confirmar contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
        <FormError message={formError} />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          {isSubmitting ? "Guardando…" : "Guardar contraseña"}
        </Button>
      </form>
    </AuthShell>
  )
}
