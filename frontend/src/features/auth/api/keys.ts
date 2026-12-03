// Claves de TanStack Query de la sesión. `me` guarda el usuario actual o `null` si no hay sesión.
export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
}
