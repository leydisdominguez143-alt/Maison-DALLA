import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Product, ProductCategory, ProductColor } from '../../core/models/product.model';
import { AdminDataService, Appointment, Inquiry, Order, OrderStatus, STATUSES, orderTotal } from './admin-data.service';
import { ProductService } from '../../core/services/product.service';
import { AboutContent, ApiService } from '../../core/services/api.service';
import { I18nService, Lang, TextPage } from '../../core/services/i18n.service';
import { ABOUT_DEFAULT_IMAGES, AboutImageKey, aboutTextFields } from '../about.component';

type Section = 'dashboard' | 'productos' | 'ventas' | 'citas' | 'consultas' | 'nosotros' | 'contenido' | 'negocio' | 'clientes' | 'reportes';
interface Draft { id: number | null; name: string; price: number; category: ProductCategory; image: string; backImage: string; description: string; madeToMeasure: boolean; featured: boolean; sizes: string[]; colors: ProductColor[]; stock: number | null; }

const NAV: { id: Section; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' }, { id: 'productos', label: 'Productos' }, { id: 'ventas', label: 'Ventas' },
  { id: 'citas', label: 'Citas' }, { id: 'consultas', label: 'Consultas' },
  { id: 'nosotros', label: 'Nosotros' }, { id: 'contenido', label: 'Contenido' }, { id: 'negocio', label: 'Negocio' },
  { id: 'clientes', label: 'Clientes' }, { id: 'reportes', label: 'Reportes' }
];
const CONTENT_PAGES: TextPage[] = ['site', 'accessibility', 'home', 'catalog', 'appointments', 'contact', 'privacy', 'cart', 'orders', 'atelier'];
const CATEGORIES: ProductCategory[] = ['Vestidos de noche', 'Blusas', 'Vestidos de XV', 'Camisas', 'Trajes Panameños'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const NO_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 250"><rect width="200" height="250" fill="#101827"/><path d="M100 95l35 40-35 40-35-40z" fill="none" stroke="#c9a24b" stroke-width="3"/></svg>');

@Component({
  standalone: true,
  selector: 'app-admin',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="adm">
      @if (!logged()) {
        <!-- ================= ACCESO ================= -->
        <main class="login">
          <form class="login-card" (ngSubmit)="login()">
            <p class="brand-mini"><span>Maison</span> DALLA</p>
            <h1>Acceso al panel</h1>
            <p class="hint">Sistema de gestión comercial</p>
            <label for="u">Correo del administrador</label>
            <input id="u" name="u" type="email" [(ngModel)]="loginUser" autocomplete="username" required>
            <label for="p">Contraseña</label>
            <input id="p" name="p" type="password" [(ngModel)]="loginPass" autocomplete="current-password" required>
            @if (loginError()) { <p class="err" role="alert">{{ loginError() }}</p> }
            <button class="btn primary block" type="submit">Entrar</button>
            <p class="admin-note">Inicia sesión con el correo y la contraseña de administrador configurados en el servidor.</p>
            <a class="back" routerLink="/">← Volver a la tienda</a>
          </form>
        </main>
      } @else {
        <header class="topbar">
          <div class="topbar-in">
            <a class="brand" routerLink="/" title="Ir a la tienda"><span class="m">Maison</span> DALLA <b>Admin</b></a>
            <nav aria-label="Secciones del panel">
              @for (n of nav; track n.id) {
                <button type="button" [class.on]="section() === n.id" [attr.aria-current]="section() === n.id ? 'page' : null" (click)="go(n.id)">{{ n.label }}</button>
              }
            </nav>
            <div class="user"><span>Hola, Administración</span><a routerLink="/" class="shop">Ver tienda</a><button type="button" class="btn primary sm" (click)="logout()">Salir</button></div>
          </div>
        </header>
        <main class="content" id="admin-main">
          @if(data.error()){<p class="err" role="alert">{{data.error()}} <button type="button" class="link" (click)="data.load()">Reintentar</button></p>}
          @switch (section()) {
            @case ('dashboard') {
              <h1>Panel de control</h1>
              <p class="sub">Bienvenido al sistema de gestión comercial.</p>
              <div class="stats">
                <div class="stat gold"><span>Total ventas</span><strong>{{ money(revenue()) }}</strong></div>
                <div class="stat navy"><span>Pedidos procesados</span><strong>{{ activeOrders().length }} <small>pedidos</small></strong></div>
                <div class="stat green"><span>Productos en catálogo</span><strong>{{ products.products().length }} <small>uds.</small></strong></div>
                <div class="stat rose"><span>Clientes</span><strong>{{ data.customers().length }} <small>registrados</small></strong></div>
              </div>
              <div class="two">
                <section class="card">
                  <h2>Ventas por mes</h2>
                  <div class="bars" role="img" aria-label="Ventas por mes">
                    @for (m of byMonth(); track m.label) {
                      <div class="bar"><span class="v">{{ money(m.total) }}</span><div class="fill" [style.height.%]="m.pct"></div><span class="l">{{ m.label }}</span></div>
                    }
                  </div>
                </section>
                <section class="card">
                  <h2>Últimos pedidos</h2>
                  <div class="scroll"><table>
                    <thead><tr><th>Pedido</th><th>Cliente</th><th>Total</th><th>Estado</th></tr></thead>
                    <tbody>
                      @for (o of recent(); track o.id) {
                        <tr><td><b>{{ o.id }}</b></td><td>{{ customerName(o) }}</td><td class="num">{{ money(total(o)) }}</td><td><span class="pill" [attr.data-s]="o.status">{{ o.status }}</span></td></tr>
                      }
                    </tbody>
                  </table></div>
                </section>
              </div>
            }

            @case ('nosotros') {
              <div class="head"><div><h1>Editar página Nosotros</h1><p class="sub">Los cambios se publican para todos los visitantes al guardarlos en PostgreSQL.</p></div><button type="button" class="btn ghost" (click)="loadAboutContent()">Recargar</button></div>
              <section class="card">
                <div class="tools">
                  <label for="about-language">Idioma</label>
                  <select id="about-language" [value]="aboutLanguage()" (change)="changeAboutLanguage(val($event))">
                    <option value="es">Español</option><option value="en">English</option><option value="pt">Português</option>
                  </select>
                  <input type="search" placeholder="Buscar texto…" aria-label="Buscar texto de Nosotros" [value]="aboutQuery()" (input)="aboutQuery.set(val($event))">
                </div>
                @if (aboutError()) { <p class="err" role="alert">{{ aboutError() }}</p> }
                <div class="about-images">
                  @for (image of aboutImages; track image.key) {
                    <article class="about-image-card">
                      <h2>{{ image.label }}</h2>
                      <img [src]="aboutImagePreview(image.key)" [alt]="image.label">
                      <label class="upload-btn btn ghost" [for]="'upload-' + image.key">Subir imagen</label>
                      <input class="about-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" [id]="'upload-' + image.key" (change)="onAboutImageSelected($event, image.key)" [disabled]="imageProcessing() || aboutSaving()">
                      <button type="button" class="btn ghost" (click)="restoreAboutImage(image.key)" [disabled]="imageProcessing() || aboutSaving()">Usar imagen original</button>
                      <p class="upload-hint">JPG, PNG, WebP o GIF. Se convierte a WebP y se publica al guardar.</p>
                    </article>
                  }
                </div>
                @if (imageProcessing()) { <p class="upload-hint" role="status">Optimizando imagen…</p> }
                <div class="about-fields">
                  @for (field of shownAboutFields(); track field.key) {
                    <label class="about-field">
                      <span>{{ field.label }}</span>
                      <textarea rows="3" maxlength="3000" [ngModel]="aboutDraft()[field.key]" [name]="field.key" (ngModelChange)="updateAboutField(field.key, $event)"></textarea>
                    </label>
                  } @empty { <p class="empty">No hay textos que coincidan con la búsqueda.</p> }
                </div>
                <div class="modal-actions">
                  <button type="button" class="btn ghost" (click)="resetAboutLanguage()" [disabled]="aboutSaving()">Restaurar idioma original</button>
                  <button type="button" class="btn primary" (click)="saveAboutContent()" [disabled]="aboutSaving()">{{ aboutSaving() ? 'Guardando…' : 'Guardar y publicar' }}</button>
                </div>
              </section>
            }

            @case ('contenido') {
              <div class="head"><div><h1>Contenido del sitio</h1><p class="sub">Edita los textos por página e idioma. Los cambios se publican para todos los visitantes.</p></div><button type="button" class="btn ghost" (click)="loadSiteTranslations()">Recargar</button></div>
              <section class="card">
                <div class="tools">
                  <label for="content-page">Página</label>
                  <select id="content-page" [value]="contentPage()" (change)="changeContentPage(val($event))">
                    <option value="all">Todo el sitio</option>
                    <option value="site">Menú y pie de página</option><option value="home">Inicio</option>
                    <option value="catalog">Catálogo</option><option value="appointments">Citas</option>
                    <option value="contact">Contacto</option><option value="privacy">Privacidad</option><option value="cart">Bolsa</option>
                    <option value="atelier">Probador virtual</option><option value="orders">Mis pedidos</option><option value="accessibility">Accesibilidad</option>
                  </select>
                  <label for="content-language">Idioma</label>
                  <select id="content-language" [value]="contentLanguage()" (change)="changeContentLanguage(val($event))">
                    <option value="es">Español</option><option value="en">English</option><option value="pt">Português</option>
                  </select>
                  <input type="search" placeholder="Buscar texto…" aria-label="Buscar textos del sitio" [value]="contentQuery()" (input)="contentQuery.set(val($event))">
                </div>
                @if (contentError()) { <p class="err" role="alert">{{ contentError() }}</p> }
                <p class="upload-hint">Edita cualquier texto visible. Conserva variables entre llaves, por ejemplo <code>{{ '{' }}year{{ '}' }}</code> o <code>{{ '{' }}n{{ '}' }}</code>, para que funcionen los datos automáticos.</p>
                <div class="about-fields">
                  @for (field of shownSiteTexts(); track field.key) {
                    <label class="about-field">
                      <span>{{ field.label }} <small>({{ field.key }})</small></span>
                      <textarea rows="2" maxlength="3000" [ngModel]="field.value" [name]="'site-' + field.key" (ngModelChange)="updateSiteText(field.key, $event)"></textarea>
                    </label>
                  } @empty { <p class="empty">No hay textos que coincidan con la búsqueda.</p> }
                </div>
                <div class="modal-actions">
                  <button type="button" class="btn ghost" (click)="resetSiteTextLanguage()" [disabled]="contentSaving()">Restaurar originales de esta página e idioma</button>
                  <button type="button" class="btn primary" (click)="saveSiteTranslations()" [disabled]="contentSaving()">{{ contentSaving() ? 'Guardando…' : 'Guardar y publicar textos' }}</button>
                </div>
              </section>
              <section class="card">
                <h2>Imagen principal de Inicio</h2>
                <p class="sub">La imagen se optimiza y se publica en la portada.</p>
                <div class="image-field">
                  <img class="image-preview hero-preview" [src]="homeImagePreview()" alt="Vista previa de la imagen principal">
                  <label class="upload-btn btn ghost" for="home-hero-upload">Subir imagen</label>
                  <input id="home-hero-upload" class="file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" (change)="onHomeImageSelected($event)" [disabled]="imageProcessing() || contentSaving()">
                  @if (imageProcessing()) { <p class="upload-hint" role="status">Optimizando imagen…</p> }
                  @if (homeError()) { <p class="err" role="alert">{{ homeError() }}</p> }
                </div>
                <div class="modal-actions">
                  <button type="button" class="btn ghost" (click)="restoreHomeImage()" [disabled]="contentSaving()">Usar imagen original</button>
                  <button type="button" class="btn primary" (click)="saveHomeImage()" [disabled]="contentSaving() || imageProcessing()">{{ contentSaving() ? 'Guardando…' : 'Guardar imagen' }}</button>
                </div>
              </section>
            }

            @case ('negocio') {
              <div class="head"><div><h1>Datos del negocio</h1><p class="sub">Actualiza los canales de contacto y las instrucciones que ve el cliente.</p></div><button type="button" class="btn ghost" (click)="loadBusinessSettings()">Recargar</button></div>
              <section class="card">
                @if (businessError()) { <p class="err" role="alert">{{ businessError() }}</p> }
                <div class="grid2">
                  <div class="f"><label for="business-email">Correo público</label><input id="business-email" name="businessEmail" type="email" maxlength="120" [(ngModel)]="businessDraft.email"></div>
                  <div class="f"><label for="business-whatsapp">WhatsApp con código de país</label><input id="business-whatsapp" name="businessWhatsapp" maxlength="40" [(ngModel)]="businessDraft.whatsapp" placeholder="+507 6000 0000"></div>
                  <div class="f"><label for="business-instagram">Instagram (URL o &#64;usuario)</label><input id="business-instagram" name="businessInstagram" maxlength="120" [(ngModel)]="businessDraft.instagram"></div>
                  <div class="f"><label for="business-payment">Instrucciones de pago manual</label><textarea id="business-payment" name="businessPayment" rows="4" maxlength="500" [(ngModel)]="businessDraft.paymentInstructions"></textarea></div>
                </div>
                <div class="modal-actions"><button type="button" class="btn primary" (click)="saveBusinessSettings()" [disabled]="businessSaving()">{{ businessSaving() ? 'Guardando…' : 'Guardar datos comerciales' }}</button></div>
              </section>
            }

            @case ('productos') {
              <div class="head">
                <div><h1>Productos</h1><p class="sub">{{ products.products().length }} piezas en el catálogo.</p></div>
                <button type="button" class="btn primary" (click)="openEditor(null)">＋ Nuevo producto</button>
              </div>
              <div class="tools">
                <input type="search" placeholder="Buscar por nombre…" aria-label="Buscar producto" [value]="pQuery()" (input)="pQuery.set(val($event))">
                <select aria-label="Filtrar por categoría" [value]="pCat()" (change)="pCat.set(val($event))">
                  <option value="">Todas las categorías</option>
                  @for (c of categories; track c) { <option [value]="c">{{ c }}</option> }
                </select>
              </div>
              @if (shownProducts().length) {
                <div class="pgrid">
                  @for (p of shownProducts(); track p.id) {
                    <article class="pcard">
                      <div class="pimg"><img [src]="p.image" [alt]="p.name" loading="lazy" (error)="imgError($event)"></div>
                      <div class="pbody">
                        <span class="tag">{{ p.category }}</span>
                        <h3>{{ p.name }}</h3>
                        <p class="price">{{ money(p.price) }}</p>
                        <p class="meta">{{ p.sizes.join(' · ') }}@if (p.madeToMeasure) { · A medida }</p>
                        <p class="meta">Stock: {{ stockLabel(p.stock) }}</p>
                        <div class="actions">
                          <button type="button" class="btn ghost grow" (click)="openEditor(p)">Editar</button>
                          <button type="button" class="btn danger" [attr.aria-label]="'Eliminar ' + p.name" (click)="toDelete.set(p)">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>
                          </button>
                        </div>
                      </div>
                    </article>
                  }
                </div>
              } @else { <p class="empty">No hay productos con ese filtro.</p> }
            }

            @case ('ventas') {
              <div class="head">
                <div><h1>Ventas</h1><p class="sub">Historial de pedidos y su estado.</p></div>
                <button type="button" class="btn ghost" (click)="exportSales()">Exportar CSV</button>
              </div>
              <div class="tools">
                <input type="search" placeholder="Buscar por pedido o cliente…" aria-label="Buscar venta" [value]="sQuery()" (input)="sQuery.set(val($event))">
                <select aria-label="Filtrar por estado" [value]="sStatus()" (change)="sStatus.set(val($event))">
                  <option value="">Todos los estados</option>
                  @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
                </select>
              </div>
              <section class="card flush"><div class="scroll"><table>
                <thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Detalle</th><th>Total y pago</th><th>Estado del pedido (confirma pago solo al verificarlo)</th></tr></thead>
                <tbody>
                  @for (o of shownSales(); track o.id) {
                    <tr>
                      <td><b>{{ o.id }}</b></td><td>{{ fmtDate(o.date) }}</td><td>{{ customerName(o) }}</td>
                      <td class="detail">{{ detail(o) }}</td><td><b>{{ money(total(o)) }}</b><br><small>{{ paymentName(o.paymentMethod) }} · {{ o.paymentStatus === 'confirmado' ? 'Confirmado manualmente' : 'Pendiente' }}</small></td>
                      <td><select class="status" [attr.data-s]="o.status" [attr.aria-label]="'Estado del pedido ' + o.id" [value]="o.status" (change)="setStatus(o, val($event))">
                        @for (s of statuses; track s) { <option [value]="s" [selected]="s === o.status">{{ s }}</option> }
                      </select></td>
                    </tr>
                  } @empty { <tr><td colspan="6" class="empty">No hay ventas con ese filtro.</td></tr> }
                </tbody>
              </table></div></section>
            }

            @case ('citas') {
              <div class="head"><div><h1>Citas</h1><p class="sub">{{ data.appointments().length }} solicitudes guardadas.</p></div><button type="button" class="btn ghost" (click)="data.load()">Actualizar</button></div>
              <section class="card flush"><div class="scroll"><table>
                <thead><tr><th>Cliente</th><th>Correo</th><th>Fecha preferida</th><th>Tipo</th><th>Detalles</th><th>Estado</th></tr></thead>
                <tbody>
                  @for (appointment of data.appointments(); track appointment.id) {
                    <tr><td><b>{{ appointment.nombre }}</b></td><td><a [href]="'mailto:' + appointment.correo">{{ appointment.correo }}</a></td><td>{{ appointment.fecha_preferida }}</td><td>{{ appointment.tipo }}</td><td class="detail">{{ appointment.detalles || '—' }}</td><td><select class="status" [value]="appointment.estado" (change)="setAppointmentStatus(appointment, val($event))"><option value="nueva">Nueva</option><option value="confirmada">Confirmada</option><option value="cancelada">Cancelada</option></select></td></tr>
                  } @empty { <tr><td colspan="6" class="empty">No hay citas registradas.</td></tr> }
                </tbody>
              </table></div></section>
            }

            @case ('consultas') {
              <div class="head"><div><h1>Consultas</h1><p class="sub">{{ data.inquiries().length }} mensajes guardados; no se envía correo automáticamente.</p></div><button type="button" class="btn ghost" (click)="data.load()">Actualizar</button></div>
              <section class="card flush"><div class="scroll"><table>
                <thead><tr><th>Cliente</th><th>Correo</th><th>Mensaje</th><th>Recibida</th><th>Estado</th></tr></thead>
                <tbody>
                  @for (inquiry of data.inquiries(); track inquiry.id) {
                    <tr><td><b>{{ inquiry.nombre }}</b></td><td><a [href]="'mailto:' + inquiry.correo">{{ inquiry.correo }}</a></td><td class="detail">{{ inquiry.mensaje }}</td><td>{{ inquiry.creado_en }}</td><td><select class="status" [value]="inquiry.estado" (change)="setInquiryStatus(inquiry, val($event))"><option value="nueva">Nueva</option><option value="respondida">Respondida</option><option value="cerrada">Cerrada</option></select></td></tr>
                  } @empty { <tr><td colspan="5" class="empty">No hay consultas registradas.</td></tr> }
                </tbody>
              </table></div></section>
            }

            @case ('clientes') {
              <div class="head"><div><h1>Clientes</h1><p class="sub">{{ data.customers().length }} clientes registrados.</p></div><button type="button" class="btn ghost" (click)="data.load()">Actualizar</button></div>
              <div class="tools"><input type="search" placeholder="Buscar por nombre o correo…" aria-label="Buscar cliente" [value]="cQuery()" (input)="cQuery.set(val($event))"></div>
              <section class="card flush"><div class="scroll"><table>
                <thead><tr><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Ciudad</th><th class="num">Pedidos</th><th class="num">Total comprado</th></tr></thead>
                <tbody>
                  @for (c of shownCustomers(); track c.id) {
                    <tr><td><b>{{ c.name }}</b></td><td>{{ c.email }}</td><td>{{ c.phone || '—' }}</td><td>{{ c.city || '—' }}</td><td class="num">{{ c.orders }}</td><td class="num"><b>{{ money(c.spent) }}</b></td></tr>
                  } @empty { <tr><td colspan="6" class="empty">No hay clientes con ese filtro.</td></tr> }
                </tbody>
              </table></div></section>
            }

            @case ('reportes') {
              <h1>Reportes y estadísticas</h1>
              <p class="sub">Análisis de rendimiento comercial del sistema.</p>
              <div class="stats">
                <div class="stat gold"><span>Ingresos totales</span><strong>{{ money(revenue()) }}</strong></div>
                <div class="stat navy"><span>Órdenes procesadas</span><strong>{{ activeOrders().length }} <small>pedidos</small></strong></div>
                <div class="stat green"><span>Ticket promedio</span><strong>{{ money(avgTicket()) }}</strong></div>
                <div class="stat rose"><span>Producto top</span><strong class="small">{{ topProducts().length ? topProducts()[0].name : '—' }}</strong></div>
              </div>
              <div class="two">
                <section class="card">
                  <h2>Ventas por categoría</h2>
                  <ul class="hbars">
                    @for (c of byCategory(); track c.label) {
                      <li><div class="row"><span>{{ c.label }}</span><b>{{ money(c.total) }}</b></div><div class="track"><div class="fill" [style.width.%]="c.pct"></div></div></li>
                    }
                  </ul>
                </section>
                <section class="card">
                  <h2>Productos más vendidos</h2>
                  <div class="scroll"><table>
                    <thead><tr><th>Producto</th><th class="num">Unidades</th><th class="num">Ingresos</th></tr></thead>
                    <tbody>@for (p of topProducts(); track p.name) { <tr><td>{{ p.name }}</td><td class="num">{{ p.units }}</td><td class="num">{{ money(p.total) }}</td></tr> }</tbody>
                  </table></div>
                </section>
              </div>
              <section class="card">
                <h2>Pedidos por estado</h2>
                <div class="states">
                  @for (s of byStatus(); track s.label) { <div><span class="pill" [attr.data-s]="s.label">{{ s.label }}</span><strong>{{ s.count }}</strong></div> }
                </div>
              </section>
              <p class="reset"><button type="button" class="link" (click)="data.load()">Actualizar reportes desde PostgreSQL</button></p>
            }
          }
        </main>

        <!-- ================= EDITOR DE PRODUCTO ================= -->
        @if (draft(); as d) {
          <div class="overlay" (click)="closeEditor()">
            <form class="modal" role="dialog" aria-modal="true" aria-labelledby="ed-t" (click)="$event.stopPropagation()" (ngSubmit)="saveDraft()">
              <h2 id="ed-t">{{ d.id ? 'Editar producto' : 'Nuevo producto' }}</h2>
              <div class="grid2">
                <div class="f"><label for="f-name">Nombre</label><input id="f-name" name="name" [(ngModel)]="d.name" required></div>
                <div class="f"><label for="f-price">Precio (B/.)</label><input id="f-price" name="price" type="number" min="0" step="0.01" [(ngModel)]="d.price" required></div>
                <div class="f"><label for="f-cat">Categoría</label><select id="f-cat" name="cat" [(ngModel)]="d.category">@for (c of categories; track c) { <option [value]="c">{{ c }}</option> }</select></div>
                <div class="f"><label for="f-stock">Stock disponible</label><input id="f-stock" name="stock" type="number" min="0" max="1000000" step="1" [(ngModel)]="d.stock" placeholder="Sin control"><small>Deja vacío si no llevas control de inventario.</small></div>
              </div>
              <div class="grid2">
                <div class="f image-field">
                  <label for="f-img">Imagen frontal (ruta o URL)</label>
                  <input id="f-img" name="img" [(ngModel)]="d.image" placeholder="assets/images/…">
                  <label class="upload-btn btn ghost" for="f-upload">Subir desde este equipo</label>
                  <input id="f-upload" class="file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" (change)="onImageSelected($event, 'front')" [disabled]="imageProcessing()">
                  @if (imageProcessing()) { <p class="upload-hint" role="status">Optimizando imagen…</p> }
                  @else { <p class="upload-hint">JPG, PNG, WebP o GIF. Se optimiza y se guarda en PostgreSQL.</p> }
                  @if (d.image) { <img class="image-preview" [src]="d.image" alt="Vista previa frontal" (error)="imgError($event)"> }
                </div>
                <div class="f image-field">
                  <label for="f-back-img">Imagen trasera (opcional)</label>
                  <input id="f-back-img" name="backImg" [(ngModel)]="d.backImage" placeholder="assets/images/…">
                  <label class="upload-btn btn ghost" for="f-back-upload">Subir desde este equipo</label>
                  <input id="f-back-upload" class="file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" (change)="onImageSelected($event, 'back')" [disabled]="imageProcessing()">
                  <p class="upload-hint">Añádela cuando tengas la foto de la parte trasera.</p>
                  @if (d.backImage) { <img class="image-preview" [src]="d.backImage" alt="Vista previa trasera" (error)="imgError($event)"> }
                </div>
              </div>
              <div class="f"><label for="f-desc">Descripción</label><textarea id="f-desc" name="desc" rows="3" [(ngModel)]="d.description"></textarea></div>
              <fieldset class="f"><legend>Tallas disponibles</legend>
                <div class="chips">@for (s of sizes; track s) { <label class="chip" [class.on]="d.sizes.includes(s)"><input type="checkbox" [checked]="d.sizes.includes(s)" (change)="toggleSize(d, s)"> {{ s }}</label> }</div>
              </fieldset>
              <fieldset class="f"><legend>Colores</legend>
                @for (c of d.colors; track $index) {
                  <div class="colorrow">
                    <input type="color" [name]="'hex' + $index" [(ngModel)]="c.hex" [attr.aria-label]="'Color ' + ($index + 1)">
                    <input [name]="'cn' + $index" [(ngModel)]="c.name" placeholder="Nombre del color">
                    <button type="button" class="btn ghost sm" (click)="removeColor(d, $index)" [attr.aria-label]="'Quitar color ' + ($index + 1)">✕</button>
                  </div>
                }
                @if (d.colors.length < 6) { <button type="button" class="btn ghost sm" (click)="addColor(d)">＋ Agregar color</button> }
              </fieldset>
              <div class="checks">
                <label><input type="checkbox" name="mtm" [(ngModel)]="d.madeToMeasure"> Se confecciona a medida</label>
                <label><input type="checkbox" name="feat" [(ngModel)]="d.featured"> Destacado en la tienda</label>
              </div>
              @if (formError()) { <p class="err" role="alert">{{ formError() }}</p> }
              <div class="modal-actions"><button type="button" class="btn ghost" (click)="closeEditor()">Cancelar</button><button type="submit" class="btn primary" [disabled]="imageProcessing()">Guardar</button></div>
            </form>
          </div>
        }

        <!-- ================= CONFIRMAR ELIMINACIÓN ================= -->
        @if (toDelete(); as p) {
          <div class="overlay" (click)="toDelete.set(null)">
            <div class="modal small" role="alertdialog" aria-modal="true" aria-labelledby="del-t" (click)="$event.stopPropagation()">
              <h2 id="del-t">¿Eliminar este producto?</h2>
              <p><b>{{ p.name }}</b> dejará de aparecer en la tienda. Esta acción no se puede deshacer.</p>
              <div class="modal-actions"><button type="button" class="btn ghost" (click)="toDelete.set(null)">Cancelar</button><button type="button" class="btn dangerfill" (click)="confirmDelete()">Eliminar</button></div>
            </div>
          </div>
        }
        @if (toast()) { <div class="toast" role="status">{{ toast() }}</div> }
      }
    </div>
  `,
  styles: [`
    :host{display:block}
    .adm{--bg:#f5f3ee;--card:#fff;--ink:#101a2e;--muted:#6b7280;--line:#e6e1d6;--navy:#0b1322;--gold:#c9a24b;--gold-d:#9c7a2e;--green:#2f8f5b;--rose:#c2576f;--red:#c0392b;
      position:fixed;inset:0;z-index:2000;overflow:auto;background:var(--bg);color:var(--ink);font:14px/1.5 'Inter',system-ui,sans-serif}
    .adm *{box-sizing:border-box}
    h1{margin:0;font:700 clamp(22px,2.4vw,28px)/1.2 'Inter',system-ui,sans-serif;color:var(--ink)}
    h2{margin:0 0 14px;font:600 16px/1.3 'Inter',system-ui,sans-serif;color:var(--ink)}
    h3{margin:0;font:600 15px/1.3 'Inter',system-ui,sans-serif}
    .sub{margin:4px 0 22px;color:var(--muted);font-size:13px}
    button{font:inherit;cursor:pointer}
    :focus-visible{outline:2px solid var(--gold-d);outline-offset:2px}

    /* acceso */
    .login{min-height:100%;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 50% 0%,#17233a,var(--navy) 70%)}
    .login-card{width:min(400px,100%);padding:34px 30px;background:var(--card);border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.4)}
    .brand-mini{margin:0 0 6px;font:600 13px 'Playfair Display',Georgia,serif;letter-spacing:.2em;text-transform:uppercase}.brand-mini span{color:var(--gold-d)}
    .login-card h1{margin-bottom:2px}.hint{margin:0 0 18px;color:var(--muted)}
    .login-card label{display:block;margin:12px 0 4px;font-size:12px;font-weight:600}
    .login-card input{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:8px;font:inherit;background:#fff;color:var(--ink)}
    .login-card .btn{margin-top:18px}
    .admin-note{margin:16px 0 0;padding:10px 12px;background:#faf3df;border:1px solid #ead9a3;border-radius:8px;font-size:12px;color:#6f5a1c}
    .back{display:block;margin-top:14px;text-align:center;color:var(--muted);font-size:12px;text-decoration:none}
    .err{margin:10px 0 0;color:var(--red);font-size:13px}

    /* barra superior */
    .topbar{position:sticky;top:0;z-index:5;background:var(--navy);color:#fff;border-bottom:1px solid #1d2a44}
    .topbar-in{display:flex;align-items:center;gap:26px;max-width:1400px;margin:0 auto;padding:0 24px;min-height:58px}
    .brand{color:#fff;text-decoration:none;font:600 15px 'Playfair Display',Georgia,serif;letter-spacing:.04em;white-space:nowrap}.brand .m{color:var(--gold)}.brand b{color:var(--gold);font-weight:700;font-family:'Inter',sans-serif;font-size:14px;margin-left:4px}
    nav{display:flex;gap:4px;margin-left:auto;overflow-x:auto}
    nav button{background:none;border:0;border-bottom:2px solid transparent;padding:19px 12px 17px;color:#aab4c8;font-size:13px;font-weight:500;white-space:nowrap}
    nav button:hover{color:#fff}nav button.on{color:#fff;border-bottom-color:var(--gold)}
    .user{display:flex;align-items:center;gap:14px;padding-left:18px;border-left:1px solid #26344f;font-size:12px;color:#aab4c8;white-space:nowrap}
    .user .shop{color:#aab4c8;text-decoration:none}.user .shop:hover{color:#fff}
    .banner{margin:0;padding:8px 24px;background:#faf3df;border-bottom:1px solid #ead9a3;color:#6f5a1c;font-size:12px;text-align:center}

    .content{max-width:1400px;margin:0 auto;padding:28px 24px 70px}
    .head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px}
    .head .sub{margin-bottom:16px}

    .btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 16px;border-radius:8px;border:1px solid var(--line);background:#fff;color:var(--ink);font-weight:600;font-size:13px;transition:background .2s,border-color .2s,transform .2s}
    .btn:hover{border-color:#cfc8b8;transform:translateY(-1px)}
    .btn.primary{background:var(--gold);border-color:var(--gold);color:#1a1405}.btn.primary:hover{background:#d4ae56}
    .btn.ghost{background:#fff}.btn.sm{padding:6px 11px;font-size:12px}.btn.block{width:100%}.btn.grow{flex:1}
    .btn.danger{color:var(--red);border-color:#efc9c4;padding:9px 11px}.btn.danger:hover{background:#fdf1ef}
    .btn.dangerfill{background:var(--red);border-color:var(--red);color:#fff}
    .link{background:none;border:0;color:var(--muted);text-decoration:underline;font-size:12px}

    /* tarjetas de resumen */
    .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:20px}
    .stat{padding:18px 20px 20px;background:var(--card);border:1px solid var(--line);border-top:3px solid var(--gold);border-radius:10px}
    .stat.navy{border-top-color:var(--navy)}.stat.green{border-top-color:var(--green)}.stat.rose{border-top-color:var(--rose)}
    .stat span{display:block;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
    .stat strong{display:block;margin-top:8px;font:700 clamp(24px,2.4vw,32px)/1.1 'Inter',sans-serif;color:var(--ink)}
    .stat strong small{font-size:12px;font-weight:600;color:var(--muted)}.stat strong.small{font-size:17px;line-height:1.3}
    .card{padding:20px;background:var(--card);border:1px solid var(--line);border-radius:10px;margin-bottom:20px}
    .card.flush{padding:0;overflow:hidden}
    .two{display:grid;grid-template-columns:1fr 1fr;gap:20px}.two .card{margin-bottom:20px}

    /* gráficos */
    .bars{display:flex;align-items:flex-end;gap:14px;height:210px;padding-top:24px}
    .bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0}
    .bar .fill{width:100%;max-width:56px;min-height:4px;background:linear-gradient(180deg,var(--gold),#a98530);border-radius:5px 5px 0 0;transition:height .6s}
    .bar .v{margin-bottom:5px;font-size:11px;font-weight:600;white-space:nowrap}.bar .l{margin-top:7px;font-size:12px;color:var(--muted);text-transform:capitalize}
    .hbars{list-style:none;margin:0;padding:0;display:grid;gap:14px}
    .hbars .row{display:flex;justify-content:space-between;gap:10px;margin-bottom:5px;font-size:13px}
    .hbars .track{height:8px;background:#efebe0;border-radius:99px;overflow:hidden}.hbars .fill{height:100%;background:var(--gold);border-radius:99px}
    .states{display:flex;flex-wrap:wrap;gap:30px}.states div{display:flex;align-items:center;gap:10px}.states strong{font-size:22px}

    /* tablas */
    .scroll{overflow-x:auto}
    table{width:100%;border-collapse:collapse;font-size:13px}
    thead th{padding:11px 16px;background:var(--navy);color:#fff;font-size:11px;font-weight:600;letter-spacing:.08em;text-align:left;text-transform:uppercase;white-space:nowrap}
    tbody td{padding:12px 16px;border-top:1px solid var(--line);vertical-align:middle}
    tbody tr:nth-child(even){background:#faf8f3}tbody tr:hover{background:#f4f0e4}
    .card:not(.flush) table thead th{background:#f3efe4;color:var(--muted)}
    .num{text-align:right;font-variant-numeric:tabular-nums}.detail{max-width:320px;color:var(--muted)}
    .empty{padding:36px;text-align:center;color:var(--muted)}
    .pill{display:inline-block;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:600;background:#eceff4;color:#3d4a63}
    [data-s='Entregado']{background:#e2f3ea;color:#1f6b43}[data-s='Enviado']{background:#e3eefb;color:#25598f}
    [data-s='En confección']{background:#faf0d6;color:#7d5f12}[data-s='Pagado']{background:#ece7f6;color:#55408a}[data-s='Cancelado']{background:#fbe6e3;color:#9a2f22}
    select.status{padding:5px 8px;border:0;border-radius:99px;font-size:12px;font-weight:600}

    .tools{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px}
    .tools input,.tools select{padding:9px 12px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);font:inherit;min-width:220px}
    .tools input{flex:1;max-width:380px}
    .about-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
    .about-field{display:grid;gap:6px;color:var(--muted);font-size:12px;font-weight:600}
    .about-field textarea{width:100%;min-height:84px;resize:vertical;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);font:inherit;font-weight:400}
    .about-images{display:grid;grid-template-columns:repeat(2,1fr);gap:16px;margin-bottom:24px}
    .about-image-card{display:grid;gap:10px;padding:16px;border:1px solid var(--line);border-radius:10px}
    .about-image-card img{width:100%;height:220px;object-fit:cover;border-radius:8px}
    .about-file-input{display:none}
    .upload-hint{margin:0;color:var(--muted);font-size:12px}

    /* productos */
    .pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:18px}
    .pcard{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column;transition:box-shadow .25s,transform .25s}
    .pcard:hover{box-shadow:0 14px 34px rgba(16,26,46,.12);transform:translateY(-3px)}
    .pimg{aspect-ratio:4/5;background:#101827;overflow:hidden}.pimg img{width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block}
    .pbody{padding:14px 14px 16px;display:flex;flex-direction:column;gap:3px;flex:1}
    .tag{font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--gold-d)}
    .price{margin:2px 0 0;font:700 18px 'Inter',sans-serif}.meta{margin:0 0 10px;font-size:12px;color:var(--muted)}
    .actions{display:flex;gap:8px;margin-top:auto}

    /* ventanas */
    .overlay{position:fixed;inset:0;z-index:30;display:grid;place-items:center;padding:16px;background:rgba(8,12,22,.6);overflow:auto}
    .modal{width:min(640px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:26px;background:#fff;border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.4)}
    .modal.small{width:min(420px,100%)}.modal.small p{color:var(--muted);margin:0 0 4px}
    .modal-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}
    .grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
    .f{margin-bottom:14px;border:0;padding:0;min-width:0}.f label,.f legend{display:block;margin-bottom:5px;padding:0;font-size:12px;font-weight:600}
    .f input:not([type=checkbox]):not([type=color]),.f select,.f textarea{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:8px;font:inherit;background:#fff;color:var(--ink)}
    .image-field .upload-btn{display:inline-flex;margin-top:8px;cursor:pointer}
    .image-field .file-input{position:absolute;width:1px;height:1px;padding:0!important;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0!important}
    .image-field:focus-within .upload-btn{outline:2px solid var(--gold-d);outline-offset:2px}
    .upload-hint{margin:6px 0 0;color:var(--muted);font-size:12px}
    .image-preview{display:block;width:120px;height:150px;object-fit:cover;margin-top:10px;border:1px solid var(--line);border-radius:8px;background:#f5f3ee}
    .btn:disabled{opacity:.6;cursor:wait;transform:none}
    .chips{display:flex;flex-wrap:wrap;gap:8px}.chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border:1px solid var(--line);border-radius:99px;font-size:12px;font-weight:600;cursor:pointer;margin:0!important}
    .chip.on{background:#faf3df;border-color:var(--gold);color:#6f5a1c}.chip input{accent-color:var(--gold-d)}
    .colorrow{display:flex;gap:8px;margin-bottom:8px}.colorrow input[type=color]{width:44px;height:40px;padding:2px;border:1px solid var(--line);border-radius:8px;background:#fff}
    .colorrow input:not([type=color]){flex:1;padding:9px 12px;border:1px solid var(--line);border-radius:8px;font:inherit}
    .checks{display:flex;flex-wrap:wrap;gap:20px;font-size:13px}.checks label{display:flex;gap:8px;align-items:center}.checks input{accent-color:var(--gold-d)}
    .toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:40;padding:11px 20px;background:var(--navy);color:#fff;border-left:3px solid var(--gold);border-radius:8px;font-size:13px;box-shadow:0 12px 30px rgba(0,0,0,.3)}
    .reset{text-align:center;margin:10px 0 0}

    @media(max-width:1000px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.two{grid-template-columns:minmax(0,1fr)}}
    @media(max-width:760px){
      .topbar-in{flex-wrap:wrap;gap:0 14px;padding:8px 16px 0}
      .brand{order:1;padding:10px 0}.user{order:2;margin-left:auto;border:0;padding:0}.user .shop,.user span{display:none}
      nav{order:3;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));width:100%;min-width:0;margin:0;overflow:visible}
      nav button{padding:12px 6px;white-space:normal}
      .content{padding:22px 16px 60px}.grid2,.about-fields,.about-images{grid-template-columns:1fr}
    }
    @media(max-width:480px){
      .stats{grid-template-columns:minmax(0,1fr)}
      .two,.two>.card{min-width:0}
      .card{padding:16px}
      .bars{gap:clamp(4px,2vw,10px)}
      .bar .v{font-size:clamp(8px,2.5vw,10px);white-space:normal;text-align:center;overflow-wrap:anywhere}
      .pgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .tools input,.tools select{min-width:0;width:100%;max-width:none}
    }
  `]
})
export class AdminComponent {
  private readonly api = inject(ApiService);
  private readonly i18n = inject(I18nService);
  readonly products = inject(ProductService);
  readonly data = inject(AdminDataService);

  readonly nav = NAV;
  readonly categories = CATEGORIES;
  readonly sizes = SIZES;
  readonly statuses = STATUSES;

  readonly logged = signal(!!this.api.getToken());
  readonly section = signal<Section>('dashboard');
  loginUser = '';
  loginPass = '';
  readonly loginError = signal('');

  readonly pQuery = signal('');
  readonly pCat = signal('');
  readonly sQuery = signal('');
  readonly sStatus = signal('');
  readonly cQuery = signal('');
  readonly aboutLanguage = signal<Lang>('es');
  readonly aboutQuery = signal('');
  readonly aboutSavedContent = signal<AboutContent>({});
  readonly aboutDraft = signal<AboutContent>({});
  readonly aboutError = signal('');
  readonly aboutSaving = signal(false);
  readonly contentPage = signal<'all' | TextPage>('all');
  readonly contentLanguage = signal<Lang>('es');
  readonly contentQuery = signal('');
  readonly contentDraft = signal<Record<string, string>>({});
  readonly contentError = signal('');
  readonly contentSaving = signal(false);
  readonly homeError = signal('');
  readonly homeHeroDraft = signal('');
  readonly businessError = signal('');
  readonly businessSaving = signal(false);
  readonly businessDraft = { email: '', whatsapp: '', paymentInstructions: '', instagram: '' };
  readonly shownSiteTexts = computed(() => {
    const page = this.contentPage();
    const lang = this.contentLanguage();
    const query = this.contentQuery().trim().toLowerCase();
    return this.i18n.editableTexts()
      .filter(field => page === 'all' || field.page === page)
      .map(field => ({
        ...field,
        label: this.siteTextLabel(field.key),
        value: this.contentDraft()[field.key] ?? this.i18n.text(field.key, lang)
      }))
      .filter(field => !query || field.label.toLowerCase().includes(query) || field.key.toLowerCase().includes(query) || field.value.toLowerCase().includes(query));
  });
  readonly aboutImages: { key: AboutImageKey; label: string }[] = [
    { key: 'about.image.hero', label: 'Imagen principal' },
    { key: 'about.image.story', label: 'Imagen de nuestra historia' },
    { key: 'about.image.team.0', label: 'Integrante 1' },
    { key: 'about.image.team.1', label: 'Integrante 2' },
    { key: 'about.image.team.2', label: 'Integrante 3' },
    { key: 'about.image.team.3', label: 'Integrante 4' }
  ];
  readonly aboutFields = computed(() => aboutTextFields(this.aboutLanguage()).map(field => ({
    ...field,
    value: this.aboutSavedContent()[field.key] ?? field.value
  })));
  readonly shownAboutFields = computed(() => {
    const query = this.aboutQuery().trim().toLowerCase();
    return this.aboutFields().filter(field => !query || field.label.toLowerCase().includes(query) || field.value.toLowerCase().includes(query));
  });

  readonly draft = signal<Draft | null>(null);
  readonly imageProcessing = signal(false);
  readonly toDelete = signal<Product | null>(null);
  readonly formError = signal('');
  readonly toast = signal('');
  private toastTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    if (this.logged()) {
      void this.data.load();
      void this.loadAboutContent();
      void this.loadSiteTranslations();
      void this.loadHomeContent();
      void this.loadBusinessSettings();
    }
  }

  // ---- datos calculados ----
  readonly activeOrders = computed(() => this.data.orders().filter(o => o.status !== 'Cancelado'));
  readonly revenue = computed(() => this.activeOrders().reduce((s, o) => s + orderTotal(o), 0));
  readonly avgTicket = computed(() => (this.activeOrders().length ? this.revenue() / this.activeOrders().length : 0));
  readonly recent = computed(() => [...this.data.orders()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6));

  readonly byMonth = computed(() => {
    const m = new Map<string, number>();
    for (const o of this.activeOrders()) m.set(o.date.slice(0, 7), (m.get(o.date.slice(0, 7)) ?? 0) + orderTotal(o));
    const keys = [...m.keys()].sort().slice(-6);
    const max = Math.max(1, ...keys.map(k => m.get(k)!));
    return keys.map(k => ({ label: new Date(k + '-01T00:00:00').toLocaleDateString('es', { month: 'short' }).replace('.', ''), total: m.get(k)!, pct: Math.max(4, (m.get(k)! / max) * 100) }));
  });
  readonly byCategory = computed(() => {
    const m = new Map<string, number>();
    for (const o of this.activeOrders()) for (const l of o.lines) {
      const factor = o.subtotal ? o.total / o.subtotal : 0;
      m.set(l.category, (m.get(l.category) ?? 0) + l.unitPrice * l.quantity * factor);
    }
    const rows = [...m.entries()].map(([label, total]) => ({ label, total })).sort((a, b) => b.total - a.total);
    const max = Math.max(1, ...rows.map(r => r.total));
    return rows.map(r => ({ ...r, pct: (r.total / max) * 100 }));
  });
  readonly topProducts = computed(() => {
    const m = new Map<string, { units: number; total: number }>();
    for (const o of this.activeOrders()) for (const l of o.lines) {
      const cur = m.get(l.name) ?? { units: 0, total: 0 };
      const factor = o.subtotal ? o.total / o.subtotal : 0;
      m.set(l.name, { units: cur.units + l.quantity, total: cur.total + l.unitPrice * l.quantity * factor });
    }
    return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.units - a.units || b.total - a.total).slice(0, 5);
  });
  readonly byStatus = computed(() => this.statuses.map(label => ({ label, count: this.data.orders().filter(o => o.status === label).length })));

  readonly shownProducts = computed(() => {
    const q = this.pQuery().trim().toLowerCase(), c = this.pCat();
    return this.products.products().filter(p => (!c || p.category === c) && (!q || p.name.toLowerCase().includes(q)));
  });
  readonly shownSales = computed(() => {
    const q = this.sQuery().trim().toLowerCase(), s = this.sStatus();
    return [...this.data.orders()].sort((a, b) => b.date.localeCompare(a.date))
      .filter(o => (!s || o.status === s) && (!q || o.id.toLowerCase().includes(q) || this.customerName(o).toLowerCase().includes(q)));
  });
  readonly shownCustomers = computed(() => {
    const q = this.cQuery().trim().toLowerCase();
    return this.data.customers()
      .map(c => {
        const mine = this.activeOrders().filter(o => o.customerId === c.id);
        return { ...c, orders: mine.length, spent: mine.reduce((s, o) => s + orderTotal(o), 0) };
      })
      .filter(c => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  });

  // ---- utilidades de la vista ----
  money(n: number): string { return 'B/. ' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  fmtDate(iso: string): string { return new Date(iso + 'T00:00:00').toLocaleDateString('es-PA', { day: '2-digit', month: 'short', year: 'numeric' }); }
  total(o: Order): number { return orderTotal(o); }
  customerName(o: Order): string { return this.data.customer(o.customerId)?.name ?? 'Cliente eliminado'; }
  detail(o: Order): string { const [first, ...rest] = o.lines; return `${first.quantity}× ${first.name}${rest.length ? ` y ${rest.length} más` : ''}`; }
  val(e: Event): string { return (e.target as HTMLInputElement | HTMLSelectElement).value; }
  imgError(e: Event): void { const i = e.target as HTMLImageElement; if (i.src !== NO_IMG) i.src = NO_IMG; }
  go(section: Section): void {
    this.section.set(section);
    if (['ventas', 'citas', 'consultas', 'clientes', 'reportes'].includes(section)) void this.data.load();
    if (section === 'productos') void this.products.refresh();
    if (section === 'contenido') { void this.loadSiteTranslations(); void this.loadHomeContent(); }
    if (section === 'negocio') void this.loadBusinessSettings();
  }

  async login(): Promise<void> {
    this.loginError.set('');
    try {
      const response = await this.api.login(this.loginUser, this.loginPass);
      if (response.user.role !== 'admin') {
        this.loginError.set('Esta cuenta no tiene permisos de administrador.');
        return;
      }
      this.api.setToken(response.token);
      this.loginPass = '';
      this.logged.set(true);
      void this.data.load();
      void this.loadAboutContent();
      void this.loadSiteTranslations();
      void this.loadHomeContent();
      void this.loadBusinessSettings();
    } catch (error) {
      this.loginError.set(this.api.errorMessage(error, 'No se pudo iniciar sesión. Verifica que la API esté activa e inténtalo otra vez.'));
    }
  }
  logout(): void { this.api.clearToken(); this.logged.set(false); this.section.set('dashboard'); }

  changeContentPage(value: string): void {
    if (value !== 'all' && !CONTENT_PAGES.includes(value as TextPage)) return;
    this.contentPage.set(value as 'all' | TextPage);
    this.contentDraft.set({});
  }

  changeContentLanguage(value: string): void {
    if (value !== 'es' && value !== 'en' && value !== 'pt') return;
    this.contentLanguage.set(value);
    this.contentDraft.set({});
  }

  updateSiteText(key: string, value: string): void {
    this.contentDraft.update(draft => ({ ...draft, [key]: value }));
  }

  async loadSiteTranslations(): Promise<void> {
    this.contentError.set('');
    try {
      await this.i18n.refreshServerOverrides();
      this.contentDraft.set({});
    } catch (error) {
      this.contentError.set(this.api.errorMessage(error, 'No se pudieron cargar los textos del sitio.'));
    }
  }

  async saveSiteTranslations(): Promise<void> {
    this.contentSaving.set(true);
    this.contentError.set('');
    const lang = this.contentLanguage();
    const selected = this.i18n.editableTexts().filter(field =>
      this.contentPage() === 'all' || field.page === this.contentPage()
    );
    const next = { ...this.i18n.textOverrides() };
    for (const { key } of selected) {
      const value = this.contentDraft()[key] ?? this.i18n.text(key, lang);
      const values = { ...(next[key] ?? {}) };
      if (value === this.i18n.defaultText(key, lang)) delete values[lang];
      else values[lang] = value;
      if (Object.keys(values).length) next[key] = values;
      else delete next[key];
    }
    try {
      await this.i18n.publishTextOverrides(next);
      this.contentDraft.set({});
      this.notify('Los textos se guardaron y publicaron.');
    } catch (error) {
      this.contentError.set(this.api.errorMessage(error, 'No se pudieron guardar los textos del sitio.'));
    } finally {
      this.contentSaving.set(false);
    }
  }

  async resetSiteTextLanguage(): Promise<void> {
    this.contentSaving.set(true);
    this.contentError.set('');
    const lang = this.contentLanguage();
    const selected = this.i18n.editableTexts().filter(field =>
      this.contentPage() === 'all' || field.page === this.contentPage()
    );
    const next = { ...this.i18n.textOverrides() };
    for (const { key } of selected) {
      const values = { ...(next[key] ?? {}) };
      delete values[lang];
      if (Object.keys(values).length) next[key] = values;
      else delete next[key];
    }
    try {
      await this.i18n.publishTextOverrides(next);
      this.contentDraft.set({});
      this.notify('Se restauraron los textos originales.');
    } catch (error) {
      this.contentError.set(this.api.errorMessage(error, 'No se pudieron restaurar los textos.'));
    } finally {
      this.contentSaving.set(false);
    }
  }

  private siteTextLabel(key: string): string {
    return key.split('.').map(part => part.replace(/([a-z])([A-Z])/g, '$1 $2'))
      .map(part => part.replace(/^./, char => char.toUpperCase())).join(' · ');
  }

  async loadHomeContent(): Promise<void> {
    this.homeError.set('');
    try {
      const content = await this.api.getHomeContent();
      this.homeHeroDraft.set(content.heroImage ?? '');
    } catch (error) {
      this.homeError.set(this.api.errorMessage(error, 'No se pudo cargar la imagen principal.'));
    }
  }

  homeImagePreview(): string {
    return this.homeHeroDraft() || 'assets/images/FONDO-PAREJA.png';
  }

  restoreHomeImage(): void { this.homeHeroDraft.set(''); }

  async onHomeImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.homeError.set('');
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      this.homeError.set('Elige una imagen JPG, PNG, WebP o GIF.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      this.homeError.set('La imagen debe pesar menos de 12 MB.');
      return;
    }
    this.imageProcessing.set(true);
    try {
      const image = await this.optimizeImage(file);
      if (image.length > 5_600_000) {
        this.homeError.set('La imagen optimizada supera el límite de almacenamiento. Prueba con otra imagen.');
        return;
      }
      this.homeHeroDraft.set(image);
    } catch {
      this.homeError.set('No se pudo procesar la imagen. Prueba con otro archivo.');
    } finally {
      this.imageProcessing.set(false);
    }
  }

  async saveHomeImage(): Promise<void> {
    this.contentSaving.set(true);
    this.homeError.set('');
    try {
      await this.api.saveHomeContent({ heroImage: this.homeHeroDraft() });
      this.notify('La imagen principal se publicó.');
    } catch (error) {
      this.homeError.set(this.api.errorMessage(error, 'No se pudo guardar la imagen principal.'));
    } finally {
      this.contentSaving.set(false);
    }
  }

  async loadBusinessSettings(): Promise<void> {
    this.businessError.set('');
    try {
      const settings = await this.api.getPublicSettings();
      this.businessDraft.email = settings.email ?? '';
      this.businessDraft.whatsapp = settings.whatsapp ?? '';
      this.businessDraft.paymentInstructions = settings.paymentInstructions ?? '';
      this.businessDraft.instagram = settings.instagram ?? '';
    } catch (error) {
      this.businessError.set(this.api.errorMessage(error, 'No se pudieron cargar los datos comerciales.'));
    }
  }

  async saveBusinessSettings(): Promise<void> {
    this.businessSaving.set(true);
    this.businessError.set('');
    try {
      await this.api.saveBusinessSettings({ ...this.businessDraft });
      this.notify('Los datos comerciales se guardaron y publicaron.');
    } catch (error) {
      this.businessError.set(this.api.errorMessage(error, 'No se pudieron guardar los datos comerciales.'));
    } finally {
      this.businessSaving.set(false);
    }
  }

  async loadAboutContent(): Promise<void> {
    this.aboutError.set('');
    try {
      const content = await this.api.getAboutContent();
      this.aboutSavedContent.set(content);
      this.resetAboutDraft();
    } catch (error) {
      this.aboutError.set(this.api.errorMessage(error, 'No se pudieron cargar los textos de Nosotros.'));
    }
  }

  changeAboutLanguage(value: string): void {
    if (value !== 'es' && value !== 'en' && value !== 'pt') return;
    this.aboutLanguage.set(value);
    this.resetAboutDraft();
  }

  updateAboutField(key: string, value: string): void {
    this.aboutDraft.update(draft => ({ ...draft, [key]: value }));
  }

  async saveAboutContent(): Promise<void> {
    this.aboutSaving.set(true);
    this.aboutError.set('');
    const content = { ...this.aboutSavedContent(), ...this.aboutDraft() };
    for (const key of this.aboutImages.map(image => image.key)) {
      if (!content[key]) delete content[key];
    }
    try {
      await this.api.saveAboutContent(content);
      this.aboutSavedContent.set(content);
      this.resetAboutDraft();
      this.notify('La página Nosotros se guardó y publicó.');
    } catch (error) {
      this.aboutError.set(this.api.errorMessage(error, 'No se pudieron guardar los textos de Nosotros.'));
    } finally {
      this.aboutSaving.set(false);
    }
  }

  async resetAboutLanguage(): Promise<void> {
    const suffix = `.${this.aboutLanguage()}`;
    const content = Object.fromEntries(Object.entries(this.aboutSavedContent()).filter(([key]) => !key.endsWith(suffix)));
    this.aboutSaving.set(true);
    this.aboutError.set('');
    try {
      await this.api.saveAboutContent(content);
      this.aboutSavedContent.set(content);
      this.resetAboutDraft();
      this.notify('Se restauraron los textos originales de este idioma.');
    } catch (error) {
      this.aboutError.set(this.api.errorMessage(error, 'No se pudieron restaurar los textos.'));
    } finally {
      this.aboutSaving.set(false);
    }
  }

  private resetAboutDraft(): void {
    const fields = aboutTextFields(this.aboutLanguage());
    this.aboutDraft.set(Object.fromEntries(fields.map(field => [
      field.key,
      this.aboutSavedContent()[field.key] ?? field.value
    ])));
  }

  aboutImagePreview(key: AboutImageKey): string {
    const pending = this.aboutDraft()[key];
    if (pending !== undefined) return pending || ABOUT_DEFAULT_IMAGES[key] || '';
    return this.aboutSavedContent()[key] || ABOUT_DEFAULT_IMAGES[key] || '';
  }

  restoreAboutImage(key: AboutImageKey): void {
    this.aboutDraft.update(draft => ({ ...draft, [key]: '' }));
  }

  async onAboutImageSelected(event: Event, key: AboutImageKey): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.aboutError.set('');
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      this.aboutError.set('Elige una imagen JPG, PNG, WebP o GIF.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      this.aboutError.set('La imagen debe pesar menos de 12 MB.');
      return;
    }
    this.imageProcessing.set(true);
    try {
      const dataUrl = await this.optimizeImage(file);
      if (dataUrl.length > 4 * 1024 * 1024) {
        this.aboutError.set('La imagen optimizada supera el límite de almacenamiento. Prueba con otra imagen.');
        return;
      }
      this.aboutDraft.update(draft => ({ ...draft, [key]: dataUrl }));
    } catch {
      this.aboutError.set('No se pudo procesar la imagen. Prueba con otro archivo.');
    } finally {
      this.imageProcessing.set(false);
    }
  }

  // ---- productos ----
  openEditor(p: Product | null): void {
    this.formError.set('');
    this.draft.set(p
      ? { id: p.id, name: p.name, price: p.price, category: p.category, image: p.image, backImage: p.backImage ?? '', description: p.description, madeToMeasure: p.madeToMeasure, featured: !!p.featured, sizes: [...p.sizes], colors: p.colors.map(c => ({ ...c })), stock: p.stock }
      : { id: null, name: '', price: 0, category: 'Vestidos de noche', image: '', backImage: '', description: '', madeToMeasure: true, featured: false, sizes: ['S', 'M', 'L'], colors: [{ name: 'Negro', hex: '#101018' }], stock: null });
  }
  closeEditor(): void { this.draft.set(null); this.formError.set(''); }
  async onImageSelected(event: Event, side: 'front' | 'back'): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const draft = this.draft();
    input.value = '';
    if (!file || !draft) return;
    this.formError.set('');
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      this.formError.set('Elige una imagen JPG, PNG, WebP o GIF.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      this.formError.set('La imagen debe pesar menos de 12 MB.');
      return;
    }

    this.imageProcessing.set(true);
    try {
      const dataUrl = await this.optimizeImage(file);
      if (this.draft() === draft) {
        if (side === 'front') draft.image = dataUrl;
        else draft.backImage = dataUrl;
      }
    } catch {
      if (this.draft() === draft) this.formError.set('No se pudo procesar la imagen. Prueba con otro archivo.');
    } finally {
      this.imageProcessing.set(false);
    }
  }
  private optimizeImage(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(objectUrl);
        if (image.naturalWidth > 12000 || image.naturalHeight > 12000) {
          reject(new Error('La imagen tiene dimensiones demasiado grandes.'));
          return;
        }
        const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        const context = canvas.getContext('2d');
        if (!context) { reject(new Error('No se pudo preparar la imagen.')); return; }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(blob => {
          if (!blob) { reject(new Error('No se pudo comprimir la imagen.')); return; }
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('No se pudo leer la imagen.'));
          reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
          reader.readAsDataURL(blob);
        }, 'image/webp', 0.8);
      };
      image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('No se pudo abrir la imagen.')); };
      image.src = objectUrl;
    });
  }
  toggleSize(d: Draft, s: string): void { d.sizes = d.sizes.includes(s) ? d.sizes.filter(x => x !== s) : SIZES.filter(x => x === s || d.sizes.includes(x)); }
  addColor(d: Draft): void { d.colors = [...d.colors, { name: '', hex: '#c9a24b' }]; }
  removeColor(d: Draft, i: number): void { d.colors = d.colors.filter((_, k) => k !== i); }
  async saveDraft(): Promise<void> {
    const d = this.draft(); if (!d) return;
    const name = d.name.trim(), price = Number(d.price);
    if (!name) { this.formError.set('El nombre es obligatorio.'); return; }
    if (!Number.isFinite(price) || price < 0) { this.formError.set('Escribe un precio válido (0 o más).'); return; }
    if (d.stock !== null && (!Number.isInteger(d.stock) || d.stock < 0 || d.stock > 1_000_000)) { this.formError.set('El stock debe ser un entero entre 0 y 1,000,000, o quedar vacío.'); return; }
    if (!d.sizes.length) { this.formError.set('Elige al menos una talla.'); return; }
    const colors = d.colors.filter(c => c.name.trim()).map(c => ({ name: c.name.trim(), hex: c.hex }));
    try {
      await this.products.save({ ...(d.id !== null ? { id: d.id } : {}), name, price, category: d.category, image: d.image.trim(), ...(d.backImage.trim() ? { backImage: d.backImage.trim() } : {}), description: d.description.trim(), madeToMeasure: d.madeToMeasure, featured: d.featured, sizes: d.sizes, colors: colors.length ? colors : [{ name: 'Negro', hex: '#101018' }], stock: d.stock });
      this.notify(d.id ? 'Producto actualizado en PostgreSQL.' : 'Producto guardado en PostgreSQL.');
      this.closeEditor();
    } catch (error) {
      this.formError.set(this.api.errorMessage(error, 'No se pudo guardar el producto. Verifica la conexión y tus permisos.'));
    }
  }
  async confirmDelete(): Promise<void> {
    const product = this.toDelete();
    if (!product) return;
    try {
      await this.products.delete(product.id);
      this.toDelete.set(null);
      this.notify('Producto eliminado de PostgreSQL.');
    } catch (error) {
      this.notify(this.api.errorMessage(error, 'No se pudo eliminar el producto.'));
    }
  }

  // ---- ventas ----
  async setStatus(order: Order, value: string): Promise<void> {
    const status = this.statuses.find(candidate => candidate === value);
    if (!status) return;
    try {
      await this.data.setStatus(order.id, status);
      this.notify(`Pedido ${order.id}: ${status}.`);
    } catch (error) {
      this.notify(this.api.errorMessage(error, 'No se pudo actualizar el pedido.'));
      void this.data.load();
    }
  }
  paymentName(method: string): string {
    return ({ transferencia: 'Transferencia', yappy: 'Yappy', coordinar: 'Coordinar' } as Record<string, string>)[method] ?? 'No especificado';
  }
  stockLabel(stock: number | null): string {
    return stock === null ? 'Sin control' : stock === 0 ? 'Agotado' : `${stock} disponibles`;
  }
  async setAppointmentStatus(appointment: Appointment, value: string): Promise<void> {
    if (!['nueva', 'confirmada', 'cancelada'].includes(value)) return;
    try {
      await this.data.setAppointmentStatus(appointment.id, value);
      this.notify(`Cita #${appointment.id} actualizada.`);
    } catch (error) {
      this.notify(this.api.errorMessage(error, 'No se pudo actualizar la cita.'));
      void this.data.load();
    }
  }
  async setInquiryStatus(inquiry: Inquiry, value: string): Promise<void> {
    if (!['nueva', 'respondida', 'cerrada'].includes(value)) return;
    try {
      await this.data.setInquiryStatus(inquiry.id, value);
      this.notify(`Consulta #${inquiry.id} actualizada.`);
    } catch (error) {
      this.notify(this.api.errorMessage(error, 'No se pudo actualizar la consulta.'));
      void this.data.load();
    }
  }
  exportSales(): void {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [['Pedido', 'Fecha', 'Cliente', 'Detalle', 'Total (B/.)', 'Estado'], ...this.shownSales().map(o => [o.id, o.date, this.customerName(o), o.lines.map(l => `${l.quantity}x ${l.name} (${l.size})`).join(' | '), orderTotal(o).toFixed(2), o.status])];
    const blob = new Blob(['\uFEFF' + rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ventas-maison-dalla.csv'; a.click(); URL.revokeObjectURL(a.href);
  }

  private notify(msg: string): void { this.toast.set(msg); clearTimeout(this.toastTimer); this.toastTimer = setTimeout(() => this.toast.set(''), 2600); }

  @HostListener('document:keydown.escape')
  onEsc(): void { if (this.toDelete()) this.toDelete.set(null); else if (this.draft()) this.closeEditor(); }
}