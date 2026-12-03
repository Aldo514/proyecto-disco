import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Link } from "react-router"
import { z } from "zod"
import { errorMessage } from "@/api/errors"
import { Button } from "@/components/ui/button"
import { useForgotPassword } from "../api/auth"
import { AuthShell } from "../components/AuthShell"
import { FormError, TextField } from "../components/TextField"
import { emailSchema } from "../schemas"

const schema = z.object({ email: emailSchema })
type FormValues = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const forgot = useForgotPassword()
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState<string>()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: "" } })

  async function onSubmit(values: FormValues) {
    setFormError(undefined)
    try {
      await forgot.mutateAsync(values.email)
      setSent(true)
    } catch (err) {
      setFormError(errorMessage(err))
    }
  }

  const backToLogin = (
    <p>
      <Link to="/login" className="font-medium text-primary hover:underline">
        Volver a iniciar sesión
      </Link>
    </p>
  )

  return (
    <AuthShell
      title="Recuperar contraseña"
      description="Te enviaremos un enlace para elegir una nueva"
      footer={backToLogin}
    >
      {sent ? (
        // Siempre el mismo mensaje exista o no la cuenta: no revelamos qué emails están registrados.
        <div className="space-y-2" role="status">
          <p className="text-sm">Si existe una cuenta con ese email, te hemos enviado un enlace.</p>
          {import.meta.env.DEV && (
            <p className="text-xs text-muted-foreground">
              En desarrollo el enlace aparece en la consola de la API.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <FormError message={formError} />
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
            {isSubmitting ? "Enviando…" : "Enviar enlace"}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
