// Revisões e Reflexões (carregar depois de exec.js)
const Q = {
  dia: { 'Avaliação do dia': 'Como foi meu dia?|O que consegui realizar?|Quais foram minhas principais conquistas?|O que ficou pendente?|O que poderia ter feito melhor?|Como me senti em relação à minha rotina?|Pelo que sou grato(a) hoje?', 'Encerramento': 'Principal aprendizado do dia|O que preciso deixar para amanhã?|Qual será minha prioridade amanhã?' },
  semana: { 'Realizações': 'Quais foram minhas principais conquistas?|Quais objetivos receberam atenção?|Quais projetos avançaram?|O que consegui fazer de forma consistente?', 'Dificuldades': 'O que não consegui realizar?|O que atrapalhou minha organização?|Onde desperdicei tempo?|O que me sobrecarregou?', 'Áreas da vida': '', 'Próxima semana': 'Quais serão minhas três prioridades?|Quais projetos precisam avançar?|Quais tarefas precisam ser reorganizadas?|O que devo evitar?|Qual hábito merece mais atenção?' },
  mes: { 'Reflexão': 'O que mais me orgulhou neste mês?|O que aprendi?|Quais foram minhas maiores dificuldades?|O que precisa mudar?|Estou vivendo de acordo com minhas prioridades?|Quais áreas receberam pouca atenção?', 'Próximo mês': 'Objetivos prioritários|Projetos que merecem atenção|Hábitos que desejo desenvolver|Compromissos pessoais importantes|Mudanças que pretendo implementar' },
  trimestre: { 'Objetivos': 'Quais objetivos foram alcançados?|Quais estão avançando?|Quais estão parados?|Quais perderam relevância?|Algum precisa ser reformulado?', 'Áreas da vida': '', 'Estratégia': 'Estou construindo a vida que desejo?|Minhas prioridades são coerentes com meus valores?|O que estou fazendo em excesso?|O que estou negligenciando?|Quais decisões importantes preciso tomar?|O que quero fazer diferente?', 'Próximo trimestre': 'Até três grandes prioridades|Objetivos que receberão atenção|Projetos prioritários|Mudanças de hábitos|Decisões importantes' }
};
const COUPLE = 'O que conquistamos juntos?|Como evoluímos nos objetivos compartilhados?|Como está nossa organização financeira?|O que precisamos melhorar como casal?|Quais decisões precisamos tomar juntos?|Quais serão nossas prioridades?';
const rv = { list: [], missions: [], logs: [], checks: [] }, cur = { kind: 'dia', shared: false, date: iso(new Date()), step: 0 };
const timers = {};
let rvFor = null, rvChannel = null;

$('#menu').insertAdjacentHTML('beforeend', '<button data-page="revisoes">Revisões</button>');
$('#content').insertAdjacentHTML('beforeend', `<div class="page" id="p-revisoes"><h2>Revisões e reflexões</h2>
<p>${[['dia','Diária'],['semana','Semanal'],['mes','Mensal'],['trimestre','Trimestral']].map(([k, v]) => `<button data-kind="${k}">${v}</button>`).join(' ')}</p>
<p><button data-shared="0">Só minha (privada)</button> <button data-shared="1">Do casal</button></p>
<label>Data dentro do período<input type="date" id="rdate" value="${cur.date}"></label><div id="rform"></div><p class="hint" id="rstate"></p>
<h3>Histórico</h3><div id="rhistory"></div></div>`);

function range(kind, date, back = 0) {
  const d = new Date(date + 'T12:00'), y = d.getFullYear(), m = d.getMonth();
  if (kind === 'dia') { const x = shift(date, -back); return [x, x]; }
  if (kind === 'semana') { const x = shift(date, -((d.getDay() + 6) % 7) - 7 * back); return [x, shift(x, 6)]; }
  const n = kind === 'mes' ? 1 : 3, first = (kind === 'mes' ? m : m - m % 3) - n * back;
  return [iso(new Date(y, first, 1)), iso(new Date(y, first + n, 0))];
}
const inside = (x, [a, b]) => x >= a && x <= b;
function stats(r) {
  const ids = cur.shared ? members.map(m => m.user_id) : [user.id];
  const done = plan.actions.filter(a => a.done_at && ids.includes(a.done_by) && inside(iso(new Date(a.done_at)), r));
  const missions = rv.missions.filter(x => ids.includes(x.user_id) && inside(x.day, r));
  let due = 0, ok = 0;
  for (const h of routine.habits) for (const u of ids.filter(u => !h.assignee_id || h.assignee_id === u))
    for (let x = r[0]; x <= r[1] && x <= iso(new Date()); x = shift(x, 1)) {
      if (x < h.start_date || !h.days.includes(new Date(x + 'T12:00').getDay())) continue;
      due++; if (rv.logs.some(l => l.habit_id === h.id && l.user_id === u && l.day === x && l.done)) ok++;
    }
  const areas = {};
  for (const a of done) {
    const p = plan.projects.find(p => p.id === plan.milestones.find(m => m.id === a.milestone_id)?.project_id);
    const area = goals.find(g => g.id === p?.goal_id)?.area;
    if (area) areas[area] = (areas[area] || 0) + 1;
  }
  return { done: done.length, missions: `${missions.filter(x => x.done).length} de ${missions.length}`, habits: due ? `${ok} de ${due} (${Math.round(100 * ok / due)}%)` : 'sem registros previstos',
    routine: rv.checks.filter(c => ids.includes(c.user_id) && inside(c.day, r)).length, areas };
}

function summary() {
  const now = stats(range(cur.kind, cur.date)), old = stats(range(cur.kind, cur.date, 1)), active = [...$('#goal').elements.area.options].map(o => o.value);
  const open = plan.actions.filter(a => !['Concluída','Cancelada'].includes(a.status) && (cur.shared || own(a))).length;
  const months = cur.kind === 'mes' ? [5,4,3,2,1,0].map(i => { const r = range('mes', cur.date, i); return [r[0].slice(0, 7), stats(r).done]; }) : [];
  return `<p class="hint">Calculado automaticamente. Entre parênteses, o período anterior.</p>
  <div>Tarefas concluídas: ${now.done} (${old.done})</div><div>Missões: ${now.missions} (${old.missions})</div><div>Hábitos: ${now.habits} (${old.habits})</div><div>Atividades de rotina marcadas: ${now.routine} (${old.routine})</div>
  <div>Hoje: ${open} tarefas em aberto; projetos: ${plan.projects.filter(p => p.status === 'Em andamento').length} em andamento, ${plan.projects.filter(p => p.status === 'Concluído').length} concluídos</div>
  <h3>Objetivos (progresso atual)</h3>${goals.map(g => `<div>${esc(g.name)}: ${g.progress}%</div>`).join('') || '<p class="hint">Nenhum objetivo.</p>'}
  <h3>Tarefas concluídas por área</h3>${active.map(a => `<div>${a}: ${now.areas[a] || 0}</div>`).join('')}
  ${months.length ? '<h3>Tarefas em 6 meses</h3>' + months.map(([m, n]) => `<div>${m}: ${n}<progress max="${Math.max(1, ...months.map(x => x[1]))}" value="${n}"></progress></div>`).join('') : ''}`;
}

const steps = () => cur.shared ? ['Resumo', 'Nós dois'] : ['Resumo', ...Object.keys(Q[cur.kind])];
const period = () => range(cur.kind, cur.date)[0];
const reviewRow = () => rv.list.find(x => x.kind === cur.kind && x.shared === cur.shared && x.period === period());
const draftKey = k => ['rh', user.id, cur.shared, cur.kind, period(), k].join('|');
const value = k => { try { const d = localStorage.getItem(draftKey(k)); if (d !== null) return d; } catch {} return reviewRow()?.answers[k] ?? ''; };
const field = (k, label) => `<label>${label}<textarea data-k="${esc(k)}">${esc(value(k))}</textarea></label>`;

function areaFields() {
  const past = rv.list.filter(x => !x.shared && x.kind === 'semana' && inside(x.period, [range('trimestre', cur.date)[0], range('trimestre', cur.date)[1]])).sort((a, b) => a.period.localeCompare(b.period));
  return [...$('#goal').elements.area.options].map(o => o.value).map(a => `<label>${a} (nota de 1 a 5, sua avaliação)<select data-k="Nota: ${a}">${['',1,2,3,4,5].map(n => `<option ${String(n) === value('Nota: ' + a) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${cur.kind === 'trimestre' ? `<small>Notas semanais do trimestre: ${past.map(x => x.answers['Nota: ' + a]).filter(Boolean).join(' → ') || 'nenhuma'}</small>` : ''}${field('Obs: ' + a, 'Observação')}`).join('');
}

function draw() {
  if (!user || !couple) return;
  if (!['semana','mes'].includes(cur.kind)) cur.shared = false;
  document.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === cur.kind));
  document.querySelectorAll('[data-shared]').forEach(b => { b.setAttribute('aria-pressed', !!+b.dataset.shared === cur.shared); b.hidden = b.dataset.shared === '1' && !['semana','mes'].includes(cur.kind); });
  const all = steps(), name = all[cur.step], r = range(cur.kind, cur.date);
  const questions = cur.shared ? COUPLE : Q[cur.kind][name];
  const body = name === 'Resumo' ? summary() : name === 'Áreas da vida' ? areaFields() : questions.split('|').map(q => field(q, q)).join('');
  const planning = /Próxim|Encerramento|Nós/.test(name);
  $('#rform').innerHTML = `<div class="panel"><small>${cur.shared ? 'Compartilhada: os dois veem e editam' : 'Individual: só você vê'} · ${br(r[0])} a ${br(r[1])} · etapa ${cur.step + 1} de ${all.length}</small><progress max="${all.length}" value="${cur.step + 1}"></progress></div>
  <h3>${name}</h3>${body}
  ${planning ? '<label>Transformar uma decisão em tarefa<input id="rtask" maxlength="160"></label><button data-make>Criar tarefa</button>' : ''}
  <p><button data-step="-1" ${cur.step ? '' : 'disabled'}>Anterior</button> <button class="main" data-step="1" ${cur.step < all.length - 1 ? '' : 'disabled'}>Próxima etapa</button></p>`;
  $('#rhistory').innerHTML = rv.list.filter(x => x.kind === cur.kind && x.shared === cur.shared).sort((a, b) => b.period.localeCompare(a.period))
    .map(x => `<details><summary>${br(x.period)}/${x.period.slice(0, 4)}</summary>${Object.entries(x.answers).filter(([, v]) => v).map(([k, v]) => `<p><strong>${esc(k)}</strong><br>${esc(v)}</p>`).join('')}<button data-open="${x.period}">Editar</button></details>`).join('') || '<p class="hint">Sua primeira revisão deste tipo aparecerá aqui.</p>';
}

async function all(table, column, from) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    let q = db.from(table).select('*').eq('couple_id', couple);
    if (column) q = q.gte(column, from);
    const part = await run(q.order(column || 'id').order('user_id').range(i, i + 999), 'Salvo');
    out.push(...part); if (part.length < 1000) return out;
  }
}
async function loadReviews() {
  const from = range('mes', cur.date, 6)[0];
  [rv.list, rv.missions, rv.logs, rv.checks] = await Promise.all([all('reviews'), all('missions', 'day', from), all('habit_logs', 'day', from), all('routine_checks', 'day', from)]);
  if (!$('#rform').contains(document.activeElement)) draw();
}

$('#p-revisoes').addEventListener('input', e => {
  const k = e.target.dataset.k;
  if (!k) return;
  const ctx = [cur.kind, period(), cur.shared], key = draftKey(k), text = e.target.value;
  try { localStorage.setItem(key, text); } catch {}
  $('#rstate').textContent = 'Rascunho…';
  clearTimeout(timers[key]);
  timers[key] = setTimeout(async () => {
    const { error } = await db.rpc('save_answer', { p_kind: ctx[0], p_period: ctx[1], p_shared: ctx[2], p_key: k, p_value: text });
    $('#rstate').textContent = error ? 'Não foi salvo; o rascunho ficou neste aparelho.' : 'Resposta salva.';
    if (!error) { try { if (localStorage.getItem(key) === text) localStorage.removeItem(key); } catch {} loadReviews(); }
  }, 700);
});
$('#p-revisoes').addEventListener('click', async e => {
  const t = e.target.dataset;
  if (t.kind) { cur.kind = t.kind; cur.step = 0; }
  if (t.shared) { cur.shared = t.shared === '1'; cur.step = 0; }
  if (t.step) cur.step += Number(t.step);
  if (t.open) { cur.date = t.open; $('#rdate').value = t.open; cur.step = 1; }
  if ('make' in t) {
    const name = $('#rtask').value.trim();
    if (!name) return;
    if (plan.actions.some(a => a.name.toLowerCase() === name.toLowerCase() && a.status !== 'Concluída')) return alert('Essa tarefa já existe.');
    await change(db.from('actions').insert({ name, assignee_id: cur.shared ? null : user.id }));
    $('#rtask').value = ''; $('#rstate').textContent = 'Tarefa criada. Ela está em Planejamento, na aba Semana.';
  }
  if (t.kind || t.shared || t.step || t.open) draw();
});
$('#rdate').onchange = e => { cur.date = e.target.value || iso(new Date()); cur.step = 0; loadReviews(); };
$('[data-page=revisoes]').addEventListener('click', () => loadReviews());

const execRender = render;
render = function () {
  execRender();
  if (rvFor !== couple) {
    rvFor = couple;
    rvChannel = db.channel('reviews').on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, loadReviews);
    rvChannel.subscribe();
    loadReviews();
  }
};
db.auth.onAuthStateChange(event => {
  if (event !== 'SIGNED_OUT') return;
  if (rvChannel) db.removeChannel(rvChannel);
  rvChannel = rvFor = null; cur.step = 0; cur.shared = false;
  Object.keys(rv).forEach(k => rv[k] = []);
  $('#rform').innerHTML = $('#rhistory').innerHTML = '';
});
if (couple) render();
