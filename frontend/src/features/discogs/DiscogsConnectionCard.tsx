import { Download, Loader2, Unplug } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { errorMessage } from "@/api/errors"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DiscogsImportDialog } from "@/features/discs/components/DiscogsImportDialog"
import { useConnectDiscogs, useDisconnectDiscogs, useDiscogsConnection } from "./api"

const dateFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "long" })

// Tarjeta del perfil para vincular/desvincular la cuenta de Discogs e importar la colección.
export function DiscogsConnectionCard() {
  const connection = useDiscogsConnection()
  const connect = useConnectDiscogs()
  const disconnect = useDisconnectDiscogs()
  const [importOpen, setImportOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const data = connection.data
  // Mientras se redirige, la mutación ya terminó (isSuccess) pero la página aún no se ha descargado.
  const redirecting = connect.isPending || connect.isSuccess

  return (
    <Card>
      <CardHeader>
        <CardTitle>Discogs</CardTitle>
        <CardDescription>
          Vincula tu cuenta para importar tu colección. La búsqueda de discos funciona sin vincular.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {connection.isPending ? (
          <Skeleton className="h-9 w-48" />
        ) : connection.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(connection.error)}
          </p>
        ) : data?.connected ? (
          <>
            <p className="text-sm">
              Conectado como <strong>{data.username}</strong>
              {data.connectedAt && <> desde {dateFormat.format(new Date(data.connectedAt))}</>}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setImportOpen(true)}>
                <Download />
                Importar mi colección
              </Button>
              <Button variant="outline" onClick={() => setConfirmOpen(true)} disabled={disconnect.isPending}>
                {disconnect.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Unplug />}
                Desconectar
              </Button>
            </div>
          </>
        ) : (
          <Button
            disabled={redirecting}
            onClick={() => connect.mutate(undefined, { onError: (e) => toast.error(errorMessage(e)) })}
          >
            {redirecting && <Loader2 className="animate-spin" aria-hidden />}
            {redirecting ? "Redirigiendo a Discogs…" : "Conectar con Discogs"}
          </Button>
        )}
      </CardContent>

      <DiscogsImportDialog open={importOpen} onOpenChange={setImportOpen} />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desconectar Discogs?</AlertDialogTitle>
            <AlertDialogDescription>
              Los discos que ya has importado se conservan en tu colección. Podrás volver a conectar tu
              cuenta cuando quieras.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                disconnect.mutate(undefined, {
                  onSuccess: () => toast.success("Discogs desconectado"),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              Desconectar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
