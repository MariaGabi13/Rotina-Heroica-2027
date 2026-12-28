// Finanças e Patrimônio (carregar depois de reviews.js)
const fin = { fin_goals: [], fin_expenses: [], fin_entries: [], fin_budgets: [], fin_snapshots: [] };
const F = { shared: false, currency: 'BRL', tab: 'geral', month: iso(new Date()).slice(0, 7), person: '', goal: '' };
let finFor = null, finChannel = null, finEdit = null;
const CAT = ['Compra de imóvel','Casamento','Viagens','Reserva de emergência','Investimentos','Educação','Veículo','Outros'];
const cents = v => Math.round(Number(v || 0) * 100);
const sum = (l, k = 'amount') => l.reduce((s, x) => s + cents(x[k]), 0) / 100;
const money = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: F.currency });
const scoped = t => fin[t].filter(x => x.shared === F.shared && x.currency === F.currency);
const net = s => (cents(s.cash) + cents(s.reserve) + cents(s.investments) + cents(s.assets) - cents(s.debts)) / 100;
const saved = g => sum(fin.fin_entries.filter(e => e.fin_goal_id === g.id));
const paid = x => sum(fin.fin_entries.filter(e => e.expense_id === x.id));
const bar = (v, max) => `<progress max="${max || 1}" value="${Math.max(0, Math.min(v, max))}"></progress>`;
const snaps = () => scoped('fin_snapshots').sort((a, b) => a.month.localeCompare(b.month));

const M = (k, l) => [k, l, 'number'];
const FORMS = {
  fin_goals: () => [['name','Nome'], ['description','Descrição','text?'], ['category','Categoria', CAT], M('target','Valor desejado (ex.: a entrada)'), ['due_date','Data desejada','date?'], ['priority','Prioridade',['Alta','Média','Baixa']], ['status','Status',['Ativo','Pausado','Concluído','Cancelado']],
    ['goal_id','Objetivo do Mapa da Vida', [['','Nenhum'], ...goals.map(g => [g.id, g.name])]], ['project_id','Projeto', [['','Nenhum'], ...plan.projects.map(p => [p.id, p.name])]]],
  fin_entries: () => [['type','Tipo',['Aporte','Receita','Despesa fixa','Despesa variável','Despesa extraordinária']], ['description','Descrição'], M('amount','Valor'), ['day','Data','date'], ['category','Categoria','text?'],
    ['fin_goal_id','Objetivo (só para aporte)', [['','Nenhum'], ...scoped('fin_goals').map(g => [g.id, g.name])]], ['expense_id','Pagamento de despesa planejada', [['','Nenhuma'], ...scoped('fin_expenses').map(g => [g.id, g.name])]], ['note','Observação','text?']],
  fin_expenses: () => [['name','Nome'], M('estimated','Valor estimado'), ['day','Data prevista','date?'], ['category','Categoria',CAT], ['cancelled','Situação',[['false','Ativa'],['true','Cancelada']]], ['note','Observação','text?']],
  fin_budgets: () => [['month','Mês (dia 1)','date'], M('income','Renda'), M('fixed','Despesas fixas'), M('variable','Despesas variáveis'), M('invest','Aportes'), M('extra','Extraordinárias')],
  fin_snapshots: () => [['month','Mês (dia 1)','date'], M('cash','Dinheiro em conta'), M('reserve','Reserva de emergência'), M('investments','Investimentos'), M('assets','Outros ativos'), M('debts','Dívidas e obrigações')]
};

$('#menu').insertAdjacentHTML('beforeend', '<button data-page="financas">Finanças</button>');
$('#content').insertAdjacentHTML('beforeend', `<div class="page" id="p-financas"><h2>Finanças e patrimônio</h2>
<p><button data-scope="0">Meu (privado)</button> <button data-scope="1">Do casal</button></p><label>Moeda<select id="cur"><option>BRL</option><option>USD</option><option>EUR</option><option>GBP</option></select></label>
<p>${[['geral','Visão geral'],['goals','Objetivos'],['entries','Lançamentos'],['expenses','Despesas'],['budget','Orçamento'],['wealth','Patrimônio'],['sim','Simulador']].map(([k, v]) => `<button data-ftab="${k}">${v}</button>`).join(' ')}</p><div id="fbody"></div>
<dialog id="fbox" style="width:min(92vw,420px)"><form id="fform"><div id="ffields"></div><button>Salvar</button> <button type="button" data-close>Cancelar</button></form></dialog></div>`);

const add = (t, label) => `<p><button class="main" data-new="${t}">${label}</button></p>`;
const tools = (t, x) => (t !== 'fin_entries' || x.user_id === user.id ? `<button data-fedit="${t}" data-id="${x.id}">Editar</button>${x.user_id === user.id ? ` <button data-del="${t}" data-id="${x.id}">Excluir</button>` : ''}` : '');
const none = '<p class="hint">Nada registrado ainda.</p>';

const VIEWS = {
  geral() {
    const s = snaps().at(-1), month = scoped('fin_entries').filter(e => e.day.startsWith(F.month) && e.type === 'Aporte');
    const pend = scoped('fin_expenses').filter(x => !x.cancelled).reduce((t, x) => t + Math.max(0, cents(x.estimated) - cents(paid(x))), 0) / 100;
    return `<h3>Acumulado ${s ? `<small>retrato de ${s.month.slice(0, 7)}</small>` : ''}</h3>${s ? `<div>Patrimônio líquido: <strong>${money(net(s))}</strong></div><div>Investimentos: ${money(s.investments)}</div><div>Reserva: ${money(s.reserve)}</div><div>Em conta: ${money(s.cash)}</div>` : '<p class="hint">Registre um retrato na aba Patrimônio.</p>'}
    <div>Aportes neste mês: ${money(sum(month))}</div><h3>Planejado (ainda não pago)</h3><div>Despesas: ${money(pend)}</div><h3>Objetivos</h3>${scoped('fin_goals').filter(g => g.status === 'Ativo').map(g => `<div>${esc(g.name)}: falta ${money(Math.max(0, g.target - saved(g)))}${bar(saved(g), +g.target)}</div>`).join('') || none}`;
  },
  goals: () => add('fin_goals', 'Novo objetivo financeiro') + (scoped('fin_goals').map(g => {
    const list = fin.fin_entries.filter(e => e.fin_goal_id === g.id), total = saved(g);
    const left = g.due_date ? Math.max(1, Math.ceil((new Date(g.due_date) - new Date()) / 2629800000)) : 0;
    return `<article><h3>${esc(g.name)}</h3><small>${esc(g.category)} · ${g.priority} · ${g.status}</small><p>${esc(g.description)}</p><div>${money(total)} de ${money(g.target)} (${Math.round(100 * total / g.target)}%)</div>${bar(total, +g.target)}
    ${left ? `<div>Para chegar no prazo: ${money(Math.max(0, g.target - total) / left)} por mês</div>` : ''}${members.map(m => `<div><small>${esc(who(m.user_id))}: ${money(sum(list.filter(e => e.user_id === m.user_id)))}</small></div>`).join('')}
    <button data-aporte="${g.id}">Registrar aporte</button> <button data-ftask="${g.id}">Criar tarefa de aporte</button> ${tools('fin_goals', g)}${g.shared ? '' : ` <button data-share="fin_goals" data-id="${g.id}">Compartilhar</button>`}</article>`;
  }).join('') || none),
  entries() {
    const list = scoped('fin_entries').filter(e => e.day.startsWith(F.month) && (!F.person || e.user_id === F.person) && (!F.goal || e.fin_goal_id === F.goal)).sort((a, b) => b.day.localeCompare(a.day));
    const sel = (k, opts) => `<select data-filter="${k}">${opts.map(([v, l]) => `<option value="${v}" ${F[k] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    return add('fin_entries', 'Novo lançamento') + `<input type="month" data-filter="month" value="${F.month}">${sel('person', [['','Todas as pessoas'], ...members.map(m => [m.user_id, who(m.user_id)])])}${sel('goal', [['','Todos os objetivos'], ...scoped('fin_goals').map(g => [g.id, g.name])])}`
      + (list.map(e => `<article>${br(e.day)} · ${esc(e.description)} <strong>${money(e.amount)}</strong><br><small>${e.type} · ${esc(e.category)} · ${esc(who(e.user_id))} · ${esc(e.note)}</small><br>${tools('fin_entries', e)}</article>`).join('') || none);
  },
  expenses: () => add('fin_expenses', 'Nova despesa planejada') + (scoped('fin_expenses').map(x => {
    const p = paid(x), status = x.cancelled ? 'Cancelada' : p >= x.estimated ? 'Paga' : p > 0 ? 'Parcialmente paga' : 'Planejada';
    return `<article><strong>${esc(x.name)}</strong> <small>${status} · ${esc(x.category)}${x.day ? ' · ' + br(x.day) : ''} · ${esc(who(x.user_id))}</small><div>Pago ${money(p)} de ${money(x.estimated)}</div>${bar(p, +x.estimated)}<small>${esc(x.note)}</small><br><button data-pay="${x.id}">Registrar pagamento</button> ${tools('fin_expenses', x)}${x.shared ? '' : ` <button data-share="fin_expenses" data-id="${x.id}">Compartilhar</button>`}</article>`;
  }).join('') || none),
  budget() {
    const b = scoped('fin_budgets').find(x => x.month.startsWith(F.month)), list = scoped('fin_entries').filter(e => e.day.startsWith(F.month));
    const rows = [['Renda','Receita','income'], ['Despesas fixas','Despesa fixa','fixed'], ['Despesas variáveis','Despesa variável','variable'], ['Aportes','Aporte','invest'], ['Extraordinárias','Despesa extraordinária','extra']]
      .map(([label, type, k]) => ({ label, k, real: sum(list.filter(e => e.type === type)), plan: +(b?.[k] ?? 0) }));
    const rest = key => rows.reduce((t, r) => t + (r.k === 'income' ? 1 : -1) * cents(r[key]), 0) / 100;
    return `<input type="month" data-filter="month" value="${F.month}">${b ? `<p>${tools('fin_budgets', b)}</p>` : add('fin_budgets', 'Planejar este mês')}${rows.map(r => `<article>${r.label}: realizado ${money(r.real)} / planejado ${money(r.plan)}${bar(r.real, r.plan)}</article>`).join('')}<p><strong>Saldo realizado ${money(rest('real'))}</strong> · planejado ${money(rest('plan'))}</p>`;
  },
  wealth() {
    const list = snaps(), max = Math.max(1, ...list.map(net));
    return add('fin_snapshots', 'Novo retrato mensal') + (list.map((s, i) => `<article>${s.month.slice(0, 7)}: <strong>${money(net(s))}</strong> ${i ? `<small>(${net(s) >= net(list[i - 1]) ? '+' : ''}${money(net(s) - net(list[i - 1]))})</small>` : ''}${bar(net(s), max)}${tools('fin_snapshots', s)}</article>`).join('') || none);
  },
  sim: () => `<p class="hint">Simulação: não altera registros e não garante rendimento.</p><form id="sim"><label>Partir de um objetivo<select name="g"><option value="">Manual</option>${scoped('fin_goals').map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select></label>
    ${[['v','Valor atual',0],['t','Meta',0],['a','Aporte',0],['r','Rentabilidade anual estimada (%)',0]].map(([n, l, d]) => `<label>${l}<input type="number" step="0.01" min="0" name="${n}" value="${d}"></label>`).join('')}
    <label>Frequência<select name="f"><option value="1">Mensal</option><option value="${52 / 12}">Semanal</option><option value="${1 / 12}">Anual</option></select></label><label>Data desejada<input type="date" name="d"></label></form><div id="simout"></div>`
};

function simulate() {
  const f = Object.fromEntries(new FormData($('#sim'))), v = +f.v, t = +f.t, a = f.a * f.f, i = Math.pow(1 + f.r / 100, 1 / 12) - 1;
  const at = n => i ? v * (1 + i) ** n + a * ((1 + i) ** n - 1) / i : v + a * n;
  let n = 0; while (n <= 600 && at(n) < t) n++;
  let need = '';
  const left = f.d ? Math.ceil((new Date(f.d) - new Date()) / 2629800000) : 0;
  if (left > 0) need = `<div>Para cumprir a data: ${money(Math.max(0, i ? (t - v * (1 + i) ** left) * i / ((1 + i) ** left - 1) : (t - v) / left))} por mês</div>`;
  $('#simout').innerHTML = (t ? `<div>${n > 600 ? 'Meta não alcançada em 50 anos.' : `Meta em cerca de ${n} meses.`}</div>` : '') + need + [6, 12, 24].map(n => `<div>Em ${n} meses: ${money(at(n))}</div>`).join('');
}

function drawFin() {
  if (!user || !couple) return;
  document.querySelectorAll('[data-scope]').forEach(b => b.setAttribute('aria-pressed', !!+b.dataset.scope === F.shared));
  document.querySelectorAll('[data-ftab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ftab === F.tab));
  $('#fbody').innerHTML = VIEWS[F.tab]();
  if (F.tab === 'sim') simulate();
}
async function loadFin() {
  const rows = await Promise.all(Object.keys(fin).map(async t => {
    const out = [];
    for (let i = 0; ; i += 1000) {
      const part = await run(db.from(t).select('*').eq('couple_id', couple).order('id').range(i, i + 999), 'Salvo');
      out.push(...part); if (part.length < 1000) return out;
    }
  }));
  Object.keys(fin).forEach((t, i) => fin[t] = rows[i]);
  if (!(F.tab === 'sim' && $('#sim'))) drawFin();
}

function openFin(table, data = {}) {
  finEdit = { table, id: data.id };
  $('#ffields').innerHTML = FORMS[table]().map(([k, label, type = 'text']) => {
    const val = data[k] ?? (k === 'month' ? F.month + '-01' : k === 'day' && table === 'fin_entries' ? iso(new Date()) : '');
    if (Array.isArray(type)) return `<label>${label}<select name="${k}">${type.map(o => { const [v, l] = [].concat(o, o); return `<option value="${v}" ${String(val) === v ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select></label>`;
    return `<label>${label}<input name="${k}" type="${type.replace('?', '')}" ${type === 'number' ? 'step="0.01" min="0"' : ''} ${type.endsWith('?') ? '' : 'required'} value="${esc(val)}"></label>`;
  }).join('');
  $('#fbox').showModal();
}
async function finSave(query) {
  const rows = await run(query.select(), 'Salvo');
  if (!rows.length) alert('Sem permissão para alterar este registro.');
  await loadFin();
}
$('#fform').onsubmit = async e => {
  e.preventDefault();
  const { table, id } = finEdit, data = Object.fromEntries(new FormData(e.target));
  for (const k in data) if (data[k] === '') data[k] = null;
  if (data.month) data.month = data.month.slice(0, 7) + '-01';
  await finSave(id ? db.from(table).update(data).eq('id', id) : db.from(table).insert({ ...data, shared: F.shared, currency: F.currency }));
  $('#fbox').close();
};
$('#p-financas').addEventListener('click', e => {
  const t = e.target.dataset;
  if (t.scope) { F.shared = t.scope === '1'; F.goal = F.person = ''; drawFin(); }
  if (t.ftab) { F.tab = t.ftab; drawFin(); }
  if (t.new) openFin(t.new);
  if ('close' in t) $('#fbox').close();
  if (t.fedit) openFin(t.fedit, fin[t.fedit].find(x => x.id === t.id));
  if (t.del && confirm('Excluir este registro? Objetivos e despesas com lançamentos não podem ser excluídos; cancele-os.')) finSave(db.from(t.del).delete().eq('id', t.id));
  if (t.share && confirm('Compartilhar com seu par, incluindo o histórico? Não é possível desfazer.')) finSave(db.from(t.share).update({ shared: true }).eq('id', t.id));
  if (t.aporte) openFin('fin_entries', { type: 'Aporte', fin_goal_id: t.aporte });
  if (t.pay) openFin('fin_entries', { type: 'Despesa variável', expense_id: t.pay });
  if (t.ftask) { const g = fin.fin_goals.find(x => x.id === t.ftask); change(db.from('actions').insert({ name: 'Fazer aporte: ' + g.name, assignee_id: g.shared ? null : user.id })).then(() => alert('Tarefa criada em Planejamento.')); }
});
$('#p-financas').addEventListener('change', e => {
  const k = e.target.dataset.filter;
  if (k) { F[k] = e.target.value || (k === 'month' ? iso(new Date()).slice(0, 7) : ''); drawFin(); }
  if (e.target.id === 'cur') { F.currency = e.target.value; drawFin(); }
  if (e.target.name === 'g' && e.target.value) { const g = fin.fin_goals.find(x => x.id === e.target.value), f = $('#sim').elements; f.v.value = saved(g); f.t.value = g.target; f.d.value = g.due_date ?? ''; simulate(); }
});
$('#p-financas').addEventListener('input', e => { if (e.target.closest('#sim')) simulate(); });
$('#p-financas').addEventListener('submit', e => { if (e.target.id === 'sim') e.preventDefault(); });
$('[data-page=financas]').addEventListener('click', () => loadFin());

// revisões mensais e trimestrais mostram o financeiro em BRL
const baseSummary = summary;
summary = function () {
  if (!['mes','trimestre'].includes(cur.kind)) return baseSummary();
  const r = range(cur.kind, cur.date), mine = x => x.shared === cur.shared && x.currency === 'BRL';
  const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const s = fin.fin_snapshots.filter(x => mine(x) && x.month <= r[1]).sort((a, b) => a.month.localeCompare(b.month));
  const before = s.filter(x => x.month < r[0]).at(-1);
  return baseSummary() + `<h3>Finanças (BRL)</h3><div>Aportes no período: ${brl(sum(fin.fin_entries.filter(e => mine(e) && e.type === 'Aporte' && inside(e.day, r))))}</div><div>Patrimônio líquido: ${s.length ? brl(net(s.at(-1))) : 'sem registro'}${before ? ` (antes: ${brl(net(before))})` : ''}</div>`;
};

const revRender = render;
render = function () {
  revRender();
  if (finFor !== couple) {
    finFor = couple;
    finChannel = db.channel('finance');
    Object.keys(fin).forEach(table => finChannel.on('postgres_changes', { event: '*', schema: 'public', table }, loadFin));
    finChannel.subscribe();
    loadFin();
  }
};
db.auth.onAuthStateChange(event => {
  if (event !== 'SIGNED_OUT') return;
  if (finChannel) db.removeChannel(finChannel);
  finChannel = finFor = null; F.shared = false; F.tab = 'geral';
  Object.keys(fin).forEach(k => fin[k] = []);
  $('#fbody').innerHTML = '';
});
if (couple) render();
