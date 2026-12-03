import { useNavigate } from "react-router"
import { toast } from "sonner"
import { useCreateDisc } from "../api/mutations"
import { DiscForm } from "../components/DiscForm"

export function DiscCreatePage() {
  const navigate = useNavigate()
  const createDisc = useCreateDisc()

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Añadir disco</h1>
      <DiscForm
        onSubmit={async (body) => {
          const disc = await createDisc.mutateAsync(body)
          toast.success("Disco añadido")
          navigate(`/discs/${disc.id}`)
        }}
      />
    </section>
  )
}
