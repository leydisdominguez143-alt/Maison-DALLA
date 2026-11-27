# API y PostgreSQL

El backend usa PostgreSQL mediante `pg`. Crea una base de datos PostgreSQL y
copia `.env.example` a `server/.env`. No compartas ni subas el archivo `.env`.
Si ya existe `server/.env`, conserva `JWT_SECRET`, `ADMIN_EMAIL` y
`ADMIN_PASSWORD`; sustituye únicamente la configuración antigua de SQL Server
por `DATABASE_URL` o las variables `PG*`.

## Conexión

En Render, configura `DATABASE_URL` con la URL interna de PostgreSQL. Para
desarrollo local, configura en `server/.env`:

- `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` y `PGPASSWORD`.
- `PGSSL=true` si tu proveedor exige TLS; localmente puede quedar en `false`.

La aplicación nunca necesita credenciales de base de datos en el frontend.
Configura `DATABASE_URL` o las variables `PG*` solamente en el entorno del
servidor.

Variables opcionales:

- `BUSINESS_EMAIL`, `BUSINESS_WHATSAPP`, `BUSINESS_INSTAGRAM` y
  `PAYMENT_INSTRUCTIONS`: datos comerciales iniciales; los valores que guardes
  desde el panel de administración prevalecen.
- `CORS_ORIGIN`: origen del frontend cuando se despliega separado, por ejemplo
  `https://tu-tienda.vercel.app`.
- `FORCE_HTTPS`: actívalo cuando la API se sirva mediante HTTPS.

Al iniciar, la API comprueba la conexión, crea el esquema `dbo` y las tablas que
faltan, e inserta el catálogo/promoción de demostración si están vacíos. La
cuenta de administración se configura mediante `ADMIN_EMAIL` y
`ADMIN_PASSWORD`; no se guarda una contraseña fija en el código. La contraseña
debe tener al menos 10 caracteres.

El inventario es opcional por producto: `stock = NULL` significa que no se
controla y una cantidad entera representa unidades disponibles. Los pedidos
reservan stock dentro de una transacción; al cancelarlos, las unidades
reservadas se reponen. La migración agrega `stock` y deja sin control las
cantidades existentes, que se pueden registrar desde el panel administrativo.

## Ejecutar localmente

```powershell
npm install
npm run dev
```

La API escucha en `http://localhost:3000`; `GET /api/health` confirma que
arrancó correctamente. Si PostgreSQL no está disponible o la configuración es
incorrecta, el proceso no inicia y muestra el error de conexión.

La API ofrece catálogo, usuarios, pedidos, citas, consultas, contenido del
sitio y administración. Las escrituras administrativas requieren autenticación.
Las solicitudes de cita y contacto se guardan en la base de datos, pero no se
envían notificaciones por correo automáticamente. El checkout registra pedidos
con pago pendiente; no hay una pasarela conectada.

## Migrar datos existentes

El backend crea una base PostgreSQL nueva, pero **no copia automáticamente los
datos de SQL Server**. Antes de cambiar la aplicación en producción, exporta y
migra los registros que quieras conservar (productos, cuentas, pedidos, citas,
consultas y contenido) y verifica sus relaciones e identificadores. No borres
la base anterior hasta confirmar la migración.

Al desarrollar, inicia la API en una terminal (`npm run dev` dentro de
`server/`) y Angular en otra (`npm start` en la carpeta raíz). Angular reenvía
`/api` a `http://localhost:3000` mediante `proxy.conf.json`. En producción,
Express puede servir el frontend compilado junto con la API.
