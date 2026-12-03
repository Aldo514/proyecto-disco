import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Link, useNavigate } from "react-router"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { useRegister } from "../api/auth"
import { applyAuthErrors } from "../apply-auth-errors"
import { AuthShell } from "../components/AuthShell"
import { FormError, TextField } from "../components/TextField"
import { emailSchema, passwordSchema } from "../schemas"

const schema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Repite la contraseña"),
  })
  // refine a nivel de objeto: compara dos campos y asocia el error a `confirmPassword`.
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  })
type FormValues = z.infer<typeof schema>

export function RegisterPage() {
  const navigate = useNavigate()
  const registerUser = useRegister()
  const [formError, setFormError] = useState<string>()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  })

  async function onSubmit(values: FormValues) {
    setFormError(undefined)
    try {
      // Registra y entra automáticamente (ver useRegister).
      await registerUser.mutateAsync({ email: values.email, password: values.password })
      navigate("/", { replace: true })
    } catch (err) {
      setFormError(applyAuthErrors(err, setError, { email: "email", password: "password" }))
    }
  }

  return (
    <AuthShell
      title="Crear cuenta"
      description="Empieza a gestionar tu colección"
      footer={
        <p>
          ¿Ya tienes cuenta?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Inicia sesión
          </Link>
        </p>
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
          autoComplete="new-password"
          error={errors.password?.message}
          {...register("password")}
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
          {isSubmitting ? "Creando cuenta…" : "Crear cuenta"}
        </Button>
      </form>
    </AuthShell>
  )
}
