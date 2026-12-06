#!/usr/bin/env bash
# deploy.sh: actualiza Proyecto Disco en el servidor. Vive en /srv/aldo (junto a docker-compose.yml y .env).
#
# Quien lo ejecuta: el servidor SSH, no una persona. En ~/.ssh/authorized_keys la clave de GitHub Actions
# lleva  command="/srv/aldo/deploy.sh",...  Eso se llama "forced command" (comando forzado): al entrar con
# esa clave, sshd ejecuta SIEMPRE este script y nada mas, diga lo que diga el cliente. Asi, aunque alguien
# robase la clave, solo podria lanzar un despliegue (ver docs/despliegue.md).
#
# El comando que el cliente pidio (si pidio alguno) llega en $SSH_ORIGINAL_COMMAND. Lo IGNORAMOS a
# proposito: ejecutarlo anularia la restriccion. (No hace falta ni mencionarlo; este comentario es solo aviso.)
#
# Tambien se puede ejecutar a mano:  /srv/aldo/deploy.sh

# -e: parar si un comando falla; -u: error si se usa una variable no definida;
# -o pipefail: una tuberia falla si falla cualquiera de sus partes.
set -euo pipefail

# Trabajar en la carpeta de este script (donde estan docker-compose.yml y .env), sin importar desde donde
# se invoque. Con SSH forzado el directorio actual seria el HOME del usuario.
cd "$(dirname "$(readlink -f "$0")")"

# Nombre del contenedor: debe coincidir con container_name de docker-compose.yml.
CONTAINER=proyecto-disco-app

echo "==> Descargando la imagen (la de APP_TAG; 'latest' por defecto)"
docker compose pull

echo "==> Recreando el contenedor si la imagen cambio"
docker compose up -d

# Esperar al healthcheck definido en docker-compose.yml (hasta ~2 min: 40 intentos x 3 s). La primera vez
# o tras una actualizacion con migraciones, la app tarda unos segundos en responder.
echo "==> Esperando a que la app este sana (healthy)"
for i in $(seq 1 40); do
  # Si el contenedor no existe todavia, inspect falla: "|| true" evita que set -e aborte el script.
  status=$(docker inspect --format '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null || true)
  echo "[$i] estado de salud: ${status:-desconocido}"
  if [ "$status" = "healthy" ]; then
    healthy=1
    break
  fi
  sleep 3
done

if [ "${healthy:-0}" != "1" ]; then
  echo "La app no llego a estar healthy tras el despliegue" >&2
  docker compose logs --no-color --tail=100 app >&2
  exit 1
fi

# Limpiar imagenes antiguas SOLO de este proyecto. "docker image prune" sin filtro borraria tambien las
# imagenes sin usar del resto de aplicaciones del servidor (las del amigo). Filtramos por la etiqueta que
# docker/metadata-action pone en nuestras imagenes: org.opencontainers.image.source = URL del repositorio
# de GitHub, tal cual (con sus mayusculas: Aldo514). Si algun dia el valor no coincidiera exactamente, el
# filtro no encontraria nada y simplemente no se borraria nada (falla hacia el lado seguro).
echo "==> Limpiando imagenes antiguas de Proyecto Disco"
docker image prune -f --filter "label=org.opencontainers.image.source=https://github.com/Aldo514/proyecto-disco"

echo "==> Despliegue terminado"
