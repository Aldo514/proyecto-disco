# Despliegue en el servidor (Docker + GitHub Actions)

Guía paso a paso para publicar Proyecto Disco en `https://chobos.es/aldo/`, en el servidor Linux (Hetzner) de un amigo. Está escrita para dos personas: **el autor** (que gestiona el repositorio y la app) y **el amigo** (que gestiona el servidor). Cada paso indica quién lo hace.

> Alternativa sin Docker: `scripts/publish.ps1` genera una carpeta lista para copiar y ejecutar con el runtime de ASP.NET Core 10 (ver `backend/README.md`, sección Producción). Esta guía es la vía con Docker, que es la elegida.

## 1. Qué es cada pieza

```
 Navegador
    |  HTTPS
    v
 Cloudflare            (CDN, certificado, HSTS, caché)
    |  HTTPS
    v
 nginx  (en el servidor, fuera de Docker)
    |  https://chobos.es/aldo/...  ->  http://127.0.0.1:5080/aldo/...   (conserva el prefijo)
    v
 +------------------ Docker (red "disco", 172.30.10.0/24) ------------------+
 |  contenedor  app   (API ASP.NET Core + frontend React)   puerto 8080     |
 |        |  Host=db                                                         |
 |        v                                                                  |
 |  contenedor  db    (PostgreSQL 17)   volumen "db_data" (los datos)        |
 +---------------------------------------------------------------------------+
```

Conceptos de Docker, en corto:

- **Imagen**: paquete inmutable con la app ya compilada y todo lo que necesita para ejecutarse. Se construye una vez (en GitHub Actions) y se ejecuta en cualquier servidor con Docker. El `Dockerfile` de la raíz la describe, con comentarios.
- **Contenedor**: una imagen en ejecución; un proceso aislado del resto del servidor. Se puede borrar y recrear sin perder datos.
- **Volumen**: carpeta persistente gestionada por Docker. Los datos de PostgreSQL viven en el volumen `db_data`; por eso se puede actualizar la app sin tocar la base de datos.
- **Red**: red virtual privada entre contenedores. Aquí hay una propia (`disco`) con subred fija; `app` encuentra la base de datos por el nombre `db`. PostgreSQL **no** se publica fuera de esa red.
- **Registro** (*registry*): almacén de imágenes. Usamos GitHub Container Registry (`ghcr.io/aldo514/proyecto-disco`). La imagen no contiene secretos (solo código); la configuración secreta va en el `.env` del servidor.
- **Docker Compose**: describe varios contenedores en un archivo (`deploy/docker-compose.yml`) y los arranca juntos.

Y de GitHub Actions:

- **Workflow**: archivo YAML en `.github/workflows/` con lo que se ejecuta y cuándo. Hay dos:
  - `ci.yml`: en cada push y PR compila el backend y comprueba tipos, lint y build del frontend.
  - `docker.yml`: en PR y ramas `feat/**` construye la imagen (x86 y ARM) y hace una **prueba de humo** (levanta compose con una BD de prueba y comprueba health, SPA, 401, 404, registro, login y cookie). En `main`, además, publica la imagen en GHCR (`latest` y `sha-<commit>`) y **despliega** por SSH.
- **Secret**: valor cifrado guardado en GitHub (Settings > Secrets and variables > Actions) que los workflows pueden usar sin que aparezca en el código ni en los logs.

El prefijo `/aldo` aparece en tres sitios y debe coincidir: `VITE_BASE_PATH` (se fija al compilar la imagen, por defecto `/aldo/` en el `Dockerfile`), `App__PathBase` (`.env`) y el `location /aldo/` de nginx.

## 2. Preparar el servidor (lo hace el amigo)

Requisitos: Docker Engine con el plugin Compose v2 (`docker compose version`) y nginx.

**2.1. Usuario y carpeta**

```bash
sudo adduser aldo                      # usuario para el despliegue (sin sudo)
sudo usermod -aG docker aldo           # permite usar Docker (ver aviso)
sudo mkdir -p /srv/aldo
sudo chown aldo:aldo /srv/aldo
```

> **Aviso de seguridad:** pertenecer al grupo `docker` equivale casi a ser root en el servidor (quien controla Docker puede montar el disco entero en un contenedor). Es lo habitual para despliegues, pero por eso la clave SSH de despliegue debe protegerse bien. Alternativa si el amigo prefiere no dar ese poder: **Docker rootless** (cada usuario ejecuta su propio daemon Docker sin privilegios; ver la documentación oficial "Run the Docker daemon as a non-root user"). Tiene limitaciones (por ejemplo, puertos < 1024 y algo de rendimiento de red), pero aquí solo usamos el 5080 en loopback y funcionaría. Si se usa rootless, el usuario `aldo` tendrá su propio Docker y no verá los contenedores del amigo.

**2.2. Clave pública de despliegue.** El autor genera el par de claves (sección 3) y le envía **solo la parte pública** (`.pub`). El amigo la añade:

```bash
sudo -u aldo mkdir -p -m 700 /home/aldo/.ssh
echo "ssh-ed25519 AAAA... proyecto-disco-deploy" | sudo -u aldo tee -a /home/aldo/.ssh/authorized_keys
sudo chmod 600 /home/aldo/.ssh/authorized_keys
```

**2.3. nginx.** Añadir en el `server { ... }` de `chobos.es` el bloque del `backend/README.md` (sección "Ejemplo de nginx"):

```nginx
location /aldo/ {
    proxy_pass http://127.0.0.1:5080;          # SIN barra final: se conserva /aldo/...
    proxy_http_version 1.1;
    proxy_set_header Host              $host;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;   # si Cloudflare->nginx va por HTTP: usa https fijo o $http_x_forwarded_proto
    proxy_set_header CF-Connecting-IP  $http_cf_connecting_ip;
    client_max_body_size 5m;
    proxy_read_timeout   60s;
}
location = /aldo { return 301 /aldo/; }
```

Luego `sudo nginx -t && sudo systemctl reload nginx`. nginx llega al contenedor por `127.0.0.1:5080`; el `docker-compose.yml` publica ese puerto **solo en loopback** (`127.0.0.1:5080:8080`): con `5080:8080` Docker abriría el puerto a todo internet y se saltaría el firewall (ufw), permitiendo entrar sin pasar por Cloudflare.

**2.4. Cloudflare.** Crear una *Cache Rule*: para `chobos.es/aldo/api/*` => **Bypass cache** (son respuestas por usuario; cachearlas filtraría datos entre cuentas). `/aldo/assets/*` puede cachearse. No forzar TTL largos sobre `index.html` ni `sw.js`.

**2.5. Docker y espacio.** Los logs de los contenedores rotan solos (10 MB x 3 archivos cada uno, configurado en compose), y el despliegue ejecuta `docker image prune -f`. El volumen de la base de datos y las copias de seguridad son lo único que crece.

## 3. Claves SSH de despliegue (lo hace el autor, en Windows)

GitHub Actions entrará al servidor con una clave **dedicada** a esto (no tu clave personal).

```powershell
ssh-keygen -t ed25519 -f $HOME\.ssh\proyecto-disco-deploy -C proyecto-disco-deploy
```

(Puedes dejar la passphrase vacía: Actions no puede escribirla.) Genera dos archivos:

| Archivo | Qué es | A dónde va |
|---|---|---|
| `proyecto-disco-deploy.pub` | Clave **pública** | Se la envías al amigo (puede ir por chat) para su `authorized_keys` |
| `proyecto-disco-deploy` | Clave **privada** | **Solo** al secret `DEPLOY_SSH_KEY` de GitHub. Nunca la pegues en chats, issues ni archivos del repositorio |

Cómo ver cada una: `Get-Content $HOME\.ssh\proyecto-disco-deploy.pub` y `Get-Content $HOME\.ssh\proyecto-disco-deploy -Raw` (esta última se copia entera, incluidas las líneas `-----BEGIN/END-----`, y se pega en el secret).

**known_hosts (huella del servidor).** Para que Actions no se conecte a un impostor, se le da la huella pública del servidor. Desde tu PC (sustituye host y puerto):

```powershell
ssh-keyscan -p 22 -t ed25519 IP_O_HOST_DEL_SERVIDOR
```

Salida: una línea `host ssh-ed25519 AAAA...`. Cópiala entera al secret `DEPLOY_KNOWN_HOSTS`. Para verificar que es la huella correcta (y no un ataque en ese momento), pídele al amigo que ejecute en el servidor `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` y compara con `ssh-keygen -lf` de lo que obtuviste.

## 4. Primer arranque manual (autor y amigo)

Primero hace falta que exista la imagen en GHCR: hay que fusionar a `main` (o ejecutar el workflow en `main`) para que se publique. Después:

**4.1. Visibilidad del paquete.** En GitHub > tu perfil > Packages > `proyecto-disco` > Package settings: si el repositorio es público, puedes poner el paquete como **público** (la imagen no tiene secretos) y el servidor no necesitará credenciales. Si lo dejas privado, en el servidor hay que hacer una vez `docker login ghcr.io -u Aldo514` con un *Personal Access Token* con permiso solo `read:packages`.

**4.2. Copiar la configuración al servidor** (desde el repositorio, en tu PC):

```powershell
scp deploy/docker-compose.yml deploy/.env.example aldo@SERVIDOR:/srv/aldo/
```

**4.3. Crear el `.env` en el servidor** (lo rellena el autor por SSH; **no se sube a git**):

```bash
ssh aldo@SERVIDOR
cd /srv/aldo
cp .env.example .env
chmod 600 .env
nano .env
```

Rellena: `POSTGRES_PASSWORD` (genera una con `openssl rand -hex 24` y repítela dentro de `ConnectionStrings__Default`), `Discogs__ConsumerKey/ConsumerSecret`, `Owner__Email` (el email con el que te registrarás) y comprueba `App__FrontendUrl=https://chobos.es/aldo`.

**4.4. Arrancar:**

```bash
cd /srv/aldo
docker compose pull
docker compose up -d
docker compose ps            # app y db deben aparecer "healthy" en un minuto
curl -i http://127.0.0.1:5080/aldo/api/health     # 200 {"status":"ok"}
```

Al arrancar, la app crea las tablas (migraciones automáticas). Abre `https://chobos.es/aldo/`.

**4.5. Secrets de GitHub para el despliegue automático** (Settings > Secrets and variables > Actions):

| Secret | Valor |
|---|---|
| `DEPLOY_HOST` | IP o nombre del servidor |
| `DEPLOY_PORT` | Puerto SSH (22 si no se cambió) |
| `DEPLOY_USER` | `aldo` |
| `DEPLOY_SSH_KEY` | Contenido de la clave **privada** |
| `DEPLOY_KNOWN_HOSTS` | La línea de `ssh-keyscan` |

Y en la pestaña **Variables**: `DEPLOY_ENABLED` = `true`. Mientras esa variable no exista, el job `deploy` se salta (aparece gris, sin error): `secrets` no se puede usar en el `if` de un job, pero `vars` sí, por eso se usa una variable como interruptor.

A partir de aquí, cada fusión a `main` publica la imagen y actualiza el servidor.

## 5. Día a día

```bash
cd /srv/aldo
docker compose ps                         # estado y salud
docker compose logs -f app                # logs de la app en vivo (Ctrl+C para salir)
docker compose logs --tail=100 db         # últimos logs de la base de datos
docker compose restart app                # reiniciar solo la app
```

**Actualizar a mano** (lo mismo que hace Actions): `docker compose pull && docker compose up -d && docker image prune -f`.

**Volver a una versión anterior.** Cada publicación crea un tag `sha-<7 caracteres del commit>` (visible en GitHub > Packages). Edita `.env`, pon `APP_TAG=sha-1a2b3c4` y ejecuta `docker compose up -d`. Para volver a seguir `main`: `APP_TAG=latest`. (Ojo: si una versión nueva aplicó migraciones de la base de datos, volver a una app antigua puede no ser compatible; en ese caso, restaura también una copia de seguridad.)

## 6. Copias de seguridad de la base de datos

Una copia manual (formato comprimido de `pg_dump`):

```bash
cd /srv/aldo
mkdir -p backups
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > backups/manual-$(date +%F).dump
```

Automática con cron: crea `/srv/aldo/backup.sh`:

```bash
#!/bin/sh
set -eu
cd /srv/aldo
mkdir -p backups
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "backups/proyecto_disco_$(date +%F).dump"
# Rotación: borra las copias de más de 14 días
find backups -name 'proyecto_disco_*.dump' -mtime +14 -delete
```

```bash
chmod +x /srv/aldo/backup.sh
crontab -e        # añade la línea:
0 4 * * * /srv/aldo/backup.sh >> /srv/aldo/backups/backup.log 2>&1
```

(Todos los días a las 4:00.) Una copia en el mismo disco no protege de un fallo del disco o del servidor: de vez en cuando, descarga una a tu PC con `scp aldo@SERVIDOR:/srv/aldo/backups/ARCHIVO.dump .`.

**Restaurar** una copia (para la app, restaura y vuelve a arrancarla):

```bash
cd /srv/aldo
docker compose stop app
docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < backups/ARCHIVO.dump
docker compose start app
```

## 7. Migrar la colección actual (PostgreSQL local de Windows -> servidor)

Se migra la **base de datos completa**: incluye los usuarios, los discos y la tabla `DataProtectionKeys`. Esa tabla importa: las claves con las que la app **cifra** la cookie de sesión y, sobre todo, los **tokens de Discogs** de cada usuario. Si se restaura con ellas, esos tokens siguen siendo legibles y no hace falta volver a vincular Discogs. Si en cambio solo se copiaran los discos y los usuarios se registraran de nuevo, habría que vincular Discogs otra vez y los discos antiguos solo pasarían al `Owner__Email`.

1. **En tu PC** (PowerShell; ajusta la ruta de PostgreSQL; te pide la contraseña de `disco_app`):

   ```powershell
   & "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -h localhost -U disco_app -Fc --no-owner --no-acl -f coleccion.dump proyecto_disco
   scp coleccion.dump aldo@SERVIDOR:/srv/aldo/
   ```

   (Conviene que tu BD local tenga todas las migraciones aplicadas: `dotnet ef database update`. Si el servidor tiene más migraciones, la app las aplica al arrancar.)

2. **En el servidor**, con el sistema ya arrancado una vez (sección 4):

   ```bash
   cd /srv/aldo
   docker compose stop app
   docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < coleccion.dump
   docker compose start app
   rm coleccion.dump        # contiene usuarios y hashes: no la dejes por ahí
   ```

3. Entra en `https://chobos.es/aldo/` con tu **mismo email y contraseña** de local. Las contraseñas se migran como hash, así que no cambian.

## 8. Discogs: URL de callback

La vinculación por OAuth usa como callback `https://chobos.es/aldo/api/discogs/callback` (se envía en cada petición, a partir de `App__FrontendUrl`). Si en la ficha de tu aplicación en discogs.com (Settings > Developers) hay una URL de callback fijada, actualízala a esa. Si no hay ninguna, no hace falta hacer nada.

## 9. Problemas habituales

| Síntoma | Qué mirar |
|---|---|
| 502 de nginx | `docker compose ps` (¿app healthy?) y `curl http://127.0.0.1:5080/aldo/api/health` en el servidor |
| `app` se reinicia sin parar | `docker compose logs app`: suele ser la cadena de conexión o la contraseña distinta de `POSTGRES_PASSWORD` (esa solo se aplica al crear el volumen; cambiarla después en `.env` no cambia la de la BD existente) |
| Todos los visitantes comparten el límite de intentos | La app no confía en el proxy: la red de `docker-compose.yml` y `Proxy__KnownNetworks` deben coincidir; `docker network inspect proyecto-disco_disco` |
| La subred 172.30.10.0/24 ya existe | Elige otra libre y cámbiala en `ipam` y en `Proxy__KnownNetworks` |
| `docker compose pull` pide login / `denied` | El paquete de GHCR es privado: ver 4.1 |
| El job `deploy` sale gris | Falta la variable `DEPLOY_ENABLED=true` (es lo esperado hasta que esté todo configurado) |
| El job `deploy` falla en SSH | Revisa `DEPLOY_*`; "Host key verification failed" = `DEPLOY_KNOWN_HOSTS` no coincide con el servidor |
