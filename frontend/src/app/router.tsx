import { createBrowserRouter, Navigate } from "react-router"
import { AppLayout } from "@/components/layout/AppLayout"
import { RedirectIfAuthenticated, RequireAuth } from "@/features/auth/components/RequireAuth"
import { BASE_PATH } from "@/lib/base-path"

// Carga perezosa: cada página se descarga como un chunk aparte solo cuando se visita.
// `lazy` de React Router espera un objeto con `Component`; el import dinámico lo resuelve.
//
// Estructura: AppLayout (cabecera) envuelve dos grupos de rutas:
//  - públicas: /login, /register (redirigen a "/" si ya hay sesión), /forgot-password, /reset-password.
//  - protegidas: todo lo demás, detrás de RequireAuth (redirige a /login si no hay sesión).
export const router = createBrowserRouter(
  [
  {
    path: "/",
    element: <AppLayout />,
    children: [
      {
        element: <RedirectIfAuthenticated />,
        children: [
          {
            path: "login",
            lazy: async () => ({
              Component: (await import("@/features/auth/pages/LoginPage")).LoginPage,
            }),
          },
          {
            path: "register",
            lazy: async () => ({
              Component: (await import("@/features/auth/pages/RegisterPage")).RegisterPage,
            }),
          },
        ],
      },
      {
        path: "forgot-password",
        lazy: async () => ({
          Component: (await import("@/features/auth/pages/ForgotPasswordPage")).ForgotPasswordPage,
        }),
      },
      {
        path: "reset-password",
        lazy: async () => ({
          Component: (await import("@/features/auth/pages/ResetPasswordPage")).ResetPasswordPage,
        }),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import("@/features/discs/pages/DiscListPage")).DiscListPage,
            }),
          },
          {
            path: "wishlist",
            lazy: async () => ({
              Component: (await import("@/features/discs/pages/DiscListPage")).WishlistPage,
            }),
          },
          {
            path: "stats",
            lazy: async () => ({
              Component: (await import("@/features/stats/pages/StatsPage")).StatsPage,
            }),
          },
          {
            path: "discs/new",
            // Enlaces antiguos: el alta ahora es un modal sobre la lista (/?new=1).
            element: <Navigate to="/?new=1" replace />,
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
            path: "profile",
            lazy: async () => ({
              Component: (await import("@/features/auth/pages/ProfilePage")).ProfilePage,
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
    ],
  },
  ],
  // basename: prefijo bajo el que vive la app. Las rutas (path, <Link to>, navigate) se siguen
  // escribiendo relativas a la raíz ("/login"); el router añade y quita la base solo.
  { basename: BASE_PATH },
)
