import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/async-handler.js';

const router = Router();

const appointmentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  date: z.string().refine(value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Usa una fecha válida.'),
  type: z.string().trim().min(1).max(30),
  details: z.string().trim().max(1000).default('')
});

router.post('/', validate(appointmentSchema), asyncHandler(async (req, res) => {
  const { name, email, date, type, details } = req.body;
  const result = await db.run(`INSERT INTO dbo.citas
    (nombre, correo, fecha_preferida, tipo, detalles)
    OUTPUT INSERTED.id AS id VALUES (?, ?, ?, ?, ?)`, [name, email, date, type, details]);
  res.status(201).json({ id: result.lastInsertRowid, status: 'nueva' });
}));

router.get('/', requireAdmin, asyncHandler(async (_req, res) => {
  res.json(await db.all('SELECT * FROM dbo.citas ORDER BY id DESC'));
}));

router.patch('/:id/status', requireAdmin, validate(z.object({
  status: z.enum(['nueva', 'confirmada', 'cancelada'])
})), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const result = await db.run('UPDATE dbo.citas SET estado = ? WHERE id = ?', [req.body.status, id]);
  if (!result.changes) return res.status(404).json({ error: 'Cita no encontrada.' });
  res.json({ id, status: req.body.status });
}));

export default router;
