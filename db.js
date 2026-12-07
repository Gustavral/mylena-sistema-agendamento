// Conexão com o Postgres. Sem DATABASE_URL (teste local), usa memória.
const fs = require('fs');
const path = require('path');
const useDb = Boolean(process.env.DATABASE_URL);
let pool = null;
if (useDb) {
  const { Pool } = require('pg');
  pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
}
const mem = { services: [], availability: [], bookings: [], admin_users: [], admin_sessions: [] };
let seq = { services: 1, availability: 1, bookings: 1, admin_users: 1 };
async function init() {
  if (!useDb) return;
  const sql = fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8');
  await pool.query(sql);
}
async function query(text, params = []) {
  if (!useDb) throw new Error('Sem banco configurado');
  return pool.query(text, params);
}
module.exports = { useDb, pool, mem, seq, init, query };
