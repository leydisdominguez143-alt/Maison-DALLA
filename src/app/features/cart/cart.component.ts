import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { I18nService } from '../../core/services/i18n.service';
import { ApiService, PublicSettings } from '../../core/services/api.service';

@Component({
  standalone: true,
  selector: 'app-cart',
  imports: [FormsModule, RouterLink],
  template: `
    <section class="container cart-page">
      <span class="eyebrow">{{ t('cart.selection') }}</span><h1 class="page-heading">{{ t('cart.title.a') }} <em>{{ t('cart.title.b') }}</em></h1>
      @if(cart.items().length===0){
        <div class="empty panel"><span class="empty-icon">♧</span><h2>{{ t('cart.empty.title') }}</h2><p class="muted">{{ t('cart.empty.text') }}</p><div><a class="button" routerLink="/catalogo">{{ t('cart.explore') }}</a><a class="button secondary" routerLink="/atelier">{{ t('cart.atelier') }}</a></div></div>
      } @else {
        <div class="cart-layout"><div class="cart-items">
          @for(item of cart.items();track item.lineId){
            <article class="cart-item panel"><div class="swatch" [style.background]="item.color"></div><div class="item-info"><span class="eyebrow">{{item.madeToMeasure ? t('cart.made') : t('cart.collection')}}</span><h2>{{productName(item.productId, item.name)}}</h2><p>{{ t('cart.sizeColor', { size: item.size, color: item.color }) }}</p>@if(item.measurements){<small>{{ t('cart.measurements', { bust: item.measurements.bust, waist: item.measurements.waist, hips: item.measurements.hips, height: item.measurements.height }) }}</small>}<div class="quantity"><button (click)="change(item.lineId,item.quantity-1)" [disabled]="item.quantity<=1" [attr.aria-label]="t('cart.decrease')">−</button><span>{{item.quantity}}</span><button (click)="change(item.lineId,item.quantity+1)" [attr.aria-label]="t('cart.increase')">+</button><button class="remove" (click)="cart.remove(item.lineId)">{{ t('cart.remove') }}</button></div></div><strong>B/. {{(item.unitPrice*item.quantity).toFixed(2)}}</strong></article>
          }
        </div><aside class="summary panel"><h2>{{ t('cart.summary') }}</h2><div><span>{{ t('cart.subtotal') }}</span><strong>B/. {{cart.subtotal().toFixed(2)}}</strong></div><div><span>{{ t('cart.discount') }}</span><strong>− B/. {{cart.discount().toFixed(2)}}</strong></div><div><span>{{ t('cart.taxable') }}</span><strong>B/. {{cart.taxableAmount().toFixed(2)}}</strong></div><div><span>{{ t('cart.tax') }}</span><strong>B/. {{cart.itbms().toFixed(2)}}</strong></div><div class="total"><span>{{ t('cart.total') }}</span><strong>B/. {{cart.total().toFixed(2)}}</strong></div><label for="promo">{{ t('cart.promo') }}</label><div class="promo"><input id="promo" #promo [placeholder]="t('cart.code')"><button (click)="applyPromo(promo.value)">{{ t('cart.apply') }}</button></div>@if (promoMessage()) {<p class="promo-message">{{ promoMessage() }}</p>}@if (!checkoutOpen()) {<button class="button checkout" (click)="checkoutOpen.set(true)">{{ t('cart.checkout') }}</button>}@else {<form class="checkout-form" (ngSubmit)="checkout()"><h3>Guardar pedido</h3><div class="mode"><button type="button" [class.active]="checkoutMode==='register'" (click)="checkoutMode='register'; checkoutError.set('')">Crear cuenta</button><button type="button" [class.active]="checkoutMode==='login'" (click)="checkoutMode='login'; checkoutError.set('')">Ya tengo cuenta</button></div>@if(checkoutMode==='register'){<label for="customer-name">Nombre</label><input id="customer-name" name="customerName" [(ngModel)]="customerName" autocomplete="name" required minlength="2">}<label for="customer-email">Correo</label><input id="customer-email" name="customerEmail" type="email" [(ngModel)]="customerEmail" autocomplete="email" required><label for="customer-password">Contraseña</label><input id="customer-password" name="customerPassword" type="password" [(ngModel)]="customerPassword" autocomplete="current-password" required [attr.minlength]="checkoutMode === 'register' ? 8 : null" maxlength="100" [attr.pattern]="checkoutMode === 'register' ? '(?=.*[A-Za-z])(?=.*[0-9]).{8,100}' : null"><small class="password-hint">@if(checkoutMode==='register'){Usa al menos 8 caracteres, incluyendo una letra y un número.}@else{Escribe la contraseña de tu cuenta.}</small><label for="payment-method">Forma de pago</label><select id="payment-method" name="paymentMethod" [(ngModel)]="paymentMethod"><option value="transferencia">Transferencia bancaria</option><option value="yappy">Yappy</option><option value="coordinar">Coordinar con el atelier</option></select><p class="payment-note">El pedido queda pendiente; esta página no procesa pagos. El atelier coordinará el pago y confirmará la recepción manualmente.@if(settings()?.paymentInstructions){<br><strong>{{settings()!.paymentInstructions}}</strong>}</p><button class="button checkout" type="submit" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Registrar pedido pendiente' }}</button><button type="button" class="checkout-cancel" (click)="checkoutOpen.set(false)">Cancelar</button>@if(checkoutError()){<p class="promo-message" role="alert">{{checkoutError()}}</p>}</form>}<p class="legal">{{ t('cart.legal') }}</p></aside></div>
      }
      @if(checkoutMessage){<div class="notice" role="status">{{checkoutMessage}}</div>}
    </section>
  `,
  styles: [`
    .cart-page{min-height:70vh;padding-block:70px 100px}.empty{padding:55px 25px;text-align:center;margin-top:25px}.empty-icon{font-size:40px;color:var(--dalla-gold)}.empty h2{font:500 28px var(--font-editorial)}.empty p{font-size:12px}.empty>div{display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:25px}.cart-layout{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(290px,.8fr);gap:24px;margin-top:30px}.cart-items{display:grid;gap:12px;align-content:start}.cart-item{padding:18px;display:grid;grid-template-columns:62px 1fr auto;gap:16px;align-items:start}.swatch{width:62px;height:78px;border:1px solid var(--dalla-border)}.item-info h2{font:500 23px var(--font-editorial);margin:8px 0}.item-info p,.item-info small{font-size:10px;color:var(--dalla-muted);line-height:1.6}.cart-item>strong{font-size:12px;white-space:nowrap}.quantity{display:flex;align-items:center;gap:12px;margin-top:15px;font-size:11px}.quantity button{width:27px;height:27px;background:transparent;border:1px solid var(--dalla-border);color:var(--dalla-ivory)}.quantity button:disabled{opacity:.35}.quantity .remove{width:auto;border:0;color:#d8a39d}.summary{padding:25px;height:max-content}.summary h2{font:500 25px var(--font-editorial);margin:0 0 24px}.summary>div{display:flex;justify-content:space-between;gap:12px;padding:13px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:11px}.summary>div strong{font-weight:500}.summary .total{margin-top:8px;font-size:13px;color:var(--dalla-gold-light)}.summary label{margin-top:22px}.promo{display:flex}.promo input{min-width:0}.promo button{border:1px solid var(--dalla-gold);background:transparent;color:var(--dalla-gold-light);padding:0 12px;font-size:10px}.promo-message,.legal,.payment-note{font-size:10px;line-height:1.6;color:var(--dalla-muted)}.payment-note strong{color:var(--dalla-gold-light)}.checkout{width:100%;margin-top:20px}.checkout-form{margin-top:20px;border-top:1px solid var(--dalla-border);padding-top:12px}.checkout-form h3{font:500 20px var(--font-editorial)}.checkout-form input,.checkout-form select{width:100%}.password-hint{display:block;margin-top:6px;color:var(--dalla-muted);font-size:11px;line-height:1.5}.mode{display:flex;gap:8px}.mode button,.checkout-cancel{border:1px solid var(--dalla-border);background:transparent;color:var(--dalla-ivory);padding:8px;font-size:10px}.mode button.active{border-color:var(--dalla-gold);color:var(--dalla-gold-light)}.notice{position:fixed;bottom:24px;right:24px;background:var(--dalla-gold);color:#080c14;padding:18px;z-index:50;font-size:12px}
    @media(max-width:800px){.cart-layout{grid-template-columns:1fr}}@media(max-width:500px){.cart-item{grid-template-columns:45px 1fr}.swatch{width:45px;height:60px}.cart-item>strong{grid-column:2}.empty h2{font-size:23px}}
  `]
})
export class CartComponent {
  readonly cart = inject(CartService);
  private readonly tr = inject(I18nService);
  private readonly api = inject(ApiService);
  t = (key: string, vars?: Record<string, string | number>) => this.tr.t(key, vars);
  productName = (id: number, fallback: string) => this.tr.productName(id, fallback);
  readonly promoMessage = signal('');
  readonly checkoutOpen = signal(false);
  readonly checkoutError = signal('');
  readonly saving = signal(false);
  readonly settings = signal<PublicSettings | null>(null);
  checkoutMode: 'register' | 'login' = 'register';
  paymentMethod: 'transferencia' | 'yappy' | 'coordinar' = 'coordinar';
  customerName = '';
  customerEmail = '';
  customerPassword = '';
  checkoutMessage = '';
  constructor() {
    void this.api.getPublicSettings().then(
      settings => this.settings.set(settings),
      error => this.checkoutError.set(this.api.errorMessage(error, 'No se pudo cargar la configuración comercial.'))
    );
  }
  change(lineId:string,quantity:number):void { this.cart.updateQuantity(lineId,quantity); }
  applyPromo(code:string):void {
    const normalized=code.trim().toUpperCase();
    if(normalized==='DALLA10'){this.cart.applyPromotion({code:normalized,discountPercent:10});this.promoMessage.set(this.t('cart.promo.success'));}
    else {this.cart.applyPromotion(null);this.promoMessage.set(this.t(normalized?'cart.promo.invalid':'cart.promo.empty'));}
  }
  async checkout(): Promise<void> {
    this.checkoutError.set('');
    this.saving.set(true);
    try {
      const session = this.checkoutMode === 'register'
        ? await this.api.register(this.customerName, this.customerEmail, this.customerPassword)
        : await this.api.login(this.customerEmail, this.customerPassword);
      if (session.user.role !== 'customer') {
        this.checkoutError.set('Usa una cuenta de cliente para realizar el pedido.');
        return;
      }
      this.api.setToken(session.token);
      const promotion = this.cart.promotion();
      const order = await this.api.createOrder({
        items: this.cart.items().map(item => ({
          productId: item.productId,
          quantity: item.quantity,
          size: item.size,
          color: item.color,
          ...(item.measurements ? { measurements: item.measurements } : {})
        })),
        ...(promotion ? { promoCode: promotion.code } : {}),
        paymentMethod: this.paymentMethod
      });
      this.cart.clear();
      this.checkoutOpen.set(false);
      this.checkoutMessage = `Pedido #${order.id} registrado por B/. ${Number(order.total).toFixed(2)}. Pago pendiente de coordinación; no se ha procesado ningún cobro.`;
      this.customerPassword = '';
    } catch (error) {
      this.checkoutError.set(this.api.errorMessage(error, 'No se pudo guardar el pedido. Verifica tus datos y vuelve a intentarlo.'));
    } finally {
      this.saving.set(false);
    }
  }
}
