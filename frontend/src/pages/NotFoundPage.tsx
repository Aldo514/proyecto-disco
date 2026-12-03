import { Link } from "react-router"

export function NotFoundPage() {
  return (
    <section className="py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Página no encontrada</h1>
      <p className="mt-2 text-muted-foreground">Esta ruta no existe.</p>
      <Link to="/" className="mt-4 inline-block text-primary underline-offset-4 hover:underline">
        Volver a la colección
      </Link>
    </section>
  )
}
