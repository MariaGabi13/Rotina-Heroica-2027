// Acabamento: quadro de tarefas, ajustes, exportação e erros claros (carregar por último)
const MSG = [[/fetch|network/i, 'Sem conexão. Confira a internet e tente de novo.'], [/row-level|permission/i, 'Você não tem permissão para essa alteração.'], [/Invalid login/i, 'E-mail ou senha incorretos.'], [/does not exist|schema cache/i, 'O banco está desatualizado: execute os scripts SQL que faltam.'], [/duplicate/i, 'Esse registro já existe.'], [/foreign key/i, 'Há registros ligados a este item.']];
run = async function (query, ok = '') {
  $('#sync').textContent = 'Carregando…';
  const { data, error } = await query;
  if (error) { const text = MSG.find(m => m[0].test(error.message))?.[1] ?? error.message; $('#sync').textContent = 'Erro'; alert(text); throw error; }
  $('#sync').textContent = ok; return data;
};
const stepBased = projectProgress;
projectProgress = p => p.status === 'Concluído' ? 100 : stepBased(p);

[['me', 'Minha vida'], ['partner', 'Vida do par'], ['all', 'Vida do casal']].forEach(([k, v]) => $(`[data-view="${k}"]`).textContent = v);
$('#goal').elements.status.closest('label').insertAdjacentHTML('afterend', '<label>Visibilidade<select name="private"><option value="false">Casal pode ver</option><option value="true">Só eu vejo</option></select></label>');
$('[data-tab=semana]').insertAdjacentHTML('afterend', ' <button data-tab="quadro">Quadro</button>');
$('#p-rotina').insertAdjacentHTML('beforeend', '<div id="t-quadro" hidden><div id="filters"></div><div id="board"></div></div>');
$('#menu').insertAdjacentHTML('beforeend', '<button data-page="ajustes">Ajustes</button>');
$('#content').insertAdjacentHTML('beforeend', `<div class="page" id="p-ajustes"><h2>Ajustes</h2><form id="profile"><label>Meu nome<input name="name" required maxlength="60"></label><button>Salvar nome</button></form>
<h3>Meus dados</h3><p class="hint">A cópia inclui só o que sua conta pode ver. Não há restauração automática.</p><p><button id="json">Baixar tudo (JSON)</button></p>
<label>Uma tabela em planilha (CSV)<select id="table"></select></label><button id="csv">Baixar CSV</button> <button id="pics">Baixar fotografias</button></div>`);

const COLS = ['Não iniciada','Em andamento','Adiada','Concluída','Cancelada'];
const filter = { project: '', area: '', person: '', status: '' };
const projectOf = a => plan.projects.find(p => p.id === plan.milestones.find(m => m.id === a.milestone_id)?.project_id);
const byOrder = (a, b) => a.position - b.position;
function drawBoard() {
  const pick = (k, label, list) => `<select data-filter-task="${k}" aria-label="${label}"><option value="">${label}</option>${list.map(([v, l]) => `<option value="${esc(v)}" ${filter[k] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  $('#filters').innerHTML = pick('project', 'Todos os projetos', plan.projects.map(p => [p.id, p.name])) + pick('area', 'Todas as áreas', [...$('#goal').elements.area.options].map(o => [o.value, o.text]))
    + pick('person', 'Todos os responsáveis', members.map(m => [m.user_id, who(m.user_id)])) + pick('status', 'Todos os status', COLS.map(c => [c, c]));
  const list = plan.actions.filter(a => mine(a) && (!filter.project || projectOf(a)?.id === filter.project) && (!filter.area || goals.find(g => g.id === projectOf(a)?.goal_id)?.area === filter.area) && (!filter.person || a.assignee_id === filter.person)).sort(byOrder);
  $('#board').innerHTML = COLS.filter(c => !filter.status || c === filter.status).map(c => `<section data-col="${c}"><h3>${c} (${list.filter(a => a.status === c).length})</h3>${list.filter(a => a.status === c).map(a => `<article draggable="true" data-card="${a.id}">${esc(a.name)}<br><small>${esc(projectOf(a)?.name ?? 'Sem projeto')} · ${a.priority}</small>
    <select data-status="${a.id}" aria-label="Status">${COLS.map(s => `<option ${s === c ? 'selected' : ''}>${s}</option>`).join('')}</select><button data-higher="${a.id}" aria-label="Subir">↑</button> <button data-edit-task="${a.id}">Editar</button></article>`).join('') || '<p class="hint">Nada aqui.</p>'}</section>`).join('');
}
const update = (id, data) => change(db.from('actions').update(data).eq('id', id));
$('#t-quadro').addEventListener('change', e => {
  const t = e.target.dataset;
  if (t.filterTask) { filter[t.filterTask] = e.target.value; drawBoard(); }
  if (t.status) update(t.status, { status: e.target.value });
});
$('#t-quadro').addEventListener('click', e => {
  const id = e.target.dataset.higher;
  if (!id) return;
  const a = plan.actions.find(x => x.id === id), above = plan.actions.filter(x => x.status === a.status && x.position < a.position && mine(x)).sort(byOrder).at(-1);
  if (above) update(id, { position: above.position - .001 });
});
let dragged;
$('#board').addEventListener('dragstart', e => dragged = e.target.dataset.card);
$('#board').addEventListener('dragover', e => e.preventDefault());
$('#board').addEventListener('drop', e => {
  e.preventDefault();
  const col = e.target.closest('[data-col]'), target = plan.actions.find(a => a.id === e.target.closest('[data-card]')?.dataset.card);
  if (col && dragged) update(dragged, { status: col.dataset.col, ...(target && target.id !== dragged ? { position: target.position - .001 } : {}) });
  dragged = null;
});
const oldTab = showTab;
showTab = () => { oldTab(); $('#t-quadro').hidden = tab !== 'quadro'; };

const oldHome = renderHome;
renderHome = function () {
  oldHome();
  if (!user) return;
  const todo = plan.actions.filter(a => mine(a) && open(a)).sort((a, b) => (a.planned_date || a.due_date || '9') < (b.planned_date || b.due_date || '9') ? -1 : 1).slice(0, 5);
  const top = goals.filter(g => g.priority === 'Alta' && !['Concluída','Cancelada'].includes(g.status));
  $('#p-inicio h3:not(.panel h3)')?.insertAdjacentHTML('beforebegin', `<h3>Próximas ações</h3>${todo.map(a => `<div>${esc(a.name)} <small>${esc(projectOf(a)?.name)}</small></div>`).join('') || '<p class="hint">Nenhuma tarefa pendente.</p>'}
    <h3>Objetivos prioritários</h3>${top.map(g => `<div>${esc(g.name)} <small>${g.progress}%</small></div>`).join('') || '<p class="hint">Marque um objetivo com prioridade Alta.</p>'}`);
};

const TABLES = ['goals','projects','milestones','actions','habits','habit_logs','missions','day_notes','week_plans','routines','routine_checks','reviews','fin_goals','fin_expenses','fin_entries','fin_budgets','fin_snapshots','map_entries','memories','memory_photos'];
$('#table').innerHTML = TABLES.map(t => `<option>${t}</option>`).join('');
async function rowsOf(table) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    let q = db.from(table).select('*');
    for (const c of ({ habit_logs: ['habit_id','user_id','day'], day_notes: ['user_id','day'], week_plans: ['user_id','week'], routine_checks: ['user_id','routine_id','item','day'] }[table] ?? ['id'])) q = q.order(c);
    const part = await run(q.range(i, i + 999));
    out.push(...part); if (part.length < 1000) return out;
  }
}
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); }
$('#json').onclick = async () => {
  const all = {};
  for (const t of TABLES) all[t] = await rowsOf(t);
  download('rotina-heroica.json', new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' }));
};
$('#csv').onclick = async () => {
  const list = await rowsOf($('#table').value);
  if (!list.length) return alert('Não há registros nessa tabela.');
  const cell = v => { let s = v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''); if (/^[=+@-]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  download($('#table').value + '.csv', new Blob(['\ufeff' + [Object.keys(list[0]), ...list.map(Object.values)].map(r => r.map(cell).join(';')).join('\n')], { type: 'text/csv' }));
};
$('#pics').onclick = async () => {
  const list = await rowsOf('memory_photos');
  if (!list.length) return alert('Não há fotografias.');
  for (const p of list) { const { data, error } = await db.storage.from('memorias').download(p.path); if (error) return alert('Falha ao baixar uma foto.'); download(p.path.replace('/', '-'), data); }
};
$('#profile').onsubmit = async e => {
  e.preventDefault();
  await run(db.from('profiles').update({ name: e.target.elements.name.value.trim() }).eq('id', user.id), 'Nome salvo');
  load();
};
$('[data-page=ajustes]').addEventListener('click', () => $('#profile').elements.name.value = members.find(m => m.user_id === user.id)?.profiles.name ?? '');
const histRender = render;
render = function () { histRender(); drawBoard(); showTab(); };
if (couple) render();
