const SLOTS_FALLBACK = ['09:00','11:00','14:30','16:30','18:30'];
const WHATSAPP = '5521998555455';
let services = [], slots = SLOTS_FALLBACK, days = [], cart = new Set(), selDate = '', selTime = '';
const BRL = c => c == null ? 'a consultar' : 'R$ ' + (c/100).toFixed(2).replace('.', ',');
const $ = s => document.querySelector(s);

async function load() {
  const r = await fetch('/api/availability?from=2027-01-01&to=2027-01-31');
  const data = await r.json();
  slots = data.slots || SLOTS_FALLBACK;
  // O Postgres devolve DATE como ISO (2027-01-05T00:00:00.000Z); normalizar para AAAA-MM-DD
  // para o calendário, os horários e a área da Mylena encontrarem os dias.
  days = (data.days || []).map(d => ({ ...d, date: String(d.date).slice(0, 10) }));
  services = await (await fetch('/api/services')).json();
  renderServices(); renderCalendar(); renderHours();
}
function renderServices() {
  $('#services').innerHTML = services.map(s =>
    `<button class="chip" data-id="${s.id}" onclick="toggleService(${s.id},this)">
      ${s.name} — <span class="price">${BRL(s.price_cents)}</span></button>`).join('')
    + '<p class="note">Nos alongamentos, 2 unhas decoradas são grátis. Mais 2 decoradas ou francesinha: +R$ 10.</p>';
  updateCart();
}
function toggleService(id, el) {
  cart.has(id) ? cart.delete(id) : cart.add(id);
  el.classList.toggle('sel');
  updateCart();
}
function updateCart() {
  const chosen = services.filter(s => cart.has(s.id));
  const total = chosen.reduce((a, s) => a + (s.price_cents || 0), 0);
  $('#cart').innerHTML = chosen.length
    ? chosen.map(s => `${s.name} — ${BRL(s.price_cents)}`).join('<br>') + `<br><b>Total: ${BRL(total)}</b>`
    : 'Nenhum serviço escolhido ainda. Toque nos serviços acima.';
}
function renderCalendar() {
  const grid = $('#calendar');
  const map = Object.fromEntries(days.map(d => [d.date, d]));
  let html = '';
  // Janeiro/2027 começa numa sexta-feira: 5 dias vazios antes do dia 1.
  for (let i = 0; i < 5; i++) html += '<div></div>';
  for (let d = 1; d <= 31; d++) {
    const date = `2027-01-${String(d).padStart(2, '0')}`;
    const day = map[date];
    const ok = day && day.status === 'disponivel';
    const label = day ? (day.city === 'Paracambi' ? 'Parac.' : 'Iguaba') : '';
    html += `<button class="cal-day ${selDate === date ? 'sel' : ''}" ${ok ? '' : 'disabled'}
      onclick="pickDate('${date}')">${d}<small>${label}</small></button>`;
  }
  grid.innerHTML = html;
  $('#agenda').innerHTML = '<b>Iguaba Grande · no studio:</b> 5 a 9 · 12 a 16 · 19 e 20 · 27 a 31<br><b>Paracambi:</b> 22, 23 e 24 de janeiro<br>Dezembro está fechado, sem vagas.';
}
function pickDate(date) { selDate = date; selTime = ''; renderCalendar(); renderHours(); }
function renderHours() {
  const day = days.find(d => d.date === selDate);
  const blocked = day?.blocked_times ? day.blocked_times.split(',').map(s => s.trim()) : [];
  $('#hours').innerHTML = slots.map(t => {
    const occ = day?.occupied?.includes(t) || blocked.includes(t);
    return `<button class="chip ${selTime === t ? 'sel' : ''}" ${(!day || occ) ? 'disabled' : ''}
      onclick="pickTime('${t}')">${t}${occ ? ' — ocupado' : ''}</button>`;
  }).join('') || '<p class="note">Escolha um dia disponível no calendário.</p>';
}
function pickTime(t) { selTime = t; renderHours(); }

async function submitBooking(e) {
  e.preventDefault();
  const name = $('#name').value.trim(), wa = $('#wa').value.trim();
  if (!cart.size) return alert('Escolha pelo menos um serviço.');
  if (!selDate || !selTime) return alert('Escolha o dia e o horário.');
  if (!name || !wa) return alert('Preencha nome e WhatsApp.');
  const r = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, whatsapp: wa, serviceIds: [...cart], date: selDate, time: selTime }) });
  const data = await r.json();
  if (!r.ok) return alert(data.error || 'Erro ao agendar.');
  const chosen = services.filter(s => cart.has(s.id)).map(s => s.name).join(', ');
  $('#done').innerHTML = `<b>Pedido enviado!</b><br>${chosen}<br>Dia ${selDate.split('-').reverse().join('/')} às ${selTime} — ${name}.<br>
    O horário já está reservado para você. A Mylena confirma no WhatsApp.<br>
    <a class="chip" style="display:inline-block;margin-top:8px;text-decoration:none"
    href="https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Olá, Mylena! Vim pelo site e quero confirmar meu agendamento: ${chosen}, dia ${selDate.split('-').reverse().join('/')} às ${selTime} — ${name}`)}" target="_blank">Avisar a Mylena no WhatsApp</a>`;
  load();
}

// ---- Área da Mylena ----
async function adminStatus() {
  const s = await (await fetch('/api/admin/status')).json();
  $('#admin-box').innerHTML = s.loggedIn ? adminPanelHtml() : loginHtml(s.hasAdmin);
  if (s.loggedIn) loadAdmin();
}
function loginHtml(hasAdmin) {
  return `<p>${hasAdmin ? 'Entre com a senha da Mylena.' : 'Primeiro acesso: crie a senha da Mylena (mínimo 6 caracteres). Guarde bem essa senha.'}</p>
  <label>Senha</label><input type="password" id="admin-pass">
  <button class="cta" style="margin-top:10px" onclick="adminAuth(${hasAdmin ? "'login'" : "'setup'"})">${hasAdmin ? 'Entrar' : 'Criar senha e entrar'}</button>`;
}
function adminPanelHtml() {
  return `<button class="ghost" onclick="adminLogout()">Sair</button>
  <h3>Pedidos</h3><div id="admin-bookings">Carregando…</div>
  <h3>Agenda de janeiro</h3><div id="admin-days">Carregando…</div>
  <h3>Serviços e preços</h3><div id="admin-services">Carregando…</div>
  <p class="note">Confirmar mantém o horário ocupado. Cancelar ou recusar libera o horário sozinho.</p>`;
}
async function adminAuth(kind) {
  const password = $('#admin-pass').value;
  const r = await fetch('/api/admin/' + kind, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
  const d = await r.json();
  if (!r.ok) return alert(d.error || 'Erro.');
  adminStatus();
}
async function adminLogout() { await fetch('/api/admin/logout', { method: 'POST' }); adminStatus(); }
async function loadAdmin() {
  const bookings = await (await fetch('/api/admin/bookings')).json();
  $('#admin-bookings').innerHTML = bookings.length ? `<table>${bookings.map(b =>
    `<tr><td>${b.date} ${b.time}<br>${b.client_name} (${b.client_whatsapp})<br>${(b.services || []).map(s => s.name).join(', ')} — ${BRL(b.total_cents)}</td>
    <td><span class="badge ${b.status}">${b.status}</span><br>
    <button onclick="setStatus(${b.id},'confirmado')">Confirmar</button>
    <button onclick="setStatus(${b.id},'recusado')">Recusar</button>
    <button onclick="setStatus(${b.id},'cancelado')">Cancelar</button></td></tr>`).join('')}</table>`
    : 'Nenhum pedido ainda.';
  const ds = await (await fetch('/api/admin/availability?from=2027-01-01&to=2027-01-31')).json();
  $('#admin-days').innerHTML = ds.map(d =>
    `<div>${d.date} — ${d.city} — ${d.status} <button onclick="toggleDay('${d.date}','${d.city}')">Abrir/fechar</button></div>`).join('');
  $('#admin-services').innerHTML = services.map(s =>
    `<div>${s.name} — R$ <input style="width:90px;display:inline" type="number" id="price-${s.id}" value="${s.price_cents == null ? '' : s.price_cents / 100}" step="0.01">
    <button onclick="savePrice(${s.id})">Salvar</button></div>`).join('');
}
async function setStatus(id, status) {
  await fetch('/api/admin/bookings/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
  loadAdmin(); load();
}
async function toggleDay(date, city) {
  const cur = days.find(d => d.date === date);
  await fetch('/api/admin/availability', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date, city, status: cur?.status === 'disponivel' ? 'fechado' : 'disponivel' }) });
  loadAdmin(); load();
}
async function savePrice(id) {
  const v = document.querySelector('#price-' + id).value;
  await fetch('/api/admin/services/' + id, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ price_cents: v === '' ? null : Math.round(parseFloat(v) * 100) }) });
  load(); loadAdmin(); alert('Preço atualizado.');
}
document.getElementById('booking-form').addEventListener('submit', submitBooking);
load(); adminStatus();
