// Navegação, Início, Mapa, Calendário e Nosso espaço (carregar por último)
$('#p-objetivos').append($('#goals'), $('#newProject').previousElementSibling, $('#newProject'), $('#plan'));
$('#p-rotina').append($('#routine'));
$('#newProject').className = 'main';
let page = 'inicio', month = new Date(), skipped = false;
try { skipped = localStorage.getItem('rh-guia') === '1'; } catch {}

function go(to) {
  page = to;
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === 'p-' + to));
  document.querySelectorAll('#menu button').forEach(b => b.toggleAttribute('aria-current', b.dataset.page === to));
  scrollTo(0, 0);
}
const br = d => d.split('-').reverse().slice(0, 2).join('/');
const dated = () => [['Objetivo', goals], ['Projeto', plan.projects], ['Etapa', plan.milestones], ['Ação', plan.actions]]
  .flatMap(([type, list]) => list.filter(x => x.due_date && !['Concluída','Concluído','Cancelada','Cancelado'].includes(x.status)).map(x => ({ type, name: x.name, date: x.due_date })))
  .sort((a, b) => a.date.localeCompare(b.date));
const block = (title, items, empty, to, action) => `<h3>${title}</h3>${items.length ? items.join('') : `<p class="hint">${empty}</p>`}<p><button data-go="${to}">${action}</button></p>`;

function renderHome() {
  if (!user) return;
  const d = day(), mine = members.find(m => m.user_id === user.id);
  const steps = [['Criar seu primeiro objetivo', goals.length, 'objetivos'], ['Criar um projeto para ele', plan.projects.length, 'objetivos'],
    ['Dividir o projeto em etapas e ações', plan.actions.length, 'objetivos'], ['Escolher uma missão do dia', routine.missions.length, 'rotina'],
    ['Cadastrar um hábito', routine.habits.length, 'rotina'], ['Convidar seu par', members.length > 1, 'casal']];
  const next = steps.find(s => !s[1]);
  const active = goals.filter(g => g.status !== 'Cancelada');
  const total = active.length ? Math.round(active.reduce((s, g) => s + g.progress, 0) / active.length) : 0;
  const missions = routine.missions.filter(x => people().some(m => m.user_id === x.user_id));
  const weekday = new Date(d + 'T12:00').getDay();
  const habits = routine.habits.filter(h => h.days.includes(weekday) && d >= h.start_date && (!h.assignee_id || people().some(m => m.user_id === h.assignee_id)));
  $('#p-inicio').innerHTML = `<h2>Olá, ${esc(mine?.profiles.name || 'que bom ter você aqui')}</h2>
  <p class="hint">${new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}. Faça com intenção o que importa hoje.</p>
  ${next && !skipped ? `<div class="panel"><h3>Comece por aqui</h3><p>Objetivos viram projetos, projetos viram ações, e as ações entram no seu dia.</p>
    ${steps.map(s => `<div>${s[1] ? '✓' : '○'} ${s[0]}</div>`).join('')}<p><button class="main" data-go="${next[2]}">${next[0]}</button> <button data-skip>Pular guia</button></p></div>` : ''}
  ${block('Missões do dia', missions.map(x => `<div>${x.done ? '✓' : '○'} ${esc(x.title)} <small>${esc(who(x.user_id))}</small></div>`), 'Escolha até três coisas que importam.', 'rotina', 'Planejar meu dia')}
  ${block('Hábitos', habits.map(h => `<div>${esc(h.name)}</div>`), 'Nenhum hábito para este dia.', 'rotina', 'Registrar hábitos')}
  ${block('Próximos prazos', dated().filter(x => x.date >= d).slice(0, 4).map(x => `<div>${br(x.date)} · ${esc(x.name)} <small>${x.type}</small></div>`), 'Nenhum prazo à frente.', 'calendario', 'Abrir calendário')}
  <h3>Objetivos: ${total}%</h3><progress max="100" value="${total}"></progress>
  ${block('Projetos em andamento', plan.projects.filter(p => p.status === 'Em andamento').slice(0, 3).map(p => `<div>${esc(p.name)} <small>${projectProgress(p)}%</small></div>`), 'Marque um projeto como “Em andamento” para vê-lo aqui.', 'objetivos', 'Ver projetos')}`;
}

function renderMap() {
  const areas = [...$('#goal').elements.area.options].map(o => o.value);
  $('#p-mapa').innerHTML = '<h2>Mapa da Vida</h2><p class="hint">Veja onde estão seus objetivos. Não é preciso avançar igualmente em tudo.</p>' + areas.map(a =>
    `<article><h3>${a}</h3>${goals.filter(g => g.area === a).map(g => `<div>${esc(g.name)} <small>${g.progress}%</small></div>`).join('')}<p><button data-area="${a}">Novo objetivo aqui</button></p></article>`).join('');
}

function renderCalendar() {
  const y = month.getFullYear(), m = month.getMonth(), items = dated(), today = iso(new Date());
  let cells = ['D','S','T','Q','Q','S','S'].map(n => `<b>${n}</b>`).join('') + '<span></span>'.repeat(new Date(y, m, 1).getDay());
  for (let i = 1; i <= new Date(y, m + 1, 0).getDate(); i++) {
    const d = iso(new Date(y, m, i));
    cells += `<div class="${d === today ? 'now' : ''}">${i}${items.filter(x => x.date === d).map(x => `<br>${esc(x.name)}`).join('')}</div>`;
  }
  $('#p-calendario').innerHTML = `<h2>${month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2>
  <p class="hint">Mostra os prazos em aberto de objetivos, projetos, etapas e ações.</p>
  <p><button data-month="-1">Anterior</button> <button data-month="1">Próximo</button></p><div class="cal">${cells}</div>`;
}

function renderCouple() {
  $('#couple').innerHTML = `<p>${members.map(m => esc(m.profiles.name || 'Sem nome')).join(' &amp; ')}</p><h3>Objetivos compartilhados</h3>`
    + (goals.filter(g => !g.assignee_id).map(g => `<article>${esc(g.name)} <small>${g.progress}%</small><progress max="100" value="${g.progress}"></progress></article>`).join('') || '<p class="hint">Crie um objetivo com responsável “Compartilhada”.</p>');
  $('#invite').hidden = members.length > 1;
}

const innerRender = render, innerRoutine = renderRoutine;
render = function () { innerRender(); renderHome(); renderMap(); renderCalendar(); renderCouple(); };
renderRoutine = function () { innerRoutine(); renderHome(); };

$('#app').addEventListener('click', e => {
  const t = e.target.dataset;
  if (t.page || t.go) go(t.page || t.go);
  if (t.month) { month = new Date(month.getFullYear(), month.getMonth() + Number(t.month), 1); renderCalendar(); }
  if ('skip' in t) { skipped = true; try { localStorage.setItem('rh-guia', '1'); } catch {} renderHome(); }
  if (t.area) { go('objetivos'); $('#goal').reset(); $('#goal').elements.area.value = t.area; $('#editor').open = true; }
});
go(page);
if (couple) render();
