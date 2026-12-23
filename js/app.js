const $ = s => document.querySelector(s);
const db = supabase.createClient(CONFIG.url, CONFIG.key);
let user, couple, members = [], goals = [], view = 'all', channel;

const status = t => $('#sync').textContent = t;
const show = id => ['auth','space','app'].forEach(s => $('#'+s).hidden = s !== id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
async function run(query, ok = '') {
  status('Salvando…');
  const { data, error } = await query;
  if (error) { status('Erro ao sincronizar'); alert(error.message); throw error; }
  status(ok); return data;
}

async function start(session) {
  user = session?.user;
  $('#out').hidden = !user;
  if (channel) { db.removeChannel(channel); channel = null; }
  if (!user) { goals = []; members = []; $('#goals').innerHTML = ''; return show('auth'); }
  const mine = await run(db.from('couple_members').select('couple_id').eq('user_id', user.id).maybeSingle());
  if (!mine) return show('space');
  couple = mine.couple_id;
  show('app');
  channel = db.channel('goals').on('postgres_changes', { event: '*', schema: 'public', table: 'goals' }, load)
    .subscribe(s => { if (s === 'SUBSCRIBED') load(); else status('Sem conexão'); });
  await load();
}

async function load() {
  members = await run(db.from('couple_members').select('user_id, profiles(name)').eq('couple_id', couple));
  goals = await run(db.from('goals').select('*').eq('couple_id', couple).order('created_at'), 'Salvo');
  const select = $('#goal').assignee_id, chosen = select.value;
  select.innerHTML = '<option value="">Compartilhada</option>' +
    members.map(m => `<option value="${m.user_id}">${esc(m.profiles.name || 'Sem nome')}</option>`).join('');
  select.value = chosen;
  render();
}

function render() {
  const list = goals.filter(g => view === 'all' || (view === 'me' ? g.assignee_id === user.id : g.assignee_id && g.assignee_id !== user.id));
  const active = list.filter(g => g.status !== 'Cancelada');
  const avg = active.length ? Math.round(active.reduce((s, g) => s + g.progress, 0) / active.length) : 0;
  $('#summary').innerHTML = `<h2>Progresso: ${avg}%</h2><progress max="100" value="${avg}"></progress>`;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  $('#goals').innerHTML = list.map(g => `<article><h3>${esc(g.name)}</h3>
    <p>${esc(g.area)}. ${esc(g.status)}${g.due_date ? '. Prazo: ' + g.due_date.split('-').reverse().join('/') : ''}</p>
    <p>${esc(g.why)}</p><p>${esc(g.indicator)}</p>
    <progress max="100" value="${g.progress}"></progress>
    <button data-edit="${g.id}">Editar</button> <button data-del="${g.id}">Excluir</button></article>`).join('')
    || '<p>Nenhuma meta aqui. Abra “Criar ou editar meta” para começar.</p>';
}

$('#login').onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const creds = { email: f.email, password: f.password };
  if (e.submitter.value === 'up') {
    const d = await run(db.auth.signUp({ ...creds, options: { data: { name: f.name }, emailRedirectTo: location.href.split('#')[0] } }));
    if (!d.session) alert('Confirme o cadastro pelo e-mail e depois entre.');
  } else await run(db.auth.signInWithPassword(creds));
};
$('#forgot').onclick = async () => {
  const email = $('#login').email.value;
  if (!email) return alert('Preencha o e-mail.');
  await run(db.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] }));
  alert('Verifique seu e-mail.');
};
$('#out').onclick = () => db.auth.signOut();
for (const [id, fn, arg, field] of [['create','create_couple','couple_name','name'], ['join','accept_invite','token','token']])
  $('#'+id).onsubmit = async e => {
    e.preventDefault();
    await run(db.rpc(fn, { [arg]: e.target.elements[field].value.trim() }));
    start((await db.auth.getSession()).data.session);
  };
$('#invite').onclick = async () => prompt('Envie este código (vale 3 dias, uso único):', await run(db.rpc('create_invite')));
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { view = b.dataset.view; render(); });

let version; // evita sobrescrever a edição da outra pessoa
$('#goal').onreset = e => { e.target.elements.id.value = ''; $('#editor').open = false; };
$('#goal').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, { id, ...g } = Object.fromEntries(new FormData(f));
  g.assignee_id ||= null; g.due_date ||= null; g.progress = Number(g.progress);
  if (!id) await run(db.from('goals').insert({ ...g, couple_id: couple }), 'Salvo');
  else {
    const saved = await run(db.from('goals').update(g).eq('id', id).eq('updated_at', version).select(), 'Salvo');
    if (!saved.length) { await load(); return alert('Não foi salvo: a meta mudou ou você não tem permissão. Abra “Editar” novamente.'); }
  }
  f.reset(); load();
};
$('#goals').onclick = async e => {
  const { edit, del } = e.target.dataset;
  if (del && confirm('Excluir esta meta?')) {
    const gone = await run(db.from('goals').delete().eq('id', del).select(), 'Salvo');
    if (!gone.length) alert('Sem permissão para excluir.');
    load();
  }
  if (edit) {
    const g = goals.find(x => x.id === edit), f = $('#goal');
    for (const el of f.elements) if (el.name) el.value = g[el.name] ?? '';
    version = g.updated_at; $('#editor').open = true; f.scrollIntoView();
  }
};
$('#export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(goals, null, 2)], { type: 'application/json' }));
  a.download = 'metas.json'; a.click();
};
addEventListener('offline', () => status('Sem conexão'));
addEventListener('online', () => user && couple && load());

db.auth.onAuthStateChange((event, session) => setTimeout(async () => {
  if (event === 'PASSWORD_RECOVERY') {
    const password = prompt('Nova senha (mínimo 8 caracteres):');
    if (password) await run(db.auth.updateUser({ password }), 'Senha alterada');
  }
  if (event === 'INITIAL_SESSION' || session?.user?.id !== user?.id) start(session);
}));
