# syntax=docker/dockerfile:1
#
# Dockerfile de Proyecto Disco: construye UNA imagen con la API (ASP.NET Core) y el frontend (React)
# ya compilado dentro. Contexto de construccion = la raiz del repositorio (ver .dockerignore).
#
# --- Conceptos (para quien nunca ha usado Docker) ---
#  * IMAGEN: un "paquete" inmutable con todo lo necesario para ejecutar la app (sistema de archivos minimo,
#    el runtime de .NET y nuestro codigo ya compilado). Se construye una vez y se ejecuta donde sea.
#  * CONTENEDOR: una imagen en ejecucion. Es un proceso aislado del resto del servidor (su propio sistema
#    de archivos, red y limites de memoria). Se puede borrar y recrear sin perder nada, salvo lo que
#    este en un VOLUMEN (carpeta persistente fuera del contenedor; aqui, los datos de PostgreSQL).
#  * CAPA: cada instruccion (COPY, RUN...) crea una capa de la imagen. Docker guarda en CACHE las capas:
#    si una instruccion y todo lo anterior no ha cambiado, la reutiliza en vez de ejecutarla de nuevo.
#    Por eso se copia primero SOLO lo que cambia poco (package.json, .csproj) y se instalan las
#    dependencias; el codigo, que cambia a cada commit, se copia despues: asi las dependencias no se
#    descargan en cada build.
#  * MULTI-STAGE (varias etapas): este archivo tiene 3 etapas "FROM". Las dos primeras tienen las
#    herramientas pesadas (Node, SDK de .NET: cientos de MB) para COMPILAR; la ultima solo lleva el
#    resultado. Lo que no se copia a la etapa final (con COPY --from=...) no acaba en la imagen: la
#    imagen publicada pesa ~100 MB en vez de >1 GB y no incluye codigo fuente ni compiladores.

# ======================================================================================
# Etapa 1: compilar el frontend (React + Vite) con Node
# ======================================================================================
# --platform=$BUILDPLATFORM: esta etapa se ejecuta SIEMPRE en la arquitectura de la maquina que construye
# (p. ej. el runner de GitHub, x86), aunque la imagen final sea para ARM. El resultado (HTML/JS/CSS) es
# identico en cualquier arquitectura, asi que no hace falta emularla (la emulacion con QEMU es ~10x mas lenta).
# Node 24 = la version que pide el README del proyecto; "alpine" = Linux minimo (~50 MB).
FROM --platform=$BUILDPLATFORM node:24-alpine AS frontend-build

# Ruta base de la app en la URL (barra inicial y final). Se fija AQUI, al compilar, porque Vite escribe
# el prefijo en las URL de los assets del HTML (/aldo/assets/...). ARG = parametro de build, se puede
# cambiar con: docker build --build-arg VITE_BASE_PATH=/ .
# Debe coincidir con App__PathBase de la API (sin barras: /aldo) en tiempo de ejecucion.
ARG VITE_BASE_PATH=/aldo/
# vite.config.ts lee la variable de entorno VITE_BASE_PATH; ENV hace que el ARG llegue como variable.
ENV VITE_BASE_PATH=${VITE_BASE_PATH}

# Carpeta de trabajo dentro de la imagen (se crea si no existe).
WORKDIR /src/frontend

# Capa de dependencias: solo los dos archivos que las describen. Mientras no cambien, "npm ci" se toma de
# la cache y no se descarga nada. "npm ci" instala exactamente lo de package-lock.json (reproducible).
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

# Ahora si, el resto del frontend (el .dockerignore deja fuera node_modules y dist locales).
COPY frontend/ ./
# "npm run build" = "tsc -b && vite build": comprueba tipos y genera /src/frontend/dist.
RUN npm run build

# ======================================================================================
# Etapa 2: compilar y publicar la API (.NET) con el SDK
# ======================================================================================
# Igual: se ejecuta en la arquitectura del runner (sin emulacion). .NET cruza-compila a ARM/x86 sin problema
# porque el codigo es "managed" (IL): solo hay que elegir para que arquitectura se publica (-a abajo).
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS backend-build

# Docker/buildx rellena esta variable con la arquitectura de DESTINO de la imagen (amd64 o arm64).
# Hay que declararla con ARG para poder usarla.
ARG TARGETARCH

WORKDIR /src

# Capa de dependencias: solo el .csproj (aqui estan los paquetes NuGet). "dotnet restore" los descarga
# y queda en cache mientras no cambie el .csproj. "-a $TARGETARCH" restaura para la arquitectura destino.
COPY backend/src/ProyectoDisco.Api/ProyectoDisco.Api.csproj backend/src/ProyectoDisco.Api/
RUN dotnet restore backend/src/ProyectoDisco.Api/ProyectoDisco.Api.csproj -a $TARGETARCH

# Codigo fuente de la API (sin bin/obj/wwwroot locales: ver .dockerignore).
COPY backend/src/ProyectoDisco.Api/ backend/src/ProyectoDisco.Api/

# Publicar en Release, para la arquitectura destino, en /app:
#  * --no-restore: ya se restauro arriba.
#  * --self-contained false: "framework-dependent": solo nuestro codigo; el runtime de .NET viene en la imagen
#    final (aspnet). Asi la imagen es pequena y los parches de .NET llegan al actualizar la imagen base.
#  * -p:UseAppHost=false: no genera el ejecutable nativo; arrancamos con "dotnet ProyectoDisco.Api.dll".
RUN dotnet publish backend/src/ProyectoDisco.Api/ProyectoDisco.Api.csproj \
    -c Release -a $TARGETARCH --no-restore --self-contained false -p:UseAppHost=false -o /app

# ======================================================================================
# Etapa 3: imagen final (la unica que se publica)
# ======================================================================================
# Sin --platform: aqui SI se usa la arquitectura de destino (amd64 o arm64), porque esta es la imagen que
# se ejecutara en el servidor. Solo copia archivos, no ejecuta nada pesado (no hace falta emulacion lenta).
#
# Por que "aspnet:10.0-alpine":
#  * aspnet = solo el runtime de ASP.NET Core (sin SDK): ~100 MB con Alpine frente a ~220 MB de Debian.
#  * alpine incluye "wget" (busybox), que usa el HEALTHCHECK de docker-compose. Las variantes "chiseled"
#    (Ubuntu sin shell ni utilidades) son aun mas pequenas y seguras, pero no tienen con que comprobar la
#    salud desde dentro (la alternativa seria compilar un pequeno programa de healthcheck): para esta app
#    pesa mas la simplicidad.
#  * Alpine usa musl en vez de glibc y arranca en "modo invariante" de globalizacion (sin ICU): no afecta a
#    esta app (Npgsql y EF Core son codigo managed) y el servidor responde igual.
FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS final

WORKDIR /app

# Nuestro codigo publicado (etapa 2) y el frontend compilado (etapa 1). La API sirve wwwroot/ junto al
# ejecutable (ver Program.cs). Lo que NO se copia (SDK, node_modules, codigo fuente) se queda fuera.
# --chown: los archivos pasan a ser del usuario sin privilegios (APP_UID, definido por la imagen base).
COPY --from=backend-build --chown=$APP_UID:$APP_UID /app ./
COPY --from=frontend-build --chown=$APP_UID:$APP_UID /src/frontend/dist ./wwwroot

# Usuario sin privilegios: si alguien explotara un fallo de la app, no seria root dentro del contenedor.
# La imagen base de .NET 8+ ya trae el usuario "app" y la variable APP_UID. Los puertos > 1024 no requieren root.
USER $APP_UID

# Entorno de ejecucion. Se pueden sobrescribir al lanzar el contenedor (ver deploy/docker-compose.yml).
#  * ASPNETCORE_URLS: Kestrel escucha en el puerto 8080 en TODAS las interfaces DEL CONTENEDOR ("+").
#    No es peligroso: el puerto solo se publica al servidor en 127.0.0.1 (ver docker-compose.yml).
#  * ASPNETCORE_ENVIRONMENT=Production: carga appsettings.Production.json y desactiva OpenAPI/Scalar.
ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production

# EXPOSE solo DOCUMENTA el puerto; no lo publica (eso lo hace "ports:" en docker-compose.yml).
EXPOSE 8080

# No hay HEALTHCHECK aqui a proposito: la URL de salud depende de la ruta base (/aldo/api/health), que se
# configura al desplegar. El healthcheck vive en deploy/docker-compose.yml, junto a esa configuracion.

# "exec form" (corchetes): dotnet es el proceso principal y recibe las senales de parada (docker stop).
ENTRYPOINT ["dotnet", "ProyectoDisco.Api.dll"]
