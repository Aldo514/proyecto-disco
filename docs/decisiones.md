# Contexto y registro de decisiones

Documento vivo. La primera parte resume **dónde estamos**. La segunda registra **cada decisión**, de la más reciente a la más antigua, con su fecha y su motivo.

Las decisiones importantes que tienen alternativas que merece la pena explicar llevan además un ADR completo en [`adr/`](adr/). Aquí aparecen enlazadas.

---

## Contexto actual

*Última actualización: 2026-12-03*

- **Qué es:** app web (PWA) para gestionar mi colección de discos, usable en escritorio y móvil.
- **Para qué:** proyecto personal para modernizar mi perfil (vengo de JavaScript, .NET y SQL Server).
- **Cómo trabajamos:** Claude escribe el código y yo lo reviso. Las tareas grandes se reparten con la habilidad `orquestar`: Claude planea y revisa, el agente Explore (Haiku) investiga y el agente Coder (Sonnet) programa.
- **Estado:**
  - ✅ Entorno: Git, GitHub, .NET 10, Node y PostgreSQL 17.
  - ✅ Backend: CRUD completo de discos (`/api/discs`).
  - ⏳ Siguiente: frontend en React.
- **Repositorio:** https://github.com/Aldo514/proyecto-disco

---

## Registro

| Fecha | Decisión | Motivo | Más info |
|---|---|---|---|
| 2026-12-03 | Este documento centraliza el contexto y todas las decisiones; los ADR quedan para las decisiones grandes | Un único sitio para consultar el estado y el porqué de las cosas sin tener que leer muchos ADR | — |
| 2026-12-03 | Las tareas grandes se hacen con la habilidad `orquestar` y los agentes Explore (Haiku) y Coder (Sonnet) | Separar la planificación y la revisión de la escritura de código; Haiku sale más barato para explorar | `.claude/skills/orquestar/` |
| 2026-12-03 | **Claude escribe el código** y el autor lo revisa | Probar las capacidades de Claude; se aprende revisando y con las explicaciones | `CLAUDE.md` |
| 2026-12-03 | DELETE con `ExecuteDeleteAsync` (sin cargar la entidad) | Una sola consulta SQL; el número de filas borradas indica si existía (404) | — |
| 2026-12-01 | PR pequeños y con un único propósito; se fusionan pronto | Revisión más fácil y `main` siempre funcionando | — |
| 2026-12-01 | Endpoints con `TypedResults` y `Results<...>` | Tipado en tiempo de compilación y OpenAPI documentado automáticamente | — |
| 2026-12-01 | Scalar como interfaz de la API (en lugar de Swagger UI) | Alternativa moderna; desde .NET 9 la plantilla ya no incluye Swagger | — |
| 2026-12-01 | Enums guardados como texto en la base de datos y en JSON | Más legible (`"Vinyl"` en vez de `0`) y no se rompe si se reordena el enum | — |
| 2026-12-01 | Validación integrada de .NET 10 (`AddValidation`) con DataAnnotations y errores *Problem Details* | Viene de serie, sin librerías extra; el formato de error es estándar (RFC 9457) | — |
| 2026-12-01 | DTOs (`DiscRequest`, `DiscResponse`) separados de la entidad `Disc` | No exponer campos internos ni permitir que el cliente fije `Id` o `CreatedAt` | — |
| 2026-12-01 | Minimal APIs organizadas por funcionalidad (`Discs/`) | Menos código repetitivo que los controladores; todo lo de un recurso queda junto | — |
| 2026-12-01 | EF Core **10** (no 11) | EF Core 11 exige .NET 11; nos quedamos en .NET 10, que es LTS | — |
| 2026-12-01 | Usuario de base de datos `disco_app`, distinto de `postgres` | Mínimo privilegio: la app no usa el superusuario | `backend/db/` |
| 2026-12-01 | Cadena de conexión en *user-secrets* | Las contraseñas nunca llegan al repositorio | `backend/README.md` |
| 2026-12-01 | Código en inglés; documentación, comentarios y comunicación en español | Estándar del sector para el código; comodidad para la documentación | `CLAUDE.md` |
| 2026-12-01 | Repositorio **público** y correo *noreply* de GitHub en los commits | Sirve de portfolio sin exponer el correo personal | — |
| 2026-12-01 | Monorepo (`frontend/`, `backend/`, `docs/`), ramas `feat/...` + PR y commits convencionales | Flujo de trabajo de equipo real | `CLAUDE.md` |
| 2026-12-01 | PostgreSQL 17 instalado en Windows | Alternativa a Docker para tener la base de datos en local | [ADR 0001](adr/0001-eleccion-del-stack.md) |
| 2026-12-01 | **Sin Docker** | La virtualización está desactivada en la BIOS y no queremos tocarla | [ADR 0001](adr/0001-eleccion-del-stack.md) |
| 2026-12-01 | Stack: React + TypeScript + Vite, ASP.NET Core 10, PostgreSQL, PWA | Aprovechar la experiencia en .NET y SQL y sumar tecnologías muy demandadas | [ADR 0001](adr/0001-eleccion-del-stack.md) |
