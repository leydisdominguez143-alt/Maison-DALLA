import sql from 'mssql';
import bcrypt from 'bcryptjs';

const instanceName = process.env.DB_INSTANCE?.trim();
const port = Number(process.env.DB_PORT || 1433);
if (!instanceName && (!Number.isInteger(port) || port < 1 || port > 65535)) {
  throw new Error('DB_PORT debe ser un puerto válido de SQL Server.');
}

for (const name of ['DB_SERVER', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']) {
  if (!process.env[name]) throw new Error(`${name} no está definido en server/.env.`);
}

const config = {
  server: process.env.DB_SERVER,
  ...(!instanceName ? { port } : {}),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
  options: {
    ...(instanceName ? { instanceName } : {}),
    encrypt: process.env.DB_ENCRYPT !== 'false',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true'
  }
};

const pool = new sql.ConnectionPool(config);
const ready = pool.connect();

function requestFor(transaction) {
  return transaction ? new sql.Request(transaction) : pool.request();
}

function bindParams(request, statement, params) {
  let index = 0;
  const query = statement.replace(/\?/g, () => `@p${index++}`);
  params.forEach((value, i) => request.input(`p${i}`, value));
  if (index !== params.length) throw new Error('La cantidad de parámetros SQL no coincide.');
  return query;
}

export const db = {
  async query(statement, params = [], transaction) {
    await ready;
    const request = requestFor(transaction);
    return request.query(bindParams(request, statement, params));
  },
  async all(statement, params = [], transaction) {
    const result = await this.query(statement, params, transaction);
    return result.recordset;
  },
  async get(statement, params = [], transaction) {
    const rows = await this.all(statement, params, transaction);
    return rows[0];
  },
  async run(statement, params = [], transaction) {
    const result = await this.query(statement, params, transaction);
    return {
      changes: result.rowsAffected.reduce((total, count) => total + count, 0),
      lastInsertRowid: result.recordset?.[0]?.id
    };
  }
};

export async function tx(fn) {
  await ready;
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const result = await fn(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function initializeDatabase() {
  await ready;
  await pool.request().query(`
    IF OBJECT_ID(N'dbo.usuarios', N'U') IS NULL
    CREATE TABLE dbo.usuarios (
      id INT IDENTITY(1,1) PRIMARY KEY,
      nombre NVARCHAR(80) NOT NULL,
      correo NVARCHAR(120) NOT NULL UNIQUE,
      contrasena_hash NVARCHAR(255) NOT NULL,
      rol NVARCHAR(20) NOT NULL DEFAULT N'cliente'
        CHECK (rol IN (N'cliente', N'administrador')),
      creado_en DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    IF OBJECT_ID(N'dbo.categorias', N'U') IS NULL
    CREATE TABLE dbo.categorias (
      id INT IDENTITY(1,1) PRIMARY KEY,
      nombre NVARCHAR(60) NOT NULL UNIQUE
    );
    IF OBJECT_ID(N'dbo.productos', N'U') IS NULL
    CREATE TABLE dbo.productos (
      id INT IDENTITY(1,1) PRIMARY KEY,
      nombre NVARCHAR(120) NOT NULL,
      descripcion NVARCHAR(1000) NOT NULL DEFAULT N'',
      precio DECIMAL(12,2) NOT NULL CHECK (precio >= 0),
      categoria_id INT NOT NULL REFERENCES dbo.categorias(id),
      imagen NVARCHAR(MAX) NOT NULL,
      a_medida BIT NOT NULL DEFAULT 0,
      tallas NVARCHAR(MAX) NOT NULL DEFAULT N'[]',
      colores NVARCHAR(MAX) NOT NULL DEFAULT N'[]',
      destacado BIT NOT NULL DEFAULT 0,
      activo BIT NOT NULL DEFAULT 1,
      back_image NVARCHAR(MAX) NULL
    );
    IF OBJECT_ID(N'dbo.promociones', N'U') IS NULL
    CREATE TABLE dbo.promociones (
      codigo NVARCHAR(30) PRIMARY KEY,
      porcentaje_descuento DECIMAL(5,2) NOT NULL
        CHECK (porcentaje_descuento > 0 AND porcentaje_descuento <= 100),
      activa BIT NOT NULL DEFAULT 1
    );
    IF OBJECT_ID(N'dbo.pedidos', N'U') IS NULL
    CREATE TABLE dbo.pedidos (
      id INT IDENTITY(1,1) PRIMARY KEY,
      usuario_id INT NOT NULL REFERENCES dbo.usuarios(id),
      subtotal DECIMAL(12,2) NOT NULL,
      descuento DECIMAL(12,2) NOT NULL,
      itbms DECIMAL(12,2) NOT NULL,
      total DECIMAL(12,2) NOT NULL,
      codigo_promo NVARCHAR(30) NULL,
      metodo_pago NVARCHAR(20) NOT NULL DEFAULT N'coordinar',
      pago_estado NVARCHAR(20) NOT NULL DEFAULT N'pendiente'
        CHECK (pago_estado IN (N'pendiente', N'confirmado', N'rechazado', N'cancelado')),
      estado NVARCHAR(30) NOT NULL DEFAULT N'pendiente'
        CHECK (estado IN (N'pendiente', N'pagado', N'en_confeccion', N'enviado', N'entregado', N'cancelado')),
      creado_en DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    IF OBJECT_ID(N'dbo.pedido_items', N'U') IS NULL
    CREATE TABLE dbo.pedido_items (
      id INT IDENTITY(1,1) PRIMARY KEY,
      pedido_id INT NOT NULL REFERENCES dbo.pedidos(id) ON DELETE CASCADE,
      producto_id INT NOT NULL REFERENCES dbo.productos(id),
      nombre_producto NVARCHAR(120) NOT NULL,
      precio_unitario DECIMAL(12,2) NOT NULL,
      cantidad INT NOT NULL CHECK (cantidad > 0),
      talla NVARCHAR(20) NOT NULL,
      color NVARCHAR(40) NOT NULL,
      medidas NVARCHAR(MAX) NULL
    );
    IF OBJECT_ID(N'dbo.citas', N'U') IS NULL
    CREATE TABLE dbo.citas (
      id INT IDENTITY(1,1) PRIMARY KEY,
      nombre NVARCHAR(80) NOT NULL,
      correo NVARCHAR(120) NOT NULL,
      fecha_preferida DATE NOT NULL,
      tipo NVARCHAR(30) NOT NULL,
      detalles NVARCHAR(1000) NOT NULL DEFAULT N'',
      estado NVARCHAR(20) NOT NULL DEFAULT N'nueva'
        CHECK (estado IN (N'nueva', N'confirmada', N'cancelada')),
      creado_en DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    IF OBJECT_ID(N'dbo.consultas', N'U') IS NULL
    CREATE TABLE dbo.consultas (
      id INT IDENTITY(1,1) PRIMARY KEY,
      nombre NVARCHAR(80) NOT NULL,
      correo NVARCHAR(120) NOT NULL,
      mensaje NVARCHAR(2000) NOT NULL,
      estado NVARCHAR(20) NOT NULL DEFAULT N'nueva'
        CHECK (estado IN (N'nueva', N'respondida', N'cerrada')),
      creado_en DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    IF OBJECT_ID(N'dbo.contenido_sitio', N'U') IS NULL
    CREATE TABLE dbo.contenido_sitio (
      clave NVARCHAR(80) PRIMARY KEY,
      contenido NVARCHAR(MAX) NOT NULL,
      actualizado_en DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
  `);
  await pool.request().query(`
    IF COL_LENGTH(N'dbo.productos', N'back_image') IS NULL
      ALTER TABLE dbo.productos ADD back_image NVARCHAR(MAX) NULL;
    ALTER TABLE dbo.productos ALTER COLUMN imagen NVARCHAR(MAX) NOT NULL;
    ALTER TABLE dbo.productos ALTER COLUMN back_image NVARCHAR(MAX) NULL;
    IF COL_LENGTH(N'dbo.pedidos', N'metodo_pago') IS NULL
      ALTER TABLE dbo.pedidos ADD metodo_pago NVARCHAR(20) NOT NULL
        CONSTRAINT DF_pedidos_metodo_pago DEFAULT N'coordinar';
    IF COL_LENGTH(N'dbo.pedidos', N'pago_estado') IS NULL
      ALTER TABLE dbo.pedidos ADD pago_estado NVARCHAR(20) NOT NULL
        CONSTRAINT DF_pedidos_pago_estado DEFAULT N'pendiente';
  `);

  for (const category of ['Vestidos de noche', 'Blusas', 'Vestidos de XV', 'Camisas', 'Trajes Panameños']) {
    await db.run(
      'IF NOT EXISTS (SELECT 1 FROM dbo.categorias WHERE nombre = ?) INSERT INTO dbo.categorias (nombre) VALUES (?)',
      [category, category]
    );
  }

  if ((await db.get('SELECT COUNT(*) AS n FROM dbo.productos')).n === 0) {
    const products = [
      ['Camisa', 'Camisa de algodón con cuello de pico y mangas cortas.', 28, 'Camisas', 'assets/images/Camisa-D.png', 1, ['XS','S','M','L','XL'], [{name:'Azul noche',hex:'#101b32'},{name:'Negro',hex:'#080c14'},{name:'Marfil',hex:'#e9dfce'}]],
      ['Blusa Épure', 'Blusa de líneas limpias para una elegancia cotidiana.', 125, 'Blusas', 'assets/images/category-blusas.png', 0, ['XS','S','M','L'], [{name:'Marfil',hex:'#e9dfce'},{name:'Negro',hex:'#080c14'}]],
      ['Vestido Noche Royale', 'Vestido largo de noche en satén, de silueta ajustada y caída fluida.', 289, 'Vestidos de noche', 'assets/images/vestido-noche-royale.png', 1, ['XS','S','M','L','XL'], [{name:'Azul noche',hex:'#101b32'},{name:'Negro',hex:'#080c14'},{name:'Borgoña',hex:'#552331'}]],
      ['Vestido XV Aurora', 'Vestido de quinceañera con falda amplia y corpiño bordado, confeccionado a medida.', 450, 'Vestidos de XV', 'assets/images/vestido-xv-aurora.png', 1, ['XS','S','M','L'], [{name:'Marfil',hex:'#e9dfce'},{name:'Rosa empolvado',hex:'#d9b3b0'}]],
      ['Traje Típico', 'Traje típico panameño de gala con encajes y detalles bordados, hecho a medida.', 35, 'Trajes Panameños', 'assets/images/TRAJET1.png', 1, ['S','M','L'], [{name:'Blanco',hex:'#f4efe6'},{name:'Marfil',hex:'#e9dfce'}]]
    ];
    for (const [name, description, price, category, image, madeToMeasure, sizes, colors] of products) {
      await db.run(`INSERT INTO dbo.productos
        (nombre, descripcion, precio, categoria_id, imagen, a_medida, tallas, colores, destacado)
        SELECT ?, ?, ?, id, ?, ?, ?, ?, 1 FROM dbo.categorias WHERE nombre = ?`,
      [name, description, price, image, madeToMeasure, JSON.stringify(sizes), JSON.stringify(colors), category]);
    }
  }

  await db.run(`IF NOT EXISTS (SELECT 1 FROM dbo.promociones WHERE codigo = ?)
    INSERT INTO dbo.promociones (codigo, porcentaje_descuento) VALUES (?, ?)`, ['DALLA10', 'DALLA10', 10]);

  const email = (process.env.ADMIN_EMAIL || 'admin@maisondalla.com').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 10) {
    if (!(await db.get("SELECT 1 AS found FROM dbo.usuarios WHERE rol = N'administrador'"))) {
      console.warn('⚠ No se creó el administrador: define ADMIN_PASSWORD (mín. 10 caracteres) en server/.env y reinicia.');
    }
  } else {
    const configuredAdmin = await db.get('SELECT id, contrasena_hash, rol FROM dbo.usuarios WHERE correo = ?', [email]);
    if (configuredAdmin) {
      if (configuredAdmin.rol !== 'administrador') {
        throw new Error('ADMIN_EMAIL ya pertenece a una cuenta que no es administradora. Cambia ADMIN_EMAIL en server/.env.');
      }
      if (!bcrypt.compareSync(password, configuredAdmin.contrasena_hash)) {
        await db.run('UPDATE dbo.usuarios SET contrasena_hash = ? WHERE id = ?', [
          bcrypt.hashSync(password, 12), configuredAdmin.id
        ]);
      }
      console.log('✔ Cuenta de administración sincronizada desde server/.env.');
    } else {
      await db.run(`INSERT INTO dbo.usuarios (nombre, correo, contrasena_hash, rol)
        VALUES (?, ?, ?, N'administrador')`, ['Administrador', email, bcrypt.hashSync(password, 12)]);
      console.log('✔ Cuenta de administración configurada desde server/.env.');
    }
  }
}

export async function closeDatabase() {
  await pool.close();
}
