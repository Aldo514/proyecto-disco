import { useEffect } from "react"
import { toast } from "sonner"
import { useRegisterSW } from "virtual:pwa-register/react"

const UPDATE_TOAST_ID = "pwa-update"

// Registra el service worker y avisa al usuario de dos eventos:
// - needRefresh: hay una versión nueva descargada, pendiente de activar.
// - offlineReady: la app ya está cacheada y funciona sin conexión.
// No renderiza nada: solo dispara toasts de sonner.
export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    if (!offlineReady) return
    toast.success("Lista para usar sin conexión")
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady])

  useEffect(() => {
    if (!needRefresh) return
    // duration Infinity: el toast permanece hasta que el usuario decida.
    toast("Hay una nueva versión", {
      id: UPDATE_TOAST_ID,
      duration: Infinity,
      action: {
        label: "Actualizar",
        // true = recarga la página cuando el nuevo service worker toma el control.
        onClick: () => void updateServiceWorker(true),
      },
      onDismiss: () => setNeedRefresh(false),
    })
  }, [needRefresh, setNeedRefresh, updateServiceWorker])

  return null
}
