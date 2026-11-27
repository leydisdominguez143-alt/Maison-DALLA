import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Product } from '../models/product.model';

interface LoginResponse {
  token: string;
  user: { id: number; name: string; email: string; role: 'admin' | 'customer' };
}

export interface ApiOrder {
  id: number;
  customerId: number;
  customer?: string;
  email?: string;
  subtotal: number;
  discount: number;
  itbms: number;
  total: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
  items: Array<{
    productId: number;
    name: string;
    category: string;
    unitPrice: number;
    quantity: number;
    size: string;
    color: string;
    measurements?: { bust: number; waist: number; hips: number; height: number } | null;
  }>;
}

export interface PublicSettings {
  email: string | null;
  whatsapp: string | null;
  paymentInstructions: string | null;
  instagram: string | null;
}

export type AboutContent = Record<string, string>;
export type SiteTextOverrides = Record<string, Partial<Record<'es' | 'en' | 'pt', string>>>;

export interface ApiAppointment {
  id: number;
  nombre: string;
  correo: string;
  fecha_preferida: string;
  tipo: string;
  detalles: string;
  estado: string;
  creado_en: string;
}

export interface ApiInquiry {
  id: number;
  nombre: string;
  correo: string;
  mensaje: string;
  estado: string;
  creado_en: string;
}

export interface ApiCustomer {
  id: number;
  name: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly tokenKey = 'dalla-api-token';

  async listProducts(): Promise<Product[]> {
    return firstValueFrom(this.http.get<Product[]>('/api/products'));
  }

  async getPublicSettings(): Promise<PublicSettings> {
    return firstValueFrom(this.http.get<PublicSettings>('/api/settings'));
  }

  async getAboutContent(): Promise<AboutContent> {
    return firstValueFrom(this.http.get<AboutContent>('/api/site-content/about'));
  }

  async getSiteTextOverrides(): Promise<SiteTextOverrides> {
    return firstValueFrom(this.http.get<SiteTextOverrides>('/api/site-content/translations'));
  }

  async saveSiteTextOverrides(content: SiteTextOverrides): Promise<void> {
    await firstValueFrom(this.http.put('/api/admin/site-content/translations', content, this.authorized()));
  }

  async saveBusinessSettings(settings: {
    email: string;
    whatsapp: string;
    paymentInstructions: string;
    instagram: string;
  }): Promise<void> {
    await firstValueFrom(this.http.put('/api/admin/settings', settings, this.authorized()));
  }

  async getHomeContent(): Promise<{ heroImage?: string }> {
    return firstValueFrom(this.http.get<{ heroImage?: string }>('/api/site-content/home'));
  }

  async saveHomeContent(content: { heroImage: string }): Promise<void> {
    await firstValueFrom(this.http.put('/api/admin/site-content/home', content, this.authorized()));
  }

  async saveAboutContent(content: AboutContent): Promise<void> {
    await firstValueFrom(this.http.put('/api/admin/site-content/about', content, this.authorized()));
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    return firstValueFrom(this.http.post<LoginResponse>('/api/auth/login', { email, password }));
  }

  async register(name: string, email: string, password: string): Promise<LoginResponse> {
    return firstValueFrom(this.http.post<LoginResponse>('/api/auth/register', { name, email, password }));
  }

  async createOrder(order: {
    items: Array<{
      productId: number;
      quantity: number;
      size: string;
      color: string;
      measurements?: { bust: number; waist: number; hips: number; height: number };
    }>;
    promoCode?: string;
    paymentMethod: 'transferencia' | 'yappy' | 'coordinar';
  }): Promise<{ id: number; total: number; paymentMethod: string; paymentStatus: string }> {
    const token = this.getToken();
    return firstValueFrom(this.http.post<{ id: number; total: number; paymentMethod: string; paymentStatus: string }>('/api/orders', order, {
      headers: token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders()
    }));
  }

  async previewOrder(order: {
    items: Array<{ productId: number; quantity: number; size: string; color: string }>;
    promoCode?: string;
  }): Promise<{ subtotal: number; discount: number; itbms: number; total: number }> {
    return firstValueFrom(this.http.post<{ subtotal: number; discount: number; itbms: number; total: number }>('/api/orders/preview', order));
  }

  setToken(token: string): void {
    sessionStorage.setItem(this.tokenKey, token);
  }

  getToken(): string | null {
    try {
      return typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(this.tokenKey);
    } catch {
      return null;
    }
  }

  clearToken(): void {
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(this.tokenKey);
    } catch {
      // La autorización del servidor sigue protegiendo las rutas aunque el almacenamiento no esté disponible.
    }
  }

  async saveProduct(product: Omit<Product, 'id'>, id?: number): Promise<Product> {
    const request = id
      ? this.http.put<Product>(`/api/products/${id}`, product, this.authorized())
      : this.http.post<Product>('/api/products', product, this.authorized());
    return firstValueFrom(request);
  }

  async deleteProduct(id: number): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`/api/products/${id}`, this.authorized()));
  }

  async listOrders(): Promise<ApiOrder[]> {
    return firstValueFrom(this.http.get<ApiOrder[]>('/api/orders', this.authorized()));
  }

  async listMyOrders(): Promise<ApiOrder[]> {
    return firstValueFrom(this.http.get<ApiOrder[]>('/api/orders/mine', this.authorized()));
  }

  async listCustomers(): Promise<ApiCustomer[]> {
    return firstValueFrom(this.http.get<ApiCustomer[]>('/api/admin/customers', this.authorized()));
  }

  async listAppointments(): Promise<ApiAppointment[]> {
    return firstValueFrom(this.http.get<ApiAppointment[]>('/api/admin/appointments', this.authorized()));
  }

  async setAppointmentStatus(id: number, status: string): Promise<void> {
    await firstValueFrom(this.http.patch(`/api/admin/appointments/${id}/status`, { status }, this.authorized()));
  }

  async listInquiries(): Promise<ApiInquiry[]> {
    return firstValueFrom(this.http.get<ApiInquiry[]>('/api/admin/contact', this.authorized()));
  }

  async setInquiryStatus(id: number, status: string): Promise<void> {
    await firstValueFrom(this.http.patch(`/api/admin/contact/${id}/status`, { status }, this.authorized()));
  }

  async updateOrderStatus(id: number, status: string): Promise<void> {
    await firstValueFrom(this.http.patch(`/api/orders/${id}/status`, { status }, this.authorized()));
  }

  async createAppointment(appointment: {
    name: string;
    email: string;
    date: string;
    type: string;
    details: string;
  }): Promise<void> {
    await firstValueFrom(this.http.post('/api/appointments', appointment));
  }

  async createInquiry(inquiry: { name: string; email: string; message: string }): Promise<void> {
    await firstValueFrom(this.http.post('/api/contact', inquiry));
  }

  errorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.error === 'string') {
      const details = Array.isArray(error.error.details)
        ? error.error.details.filter((detail: unknown): detail is string => typeof detail === 'string')
        : [];
      return details.length ? `${error.error.error} ${details.join(' ')}` : error.error.error;
    }
    return fallback;
  }

  private authorized(): { headers: HttpHeaders } {
    const token = this.getToken();
    return { headers: token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders() };
  }
}
