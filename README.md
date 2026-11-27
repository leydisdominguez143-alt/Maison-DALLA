# Maison DALLA — Atelier Digital

Tienda Angular con backend Express y persistencia en PostgreSQL. La aplicación
permite guardar pedidos, solicitudes de cita y consultas; los pagos siguen
siendo manuales y no se procesan en línea.

## Requisitos
- Node.js LTS compatible con Angular 18
- npm

## Instalar y ejecutar en local

Configura primero PostgreSQL y `server/.env` según
[server/README.md](./server/README.md). Inicia la API desde una terminal:

```powershell
cd server
npm install
npm run dev
```

En otra terminal, desde la raíz:

```bash
npm install
npm start
```
Abre la URL local que muestre Angular CLI (habitualmente `http://localhost:4200`).

## Compilar
```bash
npm run build
```

## Rutas
- `/` — Inicio editorial
- `/catalogo` — Catálogo con categorías, búsqueda y carrito
- `/atelier` — Probador 3D, medidas, color y selección de anatomía
- `/bolsa` — Carrito y registro de pedidos con pago manual pendiente
- `/mis-pedidos` — Acceso de clientes al historial y estado de sus pedidos
- `/citas` — Solicitud de cita guardada en PostgreSQL
- `/quienes-somos` — Filosofía, historia y valores de Maison DALLA
- `/contacto` — Contacto y enlace al aviso de privacidad
- `/privacidad` — Aviso de privacidad de Maison DALLA
- `/admin` — Panel autenticado para catálogo, contenido, datos comerciales, pedidos y clientes

## Estructura
```text
src/app/
  core/
    models/
    services/
  features/
    home/
    catalog/
    virtual-fitting/
    cart/
    appointments/
    contact/
    admin/
  app.component.ts
  app.config.ts
  app.routes.ts
src/styles.css
public/assets/
  images/
  models/
  textures/
```

## Qué está implementado
- Angular standalone components y lazy loading por ruta.
- Servicios reactivos con Signals para carrito, productos, medidas y navegación.
- Interfaz global con modo oscuro/claro, preferencia guardada y paleta adaptable en todas las rutas.
- Controles globales de accesibilidad y traducciones ES/EN/PT para la navegación, páginas y productos de muestra.
- Catálogo con búsqueda y categorías cargado desde la API/PostgreSQL.
- Inventario total opcional por producto: el stock se reserva al registrar un
  pedido y se repone al cancelarlo. Los productos existentes quedan sin control
  de stock hasta que se indique una cantidad en el panel administrativo.
- Carrito reactivo con código de promoción validado también por el servidor, registro/inicio de sesión de clientes y pedidos persistidos en PostgreSQL.
- Probador Three.js con controles de cámara, maniquí geométrico, color y proporciones ilustrativas.
- Panel de administración con acceso verificado por la API; catálogo, pedidos,
  citas, consultas, textos multilingües de todo el sitio, imagen principal y
  datos comerciales se gestionan desde PostgreSQL.
- La página Nosotros permite reemplazar sus imágenes principales y agregar
  retratos de los cuatro integrantes desde el panel; las imágenes se optimizan
  a WebP antes de publicarse.
- Los textos editables se pueden cambiar por página e idioma (ES/EN/PT) y
  publicar para todos los visitantes. También se administran desde el panel el
  correo, WhatsApp, Instagram y las instrucciones de pago.
- Checkout con formas de pago de coordinación manual. La aplicación no cobra y
  no debe marcarse un pago confirmado hasta verificarlo fuera de línea.

## API y base de datos
El backend Express de `server/` se conecta a PostgreSQL y crea las tablas que
faltan al iniciar. Ofrece API para catálogo, usuarios, pedidos, citas y
administración. La tienda carga catálogo, textos publicados e imagen principal
desde la API; las opciones de administración requieren una cuenta autorizada.
Consulta [server/README.md](./server/README.md) para iniciar API y frontend en
desarrollo. Los datos de una base SQL Server anterior no se copian
automáticamente. El checkout guarda pedidos, pero no procesa pagos.

## Operación y mejoras comerciales
- Revisa los productos, precios y derechos de uso de imágenes antes de cada
  publicación del catálogo (algunas imágenes pueden provenir de Unsplash).
- `public/assets/models/mannequin-female.glb` es opcional y no viene incluido. Si lo agregas, el visor intentará cargarlo; si no existe, utiliza el maniquí geométrico.
- El maniquí es estilizado; no constituye simulación de ajuste ni predicción antropométrica validada. Las tallas son ilustrativas.
- Los clientes no proporcionan teléfono ni ciudad; esos campos aparecen vacíos en el panel hasta agregarlos al registro.
- Los pedidos quedan pendientes, sin pasarela de pago ni notificaciones automáticas de correo. Yappy/transferencia se coordinan manualmente.
- Configura correo, WhatsApp, Instagram e instrucciones de pago reales en
  `server/.env` o desde la sección «Negocio» del panel; los valores vacíos no
  muestran datos comerciales inventados.
- El aviso de privacidad describe los datos y proveedores que utiliza el sitio.
  Completa la identidad legal del negocio y el correo directo de privacidad, y
  confirma las obligaciones legales y fiscales aplicables antes de operar
  comercialmente.
- Según el despliegue actual, el frontend está en Vercel, la API en Render y la
  base de datos en Neon. Verifica HTTPS, CORS, secretos y el funcionamiento de
  producción en esos servicios.

## Pendiente
1. Mantener el catálogo, sus precios e imágenes al día.
2. Confirmar y configurar los canales comerciales reales en `server/.env` o en
   el panel administrativo.
3. Si se desea cobrar en línea, integrar un proveedor oficial con verificación
   de pagos.
4. Confirmar los datos legales y fiscales del negocio y revisar periódicamente
   el aviso de privacidad.
5. Ejecutar pruebas de producción después de cambios importantes.

## Actualización UX
- Añadida la página `/quienes-somos`.
- Añadidos controles globales de idioma (ES/EN/PT), tema claro/oscuro y accesibilidad (texto grande, contraste, subrayado de enlaces, reducción de animaciones, lectura en voz alta y otras opciones).
- El idioma seleccionado actualiza la navegación, textos de las páginas, formularios, productos de muestra y el atributo `lang` del documento.
- El modo claro y las preferencias de accesibilidad se aplican globalmente y se conservan entre visitas.
- En `/admin`, «Contenido» permite editar y publicar textos por página e idioma,
  además de la imagen principal; «Negocio» permite actualizar los canales e
  instrucciones comerciales. Los cambios se guardan en PostgreSQL y se
  comparten con todos los visitantes.
- Integrado el canvas Three.js dentro del escenario del atelier, con rotación mediante arrastre y zoom.
- El visor utiliza un maniquí geométrico de demostración. Los controles alteran proporciones de manera ilustrativa; no predicen el ajuste real de una prenda. Para un avatar realista se requiere un modelo GLB preparado con rig/morph targets y prendas compatibles.
- Los datos nuevos que se introduzcan manualmente en el panel de administración permanecen en el idioma en que fueron escritos.
