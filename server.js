// Studio Mylena Sophia — servidor (Express + Postgres, com modo memória p/ teste local)
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { SERVICES, agenda } = require('./seed');

const app = express();
const PORT = process.env.PORT || 3000;
const SLOTS = ['09:00', '11:00', '14:30', '16:30', '18:30'];
const WHATSAPP = '5521998555455';
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- dados (Postgres ou memória) ----------
function seedMemory() {
  if (db.mem.services.length) return;
  db.mem.services = SERVICES.map((s, i) => ({ id: i + 1, ...s, category: 'unhas', active: true, sort_order: i }));
  db.mem.availability = agenda().map((a, i) => ({ id: i + 1, ...a, status: 'disponivel', blocked_times: '' }));
}
seedMemory();

// Datas do Postgres chegam como timestamp ISO ("2027-01-05T00:00:00.000Z").
// A API devolve sempre YYYY-MM-DD, que é o formato que o frontend compara.
function normDate(v) {
  if (!v) return v;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
}
function normRow(r) { if (r && r.date !== undefined) r.date = normDate(r.date); return r; }

async function getServices() {
  if (db.useDb) return (await db.query('SELECT * FROM services WHERE active = true ORDER BY sort_order')).rows;
  return db.mem.services.filter(s => s.active);
}
async function getAvailability(from, to) {
  if (db.useDb) {
    const r = await db.query("SELECT id, to_char(date, 'YYYY-MM-DD') AS date, city, status, blocked_times FROM availability WHERE date >= $1 AND date <= $2 ORDER BY date", [from, to]);
    return r.rows.map(normRow);
  }
  return db.mem.availability.filter(a => a.date >= from && a.date <= to);
}
async function getOccupied(date) {
  if (db.useDb) {
    const r = await db.query(
      "SELECT time FROM bookings WHERE date = $1 AND status IN ('pendente','confirmado')", [date]);
    return r.rows.map(x => x.time);
  }
  return db.mem.bookings.filter(b => b.date === date && ['pendente', 'confirmado'].includes(b.status)).map(b => b.time);
}
async function createBooking(b) {
  if (db.useDb) {
    const r = await db.query(
      `INSERT INTO bookings (client_name, client_whatsapp, services, total_cents, date, time, status)
       VALUES ($1,$2,$3,$4,$5,$6,'pendente') RETURNING *`,
      [b.client_name, b.client_whatsapp, JSON.stringify(b.services), b.total_cents, b.date, b.time]);
    return normRow(r.rows[0]);
  }
  const row = { id: db.seq.bookings++, ...b, status: 'pendente', created_at: new Date().toISOString() };
  db.mem.bookings.push(row);
  return row;
}
async function getBookings() {
  if (db.useDb) return (await db.query('SELECT * FROM bookings ORDER BY date, time')).rows.map(normRow);
  return [...db.mem.bookings].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
async function setBookingStatus(id, status) {
  if (db.useDb) {
    const r = await db.query('UPDATE bookings SET status=$1 WHERE id=$2 RETURNING *', [status, id]);
    return normRow(r.rows[0]);
  }
  const b = db.mem.bookings.find(x => x.id === Number(id));
  if (b) b.status = status;
  return b;
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('='); if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1));
  });
  return out;
}
async function isAdmin(req) {
  const token = parseCookies(req).mylena_admin;
  if (!token) return false;
  if (db.useDb) return (await db.query('SELECT 1 FROM admin_sessions WHERE token=$1', [token])).rowCount > 0;
  return db.mem.admin_sessions.includes(token);
}
async function storeToken(token) {
  if (db.useDb) await db.query('INSERT INTO admin_sessions (token) VALUES ($1)', [token]);
  else db.mem.admin_sessions.push(token);
}
async function removeToken(token) {
  if (db.useDb) await db.query('DELETE FROM admin_sessions WHERE token=$1', [token]);
  else db.mem.admin_sessions = db.mem.admin_sessions.filter(t => t !== token);
}
async function hasAdmin() {
  if (db.useDb) return (await db.query('SELECT 1 FROM admin_users LIMIT 1')).rowCount > 0;
  return db.mem.admin_users.length > 0;
}
async function getAdminHash() {
  if (db.useDb) return (await db.query('SELECT password_hash FROM admin_users ORDER BY id LIMIT 1')).rows[0]?.password_hash;
  return db.mem.admin_users[0]?.password_hash;
}
const requireAdmin = async (req, res, next) => {
  if (!(await isAdmin(req))) return res.status(401).json({ error: 'Não autorizada. Entre na Área da Mylena.' });
  next();
};

// ---------- API pública ----------
app.get('/api/services', async (req, res) => res.json(await getServices()));
app.get('/api/availability', async (req, res) => {
  const from = req.query.from || '2027-01-01', to = req.query.to || '2027-01-31';
  const days = await getAvailability(from, to);
  const out = [];
  for (const d of days) out.push({ ...d, occupied: await getOccupied(d.date) });
  res.json({ slots: SLOTS, days: out, whatsapp: WHATSAPP });
});
app.post('/api/bookings', async (req, res) => {
  try {
    const { name, whatsapp, serviceIds, date, time } = req.body || {};
    if (!name || !whatsapp || !Array.isArray(serviceIds) || !serviceIds.length || !date || !time)
      return res.status(400).json({ error: 'Preencha nome, WhatsApp, pelo menos um serviço, dia e horário.' });
    if (!SLOTS.includes(time)) return res.status(400).json({ error: 'Horário inválido.' });
    const days = await getAvailability(date, date);
    if (!days.length || days[0].status !== 'disponivel')
      return res.status(400).json({ error: 'Esse dia não está disponível. Escolha outro dia da agenda.' });
    if (days[0].blocked_times && days[0].blocked_times.split(',').map(s => s.trim()).includes(time))
      return res.status(400).json({ error: 'Esse horário está bloqueado nesse dia.' });
    if ((await getOccupied(date)).includes(time))
      return res.status(409).json({ error: 'Esse horário já foi reservado. Escolha outro horário.' });
    const services = (await getServices()).filter(s => serviceIds.includes(s.id));
    if (!services.length) return res.status(400).json({ error: 'Serviço inválido.' });
    const total = services.reduce((a, s) => a + (s.price_cents || 0), 0);
    const booking = await createBooking({
      client_name: String(name).slice(0, 80), client_whatsapp: String(whatsapp).slice(0, 30),
      services: services.map(s => ({ id: s.id, name: s.name, price_cents: s.price_cents })),
      total_cents: total, date, time,
    });
    res.status(201).json({ booking, whatsapp: WHATSAPP });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao agendar. Tente de novo.' }); }
});

// ---------- Área da Mylena ----------
app.get('/api/admin/status', async (req, res) => res.json({ hasAdmin: await hasAdmin(), loggedIn: await isAdmin(req) }));
app.post('/api/admin/setup', async (req, res) => {
  if (await hasAdmin()) return res.status(400).json({ error: 'A senha já foi criada. Use o login.' });
  const { password } = req.body || {};
  if (!password || password.length < 6) return res.status(400).json({ error: 'A senha precisa ter pelo menos 6 caracteres.' });
  const hash = await bcrypt.hash(password, 10);
  if (db.useDb) await db.query('INSERT INTO admin_users (password_hash) VALUES ($1)', [hash]);
  else db.mem.admin_users.push({ id: 1, password_hash: hash });
  const token = crypto.randomBytes(32).toString('hex');
  await storeToken(token);
  res.cookie('mylena_admin', token, { httpOnly: true, sameSite: 'lax', path: '/' }); // cookie de sessão: sem maxAge, morre ao fechar o navegador
  res.json({ ok: true });
});
app.post('/api/admin/login', async (req, res) => {
  const { password } = req.body || {};
  const hash = await getAdminHash();
  if (!hash || !password || !(await bcrypt.compare(password, hash)))
    return res.status(401).json({ error: 'Senha incorreta.' });
  const token = crypto.randomBytes(32).toString('hex');
  await storeToken(token);
  res.cookie('mylena_admin', token, { httpOnly: true, sameSite: 'lax', path: '/' }); // cookie de sessão: sem maxAge, morre ao fechar o navegador
  res.json({ ok: true });
});
app.post('/api/admin/logout', async (req, res) => {
  await removeToken(parseCookies(req).mylena_admin);
  res.clearCookie('mylena_admin', { path: '/' });
  res.json({ ok: true });
});
app.get('/api/admin/bookings', requireAdmin, async (req, res) => res.json(await getBookings()));
app.patch('/api/admin/bookings/:id', requireAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!['confirmado', 'recusado', 'cancelado', 'pendente'].includes(status))
    return res.status(400).json({ error: 'Status inválido.' });
  res.json(await setBookingStatus(req.params.id, status));
});
app.get('/api/admin/availability', requireAdmin, async (req, res) => {
  res.json(await getAvailability(req.query.from || '2027-01-01', req.query.to || '2027-02-28'));
});
app.post('/api/admin/availability', requireAdmin, async (req, res) => {
  const { date, city, status, blocked_times } = req.body || {};
  if (!date) return res.status(400).json({ error: 'Informe a data.' });
  if (db.useDb) {
    await db.query(
      `INSERT INTO availability (date, city, status, blocked_times) VALUES ($1,$2,$3,$4)
       ON CONFLICT (date) DO UPDATE SET city=EXCLUDED.city, status=EXCLUDED.status, blocked_times=EXCLUDED.blocked_times`,
      [date, city || 'Iguaba Grande', status || 'disponivel', blocked_times || '']);
  } else {
    const row = db.mem.availability.find(a => a.date === date);
    if (row) Object.assign(row, { city: city || row.city, status: status || row.status, blocked_times: blocked_times || '' });
    else db.mem.availability.push({ id: db.seq.availability++, date, city: city || 'Iguaba Grande', status: status || 'disponivel', blocked_times: blocked_times || '' });
  }
  res.json({ ok: true });
});
app.put('/api/admin/services/:id', requireAdmin, async (req, res) => {
  const { price_cents, active, name } = req.body || {};
  if (db.useDb) {
    const r = await db.query(
      'UPDATE services SET price_cents=$1, active=$2, name=$3 WHERE id=$4 RETURNING *',
      [price_cents ?? null, active !== false, name, req.params.id]);
    return res.json(r.rows[0]);
  }
  const s = db.mem.services.find(x => x.id === Number(req.params.id));
  if (!s) return res.status(404).json({ error: 'Serviço não encontrado.' });
  if (price_cents !== undefined) s.price_cents = price_cents;
  if (active !== undefined) s.active = active;
  if (name) s.name = name;
  res.json(s);
});
app.get('/health', (req, res) => res.json({ ok: true }));

db.init().then(() => app.listen(PORT, () => console.log(`Studio Mylena Sophia no ar na porta ${PORT}`)))
  .catch(e => { console.error('Erro ao iniciar o banco:', e.message); app.listen(PORT, () => console.log(`No ar (sem banco) na porta ${PORT}`)); });
