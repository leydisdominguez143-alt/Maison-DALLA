/** Valida req.body con un esquema zod; responde 400 con mensajes claros. */
export const validate = schema => (req, res, next) => {
  const r = schema.safeParse(req.body);
  if (!r.success) {
    return res.status(400).json({ error: 'Datos inválidos.', details: r.error.issues.map(i => `${i.path.join('.')}: ${i.message}`) });
  }
  req.body = r.data;
  next();
};