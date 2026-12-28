// Planejamento e Execução (carregar depois de ui.js)
const ex = { routines: [], routine_checks: [], week_plans: [], year: [] };
let exFor = null, exChannel = null, weekDirty = false, tab = 'dia';
const monday = () => shift(day(), -((new Date(day() + 'T12:00').getDay() + 6) % 7));
const open = a => !['Concluída','Cancelada'].includes(a.status);
const own = a => a.assignee_id === null || a.assignee_id === user.id;

$('[data-page=calendario]').remove(); $('#p-calendario').remove();
$('[data-page=rotina]').textContent = 'Planejamento';
$('#p-rotina').insertAdjacentHTML('afterbegin', `<h2>Planejamento e Execução</h2><p id="tabs">${[['dia','Meu dia'],['semana','Semana'],['rotinas','Rotinas'],['habitos','Evolução']].map(([k, v]) => `<button data-tab="${k}">${v}</button>`).join(' ')}</p>`);
$('#routine h2').remove();
$('#habits').previousElementSibling.insertAdjacentHTML('beforebegin', `<h3>Tarefas do dia</h3><div id="tasks"></div>
<form id="task"><label>Nova tarefa<input name="name" required maxlength="160"></label><label>Vincular a uma etapa<select name="step"></select></label><button>Adicionar neste dia</button></form><h3>Rotinas</h3><div id="today"></div>`);
$('#p-rotina').insertAdjacentHTML('beforeend', `<div id="t-semana"><label>Prioridades da semana<textarea id="prio" maxlength="2000"></textarea></label>
<p>Projetos em foco</p><div id="focus"></div><button id="saveWeek" class="main">Salvar semana</button><div id="week"></div></div>
<div id="t-rotinas"><div id="routines"></div><form id="newRoutine"><label>Nome<input name="name" required maxlength="100"></label>
<label>Tipo<select name="period"><option>Manhã</option><option>Noite</option><option>Semanal</option><option>Personalizada</option></select></label>
<label>Atividades, uma por linha, na ordem<textarea name="items" required></textarea></label><input type="hidden" name="id"><button>Salvar rotina</button> <button type="reset">Limpar</button></form></div>
<div id="t-habitos"></div>`);

function showTab() {
  $('#routine').hidden = tab !== 'dia';
  ['semana','rotinas','habitos'].forEach(t => $('#t-' + t).hidden = tab !== t);
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
}

function row(a) {
  const step = plan.milestones.find(m => m.id === a.milestone_id), project = plan.projects.find(p => p.id === step?.project_id);
  const late = open(a) && (a.planned_date || a.due_date) && (a.planned_date || a.due_date) < iso(new Date());
  return `<article><input type="checkbox" data-task="${a.id}" ${a.status === 'Concluída' ? 'checked' : ''}> ${esc(a.name)}
  <br><small>${project ? esc(project.name) + ' · ' : ''}${esc(who(a.assignee_id))}${late ? ' · atrasada' : ''}${a.done_by ? ' · concluída por ' + esc(who(a.done_by)) : a.updated_by ? ' · alterada por ' + esc(who(a.updated_by)) : ''} · criada por ${esc(who(a.owner_id))}</small><br>
  <input type="date" data-plan="${a.id}" value="${a.planned_date ?? ''}" aria-label="Dia planejado" style="display:inline;width:auto">
  <button data-later="${a.id}">Adiar 1 dia</button> <button data-edit-task="${a.id}">Editar</button></article>`;
}
const list = (items, empty) => items.map(row).join('') || `<p class="hint">${empty}</p>`;
const routineHtml = (r, editable) => {
  const d = day(), since = r.period === 'Semanal' ? monday() : shift(d, -6), mine = r.user_id === user.id;
  const checks = ex.routine_checks.filter(c => c.routine_id === r.id && c.day >= since && c.day <= d);
  const possible = r.items.length * (r.period === 'Semanal' ? 1 : 7);
  return `<article><strong>${esc(r.name)}</strong> <small>${r.period} · ${esc(who(r.user_id))} · ${Math.min(100, Math.round(100 * checks.length / (possible || 1)))}% ${r.period === 'Semanal' ? 'nesta semana' : 'em 7 dias'}</small>
  ${r.items.map(i => `<div><input type="checkbox" data-r="${r.id}" data-item="${esc(i.id)}" ${checks.some(c => c.item === i.id && (r.period === 'Semanal' || c.day === d)) ? 'checked' : ''} ${mine ? '' : 'disabled'}> ${esc(i.text)}</div>`).join('')}
  ${editable && mine ? `<button data-redit="${r.id}">Editar</button> <button data-rdel="${r.id}">Excluir</button>
  <details><summary>Histórico (30 dias)</summary>${[...new Set(ex.routine_checks.filter(c => c.routine_id === r.id).map(c => c.day))].sort().reverse().map(x => `<div>${br(x)}: ${ex.routine_checks.filter(c => c.routine_id === r.id && c.day === x).length} de ${r.items.length}</div>`).join('')}</details>` : ''}</article>`;
};

function renderExec() {
  if (!user) return;
  const d = day(), start = monday(), end = shift(start, 6), all = plan.actions.filter(mine);
  $('#tasks').innerHTML = list(all.filter(a => a.planned_date === d || a.due_date === d || (d === iso(new Date()) && open(a) && (a.planned_date || a.due_date) && (a.planned_date || a.due_date) < d))
    .sort((a, b) => open(b) - open(a) || 'AMB'.indexOf(a.priority[0]) - 'AMB'.indexOf(b.priority[0])), 'Nada planejado. Adicione abaixo ou distribua tarefas na Semana.');
  const select = $('#task').elements.step, chosen = select.value;
  select.innerHTML = '<option value="">Sem projeto</option>' + plan.milestones.map(m => `<option value="${m.id}">${esc(plan.projects.find(p => p.id === m.project_id)?.name)} / ${esc(m.name)}</option>`).join('');
  select.value = chosen;
  const shown = ex.routines.filter(r => people().some(m => m.user_id === r.user_id));
  $('#today').innerHTML = shown.map(r => routineHtml(r)).join('') || '<p class="hint">Crie rotinas na aba Rotinas.</p>';
  $('#routines').innerHTML = shown.map(r => routineHtml(r, true)).join('') || '<p class="hint">Comece por uma rotina da manhã.</p>';

  const wp = ex.week_plans.find(w => w.user_id === user.id);
  if (!weekDirty) {
    $('#prio').value = wp?.priorities ?? '';
    $('#focus').innerHTML = plan.projects.map(p => `<div><input type="checkbox" value="${p.id}" ${wp?.projects.includes(p.id) ? 'checked' : ''}> ${esc(p.name)} <small>${projectProgress(p)}%</small></div>`).join('') || '<p class="hint">Sem projetos ainda.</p>';
  }
  const days = [...Array(7)].map((_, i) => shift(start, i));
  $('#week').innerHTML = days.map((x, i) => `<details ${x === d ? 'open' : ''}><summary>${['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'][i]} ${br(x)} (${all.filter(a => a.planned_date === x).length})</summary>${list(all.filter(a => a.planned_date === x), 'Livre.')}</details>`).join('')
    + `<h3>Atrasadas</h3>${list(all.filter(a => open(a) && (a.planned_date || a.due_date) && (a.planned_date || a.due_date) < iso(new Date())), 'Nenhuma.')}
    <h3>Sem dia planejado</h3>${list(all.filter(a => open(a) && !a.planned_date), 'Nenhuma.')}
    <h3>Concluídas na semana</h3>${list(all.filter(a => a.done_at && iso(new Date(a.done_at)) >= start && iso(new Date(a.done_at)) <= end), 'Nenhuma ainda.')}`;

  const y = d.slice(0, 4);
  $('#t-habitos').innerHTML = `<p class="hint">Registros realizados em ${y}, por mês, sobre os dias previstos.</p>` + (routine.habits.flatMap(h => people().filter(m => !h.assignee_id || h.assignee_id === m.user_id).map(m => {
    let done = 0, total = 0;
    const months = [...Array(12)].map((_, i) => {
      let ok = 0, due = 0;
      for (let x = new Date(+y, i, 1, 12); x.getMonth() === i; x.setDate(x.getDate() + 1)) {
        const k = iso(x);
        if (k < h.start_date || k > iso(new Date()) || !h.days.includes(x.getDay())) continue;
        due++; if (ex.year.some(l => l.habit_id === h.id && l.user_id === m.user_id && l.day === k && l.done)) ok++;
      }
      done += ok; total += due;
      return due ? `<div>${String(i + 1).padStart(2, '0')}: ${Math.round(100 * ok / due)}%<progress max="${due}" value="${ok}"></progress></div>` : '';
    }).join('');
    return `<article><strong>${esc(h.name)}</strong> <small>${esc(who(m.user_id))} · ano: ${total ? Math.round(100 * done / total) : 0}%</small>${months}</article>`;
  })).join('') || '<p class="hint">Cadastre hábitos em Meu dia.</p>');
  showTab();
}

async function loadExec() {
  const d = day(), week = monday(), y = d.slice(0, 4), q = t => db.from(t).select('*').eq('couple_id', couple);
  const logs = [];
  for (let from = 0; ; from += 1000) {
    const page = await run(q('habit_logs').gte('day', y + '-01-01').lte('day', y + '-12-31').order('day').order('habit_id').order('user_id').range(from, from + 999), 'Salvo');
    logs.push(...page); if (page.length < 1000) break;
  }
  const [r, c, w] = await Promise.all([q('routines').order('created_at'), q('routine_checks').gte('day', shift(d, -29)).lte('day', d), q('week_plans').eq('week', week)].map(x => run(x, 'Salvo')));
  if (d !== day()) return;
  Object.assign(ex, { routines: r, routine_checks: c, week_plans: w, year: logs });
  renderExec();
}
const save = async q => { await run(q, 'Salvo'); await loadExec(); };

$('#p-rotina').addEventListener('click', async e => {
  const t = e.target.dataset;
  if (t.tab) { tab = t.tab; showTab(); }
  if (t.later) { const a = plan.actions.find(x => x.id === t.later), today = iso(new Date()), from = a.planned_date > today ? a.planned_date : today; change(db.from('actions').update({ planned_date: shift(from, 1) }).eq('id', a.id)); }
  if (t.editTask) openTask(t.editTask);
  if (t.redit) { const r = ex.routines.find(x => x.id === t.redit), f = $('#newRoutine').elements; f.id.value = r.id; f.name.value = r.name; f.period.value = r.period; f.items.value = r.items.map(i => i.text).join('\n'); $('#newRoutine').scrollIntoView(); }
  if (t.rdel && confirm('Excluir a rotina e o histórico?')) save(db.from('routines').delete().eq('id', t.rdel));
});
// o editor de tarefas vive na página Objetivos
function openTask(id) { go('objetivos'); openForm('actions', plan.actions.find(a => a.id === id)); }
$('#p-rotina').addEventListener('change', e => {
  const t = e.target.dataset;
  if (t.task) change(db.from('actions').update({ status: e.target.checked ? 'Concluída' : 'Não iniciada' }).eq('id', t.task));
  if (t.plan) change(db.from('actions').update({ planned_date: e.target.value || null }).eq('id', t.plan));
  if (t.r) {
    const key = { user_id: user.id, routine_id: t.r, item: t.item };
    const weekly = ex.routines.find(r => r.id === t.r).period === 'Semanal';
    if (e.target.checked) save(db.from('routine_checks').upsert({ ...key, day: day() }, { onConflict: 'user_id,routine_id,item,day' }));
    else { const q = db.from('routine_checks').delete().match(key); save(weekly ? q.gte('day', monday()).lte('day', shift(monday(), 6)) : q.eq('day', day())); }
  }
});
$('#task').onsubmit = async e => {
  e.preventDefault();
  const f = e.target;
  await change(db.from('actions').insert({ name: f.elements.name.value, milestone_id: f.elements.step.value || null, assignee_id: user.id, planned_date: day() }));
  f.reset();
};
$('#newRoutine').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f)), old = ex.routines.find(r => r.id === v.id)?.items ?? [];
  const items = v.items.split('\n').map(s => s.trim()).filter(Boolean).map(text => ({ id: old.find(i => i.text === text)?.id ?? crypto.randomUUID(), text }));
  const data = { name: v.name, period: v.period, items };
  await save(v.id ? db.from('routines').update(data).eq('id', v.id) : db.from('routines').insert(data));
  f.reset(); f.elements.id.value = '';
};
$('#newRoutine').onreset = e => e.target.elements.id.value = '';
$('#prio').oninput = $('#focus').onchange = () => weekDirty = true;
$('#saveWeek').onclick = async () => {
  await run(db.from('week_plans').upsert({ user_id: user.id, week: monday(), priorities: $('#prio').value, projects: [...document.querySelectorAll('#focus :checked')].map(i => i.value) }, { onConflict: 'user_id,week' }), 'Salvo');
  weekDirty = false; loadExec();
};
$('#day').addEventListener('change', () => { weekDirty = false; loadExec(); });

const uiRender = render, uiRoutine = renderRoutine;
render = function () {
  uiRender(); renderExec();
  if (exFor !== couple) {
    exFor = couple;
    exChannel = db.channel('exec');
    ['routines','routine_checks','week_plans','habit_logs'].forEach(table => exChannel.on('postgres_changes', { event: '*', schema: 'public', table }, loadExec));
    exChannel.subscribe();
    loadExec();
  }
};
renderRoutine = function () { uiRoutine(); renderExec(); };
db.auth.onAuthStateChange(event => {
  if (event !== 'SIGNED_OUT') return;
  if (exChannel) db.removeChannel(exChannel);
  exChannel = exFor = null; weekDirty = false;
  Object.keys(ex).forEach(k => ex[k] = []);
});
showTab();
if (couple) render();
