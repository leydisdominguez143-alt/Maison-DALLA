import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import auth from './routes/auth.js';
import products from './routes/product.js';
import orders from './routes/orders.js';
import appointments from './routes/appointments.js';
import contact from './routes/contact.js';
import { requireAdmin } from './middleware/auth.js';
import { asyncHandler } from './middleware/async-handler.js';
import { z } from 'zod';
import { validate } from './middleware/validate.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  const https = process.env.FORCE_HTTPS === 'true'; // activar solo cuando el sitio se sirva por HTTPS
  app.use(helmet({
    strictTransportSecurity: https,
    contentSecurityPolicy: {
      directives: {
        upgradeInsecureRequests: https ? [] : null,
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'"]
      }
    }
  }));
  if (process.env.CORS_ORIGIN) app.use(cors({ origin: process.env.CORS_ORIGIN.split(','), methods: ['GET','POST','PUT','PATCH','DELETE'] }));
  app.use(express.json({ limit: '32mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/settings', asyncHandler(async (_req, res) => {
    const row = await db.get('SELECT contenido FROM dbo.contenido_sitio WHERE clave = ?', ['business-settings']);
    const saved = row ? JSON.parse(row.contenido) : {};
    res.json({
      email: saved.email ?? (process.env.BUSINESS_EMAIL || null),
      whatsapp: saved.whatsapp ?? (process.env.BUSINESS_WHATSAPP || null),
      paymentInstructions: saved.paymentInstructions ?? (process.env.PAYMENT_INSTRUCTIONS || null),
      instagram: saved.instagram ?? (process.env.BUSINESS_INSTAGRAM || 'https://www.instagram.com/maison_dallapty/')
    });
  }));
  app.get('/api/site-content/translations', asyncHandler(async (_req, res) => {
    const row = await db.get('SELECT contenido FROM dbo.contenido_sitio WHERE clave = ?', ['translations']);
    res.json(row ? JSON.parse(row.contenido) : {});
  }));
  app.get('/api/site-content/home', asyncHandler(async (_req, res) => {
    const row = await db.get('SELECT contenido FROM dbo.contenido_sitio WHERE clave = ?', ['home']);
    res.json(row ? JSON.parse(row.contenido) : {});
  }));
  app.get('/api/site-content/about', asyncHandler(async (_req, res) => {
    const row = await db.get('SELECT contenido FROM dbo.contenido_sitio WHERE clave = ?', ['about']);
    res.json(row ? JSON.parse(row.contenido) : {});
  }));
  const aboutContentSchema = z.record(z.string(), z.string().max(4 * 1024 * 1024))
    .superRefine((content, context) => {
      if (Object.keys(content).length > 100) {
        context.addIssue({ code: 'custom', message: 'Demasiados textos.' });
      }
      for (const [key, value] of Object.entries(content)) {
        const isImage = key === 'about.image.hero' || key === 'about.image.story'
          || /^about\.image\.team\.[0-3]$/.test(key);
        const isText = /^about\.(?!image\.)[a-zA-Z0-9.]+\.(es|en|pt)$/.test(key);
        if (!isImage && !isText) {
          context.addIssue({ code: 'custom', message: `Clave de contenido no permitida: ${key}` });
        } else if (isImage && !/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
          context.addIssue({ code: 'custom', message: `La imagen ${key} debe ser WebP válida.` });
        } else if (isText && value.length > 3000) {
          context.addIssue({ code: 'custom', message: `El texto ${key} supera el límite.` });
        }
      }
    });
  app.put('/api/admin/site-content/about', requireAdmin, validate(aboutContentSchema), asyncHandler(async (req, res) => {
    const serialized = JSON.stringify(req.body);
    await db.run(`IF EXISTS (SELECT 1 FROM dbo.contenido_sitio WHERE clave = N'about')
      UPDATE dbo.contenido_sitio SET contenido = ?, actualizado_en = SYSUTCDATETIME() WHERE clave = N'about'
      ELSE INSERT INTO dbo.contenido_sitio (clave, contenido) VALUES (N'about', ?)`,
    [serialized, serialized]);
    res.json({ saved: true });
  }));
  const translationsSchema = z.record(
    z.string().regex(/^[a-zA-Z0-9._-]{1,120}$/),
    z.record(z.enum(['es', 'en', 'pt']), z.string().max(3000))
  ).refine(content => Object.keys(content).length <= 500, 'Demasiados textos.');
  app.put('/api/admin/site-content/translations', requireAdmin, validate(translationsSchema), asyncHandler(async (req, res) => {
    const serialized = JSON.stringify(req.body);
    await db.run(`IF EXISTS (SELECT 1 FROM dbo.contenido_sitio WHERE clave = N'translations')
      UPDATE dbo.contenido_sitio SET contenido = ?, actualizado_en = SYSUTCDATETIME() WHERE clave = N'translations'
      ELSE INSERT INTO dbo.contenido_sitio (clave, contenido) VALUES (N'translations', ?)`,
    [serialized, serialized]);
    res.json({ saved: true });
  }));
  const settingsSchema = z.object({
    email: z.union([z.string().trim().email().max(120), z.literal('')]),
    whatsapp: z.string().trim().max(40),
    paymentInstructions: z.string().trim().max(500),
    instagram: z.string().trim().max(120).refine(value =>
      !value || /^@?[a-zA-Z0-9._]{1,30}$/.test(value)
        || /^https:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]{1,30}\/?$/.test(value),
    'Usa un usuario de Instagram o un enlace de instagram.com')
  });
  app.put('/api/admin/settings', requireAdmin, validate(settingsSchema), asyncHandler(async (req, res) => {
    const serialized = JSON.stringify(req.body);
    await db.run(`IF EXISTS (SELECT 1 FROM dbo.contenido_sitio WHERE clave = N'business-settings')
      UPDATE dbo.contenido_sitio SET contenido = ?, actualizado_en = SYSUTCDATETIME() WHERE clave = N'business-settings'
      ELSE INSERT INTO dbo.contenido_sitio (clave, contenido) VALUES (N'business-settings', ?)`,
    [serialized, serialized]);
    res.json({ saved: true });
  }));
  const homeContentSchema = z.object({
    heroImage: z.string().trim().max(5_600_000).regex(
      /^(assets\/|https:\/\/|data:image\/webp;base64,[A-Za-z0-9+/]+={0,2})$/,
      'Usa una ruta assets/..., una URL https o una imagen WebP válida'
    ).or(z.literal(''))
  });
  app.put('/api/admin/site-content/home', requireAdmin, validate(homeContentSchema), asyncHandler(async (req, res) => {
    const serialized = JSON.stringify(req.body);
    await db.run(`IF EXISTS (SELECT 1 FROM dbo.contenido_sitio WHERE clave = N'home')
      UPDATE dbo.contenido_sitio SET contenido = ?, actualizado_en = SYSUTCDATETIME() WHERE clave = N'home'
      ELSE INSERT INTO dbo.contenido_sitio (clave, contenido) VALUES (N'home', ?)`,
    [serialized, serialized]);
    res.json({ saved: true });
  }));
  app.use('/api/auth', auth);
  app.use('/api/products', products);
  app.use('/api/orders', orders);
  app.use('/api/appointments', appointments);
  app.use('/api/contact', contact);
  app.get('/api/admin/stats', requireAdmin, asyncHandler(async (_req, res) => {
    const count = async statement => Number((await db.get(statement)).n);
    res.json({
      products: await count('SELECT COUNT(*) AS n FROM dbo.productos WHERE activo = 1'),
      categories: await count('SELECT COUNT(*) AS n FROM dbo.categorias'),
      orders: await count('SELECT COUNT(*) AS n FROM dbo.pedidos'),
      appointments: await count('SELECT COUNT(*) AS n FROM dbo.citas'),
      inquiries: await count('SELECT COUNT(*) AS n FROM dbo.consultas')
    });
  }));
  app.get('/api/admin/customers', requireAdmin, asyncHandler(async (_req, res) => {
    res.json(await db.all(`SELECT id, nombre AS name, correo AS email
      FROM dbo.usuarios WHERE rol = N'cliente' ORDER BY id DESC`));
  }));
  app.get('/api/admin/appointments', requireAdmin, asyncHandler(async (_req, res) => {
    res.json(await db.all('SELECT * FROM dbo.citas ORDER BY id DESC'));
  }));
  app.patch('/api/admin/appointments/:id/status', requireAdmin, validate(z.object({
    status: z.enum(['nueva', 'confirmada', 'cancelada'])
  })), asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const result = await db.run('UPDATE dbo.citas SET estado = ? WHERE id = ?', [req.body.status, id]);
    if (!result.changes) return res.status(404).json({ error: 'Cita no encontrada.' });
    res.json({ id, status: req.body.status });
  }));
  app.get('/api/admin/contact', requireAdmin, asyncHandler(async (_req, res) => {
    res.json(await db.all('SELECT * FROM dbo.consultas ORDER BY id DESC'));
  }));
  app.patch('/api/admin/contact/:id/status', requireAdmin, validate(z.object({
    status: z.enum(['nueva', 'respondida', 'cerrada'])
  })), asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const result = await db.run('UPDATE dbo.consultas SET estado = ? WHERE id = ?', [req.body.status, id]);
    if (!result.changes) return res.status(404).json({ error: 'Consulta no encontrada.' });
    res.json({ id, status: req.body.status });
  }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

  // Producción: el mismo servidor entrega el frontend Angular compilado
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist', 'maison-dalla', 'browser');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // Manejo central de errores: no filtra detalles internos al cliente
  app.use((err, _req, res, _next) => {
    if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  });
  return app;
}