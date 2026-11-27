import { Router } from 'express';
import { z } from 'zod';
import { db, tx } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/async-handler.js';

const router = Router();
const ITBMS = 0.07;
const round2 = n => Math.round(n * 100) / 100;

const measurementsSchema = z.object({
  bust: z.number().min(40).max(200), waist: z.number().min(40).max(200),
  hips: z.number().min(40).max(200), height: z.number().min(100).max(230)
});
const PRODUCT_CATEGORIES = ['Vestidos de noche', 'Blusas', 'Vestidos de XV', 'Camisas', 'Trajes Panameños'];
const orderSchema = z.object({
  items: z.array(z.object({
    productId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(20),
    size: z.string().trim().min(1).max(20),
    color: z.string().trim().min(1).max(40),
    measurements: measurementsSchema.optional()
  })).min(1).max(50),
  promoCode: z.string().trim().toUpperCase().max(30).optional(),
  paymentMethod: z.enum(['transferencia', 'yappy', 'coordinar']).default('coordinar')
});

export function assertAvailableStock(name, stock, requested) {
  if (stock !== null && stock !== undefined && requested > Number(stock)) {
    throw Object.assign(new Error(`Inventario insuficiente para ${name}. Disponible: ${stock}.`), { status: 409 });
  }
}

/** Calcula totales con precios de la base; una transacción bloquea productos durante el checkout. */
export async function calcTotals(items, promoCode, transaction) {
  const quantities = new Map();
  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
  }

  const products = new Map();
  for (const productId of [...quantities.keys()].sort((a, b) => a - b)) {
    const lock = transaction ? ' FOR UPDATE' : '';
    const product = await db.get(
      `SELECT * FROM dbo.productos WHERE id = ? AND activo = TRUE${lock}`,
      [productId],
      transaction
    );
    if (!product) throw Object.assign(new Error(`Producto ${productId} no disponible.`), { status: 400 });
    assertAvailableStock(product.nombre, product.stock, quantities.get(productId));
    products.set(productId, product);
  }

  const lines = items.map(item => {
    const product = products.get(item.productId);
    return {
      ...item,
      name: product.nombre,
      unitPrice: Number(product.precio),
      stockReserved: product.stock !== null && product.stock !== undefined
    };
  });
  const subtotal = round2(lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0));
  let percent = 0;
  if (promoCode) {
    const promo = await db.get('SELECT * FROM dbo.promociones WHERE codigo = ? AND activa = TRUE', [promoCode], transaction);
    if (!promo) throw Object.assign(new Error('Código promocional no válido.'), { status: 400 });
    percent = Number(promo.porcentaje_descuento);
  }
  const discount = round2(subtotal * percent / 100);
  const taxable = subtotal - discount;
  const itbms = round2(taxable * ITBMS);
  return {
    lines, products, quantities, subtotal, discount, itbms,
    total: round2(taxable + itbms), promoCode: promoCode || null
  };
}

router.post('/', requireAuth, validate(orderSchema), asyncHandler(async (req, res) => {
  const order = await tx(async transaction => {
    const totals = await calcTotals(req.body.items, req.body.promoCode, transaction);
    for (const [productId, quantity] of totals.quantities) {
      if (totals.products.get(productId).stock === null) continue;
      const reserved = await db.run(`UPDATE dbo.productos SET stock = stock - ?
        WHERE id = ? AND stock IS NOT NULL AND stock >= ?`, [quantity, productId, quantity], transaction);
      if (!reserved.changes) {
        throw Object.assign(new Error('El inventario cambió y ya no alcanza para completar el pedido.'), { status: 409 });
      }
    }

    const order = await db.run(`INSERT INTO dbo.pedidos
      (usuario_id, subtotal, descuento, itbms, total, codigo_promo, metodo_pago, pago_estado)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente') RETURNING id`,
    [req.user.id, totals.subtotal, totals.discount, totals.itbms, totals.total, totals.promoCode, req.body.paymentMethod], transaction);
    for (const line of totals.lines) {
      await db.run(`INSERT INTO dbo.pedido_items
        (pedido_id, producto_id, nombre_producto, precio_unitario, cantidad, talla, color, medidas, stock_reserved)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [order.lastInsertRowid, line.productId, line.name, line.unitPrice, line.quantity, line.size, line.color,
        line.measurements ? JSON.stringify(line.measurements) : null, line.stockReserved], transaction);
    }
    return { id: order.lastInsertRowid, totals };
  });
  const { id, totals } = order;
  res.status(201).json({
    id, subtotal: totals.subtotal, discount: totals.discount,
    itbms: totals.itbms, total: totals.total, status: 'pendiente',
    paymentMethod: req.body.paymentMethod, paymentStatus: 'pendiente'
  });
}));

router.post('/preview', validate(orderSchema), asyncHandler(async (req, res) => {
  const totals = await calcTotals(req.body.items, req.body.promoCode);
  res.json({ subtotal: totals.subtotal, discount: totals.discount, itbms: totals.itbms, total: totals.total });
}));

async function withItems(order) {
  const items = await db.all(`SELECT i.producto_id AS "productId", i.nombre_producto AS name,
    c.nombre AS category, i.precio_unitario AS "unitPrice", i.cantidad AS quantity,
    i.talla AS size, i.color, i.medidas
    FROM dbo.pedido_items i JOIN dbo.productos p ON p.id = i.producto_id
    JOIN dbo.categorias c ON c.id = p.categoria_id WHERE i.pedido_id = ?`, [order.id]);
  if (items.some(item => !PRODUCT_CATEGORIES.includes(item.category))) {
    throw new Error(`El pedido ${order.id} contiene una categoría que la interfaz no reconoce.`);
  }
  return {
    id: order.id, subtotal: order.subtotal, discount: order.descuento,
    itbms: order.itbms, total: order.total, promoCode: order.codigo_promo,
    status: order.estado, paymentMethod: order.metodo_pago, paymentStatus: order.pago_estado,
    createdAt: order.creado_en, customerId: order.usuario_id,
    ...(order.cliente ? { customer: order.cliente, email: order.correo } : {}),
    items: items.map(item => ({
      productId: item.productId, name: item.name, unitPrice: item.unitPrice,
      category: item.category, quantity: item.quantity, size: item.size, color: item.color,
      measurements: item.medidas ? JSON.parse(item.medidas) : null
    }))
  };
}

router.get('/mine', requireAuth, asyncHandler(async (req, res) => {
  const orders = await db.all('SELECT * FROM dbo.pedidos WHERE usuario_id = ? ORDER BY id DESC', [req.user.id]);
  res.json(await Promise.all(orders.map(withItems)));
}));

router.get('/', requireAdmin, asyncHandler(async (_req, res) => {
  const orders = await db.all(`SELECT o.*, u.nombre AS cliente, u.correo
    FROM dbo.pedidos o JOIN dbo.usuarios u ON u.id = o.usuario_id ORDER BY o.id DESC`);
  res.json(await Promise.all(orders.map(withItems)));
}));

router.patch('/:id/status', requireAdmin, validate(z.object({
  status: z.enum(['pendiente','pagado','en_confeccion','enviado','entregado','cancelado'])
})), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  await tx(async transaction => {
    const current = await db.get('SELECT estado FROM dbo.pedidos WHERE id = ? FOR UPDATE', [id], transaction);
    if (!current) throw Object.assign(new Error('Pedido no encontrado.'), { status: 404 });

    if (current.estado !== 'cancelado' && req.body.status === 'cancelado') {
      const reservedItems = await db.all(`SELECT producto_id AS "productId", SUM(cantidad)::INTEGER AS quantity
        FROM dbo.pedido_items WHERE pedido_id = ? AND stock_reserved = TRUE
        GROUP BY producto_id ORDER BY producto_id`, [id], transaction);
      for (const item of reservedItems) {
        await db.run('UPDATE dbo.productos SET stock = stock + ? WHERE id = ? AND stock IS NOT NULL',
          [item.quantity, item.productId], transaction);
      }
      await db.run('UPDATE dbo.pedido_items SET stock_reserved = FALSE WHERE pedido_id = ?', [id], transaction);
    } else if (current.estado === 'cancelado' && req.body.status !== 'cancelado') {
      const items = await db.all(`SELECT producto_id AS "productId", SUM(cantidad)::INTEGER AS quantity
        FROM dbo.pedido_items WHERE pedido_id = ?
        GROUP BY producto_id ORDER BY producto_id`, [id], transaction);
      for (const item of items) {
        const product = await db.get('SELECT nombre, stock FROM dbo.productos WHERE id = ? FOR UPDATE',
          [item.productId], transaction);
        if (!product) throw new Error(`No se encontró el producto ${item.productId} del pedido ${id}.`);
        assertAvailableStock(product.nombre, product.stock, item.quantity);
        if (product.stock !== null) {
          await db.run('UPDATE dbo.productos SET stock = stock - ? WHERE id = ?',
            [item.quantity, item.productId], transaction);
        }
        await db.run(`UPDATE dbo.pedido_items SET stock_reserved = ?
          WHERE pedido_id = ? AND producto_id = ?`, [product.stock !== null, id, item.productId], transaction);
      }
    }

    await db.run(`UPDATE dbo.pedidos SET estado = ?,
      pago_estado = CASE
        WHEN ? = 'pagado' THEN 'confirmado'
        WHEN ? = 'cancelado' THEN 'cancelado'
        ELSE pago_estado
      END WHERE id = ?`, [req.body.status, req.body.status, req.body.status, id], transaction);
  });
  res.json({ id, status: req.body.status });
}));

export default router;
