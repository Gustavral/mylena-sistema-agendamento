// Cria as tabelas. Uso: npm run migrate
const db = require('./db');
async function main() {
  if (!db.useDb) { console.log('Sem DATABASE_URL: nada a migrar (modo memória).'); return; }
  await db.init();
  console.log('Migração concluída.');
}
if (require.main === module) main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
