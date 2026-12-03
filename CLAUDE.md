# CLAUDE.md

Instrucciones del proyecto para Claude Code.

## Contexto
- App web para gestionar una colección de discos. Proyecto de **aprendizaje**: Claude escribe el código y el autor lo revisa. Explica siempre los conceptos nuevos (en el código con comentarios y en el resumen de cada tarea).
- Claude puede avanzar por su cuenta en lo que sea rutinario, pero **pregunta antes de tomar decisiones importantes** (de arquitectura, de librerías o de cosas que el autor vaya a notar en la app).
- Contexto actual y registro de decisiones: `docs/decisiones.md`. Consúltalo al empezar y añade una entrada cada vez que se tome una decisión.
- Idioma: la documentación, los comentarios y la comunicación van en **español**. El código (nombres de variables, clases, etc.) va en inglés.
- Entorno: Windows 11 y PowerShell. **Sin Docker** (virtualización desactivada); PostgreSQL instalado en local.

## Stack
- `frontend/`: React + TypeScript + Vite, Tailwind CSS, shadcn/ui, PWA.
- `backend/`: ASP.NET Core 10 Minimal APIs, EF Core, PostgreSQL.
- `docs/`: roadmap, arquitectura y ADRs (`docs/adr/NNNN-titulo.md`).

## Convenciones
- Commits convencionales: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
- Trabajar en ramas (`feat/...`, `fix/...`) y fusionar a `main` mediante Pull Request.
- Toda decisión queda anotada en `docs/decisiones.md` (fecha, decisión y motivo). Las que sean importantes y tengan alternativas que merezca la pena explicar llevan además un ADR (`docs/adr/`), enlazado desde ese registro.
- Las tareas grandes o que tocan varios archivos se hacen con la habilidad `orquestar` (agentes Explore y Coder).
- Mantener actualizado `docs/roadmap.md`.
- Nunca subir secretos: la configuración local va en `.env` o en *user-secrets* de .NET.
