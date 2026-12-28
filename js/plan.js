// Etapa 2: projetos, etapas e ações (carregar depois de app.js)
const plan = { projects: [], milestones: [], actions: [] };
let planFor = null, planChannel = null, editing = null;

$('#goals').insertAdjacentHTML('afterend', `<h2>Plano de ação</h2><button id="newProject">Novo projeto</button>
<div id="plan"></div>
<dialog id="box" style="width:min(92vw,420px)"><form id="item"><div id="fields"></div>
<button>Salvar</button> <button type="button" id="close">Cancelar</button></form></dialog>`);

const avg = list => list.length ? Math.round(list.reduce((s, n) => s + n, 0) / list.length) : 0;
function stepProgress(m) {
  const a = plan.actions.filter(x => x.milestone_id === m.id && x.status !== 'Cancelada');
  return a.length ? Math.round(100 * a.filter(x => x.status === 'Concluída').length / a.length) : 0;
}
function projectProgress(p) {
  const steps = plan.milestones.filter(m => m.project_id === p.id);
  const total = steps.reduce((s, m) => s + m.weight, 0);
  return total ? Math.round(steps.reduce((s, m) => s + stepProgress(m) * m.weight, 0) / total) : 0;
}

async function loadPlan() {
  const tables = Object.keys(plan);
  const rows = await Promise.all(tables.map(t => run(db.from(t).select('*').eq('couple_id', couple).order('created_at'), 'Salvo')));
  tables.forEach((t, i) => plan[t] = rows[i]);
  render();
}

const who = id => id ? members.find(m => m.user_id === id)?.profiles.name || 'Sem nome' : 'Compartilhada';
const mine = a => view === 'all' || (view === 'me' ? a.assignee_id === user.id : a.assignee_id && a.assignee_id !== user.id);
const buttons = (t, id) => `<button data-t="${t}" data-id="${id}" data-do="edit">Editar</button> <button data-t="${t}" data-id="${id}" data-do="del">Excluir</button>`;
const info = x => esc(who(x.assignee_id)) + (x.due_date ? ', até ' + x.due_date.split('-').reverse().join('/') : '');

function renderPlan() {
  $('#plan').innerHTML = plan.projects.map(p => `<article><h3>${esc(p.name)}</h3>
    <p>Meta: ${esc(goals.find(g => g.id === p.goal_id)?.name)}. ${esc(p.status)}. ${info(p)}</p>
    <progress max="100" value="${projectProgress(p)}"></progress> ${projectProgress(p)}%
    <p>${buttons('projects', p.id)} <button data-do="add" data-t="milestones" data-parent="${p.id}">Nova etapa</button></p>
    ${plan.milestones.filter(m => m.project_id === p.id).map(m => `<details open><summary>${esc(m.name)} (peso ${m.weight}): ${stepProgress(m)}%</summary>
      <p>${info(m)} ${buttons('milestones', m.id)} <button data-do="add" data-t="actions" data-parent="${m.id}">Nova ação</button></p>
      ${plan.actions.filter(a => a.milestone_id === m.id && mine(a)).map(a => `<p><input type="checkbox" style="display:inline;width:auto" data-check="${a.id}" ${a.status === 'Concluída' ? 'checked' : ''}>
        ${esc(a.name)} <small>${esc(a.priority)}, ${esc(a.status)}, ${info(a)}</small> ${buttons('actions', a.id)}</p>`).join('')}
    </details>`).join('')}</article>`).join('') || '<p>Nenhum projeto ainda. Crie uma meta e depois um projeto.</p>';
}

// Metas com projetos passam a ter progresso calculado
const baseRender = render;
render = function () {
  for (const g of goals) {
    g.manual ??= g.progress;
    const ps = plan.projects.filter(p => p.goal_id === g.id && p.status !== 'Cancelado');
    g.progress = ps.length ? avg(ps.map(projectProgress)) : g.manual;
  }
  baseRender(); renderPlan();
  if (planFor !== couple) {
    planFor = couple;
    planChannel = db.channel('plan');
    Object.keys(plan).forEach(table => planChannel.on('postgres_changes', { event: '*', schema: 'public', table }, loadPlan));
    planChannel.subscribe();
    loadPlan();
  }
};

const options = (list, value) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === (value ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('');
const same = list => list.map(v => [v, v]);
function openForm(table, row = {}, parent) {
  editing = { table, id: row.id, version: row.updated_at, parent };
  const field = (label, html) => `<label>${label}${html}</label>`;
  const select = (label, name, list) => field(label, `<select name="${name}">${options(list, row[name])}</select>`);
  let html = field('Nome', `<input name="name" required maxlength="160" value="${esc(row.name)}">`)
    + select('Responsável', 'assignee_id', [['', 'Compartilhada'], ...members.map(m => [m.user_id, who(m.user_id)])])
    + field('Prazo', `<input type="date" name="due_date" value="${row.due_date ?? ''}">`);
  if (table === 'projects') html += select('Meta', 'goal_id', goals.map(g => [g.id, g.name]))
    + select('Status', 'status', same(['Planejado','Em andamento','Em espera','Concluído','Cancelado']));
  if (table === 'milestones') html += field('Peso (1 a 100)', `<input type="number" name="weight" min="1" max="100" value="${row.weight ?? 1}">`);
  if (table === 'actions') html += select('Prioridade', 'priority', same(['Média','Alta','Baixa']))
    + select('Status', 'status', same(['Não iniciada','Em andamento','Concluída','Adiada','Cancelada']));
  $('#fields').innerHTML = html;
  $('#box').showModal();
}

async function change(query) {
  const rows = await run(query.select(), 'Salvo');
  if (!rows.length) alert('Não foi salvo: o item mudou ou você não tem permissão.');
  await loadPlan();
}

$('#newProject').onclick = () => goals.length ? openForm('projects') : alert('Crie uma meta primeiro.');
$('#close').onclick = () => $('#box').close();
$('#item').onsubmit = async e => {
  e.preventDefault();
  const { table, id, version, parent } = editing;
  const data = Object.fromEntries(new FormData(e.target));
  data.assignee_id ||= null; data.due_date ||= null;
  if (parent) data[table === 'milestones' ? 'project_id' : 'milestone_id'] = parent;
  await change(id ? db.from(table).update(data).eq('id', id).eq('updated_at', version) : db.from(table).insert(data));
  $('#box').close();
};
$('#plan').onclick = async e => {
  const { do: act, t, id, parent } = e.target.dataset;
  if (act === 'add') openForm(t, {}, parent);
  if (act === 'edit') openForm(t, plan[t].find(x => x.id === id));
  if (act === 'del' && confirm('Excluir este item e tudo o que está dentro dele?')) await change(db.from(t).delete().eq('id', id));
};
$('#plan').onchange = e => {
  const id = e.target.dataset.check;
  if (id) change(db.from('actions').update({ status: e.target.checked ? 'Concluída' : 'Não iniciada' }).eq('id', id));
};

db.auth.onAuthStateChange((event) => {
  if (event !== 'SIGNED_OUT') return;
  if (planChannel) db.removeChannel(planChannel);
  planChannel = planFor = null;
  Object.keys(plan).forEach(t => plan[t] = []);
});
if (couple) render();
