import assert from 'node:assert/strict';
import test from 'node:test';

process.env.PGHOST = 'localhost';
process.env.PGDATABASE = 'test';
process.env.PGUSER = 'test';
process.env.PGPASSWORD = 'test';

const { toPostgresQuery } = await import('../src/db.js');

test('binds positional parameters using PostgreSQL placeholders', () => {
  assert.equal(
    toPostgresQuery('UPDATE dbo.productos SET nombre = ?, precio = ? WHERE id = ?', ['vestido', 12, 4]),
    'UPDATE dbo.productos SET nombre = $1, precio = $2 WHERE id = $3'
  );
});

test('rejects SQL statements when parameter counts do not match', () => {
  assert.throws(
    () => toPostgresQuery('SELECT * FROM dbo.usuarios WHERE id = ?', []),
    /La cantidad de parámetros SQL no coincide/
  );
});
