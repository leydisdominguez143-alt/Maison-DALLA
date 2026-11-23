import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { Product } from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly api = inject(ApiService);
  private readonly _products = signal<Product[]>([]);
  readonly products = this._products.asReadonly();
  readonly featured = computed(() => this._products().filter(product => product.featured));
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this._products.set(await this.api.listProducts());
    } catch (error) {
      this._products.set([]);
      this.error.set(this.api.errorMessage(error, 'No se pudo cargar el catálogo desde el servidor.'));
    } finally {
      this.loading.set(false);
    }
  }

  getById(id: number): Product | undefined { return this._products().find(product => product.id === id); }
  getByCategory(category: string): Product[] { return this._products().filter(product => product.category === category); }

  async save(product: Omit<Product, 'id'> & { id?: number }): Promise<void> {
    const { id, ...data } = product;
    const saved = await this.api.saveProduct(data, id || undefined);
    this._products.update(items => {
      const exists = items.some(item => item.id === saved.id);
      return exists ? items.map(item => item.id === saved.id ? saved : item) : [...items, saved];
    });
  }

  async delete(id: number): Promise<void> {
    await this.api.deleteProduct(id);
    this._products.update(items => items.filter(product => product.id !== id));
  }
}