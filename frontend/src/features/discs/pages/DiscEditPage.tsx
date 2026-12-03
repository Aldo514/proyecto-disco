import { Link, useNavigate, useParams } from "react-router"
import { toast } from "sonner"
import { Skeleton } from "@/components/ui/skeleton"
import { useDisc } from "../api/queries"
import { useUpdateDisc } from "../api/mutations"
import { DiscForm } from "../components/DiscForm"

export function DiscEditPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: disc, isPending, isError } = useDisc(id)
  const updateDisc = useUpdateDisc(id)

  if (isPending) return <Skeleton className="h-96 w-full" />
  if (isError)
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Disco no encontrado</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline-offset-4 hover:underline">
          Volver a la colección
        </Link>
      </div>
    )

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Editar disco</h1>
      <DiscForm
        disc={disc}
        onSubmit={async (body) => {
          await updateDisc.mutateAsync(body)
          toast.success("Cambios guardados")
          navigate(`/discs/${id}`)
        }}
      />
    </section>
  )
}
