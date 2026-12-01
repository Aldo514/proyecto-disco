# CLAUDE.md

Instrucciones del proyecto para Claude Code.

## Contexto
- App web para gestionar una colección de discos. Proyecto de **aprendizaje**: explica los conceptos nuevos y deja que el autor escriba parte del código; no lo hagas todo sin explicar.
- Idioma: la documentación, los comentarios y la comunicación van en **español**. El código (nombres de variables, clases, etc.) va en inglés.
- Entorno: Windows 11 y PowerShell. **Sin Docker** (virtualización desactivada); PostgreSQL instalado en local.

## Stack
- `frontend/`: React + TypeScript + Vite, Tailwind CSS, shadcn/ui, PWA.
- `backend/`: ASP.NET Core 10 Minimal APIs, EF Core, PostgreSQL.
- `docs/`: roadmap, arquitectura y ADRs (`docs/adr/NNNN-titulo.md`).

## Convenciones
- Commits convencionales: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
- Trabajar en ramas (`feat/...`, `fix/...`) y fusionar a `main` mediante Pull Request.
- Las decisiones técnicas importantes se registran en un ADR nuevo.
- Mantener actualizado `docs/roadmap.md`.
- Nunca subir secretos: la configuración local va en `.env` o en *user-secrets* de .NET.
