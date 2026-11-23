import jwt from 'jsonwebtoken';

export const JWT_SECRET = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET no definido o demasiado corto (mín. 32 caracteres). Revisa server/.env');
  return s;
};

/** La BD guarda 'cliente'/'administrador'; el token y la API usan 'customer'/'admin'. */
export const apiRole = rol => (rol === 'administrador' ? 'admin' : 'customer');

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: apiRole(user.rol) }, JWT_SECRET(), { expiresIn: '8h' });
}

/** Exige sesión iniciada. */
export function requireAuth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Debes iniciar sesión.' });
  try {
    const p = jwt.verify(token, JWT_SECRET());
    req.user = { id: p.sub, role: p.role };
    next();
  } catch {
    res.status(401).json({ error: 'Sesión inválida o expirada.' });
  }
}

/** Exige rol administrador (autorización en el SERVIDOR, no solo en la interfaz). */
export function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'No tienes permiso para esta acción.' });
    next();
  });
}