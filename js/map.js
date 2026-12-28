// Mapa da Vida (carregar depois de finance.js)
let entries = [], mapFor = null, mapChannel = null;
const mp = { view: 'geral', area: '', step: 0, list: false };
const BASE = { 'Espiritualidade': 'Espiritualidade', 'Saúde física e mental': 'Saúde e bem-estar', 'Relacionamento e família': 'Relacionamento e família', 'Estudos': 'Formação intelectual', 'Educação e faculdade': 'Educação e faculdade', 'Carreira': 'Carreira e profissão', 'Finanças e patrimônio': 'Finanças e patrimônio', 'Projetos pessoais': 'Projetos pessoais', 'Lazer e experiências': 'Lazer e experiências' };
const VISION = [['Identidade e valores', 'Que tipo de pessoa desejo me tornar?|Quais valores quero que orientem minhas decisões?|Quais virtudes desejo desenvolver?|Quais comportamentos quero abandonar?|O que considero verdadeiramente importante?'],
  ['Vida pessoal e familiar', 'Como imagino minha vida familiar?|Que relacionamento desejo construir?|Como quero viver o cotidiano?|Que ambiente desejo proporcionar à família?'],
  ['Formação e trabalho', 'Que conhecimentos desejo adquirir?|Que profissional desejo me tornar?|Como imagino minha realização intelectual?|Que contribuição desejo oferecer?'],
  ['Espiritualidade', 'Como desejo desenvolver minha vida espiritual?|Quais práticas desejo cultivar?|Como minha fé deve orientar o cotidiano?'],
  ['Patrimônio e estilo de vida', 'Que condições materiais desejo construir?|Que moradia e ambiente desejo ter?|Quais experiências desejo viver?|Como equilibrar trabalho, família, descanso e lazer?']];
const HORIZON = [['Curto', 'Próximos 12 meses'], ['Médio', '3 a 5 anos'], ['Longo', '10 anos ou mais']];
const US = 'Que família desejamos construir?|Quais valores queremos cultivar?|Que estilo de vida desejamos?|Quais são nossas prioridades como casal?|Que patrimônio queremos construir?|Quais experiências queremos viver?|Como organizar a vida familiar e profissional?';

const rows = (area, field, shared = false) => entries.filter(e => e.area === area && e.field === field && e.shared === shared);
const last = (a, f, s) => rows(a, f, s).at(-1)?.value ?? '';
const keys = () => [...new Set([...Object.keys(BASE), ...entries.filter(e => !e.shared && e.field === 'titulo').map(e => e.area)])]
  .sort((a, b) => (+last(a, 'ordem') || 99) - (+last(b, 'ordem') || 99));
const title = a => last(a, 'titulo') || BASE[a] || a;
const mineGoals = a => goals.filter(g => g.area === a && own(g));
const draft = (a, f, s) => ['rhm', user.id, a, f, s].join('|');
const input = (a, f, label, s = false, score = false) => {
  let v = last(a, f, s);
  try { v = localStorage.getItem(draft(a, f, s)) ?? v; } catch {}
  const data = `data-a="${esc(a)}" data-f="${esc(f)}" data-s="${+s}"`;
  return `<label>${label}${score ? `<select ${data}><option value="">Sem avaliação</option>${[1,2,3,4,5,6,7,8,9,10].map(n => `<option ${v === String(n) ? 'selected' : ''}>${n}</option>`).join('')}</select>` : `<textarea rows="3" ${data}>${esc(v)}</textarea>`}</label>`;
};
const fields = (a, list, s) => list.split('|').map(q => input(a, q, q, s)).join('');
const saveBtn = '<p><button class="main" data-save>Salvar</button></p>';
const tabs = (list, key, attr) => `<p>${list.map(([k, v]) => `<button data-${attr}="${k}" aria-pressed="${mp[key] === k}">${v}</button>`).join(' ')}</p>`;
const goalLine = g => `<div>${esc(g.name)} <small>${g.priority ?? ''} · ${g.progress}%${g.due_date ? ' · ' + br(g.due_date) : ''}</small>${plan.projects.filter(p => p.goal_id === g.id).map(p => `<br><small>↳ ${esc(p.name)} (${p.status})</small>`).join('')}</div>`;

function wheel(list) {
  const pt = (i, r) => { const t = i / list.length * 2 * Math.PI - Math.PI / 2; return [150 + r * Math.cos(t), 150 + r * Math.sin(t)]; };
  return `<svg viewBox="0 0 300 300" style="width:100%;max-width:420px" role="img" aria-label="Roda da vida">${[50, 100].map(r => `<circle cx="150" cy="150" r="${r}" fill="none" stroke="var(--nude)"/>`).join('')}
  ${list.map((a, i) => { const now = +last(a, 'nota'), want = +last(a, 'meta'), [x, y] = pt(i, 100), [lx, ly] = pt(i, 122), [nx, ny] = pt(i, now * 10), [wx, wy] = pt(i, want * 10);
    return `<line x1="150" y1="150" x2="${x}" y2="${y}" stroke="var(--nude)"/>${now ? `<line x1="150" y1="150" x2="${nx}" y2="${ny}" stroke="var(--rose)" stroke-width="7"/>` : ''}${want ? `<circle cx="${wx}" cy="${wy}" r="4" fill="var(--gold)"/>` : ''}<text x="${lx}" y="${ly}" text-anchor="middle" font-size="11" fill="currentColor">${i + 1}</text>`; }).join('')}</svg>
  <p class="hint">Traço rosa: nota atual. Ponto dourado: nota desejada.</p>`;
}

const MAPVIEWS = {
  geral() {
    const list = keys();
    return `<p><button data-toggle>${mp.list ? 'Ver roda' : 'Ver só a lista'}</button></p>${mp.list ? '' : wheel(list)}${list.map((a, i) => {
      const now = last(a, 'nota'), want = last(a, 'meta'), upd = entries.filter(e => !e.shared && e.area === a).at(-1);
      return `<article><strong>${i + 1}. ${esc(title(a))}</strong> <small>${now ? `${now} → ${want || '?'}${want ? ` (diferença ${want - now})` : ''}` : 'pendente'}</small><br>
      <small>${mineGoals(a).length} objetivos · ${plan.projects.filter(p => p.status === 'Em andamento' && mineGoals(a).some(g => g.id === p.goal_id)).length} projetos em andamento${upd ? ' · atualizado em ' + new Date(upd.created_at).toLocaleDateString('pt-BR') : ''}</small><br>
      <button data-open="${esc(a)}">Abrir</button> <button data-up="${esc(a)}" aria-label="Subir">↑</button></article>`;
    }).join('')}<form id="newArea"><label>Nova área<input name="name" required maxlength="100"></label><button>Adicionar área</button></form>`;
  },
  visao() {
    const [name, q] = VISION[mp.step];
    return `<p class="hint">Responda no seu ritmo. Parte ${mp.step + 1} de ${VISION.length}.</p><progress max="${VISION.length}" value="${mp.step + 1}"></progress><h3>${name}</h3>${fields('visao', q)}${saveBtn}
    <button data-step="-1">Anterior</button> <button data-step="1">Próxima</button>${mapHistory('visao')}`;
  },
  horizontes: () => '<p class="hint">Direções, não contratos. Revise quando a vida mudar.</p>' + HORIZON.map(([k, label]) => `<details><summary>${k} prazo: ${label}</summary>${fields('h:' + k, 'Vida desejada|Principais conquistas|Prioridades|Valores e princípios')}${saveBtn}<h3>Objetivos neste horizonte</h3>${goals.filter(g => g.horizon === k && own(g)).map(goalLine).join('') || '<p class="hint">Escolha o horizonte ao editar um objetivo.</p>'}${mapHistory('h:' + k)}</details>`).join(''),
  area() {
    const a = mp.area, others = goals.filter(g => g.area !== a && own(g));
    const scores = ['nota', 'meta'].map(f => rows(a, f).map(e => `${e.value} <small>(${new Date(e.created_at).toLocaleDateString('pt-BR')})</small>`).join(' → ') || 'sem registro');
    return `<button data-view-map="geral">Voltar</button><h3>${esc(title(a))}</h3>${input(a, 'titulo', 'Nome da área')}${input(a, 'descricao', 'Descrição')}
    <details open><summary>Onde estou</summary>${input(a, 'nota', 'Satisfação atual (1 a 10)', false, true)}${fields(a, 'Como está minha situação?|O que está funcionando bem?|O que está insatisfatório?|O que estou negligenciando?|Principais dificuldades|Pontos fortes|O que preciso desenvolver?|O que gostaria de mudar?|O que já conquistei?|Avaliação aprofundada')}</details>
    <details><summary>Onde quero chegar</summary>${input(a, 'meta', 'Satisfação desejada (1 a 10)', false, true)}${fields(a, 'Como gostaria que estivesse?|Quem desejo ser nesta área?|O que precisaria mudar?|Quais resultados seriam significativos?|Quais hábitos contribuiriam?|Como saberei que estou evoluindo?')}</details>${saveBtn}
    <h3>Evolução</h3><div>Atual: ${scores[0]}</div><div>Desejada: ${scores[1]}</div>
    <h3>Objetivos e projetos</h3>${mineGoals(a).map(goalLine).join('') || '<p class="hint">Nenhum objetivo nesta área.</p>'}<p><button data-area="${esc(a)}">Novo objetivo aqui</button></p>
    ${others.length ? `<label>Mover um objetivo existente para cá<select id="link"><option value="">Escolha</option>${others.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select></label>` : ''}
    <h3>Diário</h3>${journal(a, false)}${mapHistory(a)}`;
  },
  casal: () => `<p class="hint">Compartilhado: vocês dois veem tudo desta aba.</p>${fields('casal', US, true)}${saveBtn}
    <h3>Objetivos e projetos comuns</h3>${goals.filter(g => !g.assignee_id).map(goalLine).join('') || '<p class="hint">Nenhum objetivo compartilhado.</p>'}<h3>Reflexões conjuntas</h3>${journal('casal', true)}${mapHistory('casal', true)}`
};
function journal(a, s) {
  return `<label>Tipo<select id="jtype">${['Reflexão','Conquista','Dificuldade','Mudança de percepção','Decisão','Aprendizado'].map(t => `<option>${t}</option>`).join('')}</select></label><label>Registro<textarea id="jtext"></textarea></label><button data-journal="${esc(a)}" data-s="${+s}">Registrar</button>
  ${entries.filter(e => e.area === a && e.shared === s && e.field.startsWith('diario:')).reverse().map(e => `<article><small>${new Date(e.created_at).toLocaleDateString('pt-BR')} · ${e.field.slice(7)} · ${esc(who(e.user_id))}</small><p>${esc(e.value)}</p></article>`).join('')}`;
}
function mapHistory(a, s = false) {
  const list = entries.filter(e => e.area === a && e.shared === s && !/^(diario:|ordem)/.test(e.field)).reverse();
  return list.length ? `<details><summary>Histórico de alterações</summary>${list.map(e => `<p><small>${new Date(e.created_at).toLocaleString('pt-BR')} · ${esc(e.field)} · ${esc(who(e.user_id))}</small><br>${esc(e.value) || '(apagado)'}</p>`).join('')}</details>` : '';
}

renderMap = function (force) {
  if (!user) return;
  const select = $('#goal').elements.area, chosen = select.value;
  select.innerHTML = keys().map(a => `<option value="${esc(a)}">${esc(title(a))}</option>`).join('');
  if (chosen) select.value = chosen;
  if (!force && $('#p-mapa').contains(document.activeElement) && document.activeElement.matches('textarea,input,select')) return;
  $('#p-mapa').innerHTML = `<h2>Mapa da Vida</h2>${tabs([['geral','Visão geral'],['visao','Minha visão'],['horizontes','Horizontes'],['casal','Nossa visão']], 'view', 'view-map')}${MAPVIEWS[mp.view]()}`;
};
async function loadMap() {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const part = await run(db.from('map_entries').select('*').eq('couple_id', couple).order('id').range(i, i + 999), 'Salvo');
    out.push(...part); if (part.length < 1000) break;
  }
  entries = out; renderMap();
}
async function record(list) { if (list.length) await run(db.from('map_entries').insert(list), 'Salvo'); await loadMap(); renderMap(true); }

$('#goal').elements.area.closest('label').insertAdjacentHTML('afterend', `<label>Prioridade<select name="priority"><option>Média</option><option>Alta</option><option>Baixa</option></select></label><label>Horizonte<select name="horizon"><option value="">Não definido</option><option value="Curto">Curto prazo</option><option value="Médio">Médio prazo</option><option value="Longo">Longo prazo</option></select></label>`);
$('#p-mapa').addEventListener('input', e => {
  const { a, f, s } = e.target.dataset;
  if (f) try { localStorage.setItem(draft(a, f, s === '1'), e.target.value); } catch {}
});
$('#p-mapa').addEventListener('click', async e => {
  const t = e.target.dataset;
  if (t.viewMap) { mp.view = t.viewMap; renderMap(true); }
  if (t.open) { mp.area = t.open; mp.view = 'area'; renderMap(true); scrollTo(0, 0); }
  if (t.step) { mp.step = (mp.step + Number(t.step) + VISION.length) % VISION.length; renderMap(true); }
  if ('toggle' in t) { mp.list = !mp.list; renderMap(true); }
  if (t.up) {
    const list = keys(), i = list.indexOf(t.up);
    if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; await record(list.map((area, n) => ({ area, field: 'ordem', value: String(n + 1) }))); }
  }
  if ('save' in t) {
    const changed = [...$('#p-mapa').querySelectorAll('[data-f]')].map(el => ({ area: el.dataset.a, field: el.dataset.f, value: el.value, shared: el.dataset.s === '1' }))
      .filter(x => x.value !== last(x.area, x.field, x.shared));
    await record(changed);
    changed.forEach(x => { try { localStorage.removeItem(draft(x.area, x.field, x.shared)); } catch {} });
    renderMap(true); $('#sync').textContent = 'Salvo';
  }
  if (t.journal) {
    const value = $('#jtext').value.trim();
    if (value) record([{ area: t.journal, field: 'diario:' + $('#jtype').value, value, shared: t.s === '1' }]);
  }
});
$('#p-mapa').addEventListener('change', e => { if (e.target.id === 'link' && e.target.value) change(db.from('goals').update({ area: mp.area }).eq('id', e.target.value)).then(load); });
$('#p-mapa').addEventListener('submit', e => {
  e.preventDefault();
  const name = e.target.elements.name.value.trim();
  if (keys().some(a => title(a).toLowerCase() === name.toLowerCase())) return alert('Essa área já existe.');
  e.target.reset(); record([{ area: name, field: 'titulo', value: name }]);
});

const mapSummary = summary;
summary = () => mapSummary() + (['mes','trimestre'].includes(cur.kind) ? '<p><button data-go="mapa">Atualizar minha percepção no Mapa da Vida</button></p>' : '');
const finRender = render;
render = function () {
  finRender();
  if (mapFor !== couple) {
    mapFor = couple;
    mapChannel = db.channel('map').on('postgres_changes', { event: '*', schema: 'public', table: 'map_entries' }, loadMap);
    mapChannel.subscribe();
    loadMap();
  }
};
db.auth.onAuthStateChange(event => {
  if (event !== 'SIGNED_OUT') return;
  if (mapChannel) db.removeChannel(mapChannel);
  mapChannel = mapFor = null; entries = []; mp.view = 'geral'; $('#p-mapa').innerHTML = '';
});
if (couple) render();
