// Studio Mylena Sophia — frontend funcional (API /api/* + visual do site antigo)
// Correção de data: o Postgres devolve "2027-01-05T00:00:00.000Z"; tudo é
// normalizado para YYYY-MM-DD antes de qualquer comparação.
const SLOTS = ['09:00', '11:00', '14:30', '16:30', '18:30'];
const WHATSAPP = '5521998555455';
const normDate = d => (d == null ? '' : String(d).slice(0, 10));
const BRL = c => c == null ? 'valor a consultar' : 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
const BRL2 = c => c == null ? 'a consultar' : 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
const $ = s => document.querySelector(s);
const fmtData = d => { const p = normDate(d).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : d; };

const FALLBACK_SERVICES = [
  { id: 1, name: 'Molde F1', price_cents: 12000 },
  { id: 2, name: 'Manutenção Molde F1', price_cents: 9000 },
  { id: 3, name: 'Molde Russo', price_cents: 13000 },
  { id: 4, name: 'Manutenção Molde Russo', price_cents: 10000 },
  { id: 5, name: 'Banho de Gel', price_cents: 8000 },
  { id: 6, name: 'Postiça Realista', price_cents: 6500 },
  { id: 7, name: 'Esmaltação em Gel (mão)', price_cents: 4500 },
  { id: 8, name: 'Pedicure (francesinha)', price_cents: 4000 },
  { id: 9, name: 'Remoção', price_cents: 4000 },
  { id: 10, name: 'Unhas Extremas', price_cents: null },
  { id: 11, name: 'Manicure', price_cents: null },
];
function fallbackDays() {
  const days = [];
  [5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 19, 20, 27, 28, 29, 30, 31]
    .forEach(d => days.push({ date: `2027-01-${String(d).padStart(2, '0')}`, city: 'Iguaba Grande', status: 'disponivel', blocked_times: '', occupied: [] }));
  [22, 23, 24, 25].forEach(d => days.push({ date: `2027-01-${String(d).padStart(2, '0')}`, city: 'Paracambi', status: 'disponivel', blocked_times: '', occupied: [] }));
  return days;
}

let services = FALLBACK_SERVICES, days = fallbackDays(), cart = new Set();
let selDate = '', selTime = '';

async function load() {
  try {
    const [av, sv] = await Promise.all([
      fetch('/api/availability?from=2027-01-01&to=2027-01-31').then(r => r.json()),
      fetch('/api/services').then(r => r.json()),
    ]);
    if (Array.isArray(av.days) && av.days.length) {
      days = av.days.map(d => ({ ...d, date: normDate(d.date), occupied: (d.occupied || []).map(String) }));
    }
    if (Array.isArray(sv) && sv.length) services = sv;
  } catch (e) { /* sem API: usa os dados embutidos acima */ }
  renderServices(); renderCalendars(); renderHours(); updateCart();
}

// ---------- serviços + carrinho ----------
function renderServices() {
  const lista = $('#lista-servicos');
  if (lista) {
    lista.innerHTML = services.map(s => `
      <button type="button" class="servico ${cart.has(s.id) ? 'no-carrinho' : ''}" data-id="${s.id}">
        <span class="nome">${s.name}</span><span class="pontos"></span>
        <span class="valor ${s.price_cents == null ? '' : 'preco'}">${s.price_cents == null ? 'valor a consultar' : BRL(s.price_cents)}</span>
        <span class="seta">${cart.has(s.id) ? '✓' : '→'}</span>
      </button>`).join('');
    lista.querySelectorAll('.servico').forEach(b =>
      b.addEventListener('click', () => toggleService(Number(b.dataset.id))));
  }
  const chips = $('#serv-add');
  if (chips) {
    chips.innerHTML = services.map(s => `
      <button type="button" class="item ${cart.has(s.id) ? 'no-carrinho' : ''}" data-id="${s.id}">
        <span class="nm">${s.name}</span>
        <span class="pr ${s.price_cents == null ? 'consultar' : ''}">${BRL2(s.price_cents)}</span>
        <span class="acao">${cart.has(s.id) ? '✓' : '+'}</span>
      </button>`).join('');
    chips.querySelectorAll('.item').forEach(b =>
      b.addEventListener('click', () => toggleService(Number(b.dataset.id))));
  }
}
function toggleService(id) {
  cart.has(id) ? cart.delete(id) : cart.add(id);
  renderServices(); updateCart();
}
function updateCart() {
  const chosen = services.filter(s => cart.has(s.id));
  const total = chosen.reduce((a, s) => a + (s.price_cents || 0), 0);
  const temConsulta = chosen.some(s => s.price_cents == null);
  const lista = $('#carrinho-lista'), vazio = $('#carrinho-vazio');
  if (lista) {
    lista.innerHTML = chosen.map(s => `
      <li><span class="nm">${s.name}</span>
      <span class="pr ${s.price_cents == null ? 'consultar' : ''}">${BRL2(s.price_cents)}</span>
      <button type="button" class="remover" data-id="${s.id}" aria-label="Remover ${s.name}">✕</button></li>`).join('');
    lista.querySelectorAll('.remover').forEach(b =>
      b.addEventListener('click', () => toggleService(Number(b.dataset.id))));
  }
  if (vazio) vazio.style.display = chosen.length ? 'none' : '';
  const tot = $('#carrinho-total'), totV = $('#carrinho-total-valor'), totN = $('#carrinho-total-nota');
  if (tot) tot.style.display = chosen.length ? '' : 'none';
  if (totV) totV.textContent = BRL(total);
  if (totN) totN.style.display = temConsulta ? '' : 'none';
  const resumo = chosen.length
    ? `${chosen.length} serviço${chosen.length > 1 ? 's' : ''} · Total ${BRL(total)}`
    : '';
  const cs = $('#continuar-servicos');
  if (cs) cs.hidden = !chosen.length;
  const csr = $('#continuar-servicos-resumo');
  if (csr) csr.textContent = resumo;
  const cf = $('#continuar-flutuante');
  if (cf) cf.hidden = !chosen.length;
  const cfr = $('#cf-resumo'), cft = $('#cf-total');
  if (cfr) cfr.textContent = chosen.length ? `${chosen.length} serviço${chosen.length > 1 ? 's' : ''} selecionado${chosen.length > 1 ? 's' : ''}` : '';
  if (cft) cft.textContent = resumo;
  document.body.classList.toggle('tem-continuar', chosen.length > 0);
  const dica = $('#continuar-dica');
  if (dica) dica.textContent = chosen.length
    ? 'Toque em Continuar para escolher o dia, o horário e deixar seu nome.'
    : 'Escolha pelo menos um serviço acima para continuar — ou toque em Continuar que a gente te mostra onde escolher.';
}
function irParaDados() {
  if (!cart.size) {
    const e = $('#erro-servico');
    if (e) e.classList.add('mostra');
    document.getElementById('servicos').scrollIntoView({ behavior: 'smooth' });
    return;
  }
  document.getElementById('passo-dados').scrollIntoView({ behavior: 'smooth' });
}

// ---------- calendário ----------
function calCells() {
  const map = Object.fromEntries(days.map(d => [normDate(d.date), d]));
  let html = '';
  for (let i = 0; i < 4; i++) html += '<span class="cal-dia vazio" aria-hidden="true"></span>';
  for (let d = 1; d <= 31; d++) {
    const date = `2027-01-${String(d).padStart(2, '0')}`;
    const day = map[date];
    const ok = day && day.status === 'disponivel';
    if (!ok) {
      html += `<span class="cal-dia fora" title="Fora — atendendo em outra cidade">${d}</span>`;
      continue;
    }
    const parac = day.city === 'Paracambi';
    html += `<button type="button" class="cal-dia ${parac ? 'paracambi' : 'disponivel'} ${selDate === date ? 'selecionado' : ''}" data-data="${date}"
      aria-label="${d} de janeiro — ${parac ? 'atendimento em Paracambi' : 'disponível em Iguaba Grande'}">${d}<small>${parac ? 'Parac.' : 'Iguaba'}</small></button>`;
  }
  return html;
}
function renderCalendars() {
  const main = document.querySelector('#cal-wrap .cal-dias');
  if (main) {
    main.innerHTML = calCells();
    main.querySelectorAll('button.cal-dia').forEach(b =>
      b.addEventListener('click', () => pickDate(b.dataset.data)));
  }
  const picker = $('#picker-data');
  if (picker) {
    picker.innerHTML = `<div class="cal"><div class="cal-topo"><b>Janeiro</b><span>Dias disponíveis</span></div>
      <div class="cal-semana" aria-hidden="true"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div>
      <div class="cal-dias">${calCells()}</div>
      <div class="cal-legenda"><span><i class="lg-iguaba"></i> Disponível em Iguaba Grande</span>
      <span><i class="lg-paracambi"></i> Atendimento em Paracambi</span>
      <span><i class="lg-fora"></i> Fora — outra cidade</span></div>
      <p class="cal-dica">Toque em um dia rosa para selecionar a data no agendamento.</p></div>`;
    picker.querySelectorAll('button.cal-dia').forEach(b =>
      b.addEventListener('click', () => pickDate(b.dataset.data)));
  }
}
function pickDate(date) {
  selDate = normDate(date); selTime = '';
  const day = days.find(d => normDate(d.date) === selDate);
  const dataEl = $('#data'); if (dataEl) dataEl.value = selDate;
  const sel = $('#data-selecionada');
  if (sel) sel.textContent = day
    ? `Dia selecionado: ${fmtData(selDate)} — ${day.city === 'Paracambi' ? 'atendimento em Paracambi' : 'Iguaba Grande, no studio'}.`
    : 'Nenhum dia selecionado ainda — os dias cinzentos estão bloqueados.';
  const e = $('#erro-data'); if (e) e.classList.remove('mostra');
  renderCalendars(); renderHours();
}

// ---------- horários ----------
function renderHours() {
  const wrap = $('#horarios');
  if (!wrap) return;
  const day = days.find(d => normDate(d.date) === selDate);
  const blocked = day && day.blocked_times ? day.blocked_times.split(',').map(s => s.trim()) : [];
  const occupied = day ? (day.occupied || []) : [];
  wrap.innerHTML = SLOTS.map(t => {
    const occ = occupied.includes(t) || blocked.includes(t);
    return `<button type="button" class="hora-chip ${selTime === t ? 'selecionado' : ''} ${occ ? 'bloqueado' : ''}" data-hora="${t}" aria-pressed="${selTime === t}" ${(!day || occ) ? 'disabled' : ''}>${t}</button>`;
  }).join('');
  wrap.querySelectorAll('.hora-chip').forEach(b =>
    b.addEventListener('click', () => {
      selTime = b.dataset.hora;
      const h = $('#hora'); if (h) h.value = selTime;
      const e = $('#erro-hora'); if (e) e.classList.remove('mostra');
      renderHours();
    }));
  const dica = $('#bloqueados-dica');
  if (dica) {
    const bl = blocked.filter(t => SLOTS.includes(t));
    dica.style.display = bl.length ? '' : 'none';
    if (bl.length) dica.textContent = `Neste dia, ${bl.join(', ')} ${bl.length > 1 ? 'estão' : 'está'} indisponível — escolha outro horário.`;
  }
}

// ---------- envio do agendamento ----------
async function submitBooking(e) {
  e.preventDefault();
  const nome = $('#nome').value.trim(), wa = $('#wa').value.trim();
  if (!cart.size) { const x = $('#erro-servico'); if (x) x.classList.add('mostra'); irParaDados(); return; }
  if (!selDate) { const x = $('#erro-data'); if (x) { x.textContent = 'Escolha um dia disponível no calendário — dezembro está fechado, só janeiro tem vagas.'; x.classList.add('mostra'); } return; }
  if (!selTime) { const x = $('#erro-hora'); if (x) x.classList.add('mostra'); return; }
  if (!nome || !wa) { alert('Preencha seu nome e seu WhatsApp.'); return; }
  let r, data;
  try {
    r = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome, whatsapp: wa, serviceIds: [...cart], date: selDate, time: selTime }) });
    data = await r.json();
  } catch (err) { alert('Não consegui enviar agora. Tente de novo.'); return; }
  if (!r.ok) { alert(data.error || 'Erro ao agendar. Tente de novo.'); load(); return; }
  const chosen = services.filter(s => cart.has(s.id));
  const total = chosen.reduce((a, s) => a + (s.price_cents || 0), 0);
  const day = days.find(d => normDate(d.date) === selDate);
  $('#conf-nome').textContent = nome.split(' ')[0];
  $('#conf-servicos').innerHTML = chosen.map(s =>
    `<div><span>${s.name}</span><b>${BRL2(s.price_cents)}</b></div>`).join('');
  const tr = $('#conf-total-row');
  if (tr) tr.style.display = chosen.some(s => s.price_cents != null) ? '' : 'none';
  $('#conf-total').textContent = BRL(total);
  $('#conf-data').textContent = fmtData(selDate);
  const lr = $('#conf-local-row');
  if (lr) { lr.style.display = ''; $('#conf-local').textContent = day ? day.city : 'Iguaba Grande'; }
  $('#conf-hora').textContent = selTime;
  const msg = `Olá, Mylena! Vim pelo site e quero confirmar meu agendamento: ${chosen.map(s => s.name).join(', ')}, dia ${fmtData(selDate)} às ${selTime} — ${nome}`;
  $('#btn-whats').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
  $('#form-agenda').style.display = 'none';
  const cf = $('#continuar-flutuante'); if (cf) cf.hidden = true;
  document.body.classList.remove('tem-continuar');
  const conf = $('#confirmacao'); conf.classList.add('mostra');
  conf.scrollIntoView({ behavior: 'smooth' });
  load();
}

// ---------- cancelamento (WhatsApp, como no site antigo) ----------
let cancelHora = '';
function initCancel() {
  const open = $('#btn-abrir-cancelar'), form = $('#form-cancelar');
  if (open && form) open.addEventListener('click', () => {
    const aberto = form.hidden;
    form.hidden = !aberto;
    open.setAttribute('aria-expanded', String(aberto));
    open.textContent = aberto ? 'Fechar cancelamento' : 'Cancelar agendamento';
  });
  document.querySelectorAll('#cancel-horarios .hora-chip').forEach(b =>
    b.addEventListener('click', () => {
      cancelHora = b.dataset.hora;
      const h = $('#cancel-hora'); if (h) h.value = cancelHora;
      document.querySelectorAll('#cancel-horarios .hora-chip').forEach(x =>
        x.classList.toggle('selecionado', x === b));
    }));
  const btn = $('#btn-whats-cancelar');
  if (btn) btn.addEventListener('click', () => {
    const nome = $('#cancel-nome').value.trim(), dataC = $('#cancel-data').value, err = $('#erro-cancel');
    const mostra = m => { if (err) { err.textContent = m; err.classList.add('mostra'); } };
    if (err) err.classList.remove('mostra');
    if (!nome) { mostra('Informe seu nome.'); return; }
    if (!dataC) { mostra('Informe o dia do agendamento que você quer cancelar.'); return; }
    if (!cancelHora) { mostra('Escolha o horário do agendamento — 09:00, 11:00, 14:30, 16:30 ou 18:30.'); return; }
    const msg = `Oi Mylena, quero cancelar meu agendamento do dia ${fmtData(dataC)} às ${cancelHora} — ${nome}`;
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  });
}

// ---------- lightbox ----------
function initLightbox() {
  const lb = $('#lightbox'), img = $('#lb-img'), leg = $('#lb-legenda');
  if (!lb) return;
  document.querySelectorAll('.galeria figure').forEach(fig =>
    fig.addEventListener('click', () => {
      const im = fig.querySelector('img');
      img.src = im.src; img.alt = im.alt;
      leg.textContent = fig.getAttribute('data-legenda') || im.alt;
      lb.classList.add('aberta'); document.body.style.overflow = 'hidden';
    }));
  const fecha = () => { lb.classList.remove('aberta'); document.body.style.overflow = ''; };
  $('#lb-fechar').addEventListener('click', fecha);
  lb.addEventListener('click', e => { if (e.target === lb) fecha(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { fecha(); closeAdmin(); closeAdminView(); } });
}

// ---------- Área da Mylena ----------
// Login discreto no topo; depois do login abre o painel em tela cheia
// com 3 abas: Pedidos, Agenda e Serviços e preços.
// Formatação de datas: a API de disponibilidade devolve ISO
// ("2027-01-05T00:00:00.000Z"); formatDate*() sempre exibem DD/MM/AAAA.
const DIAS_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIAS_LONGO = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
function parseYMD(d) { const p = normDate(d).split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null; }
function formatDateShort(d) { const dt = parseYMD(d); if (!dt) return d; return `${DIAS_CURTO[dt.getDay()]}, ${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`; }
function formatDateLong(d) { const dt = parseYMD(d); if (!dt) return d; return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()} — ${DIAS_LONGO[dt.getDay()]}`; }
const STATUS_LABEL = { pendente: 'Pendente', confirmado: 'Confirmado', recusado: 'Recusado', cancelado: 'Cancelado' };
function waLink(number) { const digits = String(number || '').replace(/\D/g, ''); const num = digits.startsWith('55') ? digits : '55' + digits; return `https://wa.me/${num}`; }

let adminTab = 'pedidos';

function openAdmin() {
  const m = $('#admin-modal'); if (!m) return;
  m.hidden = false; document.body.style.overflow = 'hidden';
  adminStatus();
}
function closeAdmin() {
  const m = $('#admin-modal'); if (!m) return;
  m.hidden = true; document.body.style.overflow = '';
}
function openAdminView() {
  const v = $('#admin-view'); if (!v) return;
  v.hidden = false; document.body.style.overflow = 'hidden';
  window.scrollTo(0, 0);
  showAdminTab(adminTab);
}
function closeAdminView() {
  const v = $('#admin-view'); if (!v) return;
  v.hidden = true; document.body.style.overflow = '';
}
function showAdminTab(tab) {
  adminTab = tab;
  document.querySelectorAll('.admin-tab').forEach(b => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('ativa', on);
    b.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('.admin-panel').forEach(p => { p.hidden = p.id !== 'admin-panel-' + tab; });
}
// Sessão da Mylena: só enquanto a página está aberta. Ao sair ou fechar
// a página, desloga sozinho — na próxima visita ela loga de novo.
window.addEventListener('pagehide', () => {
  try { navigator.sendBeacon('/api/admin/logout'); } catch (e) { /* sem conexão: a sessão morre com o cookie de sessão */ }
});
function initAdmin() {
  const link = $('#admin-link');
  if (link) link.addEventListener('click', e => { e.preventDefault(); openAdmin(); });
  const f = $('#admin-fechar');
  if (f) f.addEventListener('click', closeAdmin);
  const m = $('#admin-modal');
  if (m) m.addEventListener('click', e => { if (e.target === m) closeAdmin(); });
}
function initAdminView() {
  const view = $('#admin-view'); if (!view) return;
  document.querySelectorAll('.admin-tab').forEach(b =>
    b.addEventListener('click', () => showAdminTab(b.dataset.tab)));
  const sair = $('#admin-sair');
  if (sair) sair.addEventListener('click', adminLogout);
  const addDayForm = $('#admin-add-day-form');
  if (addDayForm) addDayForm.addEventListener('submit', async e => {
    e.preventDefault();
    const date = $('#admin-new-date').value;
    const city = $('#admin-new-city').value;
    const btn = $('#admin-add-day-btn');
    const msg = $('#admin-add-day-msg');
    if (!date) return;
    btn.disabled = true; btn.textContent = 'Adicionando…';
    try {
      const r = await fetch('/api/admin/availability', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, city, status: 'disponivel' }),
      });
      if (!r.ok) throw new Error('falhou');
      msg.textContent = `Pronto: ${fmtData(date)} aberto em ${city}.`;
      msg.hidden = false;
      loadAdmin(); load();
    } catch (err) {
      msg.textContent = 'Não consegui adicionar agora. Tente de novo.';
      msg.hidden = false;
    }
    btn.disabled = false; btn.textContent = 'Adicionar dia aberto';
  });
  view.addEventListener('click', async e => {
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    const action = btn.dataset.action;
    if (action === 'status') {
      btn.disabled = true;
      await fetch('/api/admin/bookings/' + btn.dataset.id, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: btn.dataset.status }),
      });
      loadAdmin(); load();
    }
    if (action === 'toggle-day') {
      btn.disabled = true;
      const open = btn.dataset.open === 'true';
      await fetch('/api/admin/availability', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: btn.dataset.date, city: btn.dataset.city, status: open ? 'fechado' : 'disponivel' }),
      });
      loadAdmin(); load();
    }
    if (action === 'toggle-city') {
      btn.disabled = true;
      await fetch('/api/admin/availability', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: btn.dataset.date, city: btn.dataset.city, status: btn.dataset.status }),
      });
      loadAdmin(); load();
    }
    if (action === 'save-price') {
      const input = document.querySelector('#price-' + btn.dataset.id);
      const v = input ? input.value.trim() : '';
      const price = v === '' ? null : Math.round(parseFloat(v.replace(',', '.')) * 100);
      if (v !== '' && (isNaN(price) || price < 0)) { if (input) input.focus(); return; }
      btn.disabled = true;
      btn.textContent = 'Salvando…';
      await fetch('/api/admin/services/' + btn.dataset.id, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ price_cents: price }),
      });
      await load(); loadAdmin();
      const fresh = document.querySelector(`[data-action="save-price"][data-id="${btn.dataset.id}"]`);
      if (fresh) {
        fresh.textContent = 'Salvo ✓';
        setTimeout(() => { if (fresh.isConnected) fresh.textContent = 'Salvar'; }, 2000);
      }
    }
  });
}
async function adminStatus() {
  const box = $('#admin-box'); if (!box) return;
  let s;
  try { s = await (await fetch('/api/admin/status')).json(); }
  catch (e) { box.innerHTML = '<p>Não consegui carregar a área da Mylena agora.</p>'; return; }
  if (s.loggedIn) { closeAdmin(); openAdminView(); loadAdmin(); return; }
  box.innerHTML = loginHtml(s.hasAdmin);
  const sub = $('#admin-login-sub');
  if (sub) sub.textContent = s.hasAdmin
    ? 'Entre com a sua senha para ver os pedidos, a agenda e os preços.'
    : 'Primeiro acesso: crie a sua senha para começar a usar o painel.';
  bindLoginForm(s.hasAdmin);
}
function loginHtml(hasAdmin) {
  return `<p class="admin-login-hint">${hasAdmin
    ? 'Digite a sua senha para entrar no painel.'
    : 'Primeiro acesso: crie a sua senha (mínimo 6 caracteres). Guarde bem essa senha — é só você que usa.'}</p>
  <form id="admin-login-form">
    <label for="admin-pass">Senha</label>
    <div class="admin-pass-row">
      <input type="password" id="admin-pass" placeholder="Sua senha" autocomplete="current-password" required minlength="6" />
      <button type="button" class="admin-pass-toggle" id="admin-pass-toggle">Mostrar</button>
    </div>
    <p class="admin-erro" id="admin-erro" role="alert" hidden></p>
    <button class="btn admin-login-btn" type="submit">${hasAdmin ? 'Entrar' : 'Criar senha e entrar'}</button>
  </form>`;
}
function bindLoginForm(hasAdmin) {
  const form = $('#admin-login-form'); if (!form) return;
  const toggle = $('#admin-pass-toggle');
  if (toggle) toggle.addEventListener('click', () => {
    const input = $('#admin-pass');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Esconder' : 'Mostrar';
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const password = $('#admin-pass').value;
    const err = $('#admin-erro');
    const btn = form.querySelector('button[type="submit"]');
    const label = hasAdmin ? 'Entrar' : 'Criar senha e entrar';
    btn.disabled = true; btn.textContent = 'Entrando…';
    try {
      const r = await fetch('/api/admin/' + (hasAdmin ? 'login' : 'setup'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (err) { err.textContent = d.error || 'Não consegui entrar. Confira a senha e tente de novo.'; err.hidden = false; }
        btn.disabled = false; btn.textContent = label;
        return;
      }
      closeAdmin(); openAdminView(); loadAdmin();
    } catch (e2) {
      if (err) { err.textContent = 'Sem conexão. Tente de novo.'; err.hidden = false; }
      btn.disabled = false; btn.textContent = label;
    }
  });
}
async function adminLogout() {
  await fetch('/api/admin/logout', { method: 'POST' });
  closeAdminView();
  openAdmin();
}
function bookingCard(b) {
  const date = normDate(b.date);
  const svc = (b.services || []).map(s => s.name).join(', ');
  const total = b.total_cents != null ? BRL(b.total_cents) : 'a consultar';
  const actions = b.status === 'pendente'
    ? `<button type="button" class="adm-btn adm-btn-ok" data-action="status" data-id="${b.id}" data-status="confirmado">✓ Confirmar</button>
       <button type="button" class="adm-btn adm-btn-ghost" data-action="status" data-id="${b.id}" data-status="recusado">Recusar</button>`
    : b.status === 'confirmado'
      ? `<button type="button" class="adm-btn adm-btn-danger" data-action="status" data-id="${b.id}" data-status="cancelado">Cancelar agendamento</button>`
      : '';
  return `<article class="adm-card">
    <header class="adm-card-head">
      <div><b>${b.client_name}</b><span class="adm-card-sub">${formatDateShort(date)} · ${b.time}</span></div>
      <span class="adm-badge ${b.status}">${STATUS_LABEL[b.status] || b.status}</span>
    </header>
    <p class="adm-card-line"><span>Serviços</span><b>${svc || '—'}</b></p>
    <p class="adm-card-line"><span>Total</span><b>${total}</b></p>
    <a class="adm-wa" href="${waLink(b.client_whatsapp)}" target="_blank" rel="noopener">Chamar no WhatsApp: ${b.client_whatsapp}</a>
    ${actions ? `<div class="adm-actions">${actions}</div>` : ''}
  </article>`;
}
function dayCard(d) {
  const date = normDate(d.date);
  const open = d.status === 'disponivel';
  const otherCity = d.city === 'Paracambi' ? 'Iguaba Grande' : 'Paracambi';
  return `<article class="adm-card adm-day">
    <div class="adm-day-top">
      <div><b>${formatDateLong(date)}</b><span class="adm-card-sub">${d.city}</span></div>
      <span class="adm-badge ${open ? 'aberto' : 'fechado'}">${open ? 'Aberto' : 'Fechado'}</span>
    </div>
    <button type="button" class="adm-btn adm-btn-ghost" data-action="toggle-city" data-date="${date}" data-city="${otherCity}" data-status="${d.status}">Mudar para ${otherCity}</button>
    <button type="button" class="adm-btn ${open ? 'adm-btn-danger' : 'adm-btn-ok'}" data-action="toggle-day" data-date="${date}" data-city="${d.city}" data-open="${open}">${open ? 'Fechar dia' : 'Abrir dia'}</button>
  </article>`;
}
function serviceCard(s) {
  const price = s.price_cents == null ? '' : (s.price_cents / 100);
  return `<article class="adm-card adm-service">
    <div class="adm-service-name"><b>${s.name}</b><span class="adm-card-sub">${s.price_cents == null ? 'valor a consultar' : 'Preço no site: ' + BRL(s.price_cents)}</span></div>
    <div class="adm-price-row">
      <span class="adm-currency">R$</span>
      <input type="number" inputmode="decimal" step="0.01" min="0" id="price-${s.id}" value="${price}" placeholder="a consultar" aria-label="Preço de ${s.name}" />
      <button type="button" class="adm-btn adm-btn-ok" data-action="save-price" data-id="${s.id}">Salvar</button>
    </div>
  </article>`;
}
async function loadAdmin() {
  try {
    const bookings = await (await fetch('/api/admin/bookings')).json();
    const box = $('#admin-bookings');
    if (box) {
      const pend = bookings.filter(b => b.status === 'pendente').length;
      const count = $('#tab-count-pedidos');
      if (count) { count.hidden = !pend; count.textContent = pend; }
      box.innerHTML = bookings.length
        ? bookings.map(bookingCard).join('')
        : '<p class="adm-empty">Nenhum pedido ainda.</p>';
    }
    const ds = await (await fetch('/api/admin/availability?from=2027-01-01&to=2027-01-31')).json();
    const dd = $('#admin-days');
    if (dd) dd.innerHTML = Array.isArray(ds) && ds.length
      ? ds.map(dayCard).join('')
      : '<p class="adm-empty">Nenhum dia na agenda ainda.</p>';
    const sv = $('#admin-services');
    if (sv) sv.innerHTML = services.map(serviceCard).join('');
  } catch (e) { /* mantém o que já estava na tela */ }
}

// ---------- init ----------
document.getElementById('form-agenda').addEventListener('submit', submitBooking);
document.getElementById('btn-voltar').addEventListener('click', () => {
  document.getElementById('confirmacao').classList.remove('mostra');
  const f = document.getElementById('form-agenda'); f.style.display = '';
  f.scrollIntoView({ behavior: 'smooth' });
});
['btn-continuar', 'btn-continuar-servicos', 'btn-continuar-flutuante'].forEach(id => {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', irParaDados);
});
initCancel(); initLightbox(); initAdmin(); initAdminView();
load();
