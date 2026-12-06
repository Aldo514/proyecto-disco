import { ExternalLink, Pencil, Trash2 } from "lucide-react"
import { Link, useLocation, useNavigate, useParams } from "react-router"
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
import { useDisc, useRelated } from "../api/queries"
import { AcquireButton } from "../components/AcquireDialog"
import { DiscCover } from "../components/DiscCover"
import { DiscFacts } from "../components/DiscFacts"
import { DiscNavBar } from "../components/DiscNavBar"
import { DiscNfo } from "../components/DiscNfo"
import { DiscTracklist } from "../components/DiscTracklist"
import { MoreFromArtist } from "../components/MoreFromArtist"
import { readListSearch } from "../navigation"
import "../components/effects.css" // keyframes del cursor parpadeante (DiscFacts)

export function DiscDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  // Contexto de la lista de origen (query de filtros/orden), pasado en el state del enlace.
  // Si se entra directo (sin state) queda "" = filtros por defecto.
  const listSearch = readListSearch(useLocation().state)
  const { data: disc, isPending, isError, error, refetch } = useDisc(id)
  const { data: related } = useRelated(id)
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
      <div className="py-16 text-center font-mono">
        <h1 className="text-2xl font-semibold tracking-tight">
          {notFound ? "disco no encontrado" : "no se pudo cargar el disco"}
        </h1>
        {!notFound && (
          <Button variant="outline" className="mt-4 mr-2 font-mono" onClick={() => refetch()}>
            reintentar
          </Button>
        )}
        <Link to="/" className="mt-4 inline-block text-primary underline-offset-4 hover:underline">
          ‹ colección
        </Link>
      </div>
    )
  }

  const wanted = disc.status === "Wanted"
  // Tras borrar se vuelve a la lista a la que pertenecía el disco (con sus filtros).
  const backTo = `${wanted ? "/wishlist" : "/"}${listSearch}`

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
    <div className="space-y-6">
      <DiscNavBar discId={id} wanted={wanted} listSearch={listSearch} />

      <article className="grid min-w-0 gap-6 md:grid-cols-[320px_minmax(0,1fr)] md:gap-10">
        {/* Columna izquierda: portada grande (recta) y acciones debajo. */}
        <div className="space-y-4">
          <DiscCover
            coverUrl={disc.coverUrl}
            title={disc.title}
            artist={disc.artist}
            className="max-w-sm border border-border md:max-w-none"
          />
          <div className="flex flex-wrap gap-2">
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
                    Se eliminará «{disc.title}» de {disc.artist} de tu{" "}
                    {wanted ? "lista de deseos" : "colección"}. Esta acción no se puede deshacer.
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

        {/* Columna derecha: título, ficha NFO, notas, canciones y datos curiosos. */}
        <div className="min-w-0 space-y-6">
          <h1 className="font-mono text-2xl font-semibold tracking-tight break-words">
            {disc.title}
          </h1>

          <DiscNfo disc={disc} />

          {disc.notes && (
            <section className="font-mono text-sm">
              <h2 className="text-muted-foreground">notas</h2>
              <p className="mt-1 whitespace-pre-wrap">{disc.notes}</p>
            </section>
          )}

          {disc.discogsReleaseId != null && (
            <a
              href={`https://www.discogs.com/release/${disc.discogsReleaseId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-sm text-primary underline-offset-4 hover:underline"
            >
              ver en discogs
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}

          <DiscTracklist discId={id} artist={disc.artist} hasDiscogs={disc.discogsReleaseId != null} />

          {related && <DiscFacts related={related} artist={disc.artist} wanted={wanted} />}
        </div>
      </article>

      {related && (
        <MoreFromArtist artist={disc.artist} discs={related.sameArtist} listSearch={listSearch} />
      )}
    </div>
  )
}
