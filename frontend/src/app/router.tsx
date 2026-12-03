import { createBrowserRouter } from "react-router"
import { AppLayout } from "@/components/layout/AppLayout"

// Carga perezosa: cada página se descarga como un chunk aparte solo cuando se visita.
// `lazy` de React Router espera un objeto con `Component`; el import dinámico lo resuelve.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import("@/features/discs/pages/DiscListPage")).DiscListPage,
        }),
      },
      {
        path: "discs/new",
        lazy: async () => ({
          Component: (await import("@/features/discs/pages/DiscCreatePage")).DiscCreatePage,
        }),
      },
      {
        path: "discs/:id",
        lazy: async () => ({
          Component: (await import("@/features/discs/pages/DiscDetailPage")).DiscDetailPage,
        }),
      },
      {
        path: "discs/:id/edit",
        lazy: async () => ({
          Component: (await import("@/features/discs/pages/DiscEditPage")).DiscEditPage,
        }),
      },
      {
        path: "*",
        lazy: async () => ({
          Component: (await import("@/pages/NotFoundPage")).NotFoundPage,
        }),
      },
    ],
  },
])
