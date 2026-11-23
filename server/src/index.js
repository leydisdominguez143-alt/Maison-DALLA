import 'dotenv/config';
import { JWT_SECRET } from './middleware/auth.js';
JWT_SECRET(); // falla al arrancar si falta el secreto
const { initializeDatabase } = await import('./db.js');
await initializeDatabase();
const { createApp } = await import('./app.js');
const port = Number(process.env.PORT) || 3000;
createApp().listen(port, () => console.log(`Maison DALLA API en http://localhost:${port}`));