// Nossa História (carregar depois de map.js)
let memories = [], photos = [], urls = {}, histFor = null, histChannel = null, memId = null;
const H = { tab: 'linha', scope: '', year: '', cat: '', q: '' };
const CATS = ['Viagens','Família','Relacionamento','Amizades','Conquistas','Estudos','Trabalho','Espiritualidade','Celebrações','Momentos cotidianos','Outros'];
const bucket = () => db.storage.from('memorias');
const opts = (list, v) => list.map(x => { const [k, l] = [].concat(x, x); return `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`; }).join('');

$('#menu').insertAdjacentHTML('beforeend', '<button data-page="historia">Nossa História</button>');
$('#content').insertAdjacentHTML('beforeend', `<div class="page" id="p-historia"><h2>Nossa História</h2>
<p>${[['linha','Linha do tempo'],['conquistas','Conquistas'],['destaques','Destaques']].map(([k, v]) => `<button data-htab="${k}">${v}</button>`).join(' ')} <button class="main" data-mnew>Nova memória</button></p>
<p class="hint">“Só minhas” são privadas. Seu par tem as dele, que você não vê.</p>
<select data-h="scope" aria-label="Perspectiva">${opts([['','Todas que posso ver'],['mine','Só minhas'],['ours','Nossa história']], '')}</select>
<select data-h="year" id="hyear" aria-label="Ano"></select><select data-h="cat" aria-label="Categoria">${opts([['','Todas as categorias'], ...CATS], '')}</select>
<input data-h="q" placeholder="Buscar título, relato ou tag"><div id="hbody"></div>
<dialog id="mbox" style="width:min(94vw,520px)"><form id="mform"><div id="mfields"></div><p id="mstatus" class="hint"></p><button id="msave">Salvar</button> <button type="button" data-mclose>Fechar</button></form></dialog></div>`);

function card(m) {
  const pics = photos.filter(p => p.memory_id === m.id), goal = goals.find(g => g.id === m.goal_id), project = plan.projects.find(p => p.id === m.project_id);
  return `<article>${m.highlight ? '<em>★ </em>' : ''}<h3 style="display:inline">${esc(m.title)}</h3><br><small>${m.day.split('-').reverse().join('/')} · ${esc(m.category)} · ${m.shared ? 'Nossa' : 'Privada'} · ${esc(who(m.user_id))}${m.place ? ' · ' + esc(m.place) : ''}${m.people ? ' · com ' + esc(m.people) : ''}</small>
  <p style="white-space:pre-wrap">${esc(m.story)}</p>${pics.map(p => `<figure style="margin:.6rem 0"><img loading="lazy" style="max-width:100%;border-radius:6px" src="${esc(urls[p.path])}" alt="${esc(p.caption || m.title)}"><figcaption><small>${esc(p.caption)}</small></figcaption></figure>`).join('')}
  <small>${[m.area, goal?.name, project?.name, m.tags].filter(Boolean).map(esc).join(' · ')}</small><br><button data-medit="${m.id}">Editar</button> ${m.user_id === user.id ? `<button data-del="1" data-mdel="${m.id}">Excluir</button>` : ''}</article>`;
}
function drawHist() {
  if (!user) return;
  document.querySelectorAll('[data-htab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.htab === H.tab));
  $('#hyear').innerHTML = opts([['','Todos os anos'], ...[...new Set(memories.map(m => m.day.slice(0, 4)))].sort().reverse()], H.year);
  const q = H.q.toLowerCase();
  const list = memories.filter(m => (!H.scope || (H.scope === 'ours') === m.shared) && (!H.year || m.day.startsWith(H.year)) && (!H.cat || m.category === H.cat)
    && (!q || [m.title, m.story, m.tags].join(' ').toLowerCase().includes(q))).sort((a, b) => b.day.localeCompare(a.day));
  const empty = '<p class="hint">Nada por aqui ainda. Que momento vocês querem guardar primeiro?</p>';
  let html = '';
  if (H.tab === 'linha') {
    let month = '';
    for (const m of list) {
      const key = new Date(m.day + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      if (key !== month) html += `<h2>${month = key}</h2>`;
      html += card(m);
    }
  } else if (H.tab === 'conquistas') {
    const done = [...goals.filter(g => g.status === 'Concluída' && !memories.some(m => m.goal_id === g.id)).map(g => ['goal_id', g]), ...plan.projects.filter(p => p.status === 'Concluído' && !memories.some(m => m.project_id === p.id)).map(p => ['project_id', p])];
    html = done.map(([k, x]) => `<p>Concluído: ${esc(x.name)} <button data-from="${k}" data-id="${x.id}">Registrar conquista</button></p>`).join('') + list.filter(m => m.achievement).map(card).join('');
  } else {
    const years = [...new Set(list.map(m => m.day.slice(0, 4)))];
    html = `<p>${list.length} memórias, ${list.filter(m => m.achievement).length} conquistas, ${photos.filter(p => list.some(m => m.id === p.memory_id)).length} fotografias.</p>` + years.map(y => {
      const of = list.filter(m => m.day.startsWith(y));
      const count = CATS.map(c => [c, of.filter(m => m.category === c).length]).filter(x => x[1]).map(([c, n]) => `${c}: ${n}`).join(' · ');
      const top = of.filter(m => m.highlight);
      return `<h2>Retrospectiva ${y}</h2><p>${of.length} memórias. ${count}</p><h3>${top.length ? 'Momentos importantes' : 'Mais recentes'}</h3>${(top.length ? top : of.slice(0, 3)).map(card).join('')}`;
    }).join('');
  }
  $('#hbody').innerHTML = html || empty;
}
async function loadHist() {
  const fetch = async t => {
    const out = [];
    for (let i = 0; ; i += 1000) {
      const part = await run(db.from(t).select('*').order('id').range(i, i + 999), 'Salvo');
      out.push(...part); if (part.length < 1000) return out;
    }
  };
  [memories, photos] = await Promise.all([fetch('memories'), fetch('memory_photos')]);
  if (photos.length) {
    const { data, error } = await bucket().createSignedUrls(photos.map(p => p.path), 3600);
    if (error) $('#sync').textContent = 'Erro ao carregar fotos';
    urls = Object.fromEntries((data ?? []).map(x => [x.path, x.signedUrl]));
  }
  drawHist();
}

function openMemory(m = {}) {
  memId = m.id ?? null;
  const input = (n, l, type = 'text', extra = '') => `<label>${l}<input name="${n}" type="${type}" value="${esc(m[n])}" ${extra}></label>`;
  $('#mfields').innerHTML = input('title', 'Título', 'text', 'required maxlength="160"') + input('day', 'Data', 'date', 'required')
    + `<label>Relato<textarea name="story" rows="5">${esc(m.story)}</textarea></label><label>Categoria<select name="category">${opts(CATS, m.category)}</select></label>`
    + (m.shared ? '<p class="hint">Memória compartilhada.</p>' : `<label>Quem vê<select name="shared">${opts([['false','Só eu'],['true','Nós dois (não volta a ser privada)']], 'false')}</select></label>`)
    + input('place', 'Local (opcional)') + input('people', 'Pessoas (opcional)') + input('tags', 'Tags, separadas por vírgula')
    + `<label><input type="checkbox" name="highlight" ${m.highlight ? 'checked' : ''}> Momento importante</label><label><input type="checkbox" name="achievement" ${m.achievement ? 'checked' : ''}> É uma conquista</label>
    <label>Área da vida<select name="area">${opts([['','Nenhuma'], ...[...$('#goal').elements.area.options].map(o => [o.value, o.text])], m.area ?? '')}</select></label>
    <label>Objetivo<select name="goal_id">${opts([['','Nenhum'], ...goals.map(g => [g.id, g.name])], m.goal_id ?? '')}</select></label>
    <label>Projeto<select name="project_id">${opts([['','Nenhum'], ...plan.projects.map(p => [p.id, p.name])], m.project_id ?? '')}</select></label>
    ${photos.filter(p => p.memory_id === m.id).map(p => `<div><img src="${esc(urls[p.path])}" alt="" style="width:80px"><input data-caption="${p.id}" value="${esc(p.caption)}" placeholder="Legenda"><button type="button" data-pdel="${p.id}">Remover foto</button></div>`).join('')}
    <label>Adicionar fotos (JPG, PNG ou WebP, até 5 MB cada)<input type="file" id="files" multiple accept="image/jpeg,image/png,image/webp"></label><div id="preview"></div>`;
  $('#mstatus').textContent = '';
  if (!$('#mbox').open) $('#mbox').showModal();
}
$('#mform').addEventListener('change', async e => {
  if (e.target.id === 'files') $('#preview').innerHTML = [...e.target.files].map(f => `<div><img src="${URL.createObjectURL(f)}" alt="" style="width:80px"><input data-new-caption placeholder="Legenda"></div>`).join('');
  if (e.target.dataset.caption) { await run(db.from('memory_photos').update({ caption: e.target.value }).eq('id', e.target.dataset.caption), 'Salvo'); loadHist(); }
});
$('#mform').onsubmit = async e => {
  e.preventDefault();
  const form = e.target, data = Object.fromEntries(new FormData(form)), files = [...$('#files').files];
  const bad = files.find(f => !['image/jpeg','image/png','image/webp'].includes(f.type) || f.size > 5242880);
  if (bad) return alert(`Arquivo não aceito: ${bad.name}`);
  const captions = [...document.querySelectorAll('[data-new-caption]')].map(i => i.value);
  data.highlight = 'highlight' in data; data.achievement = 'achievement' in data;
  for (const k of ['goal_id','project_id','area']) data[k] ||= null;
  $('#msave').disabled = true;
  try {
    const rows = await run((memId ? db.from('memories').update(data).eq('id', memId) : db.from('memories').insert(data)).select(), 'Salvo');
    if (!rows.length) return alert('Sem permissão para editar.');
    memId = rows[0].id;
    const failed = [];
    for (const [i, file] of files.entries()) {
      $('#mstatus').textContent = `Enviando foto ${i + 1} de ${files.length}…`;
      const path = `${memId}/${crypto.randomUUID()}.${file.type.split('/')[1]}`;
      if ((await bucket().upload(path, file)).error) { failed.push(file.name); continue; }
      const { error } = await db.from('memory_photos').insert({ memory_id: memId, path, caption: captions[i] });
      if (error) { await bucket().remove([path]); failed.push(file.name); }
    }
    await loadHist();
    if (failed.length) { openMemory(memories.find(m => m.id === memId)); $('#mstatus').textContent = 'Memória salva, mas estas fotos falharam: ' + failed.join(', '); }
    else $('#mbox').close();
  } finally { $('#msave').disabled = false; }
};
async function removeFiles(list) {
  if (!list.length) return true;
  const { error } = await bucket().remove(list.map(p => p.path));
  if (error) alert('Não foi possível remover as fotos: ' + error.message);
  return !error;
}
$('#p-historia').addEventListener('click', async e => {
  const t = e.target.dataset;
  if (t.htab) { H.tab = t.htab; drawHist(); }
  if ('mnew' in t) openMemory();
  if ('mclose' in t) $('#mbox').close();
  if (t.medit) openMemory(memories.find(m => m.id === t.medit));
  if (t.from) { const x = (t.from === 'goal_id' ? goals : plan.projects).find(x => x.id === t.id); openMemory(); const f = $('#mform').elements; f.title.value = x.name; f[t.from].value = x.id; f.achievement.checked = true; if (x.area) f.area.value = x.area; }
  if (t.mdel && confirm('Excluir esta memória e suas fotos?') && await removeFiles(photos.filter(p => p.memory_id === t.mdel))) { await run(db.from('memories').delete().eq('id', t.mdel), 'Salvo'); loadHist(); }
  if (t.pdel && confirm('Remover esta foto?')) {
    const p = photos.find(x => x.id === t.pdel);
    if (await removeFiles([p])) { await run(db.from('memory_photos').delete().eq('id', p.id), 'Salvo'); await loadHist(); e.target.parentElement.remove(); }
  }
});
$('#p-historia').addEventListener('input', e => { const k = e.target.dataset.h; if (k) { H[k] = e.target.value; drawHist(); } });
$('[data-page=historia]').addEventListener('click', () => loadHist());

const histSummary = summary;
summary = () => {
  if (!['mes','trimestre'].includes(cur.kind)) return histSummary();
  const r = range(cur.kind, cur.date), list = memories.filter(m => m.shared === cur.shared && inside(m.day, r));
  return histSummary() + `<h3>Memórias do período</h3>${list.map(m => `<div>${br(m.day)} · ${esc(m.title)}</div>`).join('') || '<p class="hint">Nenhuma registrada.</p>'}<p><button data-go="historia">Abrir Nossa História</button></p>`;
};
const mapRender = render;
render = function () {
  mapRender();
  if (histFor !== couple) {
    histFor = couple;
    histChannel = db.channel('history');
    ['memories','memory_photos'].forEach(table => histChannel.on('postgres_changes', { event: '*', schema: 'public', table }, loadHist));
    histChannel.subscribe();
    loadHist();
  }
};
db.auth.onAuthStateChange(event => {
  if (event !== 'SIGNED_OUT') return;
  if (histChannel) db.removeChannel(histChannel);
  histChannel = histFor = null; memories = []; photos = []; urls = {};
  $('#hbody').innerHTML = $('#mfields').innerHTML = '';
});
if (couple) render();
