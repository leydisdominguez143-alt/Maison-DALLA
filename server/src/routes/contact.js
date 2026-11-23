import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/async-handler.js';

const router = Router();
const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  message: z.string().trim().min(10).max(2000)
});

router.post('/', validate(schema), asyncHandler(async (req, res) => {
  const { name, email, message } = req.body;
  const result = await db.run(`INSERT INTO dbo.consultas (nombre, correo, mensaje)
    OUTPUT INSERTED.id AS id VALUES (?, ?, ?)`, [name, email, message]);
  res.status(201).json({ id: result.lastInsertRowid, status: 'nueva' });
}));

export default router;
