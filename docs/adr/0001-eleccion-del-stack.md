# ADR 0001: Elección del stack tecnológico

- **Fecha**: 2026-12-01
- **Estado**: Aceptada

## Contexto

Quiero modernizar mi perfil profesional (vengo de JavaScript, .NET y SQL Server) con un proyecto propio: una app web para registrar mi colección de discos, usable en escritorio y móvil.

## Decisión

- **Frontend**: React + TypeScript + Vite, con Tailwind CSS y shadcn/ui. Se publicará como PWA para usarse en el móvil sin pasar por tiendas de apps.
- **Backend**: ASP.NET Core 10 con Minimal APIs y Entity Framework Core.
- **Base de datos**: PostgreSQL, instalado en local.
- **Sin Docker por ahora**: el equipo tiene la virtualización desactivada en la BIOS, así que ni Docker ni WSL2 están disponibles. Se podrá añadir más adelante.

## Consecuencias

- Aprovecho mi experiencia en .NET y SQL y aprendo tecnologías muy demandadas (React, TypeScript, PostgreSQL, PWA).
- Una única base de código sirve para escritorio y móvil.
- Sin Docker, cada desarrollador tiene que instalar PostgreSQL en su equipo.
