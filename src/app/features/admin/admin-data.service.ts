import { Injectable, inject, signal } from '@angular/core';
import { ProductCategory } from '../../core/models/product.model';
import { ApiAppointment, ApiCustomer, ApiInquiry, ApiOrder, ApiService } from '../../core/services/api.service';

export type OrderStatus = 'Pendiente' | 'Pagado' | 'En confección' | 'Enviado' | 'Entregado' | 'Cancelado';
export const STATUSES: OrderStatus[] = ['Pendiente', 'Pagado', 'En confección', 'Enviado', 'Entregado', 'Cancelado'];
export const ITBMS = 0.07;

export interface OrderLine { productId: number; name: string; category: ProductCategory; unitPrice: number; quantity: number; size: string; }
export interface Order {
  id: string;
  date: string;
  customerId: number;
  lines: OrderLine[];
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  discount: number;
  itbms: number;
  total: number;
}
export interface Customer { id: number; name: string; email: string; phone: string; city: string; }
export type Appointment = ApiAppointment;
export type Inquiry = ApiInquiry;

export const orderSubtotal = (order: Order) => order.subtotal;
export const orderTotal = (order: Order) => order.total;

const API_STATUSES: Record<OrderStatus, string> = {
  Pendiente: 'pendiente',
  Pagado: 'pagado',
  'En confección': 'en_confeccion',
  Enviado: 'enviado',
  Entregado: 'entregado',
  Cancelado: 'cancelado'
};
const UI_STATUSES: Record<string, OrderStatus> = {
  pendiente: 'Pendiente',
  pagado: 'Pagado',
  en_confeccion: 'En confección',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado'
};
const PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  'Vestidos de noche', 'Blusas', 'Vestidos de XV', 'Camisas', 'Trajes Panameños'
];

@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private readonly api = inject(ApiService);
  readonly orders = signal<Order[]>([]);
  readonly customers = signal<Customer[]>([]);
  readonly appointments = signal<Appointment[]>([]);
  readonly inquiries = signal<Inquiry[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  customer(id: number): Customer | undefined {
    return this.customers().find(customer => customer.id === id);
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const [orders, customers, appointments, inquiries] = await Promise.all([
        this.api.listOrders(), this.api.listCustomers(), this.api.listAppointments(), this.api.listInquiries()
      ]);
      this.orders.set(orders.map(order => this.mapOrder(order)));
      this.customers.set(customers.map(customer => this.mapCustomer(customer)));
      this.appointments.set(appointments);
      this.inquiries.set(inquiries);
    } catch (error) {
      this.error.set(this.api.errorMessage(error, 'No se pudieron cargar las ventas desde PostgreSQL.'));
    } finally {
      this.loading.set(false);
    }
  }

  async setStatus(id: string, status: OrderStatus): Promise<void> {
    const databaseId = Number(id);
    await this.api.updateOrderStatus(databaseId, API_STATUSES[status]);
    this.orders.update(orders => orders.map(order => order.id === id
      ? {
          ...order,
          status,
          ...(status === 'Pagado' ? { paymentStatus: 'confirmado' } : {}),
          ...(status === 'Cancelado' ? { paymentStatus: 'cancelado' } : {})
        }
      : order));
  }

  async setAppointmentStatus(id: number, status: Appointment['estado']): Promise<void> {
    await this.api.setAppointmentStatus(id, status);
    this.appointments.update(rows => rows.map(row => row.id === id ? { ...row, estado: status } : row));
  }

  async setInquiryStatus(id: number, status: Inquiry['estado']): Promise<void> {
    await this.api.setInquiryStatus(id, status);
    this.inquiries.update(rows => rows.map(row => row.id === id ? { ...row, estado: status } : row));
  }

  private mapCustomer(customer: ApiCustomer): Customer {
    return { ...customer, phone: '', city: '' };
  }

  private mapOrder(order: ApiOrder): Order {
    const status = UI_STATUSES[order.status];
    if (!status) throw new Error(`Estado de pedido desconocido: ${order.status}`);
    return {
      id: String(order.id),
      date: new Date(order.createdAt).toISOString().slice(0, 10),
      customerId: order.customerId,
      status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      subtotal: Number(order.subtotal),
      discount: Number(order.discount),
      itbms: Number(order.itbms),
      total: Number(order.total),
      lines: order.items.map(item => {
        const category = PRODUCT_CATEGORIES.find(value => value === item.category);
        if (!category) throw new Error(`Categoría desconocida en el pedido ${order.id}: ${item.category}`);
        return {
          productId: item.productId,
          name: item.name,
          category,
          unitPrice: Number(item.unitPrice),
          quantity: item.quantity,
          size: item.size
        };
      })
    };
  }
}
