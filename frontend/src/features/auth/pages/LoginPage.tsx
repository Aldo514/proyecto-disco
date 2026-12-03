import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Link, useNavigate, useSearchParams } from "react-router"
import { z } from "zod"
import { ApiError } from "@/api/errors"
import { Button } from "@/components/ui/button"
import { useLogin } from "../api/auth"
import { AuthShell } from "../components/AuthShell"
import { FormError, TextField } from "../components/TextField"
import { safeReturnTo } from "../return-to"
import { emailSchema } from "../schemas"

const schema = z.object({
  email: emailSchema,
  password: z.string().min(1, "La contraseña es obligatoria"),
})
type FormValues = z.infer<typeof schema>

function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return "Demasiados intentos. Espera un minuto."
    if (error.status === 401) {
      return error.message === "LockedOut"
        ? "Cuenta bloqueada temporalmente por demasiados intentos. Prueba en unos minutos."
        : "Email o contraseña incorrectos"
    }
  }
  return "No se pudo iniciar sesión. Inténtalo de nuevo."
}

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const login = useLogin()
  const [formError, setFormError] = useState<string>()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } })

  async function onSubmit(values: FormValues) {
    setFormError(undefined)
    try {
      await login.mutateAsync(values)
      navigate(safeReturnTo(params.get("returnTo")), { replace: true })
    } catch (err) {
      setFormError(loginErrorMessage(err))
    }
  }

  return (
    <AuthShell
      title="Iniciar sesión"
      description="Accede a tu colección de discos"
      footer={
        <>
          <p>
            ¿No tienes cuenta?{" "}
            <Link to="/register" className="font-medium text-primary hover:underline">
              Regístrate
            </Link>
          </p>
          <p>
            <Link to="/forgot-password" className="hover:underline">
              ¿Olvidaste tu contraseña?
            </Link>
          </p>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <FormError message={formError} />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          {isSubmitting ? "Entrando…" : "Entrar"}
        </Button>
      </form>
    </AuthShell>
  )
}
