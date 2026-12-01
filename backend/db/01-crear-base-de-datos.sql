-- Crea el usuario y la base de datos de la aplicación.
-- Ejecútalo UNA sola vez como superusuario:
--     psql -U postgres -f db/01-crear-base-de-datos.sql
-- Después ponle contraseña al usuario (no la escribas en este archivo):
--     psql -U postgres -c "\password disco_app"

-- Usuario propio para la app, sin privilegios de administración.
CREATE ROLE disco_app WITH LOGIN;

-- La base de datos pertenece a disco_app, así EF Core puede crear tablas y aplicar migraciones.
CREATE DATABASE proyecto_disco OWNER disco_app ENCODING 'UTF8';
