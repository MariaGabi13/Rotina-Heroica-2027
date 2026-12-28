// Etapa 3: missões do dia e hábitos (carregar depois de plan.js)
const routine = { habits: [], habit_logs: [], missions: [], day_notes: [] };
let routineFor = null, routineChannel = null, notesDirty = false;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (day, n) => { const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };

$('#summary').insertAdjacentHTML('beforebegin', `<section id="routine"><h2>Rotina Heróica</h2>
<label>Data<input type="date" id="day" value="${iso(new Date())}"></label>
<h3>Três missões</h3><div id="missions"></div>
<form id="mission"><label>Nova missão<input name="title" maxlength="160"></label>
<label>Ou escolha uma ação<select name="action"></select></label><button>Adicionar</button></form>
<h3>Hábitos</h3><div id="habits"></div>
<details><summary>Novo hábito</summary><form id="habit">
<label>Nome<input name="name" required maxlength="120"></label>
<label>Responsável<select name="who"><option value="me">Eu</option><option value="both">Compartilhado</option></select></label>
<p>${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map((n, i) => `<label style="display:inline-block;margin-right:.6rem"><input type="checkbox" name="d" value="${i}" checked style="display:inline;width:auto"> ${n}</label>`).join('')}</p>
<button>Salvar hábito</button></form></details>
<label>Anotações e acontecimentos do dia<textarea id="notes" maxlength="5000"></textarea></label>
<button id="saveNotes">Salvar anotações</button><div id="partnerNotes"></div></section>`);

const day = () => $('#day').value || iso(new Date());
const people = () => members.filter(m => view === 'all' || (view === 'me') === (m.user_id === user.id));

async function loadRoutine() {
  const d = day(), q = t => db.from(t).select('*').eq('couple_id', couple);
  const rows = await Promise.all([
    q('habits').order('created_at'),
    q('habit_logs').gte('day', shift(d, -29)).lte('day', d),
    q('missions').eq('day', d).order('slot'),
    q('day_notes').eq('day', d)
  ].map(x => run(x, 'Salvo')));
  if (d !== day()) return;
  Object.keys(routine).forEach((k, i) => routine[k] = rows[i]);
  renderRoutine();
}

function habitHistory(h, uid) {
  const d = day(), cells = [];
  let done = 0, total = 0, week = 0, weekTotal = 0;
  for (let i = 29; i >= 0; i--) {
    const x = shift(d, -i);
    if (x < h.start_date || !h.days.includes(new Date(x + 'T12:00').getDay())) continue;
    const log = routine.habit_logs.find(l => l.habit_id === h.id && l.user_id === uid && l.day === x);
    total++; if (i < 7) weekTotal++;
    if (log?.done) { done++; if (i < 7) week++; }
    cells.push(!log ? '·' : log.done ? '●' : '×');
  }
  return `7 dias: ${week} de ${weekTotal}. 30 dias: ${done} de ${total}.<br>${cells.join(' ')}`;
}

function renderRoutine() {
  const d = day();
  $('#missions').innerHTML = people().map(m => {
    const list = routine.missions.filter(x => x.user_id === m.user_id), own = m.user_id === user.id;
    return `<article><strong>${esc(who(m.user_id))}</strong>${list.map(x => `<p><input type="checkbox" data-m="${x.id}" ${x.done ? 'checked' : ''} ${own ? '' : 'disabled'} style="display:inline;width:auto">
      ${esc(x.title)} ${own ? `<button data-rm="${x.id}">Remover</button>` : ''}</p>`).join('') || '<p>Sem missões neste dia.</p>'}</article>`;
  }).join('');
  $('#mission').action.innerHTML = '<option value="">Nenhuma</option>' + plan.actions
    .filter(a => !['Concluída','Cancelada'].includes(a.status) && [null, user.id].includes(a.assignee_id))
    .map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');

  const weekday = new Date(d + 'T12:00').getDay();
  $('#habits').innerHTML = routine.habits.filter(h => d >= h.start_date && h.days.includes(weekday)).flatMap(h =>
    people().filter(m => !h.assignee_id || h.assignee_id === m.user_id).map(m => {
      const log = routine.habit_logs.find(l => l.habit_id === h.id && l.user_id === m.user_id && l.day === d);
      const label = !log ? 'Sem registro' : log.done ? 'Realizado' : 'Não realizado';
      return `<article><strong>${esc(h.name)}</strong> (${esc(who(m.user_id))})<p>${habitHistory(h, m.user_id)}</p>
        ${m.user_id === user.id ? `<button data-log="${h.id}">${label}</button> <button data-end="${h.id}">Excluir hábito</button>` : label}</article>`;
    })).join('') || '<p>Nenhum hábito para este dia.</p>';

  if (!notesDirty) $('#notes').value = routine.day_notes.find(n => n.user_id === user.id)?.notes ?? '';
  $('#partnerNotes').innerHTML = view === 'me' ? '' : routine.day_notes.filter(n => n.user_id !== user.id)
    .map(n => `<article><strong>${esc(who(n.user_id))}</strong><p>${esc(n.notes)}</p></article>`).join('');
}

async function act(query) { await run(query, 'Salvo'); await loadRoutine(); }

$('#day').onchange = () => { notesDirty = false; loadRoutine(); };
$('#notes').oninput = () => notesDirty = true;
$('#saveNotes').onclick = async () => {
  await run(db.from('day_notes').upsert({ user_id: user.id, day: day(), notes: $('#notes').value }, { onConflict: 'user_id,day' }), 'Salvo');
  notesDirty = false; loadRoutine();
};
$('#mission').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, action = plan.actions.find(a => a.id === f.action.value);
  const title = f.elements.title.value.trim() || action?.name;
  const used = routine.missions.filter(x => x.user_id === user.id).map(x => x.slot);
  const slot = [1, 2, 3].find(n => !used.includes(n));
  if (!title) return alert('Escreva uma missão ou escolha uma ação.');
  if (!slot) return alert('Você já tem três missões neste dia.');
  await act(db.from('missions').insert({ day: day(), slot, title, action_id: action?.id ?? null }));
  f.reset();
};
$('#habit').onsubmit = async e => {
  e.preventDefault();
  const form = e.target, f = new FormData(form), days = f.getAll('d').map(Number);
  if (!days.length) return alert('Escolha ao menos um dia.');
  await act(db.from('habits').insert({ name: f.get('name'), days, start_date: day(), assignee_id: f.get('who') === 'me' ? user.id : null }));
  form.reset();
};
$('#routine').onclick = e => {
  const { log, end, rm } = e.target.dataset;
  if (rm) act(db.from('missions').delete().eq('id', rm));
  if (end && confirm('Excluir o hábito e todo o histórico?')) act(db.from('habits').delete().eq('id', end));
  if (log) {
    const key = { habit_id: log, user_id: user.id, day: day() };
    const old = routine.habit_logs.find(l => l.habit_id === log && l.user_id === user.id && l.day === key.day);
    if (old && !old.done) act(db.from('habit_logs').delete().match(key));
    else act(db.from('habit_logs').upsert({ ...key, done: !old }, { onConflict: 'habit_id,user_id,day' }));
  }
};
$('#missions').onchange = async e => {
  const x = routine.missions.find(m => m.id === e.target.dataset.m);
  if (!x) return;
  const done = e.target.checked;
  await act(db.from('missions').update({ done }).eq('id', x.id));
  if (x.action_id) { await change(db.from('actions').update({ status: done ? 'Concluída' : 'Em andamento' }).eq('id', x.action_id)); }
};

const planRender = render;
render = function () {
  planRender();
  if (routineFor !== couple) {
    routineFor = couple;
    routineChannel = db.channel('routine');
    Object.keys(routine).forEach(table => routineChannel.on('postgres_changes', { event: '*', schema: 'public', table }, loadRoutine));
    routineChannel.subscribe();
    loadRoutine();
  } else renderRoutine();
};
db.auth.onAuthStateChange(event => {
  if (event !== 'SIGNED_OUT') return;
  if (routineChannel) db.removeChannel(routineChannel);
  routineChannel = routineFor = null; notesDirty = false;
  Object.keys(routine).forEach(k => routine[k] = []);
});
if (couple) render();
