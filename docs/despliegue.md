# Despliegue en el servidor (Docker + GitHub Actions)

Guía paso a paso para publicar Proyecto Disco en `https://chobos.es/aldo/`, en el servidor Linux (VPS) de un amigo. Está escrita para dos personas: **el autor** (que gestiona el repositorio y la app) y **el amigo** (que gestiona el servidor). Cada paso indica quién lo hace.

> Alternativa sin Docker: `scripts/publish.ps1` genera una carpeta lista para copiar y ejecutar con el runtime de ASP.NET Core 10 (ver `backend/README.md`, sección Producción). Esta guía es la vía con Docker, que es la elegida.

## 1. Arquitectura

```
Navegador --HTTPS--> Cloudflare --> nginx_proxy_manager ── /aldo/ ──► proyecto-disco-app:8080 (front + API) ──► postgres_db (PostgreSQL 15 compartido)
                                                         ── resto ──► chobos_frontend (web estática del amigo)
```

Todo lo que hay a la derecha de Cloudflare son **contenedores Docker conectados a la misma red externa, `iot_red_global`** (subred `172.18.0.0/16`). Dentro de una red Docker los contenedores se encuentran por su **nombre**: por eso Nginx Proxy Manager reenvía a `proyecto-disco-app` y la app se conecta a `postgres_db`.

Qué se reutiliza del amigo y qué es nuestro:

| Pieza | De quién | Notas |
|---|---|---|
| Cloudflare, Nginx Proxy Manager (NPM), `chobos_frontend` | Amigo | Solo añadimos una *Custom location* en NPM |
| `postgres_db` (PostgreSQL 15) | Amigo | Compartido: nosotros solo tenemos **una base y un rol propios** (`proyecto_disco`) |
| `proyecto-disco-app` | Nuestro | Imagen `ghcr.io/aldo514/proyecto-disco`, sin puertos publicados |

Conceptos de Docker, en corto:

- **Imagen**: paquete inmutable con la app ya compilada. Se construye una vez (en GitHub Actions) y se ejecuta en cualquier servidor con Docker. El `Dockerfile` de la raíz la describe.
- **Contenedor**: una imagen en ejecución; un proceso aislado del resto del servidor. Se puede borrar y recrear sin perder datos (los datos viven en PostgreSQL).
- **Red**: red virtual privada entre contenedores. `iot_red_global` es **externa**: la crearon los proyectos del amigo y nuestro `docker-compose.yml` solo se une a ella.
- **Puertos publicados**: nuestro contenedor **no publica ninguno** (no hay `ports:`). Solo se llega a él por la red del proxy. Así nadie puede entrar por `IP:puerto` saltándose Cloudflare (y Docker, al publicar puertos, se salta el firewall `ufw`).
- **Registro** (*registry*): almacén de imágenes. Usamos GitHub Container Registry (`ghcr.io`). La imagen no contiene secretos; la configuración secreta va en el `.env` del servidor.
- **Docker Compose**: describe los contenedores en un archivo (`deploy/docker-compose.yml`) y los arranca con `docker compose up -d`.

Y de GitHub Actions:

- **Workflow**: archivo YAML en `.github/workflows/` con lo que se ejecuta y cuándo. Hay dos:
  - `ci.yml`: en cada push y PR compila el backend y comprueba tipos, lint y build del frontend.
  - `docker.yml`: en PR y ramas `feat/**` construye la imagen (x86 y ARM) y hace una **prueba de humo** (simula el servidor con `deploy/docker-compose.ci.yml`: una red `ci_proxy` y un `postgres_db` de prueba; comprueba health, SPA, 401, 404, registro, login y cookie). En `main`, además, publica la imagen en GHCR (`latest` y `sha-<commit>`) y **despliega** por SSH.
- **Secret**: valor cifrado guardado en GitHub (Settings > Secrets and variables > Actions) que los workflows usan sin que aparezca en el código ni en los logs.

El prefijo `/aldo` aparece en tres sitios y debe coincidir: `VITE_BASE_PATH` (se fija al compilar la imagen, por defecto `/aldo/`), `App__PathBase` (`.env`) y la *location* `/aldo/` de NPM.

### Cómo se despliega (resumen)

1. Se fusiona a `main` → Actions construye y publica la imagen.
2. Actions se conecta por SSH al servidor con una **clave restringida**. El servidor ignora cualquier comando que se le mande y ejecuta siempre `/srv/aldo/deploy.sh`.
3. `deploy.sh` hace `docker compose pull` + `up -d`, espera a que la app esté *healthy* y borra solo nuestras imágenes antiguas.

Esto es independiente del GitHub Action con el que el amigo despliega su web estática (rsync a `/opt/chobos`). La carpeta `aldo/` de su repositorio **deja de usarse**.

## 2. Lo que hace el amigo, una sola vez

### 2.1. Base de datos (en `postgres_db`)

Crear el rol y la base propios (elige una contraseña larga **solo con letras y números**, p. ej. `openssl rand -hex 24`; el autor la necesitará para su `.env`):

```bash
docker exec -it postgres_db psql -U <superusuario>
```

```sql
CREATE ROLE proyecto_disco LOGIN PASSWORD 'LA_CONTRASENA';
CREATE DATABASE proyecto_disco OWNER proyecto_disco;
\q
```

- Desde PostgreSQL 15 el rol `public` ya no puede crear tablas en el esquema `public` de cada base, **pero el propietario de la base sí**. Como `proyecto_disco` es dueño de su base, la app puede crear sus tablas. Las **migraciones las crea la propia app al arrancar** (`Database__MigrateOnStartup=true`): no hay que ejecutar ningún SQL más.
- El rol solo tiene acceso a su base: no toca las demás bases del contenedor.

Comprobar si `postgres_db` está en la red `iot_red_global` (si no, la app no podrá resolver su nombre):

```bash
docker inspect postgres_db --format '{{json .NetworkSettings.Networks}}'
```

Si en el resultado no aparece `iot_red_global`, conectarlo (no reinicia el contenedor):

```bash
docker network connect iot_red_global postgres_db
```

Esa conexión se pierde si se **recrea** el contenedor (p. ej. con `docker compose up` de sus propios archivos) salvo que se añada la red también en el `docker-compose.yml` del amigo: conviene hacerlo.

### 2.2. Nginx Proxy Manager

En el *Proxy Host* de `chobos.es`, pestaña **Custom locations** > *Add location*:

| Campo | Valor |
|---|---|
| Define location | `/aldo/` |
| Scheme | `http` |
| Forward Hostname / IP | `proyecto-disco-app` |
| Forward Port | `8080` |

Importante: **no** añadir ruta en el reenvío (el campo Forward Hostname no lleva `/algo`). Así NPM conserva el prefijo y la app recibe `/aldo/...`, que es lo que espera.

Opcional, en el engranaje de esa location (configuración avanzada): `client_max_body_size 5m;` (la API solo recibe JSON pequeño).

La SPA y el health viven bajo `/aldo/` (`/aldo/api/health`). Si alguien entra en `https://chobos.es/aldo` (sin barra final) puede no coincidir con la location. Para redirigirlo, en la pestaña **Advanced** del Proxy Host (configuración personalizada de Nginx):

```nginx
location = /aldo { return 301 /aldo/; }
```

**Cloudflare:** crear una *Cache Rule*: para `chobos.es/aldo/api/*` => **Bypass cache** (son respuestas por usuario; cachearlas filtraría datos entre cuentas). `/aldo/assets/*` puede cachearse. No forzar TTL largos sobre `index.html` ni `sw.js`.

### 2.3. Usuario de despliegue y clave restringida

```bash
sudo adduser aldo                      # usuario para el despliegue (sin sudo)
sudo usermod -aG docker aldo           # permite usar Docker
sudo mkdir -p /srv/aldo
sudo chown aldo:aldo /srv/aldo
```

> **Aviso:** pertenecer al grupo `docker` equivale casi a ser root (quien controla Docker puede montar el disco entero en un contenedor). Por eso la clave SSH de despliegue **no da una shell**: está restringida a ejecutar un único script (ver abajo). Así, aunque se filtrase la clave, solo permitiría lanzar un despliegue.

En `/srv/aldo` deben estar (los copia el autor, sección 3.3): `docker-compose.yml`, `deploy.sh` (`chmod 750`) y `.env` (`chmod 600`).

**La clave pública.** El autor genera el par (sección 3.1) y le envía **solo la parte pública**. El amigo añade a `/home/aldo/.ssh/authorized_keys` esta línea **exacta** (sustituyendo la clave por la recibida):

```
command="/srv/aldo/deploy.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty ssh-ed25519 AAAA...clave-publica... github-deploy-proyecto-disco
```

```bash
sudo -u aldo mkdir -p -m 700 /home/aldo/.ssh
sudo -u aldo nano /home/aldo/.ssh/authorized_keys      # pegar la línea
sudo chmod 600 /home/aldo/.ssh/authorized_keys
```

Qué significa cada opción:

- `command="/srv/aldo/deploy.sh"`: al entrar con esta clave, sshd ejecuta **siempre** ese script y **ignora** el comando que pida el cliente (queda en la variable `SSH_ORIGINAL_COMMAND`, que el script no usa). No se puede abrir una shell con ella.
- `no-port-forwarding`: no permite usar la conexión como túnel hacia otros puertos/redes del servidor.
- `no-X11-forwarding`: sin reenvío de ventanas gráficas.
- `no-agent-forwarding`: no reenvía el agente SSH del cliente.
- `no-pty`: no asigna terminal interactiva (no hace falta y evita usos interactivos).

**`DEPLOY_KNOWN_HOSTS` de forma segura.** Para que Actions no se conecte a un impostor se le da la huella pública del servidor. El autor la obtiene desde su PC (ajusta host y puerto):

```powershell
ssh-keyscan -p 22 -t ed25519 IP_O_HOST_DEL_SERVIDOR
```

Salida: una línea `host ssh-ed25519 AAAA...`. Para verificar que no es la de un atacante en ese momento, el amigo ejecuta **en el servidor** `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` y el autor compara esa huella con la de lo obtenido: `ssh-keyscan ... | ssh-keygen -lf -`. Si coinciden, esa línea se copia entera al secret `DEPLOY_KNOWN_HOSTS`.

### 2.4. Aviso de seguridad (breve)

- Según `docker ps`, `postgres_db` **publica `0.0.0.0:5432` a Internet**, y Docker se salta `ufw`: cualquiera en Internet puede intentar conectarse a la base. Recomendación: quitar la publicación (nuestra app no la necesita: entra por la red Docker) o limitarla a `127.0.0.1:5432:5432`.
- Si alguien accede directamente a la IP del servidor saltándose Cloudflare, podría falsear `CF-Connecting-IP`. Solo afecta al **límite de intentos del login** (cada petición podría parecer de una IP distinta). Mitigación opcional: aceptar solo IPs de Cloudflare en el firewall del servidor.

## 3. Lo que hace el autor

### 3.1. Claves SSH de despliegue (en Windows)

GitHub Actions entrará al servidor con una clave **dedicada** a esto (no tu clave personal).

```powershell
ssh-keygen -t ed25519 -f $HOME\.ssh\proyecto_disco_deploy -C github-deploy-proyecto-disco
```

(La passphrase puede quedar vacía: Actions no puede escribirla.) Genera dos archivos:

| Archivo | Qué es | A dónde va |
|---|---|---|
| `proyecto_disco_deploy.pub` | Clave **pública** | Se la envías al amigo (puede ir por chat) para su `authorized_keys` |
| `proyecto_disco_deploy` | Clave **privada** | **Solo** al secret `DEPLOY_SSH_KEY` de GitHub. Nunca la pegues en chats, issues ni archivos del repositorio |

Para verlas: `Get-Content $HOME\.ssh\proyecto_disco_deploy.pub` y `Get-Content $HOME\.ssh\proyecto_disco_deploy -Raw` (esta última se copia entera, con las líneas `-----BEGIN/END-----`).

### 3.2. Secrets y variable de GitHub

Settings > Secrets and variables > Actions:

| Secret | Valor |
|---|---|
| `DEPLOY_HOST` | IP o nombre del servidor |
| `DEPLOY_PORT` | Puerto SSH (22 si no se cambió) |
| `DEPLOY_USER` | `aldo` |
| `DEPLOY_SSH_KEY` | Contenido de la clave **privada** |
| `DEPLOY_KNOWN_HOSTS` | La línea de `ssh-keyscan` (verificada, sección 2.3) |

Y en la pestaña **Variables**: `DEPLOY_ENABLED` = `true`. Mientras no exista, el job `deploy` se salta (sale gris, sin error): `secrets` no se puede usar en el `if` de un job, pero `vars` sí, por eso se usa una variable como interruptor.

### 3.3. Visibilidad del paquete y primer arranque

Primero hace falta que la imagen exista en GHCR: fusiona a `main` (el workflow la publica; el job `deploy` fallará o se saltará si aún no está todo listo, es normal).

**Visibilidad.** En GitHub > tu perfil > Packages > `proyecto-disco` > Package settings: pon el paquete como **público** (la imagen no tiene secretos) y el servidor no necesitará credenciales. Si lo dejas privado, en el servidor hay que hacer una vez `docker login ghcr.io -u Aldo514` con un *Personal Access Token* con permiso solo `read:packages`.

**Copiar la configuración** (desde el repositorio, en tu PC):

```powershell
scp deploy/docker-compose.yml deploy/deploy.sh deploy/.env.example aldo@SERVIDOR:/srv/aldo/
```

**Crear el `.env`** en el servidor (no se sube a git):

```bash
ssh aldo@SERVIDOR          # con tu clave personal, o pídele al amigo que te dé acceso puntual
cd /srv/aldo
chmod 750 deploy.sh
cp .env.example .env
chmod 600 .env
nano .env
```

Rellena: la contraseña dentro de `ConnectionStrings__Default` (la que el amigo puso al crear el rol), `Discogs__ConsumerKey/ConsumerSecret`, `Owner__Email` y comprueba `PROXY_NETWORK`, `PROXY_KNOWN_NETWORKS` (`docker network inspect iot_red_global --format '{{range .IPAM.Config}}{{.Subnet}}{{end}}'`) y `App__FrontendUrl=https://chobos.es/aldo`.

> La clave de despliegue restringida **no** sirve para este paso (solo ejecuta `deploy.sh`). Se necesita acceso normal del amigo o del autor al usuario `aldo` (o que el amigo copie los archivos).

**Arrancar a mano la primera vez:**

```bash
cd /srv/aldo
docker compose pull
docker compose up -d
docker compose ps                  # proyecto-disco-app debe aparecer "healthy" en un minuto
docker exec proyecto-disco-app wget -q -O - http://127.0.0.1:8080/aldo/api/health     # {"status":"ok"}
```

Al arrancar, la app crea las tablas (migraciones). Abre `https://chobos.es/aldo/`. A partir de aquí, cada fusión a `main` actualiza el servidor sola.

## 4. Migrar la colección local (PostgreSQL 17) al servidor (PostgreSQL 15)

Se copian **solo los datos** (el esquema ya lo habrá creado la app con sus migraciones). Incluye usuarios, discos y la tabla `DataProtectionKeys`: son las claves con las que la app cifra la cookie de sesión y los **tokens de Discogs** de cada usuario. Si se copian, esos tokens y sesiones siguen siendo válidos y no hace falta volver a vincular Discogs.

1. **Arranca primero la app en el servidor** (sección 3.3) para que las migraciones creen las tablas.
2. **En tu PC** (PowerShell; ajusta la ruta de PostgreSQL y el usuario/base locales; te pedirá la contraseña):

   ```powershell
   & "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -h localhost --data-only --no-owner --no-privileges --exclude-table=__EFMigrationsHistory -U <usuario> -d <base_local> -f datos.sql
   ```

   `--exclude-table=__EFMigrationsHistory`: el historial de migraciones ya lo escribió la app en el servidor; copiarlo daría conflictos.
3. **Edita `datos.sql`** y borra la línea `SET transaction_timeout = 0;` (la añade `pg_dump` 17 y **no existe en PostgreSQL 15**; si la dejas, la importación del paso 4 se cancela entera, porque se detiene ante cualquier error).
4. **Copia al servidor** (con acceso normal, no la clave restringida) e importa:

   ```powershell
   scp datos.sql aldo@SERVIDOR:/srv/aldo/
   ```

   ```bash
   cd /srv/aldo
   docker compose stop          # la app parada no escribe nada mientras se importa
   # Al arrancar, la app puede haber creado YA su propia clave de Data Protection: se borra para que
   # no choque (mismo Id) con las que vienen de tu PC.
   docker exec postgres_db psql -U proyecto_disco -d proyecto_disco -c 'TRUNCATE "DataProtectionKeys";'
   # --single-transaction + ON_ERROR_STOP: o se importa TODO o NADA (si algo falla, la base queda como estaba).
   docker exec -i postgres_db psql -U proyecto_disco -d proyecto_disco --single-transaction -v ON_ERROR_STOP=1 < datos.sql
   docker compose start         # la app arranca leyendo las claves importadas
   ```

   Con `ON_ERROR_STOP` cualquier error cancela la importación, así que el paso 3 (borrar `SET transaction_timeout`) aquí **sí** es obligatorio.

5. **Borra el volcado** en ambos sitios (`rm datos.sql` y `Remove-Item datos.sql`): contiene datos personales (emails, hashes de contraseñas, tokens cifrados).
6. Entra en `https://chobos.es/aldo/` con tu **mismo email y contraseña** de local (las contraseñas se migran como hash).

Si la importación falla a medias, el modo seguro es vaciar y repetir: pídele al amigo `DROP DATABASE proyecto_disco; CREATE DATABASE proyecto_disco OWNER proyecto_disco;`, arranca la app para recrear el esquema y vuelve al paso 2.

## 5. Día a día

```bash
cd /srv/aldo
docker compose ps                         # estado y salud
docker compose logs -f app                # logs de la app en vivo (Ctrl+C para salir)
docker compose restart app                # reiniciar solo la app
```

**Actualizar a mano** (lo mismo que hace Actions): `/srv/aldo/deploy.sh`.

**Volver a una versión anterior.** Cada publicación crea un tag `sha-<7 caracteres del commit>` (visible en GitHub > Packages). Edita `.env`, pon `APP_TAG=sha-1a2b3c4` y ejecuta `docker compose up -d`. Para volver a seguir `main`: `APP_TAG=latest`. Ojo: mientras `APP_TAG` esté fijado, `deploy.sh` desplegará esa misma versión. Además, si una versión nueva aplicó migraciones, volver a una app antigua puede no ser compatible; en ese caso restaura también una copia de seguridad.

## 6. Copias de seguridad

Una copia manual (PostgreSQL 15 desde dentro del contenedor, versión coincidente con el servidor):

```bash
mkdir -p /srv/aldo/backups
docker exec postgres_db pg_dump -U proyecto_disco -d proyecto_disco | gzip > /srv/aldo/backups/proyecto_disco_$(date +%F).sql.gz
```

(Puede pedir la contraseña del rol si el contenedor no confía en las conexiones locales; en ese caso usa `docker exec -e PGPASSWORD=... postgres_db pg_dump ...`, sin dejar la contraseña en el historial compartido.)

Automática con cron (opcional), todos los días a las 4:00 con rotación de 14 días: `crontab -e` del usuario `aldo` y añade

```
0 4 * * * docker exec postgres_db pg_dump -U proyecto_disco -d proyecto_disco | gzip > /srv/aldo/backups/proyecto_disco_$(date +\%F).sql.gz && find /srv/aldo/backups -name 'proyecto_disco_*.sql.gz' -mtime +14 -delete
```

(En cron el `%` se escribe `\%`.) Una copia en el mismo disco no protege de un fallo del servidor: descarga alguna de vez en cuando con `scp`.

**Restaurar** (para la app, restaura sobre una base vacía y vuelve a arrancarla):

```bash
cd /srv/aldo
docker compose stop app
gunzip -c backups/ARCHIVO.sql.gz | docker exec -i postgres_db psql -U proyecto_disco -d proyecto_disco
docker compose start app
```

(La base debe estar vacía: recréala antes con `DROP DATABASE` / `CREATE DATABASE ... OWNER proyecto_disco`, con un superusuario.)

## 7. Discogs: URL de callback

La vinculación por OAuth usa como callback `https://chobos.es/aldo/api/discogs/callback` (se envía en cada petición, a partir de `App__FrontendUrl`). Si en tu aplicación de discogs.com (Settings > Developers) hay una URL de callback fijada, actualízala. Si no hay ninguna, no hace falta nada.

## 8. Problemas habituales

| Síntoma | Qué mirar |
|---|---|
| 502 de NPM | El proxy no ve el contenedor: ¿`proyecto-disco-app` está en `iot_red_global`? (`docker inspect proyecto-disco-app --format '{{json .NetworkSettings.Networks}}'`). ¿Está *healthy*? (`docker compose ps`). ¿Forward Hostname/Port bien escritos en la location? |
| `docker compose up` dice "network iot_red_global not found" | `PROXY_NETWORK` en `.env` no coincide con una red existente (`docker network ls`) |
| App *unhealthy* o reiniciándose | `docker compose logs app`: casi siempre es la conexión a la base. ¿Está `postgres_db` en la misma red? (ver 2.1). ¿Contraseña, rol y base correctos? Probar: `docker exec postgres_db psql -U proyecto_disco -d proyecto_disco -c "select 1"` |
| `permission denied for schema public` | La base no es propiedad de `proyecto_disco` (ver 2.1: `OWNER proyecto_disco`) |
| Todos los visitantes comparten el límite de intentos / cookie sin `Secure` | La app no confía en el proxy: `PROXY_KNOWN_NETWORKS` debe contener la subred de `iot_red_global` |
| `docker compose pull` pide login / `denied` | El paquete de GHCR es privado: ver 3.3 |
| El job `deploy` sale gris | Falta la variable `DEPLOY_ENABLED=true` (esperado hasta que esté todo listo) |
| El job `deploy` falla en SSH | "Host key verification failed" = `DEPLOY_KNOWN_HOSTS` no coincide con el servidor. "Permission denied (publickey)" = la clave pública no está en `authorized_keys` o la privada del secret no es su pareja. Si conecta y falla después, el error es el de `deploy.sh` (aparece en el log) |
| `deploy.sh` no se ejecuta ("Permission denied") | `chmod 750 /srv/aldo/deploy.sh` y que pertenezca al usuario `aldo`; los finales de línea deben ser LF (el repositorio lo fuerza con `.gitattributes`) |
