import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { db } from '../db.js';
import { signToken, requireAuth, apiRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/async-handler.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera unos minutos.' } });

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(100)
    .regex(/[A-Za-z]/, 'Debe incluir letras').regex(/\d/, 'Debe incluir números')
});
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(100) });

const publicUser = u => ({ id: u.id, name: u.nombre, email: u.correo, role: apiRole(u.rol) });

router.post('/register', limiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (await db.get('SELECT 1 FROM dbo.usuarios WHERE correo = ?', [email])) {
    return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
  }
  const info = await db.run(`INSERT INTO dbo.usuarios (nombre, correo, contrasena_hash, rol)
    OUTPUT INSERTED.id AS id VALUES (?, ?, ?, N'cliente')`, [name, email, bcrypt.hashSync(password, 12)]);
  const user = await db.get('SELECT * FROM dbo.usuarios WHERE id = ?', [info.lastInsertRowid]);
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/login', limiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await db.get('SELECT * FROM dbo.usuarios WHERE correo = ?', [email]);
  // Mismo mensaje para correo inexistente o clave errónea (no revela qué cuentas existen)
  if (!user || !bcrypt.compareSync(password, user.contrasena_hash)) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await db.get('SELECT * FROM dbo.usuarios WHERE id = ?', [req.user.id]);
  if (!user) return res.status(401).json({ error: 'Usuario no encontrado.' });
  res.json({ user: publicUser(user) });
}));

export default router;