import { ArrowLeft, ExternalLink, Pencil, Trash2 } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router"
import { toast } from "sonner"
import { ApiError, errorMessage } from "@/api/errors"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useDeleteDisc } from "../api/mutations"
import { useDisc } from "../api/queries"
import { AcquireButton } from "../components/AcquireDialog"
import { DiscCover } from "../components/DiscCover"
import { PriorityBadge } from "../components/PriorityBadge"
import { conditionLabels, formatDate, formatLabels, formatPrice, statusLabels } from "../labels"

export function DiscDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: disc, isPending, isError, error, refetch } = useDisc(id)
  const deleteDisc = useDeleteDisc()

  if (isPending) {
    return (
      <div className="grid gap-6 md:grid-cols-[320px_1fr]" aria-busy="true">
        <Skeleton className="aspect-square w-full" />
        <div className="space-y-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    )
  }

  if (isError) {
    const notFound = error instanceof ApiError && error.status === 404
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          {notFound ? "Disco no encontrado" : "No se pudo cargar el disco"}
        </h1>
        {!notFound && (
          <Button variant="outline" className="mt-4 mr-2" onClick={() => refetch()}>
            Reintentar
          </Button>
        )}
        <Link to="/" className="mt-4 inline-block text-primary underline-offset-4 hover:underline">
          Volver a la colección
        </Link>
      </div>
    )
  }

  const wanted = disc.status === "Wanted"
  // "Volver" lleva a la lista a la que pertenece el disco.
  const backTo = wanted ? "/wishlist" : "/"

  const facts: [string, string | number | null | undefined][] = [
    ["Lista", statusLabels[disc.status]],
    ["Año", disc.year],
    ["Formato", formatLabels[disc.format]],
    ["Estado", conditionLabels[disc.condition]],
    ["Género", disc.genre],
    ["Sello", disc.label],
    ["Precio", formatPrice(disc.price)],
    ["Fecha de compra", formatDate(disc.purchaseDate)],
  ]

  async function handleDelete() {
    try {
      await deleteDisc.mutateAsync(id)
      toast.success("Disco borrado")
      navigate(backTo)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="space-y-4">
      <Link
        to={backTo}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {wanted ? "Lista de deseos" : "Colección"}
      </Link>
    <article className="grid gap-6 md:grid-cols-[320px_1fr] md:gap-10">
      <DiscCover
        coverUrl={disc.coverUrl}
        title={disc.title}
        artist={disc.artist}
        className="max-w-sm shadow-md ring-1 ring-foreground/10 md:max-w-none"
      />
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{disc.title}</h1>
        <p className="mt-1 text-lg text-muted-foreground">{disc.artist}</p>
        {wanted && disc.priority && <PriorityBadge priority={disc.priority} className="mt-3" />}

        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {facts.map(
            ([label, value]) =>
              value != null && value !== "" && (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ),
          )}
        </dl>

        {disc.notes && (
          <div className="mt-6">
            <h2 className="text-sm font-medium text-muted-foreground">Notas</h2>
            <p className="mt-1 whitespace-pre-wrap">{disc.notes}</p>
          </div>
        )}

        {disc.discogsReleaseId != null && (
          <a
            href={`https://www.discogs.com/release/${disc.discogsReleaseId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
          >
            Ver en Discogs
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}

        <div className="mt-8 flex flex-wrap gap-2">
          {wanted && <AcquireButton disc={disc} size="default" />}
          <Link to={`/discs/${id}/edit`} className={buttonVariants()}>
            <Pencil />
            Editar
          </Link>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              <Trash2 />
              Borrar
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Borrar este disco?</AlertDialogTitle>
                <AlertDialogDescription>
                  Se eliminará «{disc.title}» de {disc.artist} de tu {wanted ? "lista de deseos" : "colección"}. Esta acción no se puede deshacer.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={deleteDisc.isPending}
                  onClick={handleDelete}
                >
                  {deleteDisc.isPending ? "Borrando…" : "Borrar"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </article>
    </div>
  )
}
