import assert from 'node:assert/strict';
import test from 'node:test';

process.env.PGHOST = 'localhost';
process.env.PGDATABASE = 'test';
process.env.PGUSER = 'test';
process.env.PGPASSWORD = 'test';

const [{ assertAvailableStock, calcTotals }, { db }] = await Promise.all([
  import('../src/routes/orders.js'),
  import('../src/db.js')
]);

test('allows products whose stock is not tracked', () => {
  assert.doesNotThrow(() => assertAvailableStock('Blusa', null, 20));
});

test('allows orders up to the available stock', () => {
  assert.doesNotThrow(() => assertAvailableStock('Blusa', 4, 4));
});

test('rejects orders that exceed available stock with a conflict', () => {
  assert.throws(
    () => assertAvailableStock('Blusa', 3, 4),
    error => error.status === 409 && /Inventario insuficiente/.test(error.message)
  );
});

test('checks combined quantities for duplicate product lines', async () => {
  const originalGet = db.get;
  db.get = async () => ({ id: 7, nombre: 'Blusa', precio: '20.00', stock: 3 });
  try {
    await assert.rejects(
      calcTotals([
        { productId: 7, quantity: 2 },
        { productId: 7, quantity: 2 }
      ]),
      error => error.status === 409
    );
  } finally {
    db.get = originalGet;
  }
});
