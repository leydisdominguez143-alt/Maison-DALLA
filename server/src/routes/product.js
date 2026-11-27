import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/async-handler.js';

const router = Router();

const SELECT = `SELECT p.*, c.nombre AS categoria FROM dbo.productos p JOIN dbo.categorias c ON c.id = p.categoria_id`;
const imageSchema = z.string().trim().max(17_000_000).regex(
  /^(assets\/|https:\/\/|data:image\/(jpeg|png|webp|gif);base64,)/,
  'Usa una ruta assets/..., una URL https o una imagen JPG, PNG, WebP o GIF'
);
const toDto = r => ({
  id: r.id, name: r.nombre, description: r.descripcion, price: Number(r.precio), category: r.categoria, image: r.imagen,
  ...(r.back_image ? { backImage: r.back_image } : {}),
  madeToMeasure: !!r.a_medida, sizes: JSON.parse(r.tallas), colors: JSON.parse(r.colores), featured: !!r.destacado,
  stock: r.stock === null || r.stock === undefined ? null : Number(r.stock)
});

const productSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(''),
  price: z.coerce.number().min(0).max(100000),
  category: z.string().trim().min(2).max(60),
  image: imageSchema,
  backImage: imageSchema.optional().or(z.literal('')),
  madeToMeasure: z.boolean().default(false),
  sizes: z.array(z.string().trim().min(1).max(10)).min(1).max(12),
  colors: z.array(z.object({ name: z.string().max(40), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/) })).min(1).max(12),
  featured: z.boolean().default(false),
  stock: z.number().int().min(0).max(1_000_000).nullable().default(null)
});

async function categoryId(name) {
  await db.run('INSERT INTO dbo.categorias (nombre) VALUES (?) ON CONFLICT (nombre) DO NOTHING', [name]);
  return (await db.get('SELECT id FROM dbo.categorias WHERE nombre = ?', [name])).id;
}

// Público: catálogo
router.get('/', asyncHandler(async (_req, res) => {
  res.json((await db.all(`${SELECT} WHERE p.activo = TRUE ORDER BY p.id`)).map(toDto));
}));
router.get('/:id', asyncHandler(async (req, res) => {
  const row = await db.get(`${SELECT} WHERE p.id = ? AND p.activo = TRUE`, [Number(req.params.id)]);
  if (!row) return res.status(404).json({ error: 'Producto no encontrado.' });
  res.json(toDto(row));
}));

// Solo administrador
router.post('/', requireAdmin, validate(productSchema), asyncHandler(async (req, res) => {
  const b = req.body;
  const category = await categoryId(b.category);
  const info = await db.run(`INSERT INTO dbo.productos
    (nombre, descripcion, precio, categoria_id, imagen, back_image, a_medida, tallas, colores, destacado, stock)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  [b.name, b.description, b.price, category, b.image, b.backImage || null, b.madeToMeasure, JSON.stringify(b.sizes), JSON.stringify(b.colors), b.featured, b.stock]);
  res.status(201).json(toDto(await db.get(`${SELECT} WHERE p.id = ?`, [info.lastInsertRowid])));
}));
router.put('/:id', requireAdmin, validate(productSchema), asyncHandler(async (req, res) => {
  const id = Number(req.params.id), b = req.body;
  const category = await categoryId(b.category);
  const r = await db.run(`UPDATE dbo.productos SET nombre=?, descripcion=?, precio=?, categoria_id=?, imagen=?, back_image=?, a_medida=?, tallas=?, colores=?, destacado=?, stock=?
    WHERE id=? AND activo=TRUE`, [b.name, b.description, b.price, category, b.image, b.backImage || null,
    b.madeToMeasure, JSON.stringify(b.sizes), JSON.stringify(b.colors), b.featured, b.stock, id]);
  if (!r.changes) return res.status(404).json({ error: 'Producto no encontrado.' });
  res.json(toDto(await db.get(`${SELECT} WHERE p.id = ?`, [id])));
}));
// Baja lógica: conserva el historial de pedidos que referencian el producto
router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const r = await db.run('UPDATE dbo.productos SET activo = FALSE WHERE id = ?', [Number(req.params.id)]);
  if (!r.changes) return res.status(404).json({ error: 'Producto no encontrado.' });
  res.status(204).end();
}));

export default router;