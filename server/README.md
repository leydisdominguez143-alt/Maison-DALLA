# API y SQL Server

El backend usa SQL Server a través de `mssql`. Crea primero la base de datos
`MaisonDalla` en tu instancia y copia `.env.example` a `server/.env`. Si ya existe `server/.env`, conserva su contenido y
añade solamente las variables que falten. No compartas ni subas el archivo
`.env`.

Variables de conexión:

- `DB_SERVER`: host o nombre de instancia SQL Server.
- `DB_PORT`: puerto TCP (1433 por defecto).
- `DB_INSTANCE`: nombre opcional de instancia (por ejemplo, `SQLEXPRESS`); al
  usarlo, se ignora `DB_PORT`.
- `DB_NAME`: base de datos existente.
- `DB_USER` y `DB_PASSWORD`: usuario SQL autorizado.
- `DB_ENCRYPT`: cifrado TLS, recomendado `true` para producción.
- `DB_TRUST_SERVER_CERTIFICATE`: usa `true` solo en desarrollo con certificado
  local autofirmado.
- `BUSINESS_EMAIL`, `BUSINESS_WHATSAPP`, `BUSINESS_INSTAGRAM` y
  `PAYMENT_INSTRUCTIONS`: datos comerciales iniciales que se muestran en la
  tienda. Déjalos vacíos hasta confirmar los datos reales; WhatsApp debe incluir
  el código de país. Una vez guardados en el panel, los valores de SQL Server
  prevalecen sobre estas variables.
- `FORCE_HTTPS`: actívalo únicamente cuando producción esté publicado mediante
  HTTPS.

El usuario de base de datos necesita permisos de lectura/escritura y, en el
primer arranque, permiso para crear tablas. Al iniciar, la API crea las tablas
que faltan e inserta el catálogo/promoción de demostración. La contraseña del
administrador se toma de `ADMIN_PASSWORD`; no se guarda una contraseña fija en
el código.

Desde esta carpeta instala dependencias y arranca la API:

```powershell
npm install
npm run dev
```

La API escucha en `http://localhost:3000`; `GET /api/health` confirma que
arrancó correctamente. Si SQL Server no está disponible o la configuración es
incorrecta, el proceso no inicia y muestra el error de conexión.

Rutas persistidas: `/api/auth`, `/api/products`, `/api/orders`,
`/api/appointments`, `/api/contact` y el contenido del sitio. El panel permite
administrar catálogo, pedidos, clientes, citas, consultas, textos por idioma,
la imagen principal y datos comerciales; todas las escrituras administrativas
requieren autenticación. Los cambios se guardan en SQL Server y se muestran a
todos los visitantes. Las solicitudes de cita y contacto se guardan en la base
de datos, pero no se envían notificaciones por correo automáticamente.

El checkout registra pedidos con pago pendiente y permite elegir transferencia,
Yappy o coordinación con el atelier. No hay una pasarela conectada: el
administrador solo debe marcar un pedido como pagado después de verificar
manualmente la recepción. Los datos locales de SQL Server no quedan disponibles
en internet; para publicar en Azure habrá que aprovisionar una base de datos
remota accesible desde la API y definir sus variables en el servicio de Azure.

Al desarrollar, inicia la API en una terminal (`npm run dev` dentro de
`server/`) y Angular en otra (`npm start` en la carpeta raíz). Angular reenvía
`/api` a `http://localhost:3000` mediante `proxy.conf.json`. En producción,
Express sirve el frontend compilado y la API bajo el mismo origen.
