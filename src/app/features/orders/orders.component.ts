import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiOrder, ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';

const ORDER_STATUS_KEYS: Record<string, string> = {
  pendiente: 'orders.status.pending',
  pagado: 'orders.status.paid',
  en_confeccion: 'orders.status.making',
  enviado: 'orders.status.shipped',
  entregado: 'orders.status.delivered',
  cancelado: 'orders.status.cancelled'
};
const PAYMENT_STATUS_KEYS: Record<string, string> = {
  pendiente: 'orders.payment.pending',
  confirmado: 'orders.payment.confirmed',
  cancelado: 'orders.payment.cancelled',
  rechazado: 'orders.payment.rejected'
};

@Component({
  standalone: true,
  selector: 'app-orders',
  imports: [FormsModule, RouterLink],
  template: `
    <section class="orders-page container">
      <header class="orders-heading">
        <span class="eyebrow">{{ t('nav.orders') }}</span>
        <h1 class="page-heading">{{ t('orders.title') }}</h1>
        <p>{{ t('orders.intro') }}</p>
      </header>

      @if (!authenticated()) {
        <form class="login-panel panel" (ngSubmit)="login()">
          <h2>{{ t('orders.login.title') }}</h2>
          <label for="orders-email">{{ t('orders.login.email') }}</label>
          <input id="orders-email" name="email" type="email" [(ngModel)]="email" autocomplete="email" required>
          <label for="orders-password">{{ t('orders.login.password') }}</label>
          <input id="orders-password" name="password" type="password" [(ngModel)]="password" autocomplete="current-password" required>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button class="button" type="submit" [disabled]="loading()">{{ loading() ? t('orders.login.loading') : t('orders.login.submit') }}</button>
        </form>
      } @else {
        <div class="orders-toolbar">
          <p>{{ t('orders.manualNotice') }}</p>
          <button class="sign-out" type="button" (click)="logout()">{{ t('orders.logout') }}</button>
        </div>
        @if (loading()) { <p class="state" role="status">{{ t('orders.login.loading') }}</p> }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @if (!loading() && !error() && orders().length === 0) {
          <div class="empty panel">
            <p>{{ t('orders.empty') }}</p>
            <a class="button" routerLink="/catalogo">{{ t('orders.explore') }}</a>
          </div>
        }
        @if (!loading() && orders().length > 0) {
          <div class="order-list">
            @for (order of orders(); track order.id) {
              <article class="order-card panel">
                <header class="order-header">
                  <div>
                    <h2>{{ t('orders.number', { id: order.id }) }}</h2>
                    <p>{{ t('orders.date') }}: {{ formatDate(order.createdAt) }}</p>
                  </div>
                  <span class="status" [attr.data-status]="order.status">{{ statusLabel(order.status) }}</span>
                </header>
                <ul class="items">
                  @for (item of order.items; track $index) {
                    <li>
                      <span>{{ item.quantity }} × {{ item.name }} · {{ item.size }} · {{ item.color }}</span>
                      <strong>B/. {{ (Number(item.unitPrice) * item.quantity).toFixed(2) }}</strong>
                    </li>
                  }
                </ul>
                <div class="order-total">
                  <span>{{ t('orders.payment') }}: {{ paymentStatusLabel(order.paymentStatus) }}</span>
                  <strong>{{ t('orders.total') }}: B/. {{ Number(order.total).toFixed(2) }}</strong>
                </div>
              </article>
            }
          </div>
        }
      }
    </section>
  `,
  styles: [`
    .orders-page{min-height:75vh;padding-block:70px 100px;max-width:1000px}
    .orders-heading{margin-bottom:32px}.orders-heading .eyebrow{color:var(--dalla-gold-light)}
    .orders-heading>p{color:var(--dalla-muted);font-size:14px}
    .login-panel{max-width:520px;margin:0 auto;padding:30px}
    .login-panel h2{margin:0 0 24px;font:500 27px var(--font-editorial)}
    .login-panel label{display:block;margin:16px 0 7px;color:var(--dalla-muted);font-size:13px}
    .login-panel input{width:100%;min-height:46px}
    .login-panel .button{width:100%;margin-top:24px}
    .orders-toolbar{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:20px;color:var(--dalla-muted);font-size:13px}
    .sign-out{border:1px solid var(--dalla-border);padding:10px 16px;background:transparent;color:var(--dalla-ivory);cursor:pointer}
    .order-list{display:grid;gap:16px}.order-card{padding:24px}
    .order-header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
    .order-header h2{margin:0;font:500 24px var(--font-editorial)}
    .order-header p{margin:7px 0;color:var(--dalla-muted);font-size:12px}
    .status{padding:8px 12px;border:1px solid var(--dalla-border);color:var(--dalla-gold-light);font-size:12px}
    .status[data-status="cancelado"]{color:#d9867d}
    .items{display:grid;gap:10px;margin:18px 0;padding:16px 0;list-style:none;border-top:1px solid var(--dalla-border);border-bottom:1px solid var(--dalla-border)}
    .items li,.order-total{display:flex;justify-content:space-between;gap:16px;color:var(--dalla-muted);font-size:13px}
    .items strong,.order-total strong{color:var(--dalla-ivory);font-weight:600}
    .order-total{align-items:center;flex-wrap:wrap}
    .error{color:#d9867d;font-size:13px}.state{color:var(--dalla-muted)}
    .empty{padding:32px;text-align:center}.empty .button{display:inline-flex;margin-top:12px}
    @media(max-width:600px){.orders-page{padding-block:46px 70px}.login-panel,.order-card,.empty{padding:20px}.orders-toolbar{align-items:flex-start;flex-direction:column}.order-header{flex-direction:column}.items li{align-items:flex-start}.order-total{align-items:flex-start;flex-direction:column}}
  `]
})
export class OrdersComponent {
  private readonly api = inject(ApiService);
  private readonly i18n = inject(I18nService);
  readonly authenticated = signal(!!this.api.getToken());
  readonly orders = signal<ApiOrder[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  email = '';
  password = '';

  constructor() {
    if (this.authenticated()) void this.loadOrders();
  }

  t = (key: string, vars?: Record<string, string | number>) => this.i18n.t(key, vars);
  Number(value: number | string): number { return Number(value); }

  async login(): Promise<void> {
    this.error.set('');
    this.loading.set(true);
    try {
      const session = await this.api.login(this.email, this.password);
      if (session.user.role !== 'customer') {
        this.error.set(this.t('orders.login.customerOnly'));
        return;
      }
      this.api.setToken(session.token);
      this.authenticated.set(true);
      this.password = '';
      await this.loadOrders();
    } catch (error) {
      this.error.set(this.api.errorMessage(error, this.t('orders.error')));
    } finally {
      this.loading.set(false);
    }
  }

  async loadOrders(): Promise<void> {
    this.error.set('');
    this.loading.set(true);
    try {
      this.orders.set(await this.api.listMyOrders());
    } catch (error) {
      this.error.set(this.api.errorMessage(error, this.t('orders.error')));
    } finally {
      this.loading.set(false);
    }
  }

  logout(): void {
    this.api.clearToken();
    this.authenticated.set(false);
    this.orders.set([]);
    this.error.set('');
  }

  statusLabel(status: string): string {
    const key = ORDER_STATUS_KEYS[status];
    if (!key) throw new Error(`Estado de pedido desconocido: ${status}`);
    return this.t(key);
  }

  paymentStatusLabel(status: string): string {
    const key = PAYMENT_STATUS_KEYS[status];
    if (!key) throw new Error(`Estado de pago desconocido: ${status}`);
    return this.t(key);
  }

  formatDate(value: string): string {
    return new Date(value).toLocaleDateString(this.i18n.lang());
  }
}
