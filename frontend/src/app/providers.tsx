import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { useState, type ReactNode } from "react"
import { ThemeProvider } from "@/components/theme/ThemeProvider"
import { PwaUpdatePrompt } from "@/components/pwa/PwaUpdatePrompt"
import { Toaster } from "@/components/ui/sonner"

export function Providers({ children }: { children: ReactNode }) {
  // El QueryClient guarda la cachÃ© de TanStack Query; se crea una sola vez por montaje.
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }),
  )

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster richColors position="bottom-right" />
        <PwaUpdatePrompt />
        {/* Las devtools solo se incluyen en desarrollo (Vite elimina esta rama en build). */}
        {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
      </QueryClientProvider>
    </ThemeProvider>
  )
}
