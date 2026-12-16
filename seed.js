// Seed: serviços reais da Mylena + agenda de janeiro/2027.
// Uso: npm run seed  (precisa de DATABASE_URL; sem ele, popula a memória e avisa)
const db = require('./db');

const SERVICES = [
  { name: 'Molde F1', price_cents: 12000, description: 'Alongamento Molde F1. Inclui 2 unhas decoradas grátis.' },
  { name: 'Manutenção Molde F1', price_cents: 9000, description: 'Manutenção do Molde F1.' },
  { name: 'Molde Russo', price_cents: 13000, description: 'Alongamento Molde Russo. Inclui 2 unhas decoradas grátis.' },
  { name: 'Manutenção Molde Russo', price_cents: 10000, description: 'Manutenção do Molde Russo.' },
  { name: 'Postiça Realista', price_cents: 6500, description: 'Postiça Realista.' },
  { name: 'Pedicure (francesinha)', price_cents: 4000, description: 'Pedicure com francesinha.' },
  { name: 'Esmaltação em Gel (mão)', price_cents: 4500, description: 'Esmaltação em Gel na mão.' },
  { name: 'Banho de Gel', price_cents: 8000, description: 'Banho de Gel.' },
  { name: 'Remoção', price_cents: 4000, description: 'Remoção.' },
  { name: 'Unhas Extremas', price_cents: null, description: 'Valor a consultar com a Mylena no WhatsApp.' },
  { name: 'Manicure', price_cents: null, description: 'Valor a consultar com a Mylena no WhatsApp.' },
];

// Janeiro/2027: Iguaba 5-9, 12-16, 19-20, 27-31; Paracambi 22-25. Dezembro fechado.
function agenda() {
  const days = [];
  const iguaba = [5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 19, 20, 27, 28, 29, 30, 31];
  iguaba.forEach(d => days.push({ date: `2027-01-${String(d).padStart(2, '0')}`, city: 'Iguaba Grande' }));
  [22, 23, 24, 25].forEach(d => days.push({ date: `2027-01-${String(d).padStart(2, '0')}`, city: 'Paracambi' }));
  return days;
}

async function main() {
  if (!db.useDb) {
    db.mem.services = SERVICES.map((s, i) => ({ id: i + 1, ...s, category: 'unhas', active: true, sort_order: i }));
    db.mem.availability = agenda().map((a, i) => ({ id: i + 1, ...a, status: 'disponivel', blocked_times: '' }));
    console.log('Sem DATABASE_URL: seed aplicado só em memória (teste local).');
    return;
  }
  await db.init();
  for (let i = 0; i < SERVICES.length; i++) {
    const s = SERVICES[i];
    await db.query(
      `INSERT INTO services (name, price_cents, description, sort_order)
       VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [s.name, s.price_cents, s.description, i]
    );
  }
  for (const a of agenda()) {
    await db.query(
      `INSERT INTO availability (date, city, status) VALUES ($1,$2,'disponivel')
       ON CONFLICT (date) DO UPDATE SET city = EXCLUDED.city, status = 'disponivel'`,
      [a.date, a.city]
    );
  }
  console.log('Seed concluído: serviços + agenda de janeiro/2027 cadastrados.');
}
if (require.main === module) main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
module.exports = { SERVICES, agenda };
