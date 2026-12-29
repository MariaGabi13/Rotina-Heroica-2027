// Planejamento anual 2027 — módulo complementar, sem alterar os módulos existentes.
const HEROICA_DEFAULT = {
  pillars: [
    {name:"Vida profissional", objective:"Conquistar autonomia para conduzir projetos de calibração e análises de emissões."},
    {name:"Faculdade e TCC", objective:"Ser aprovada em todas as disciplinas e deixar o TCC pronto para a defesa no início de 2028."},
    {name:"Vida financeira", objective:"Avançar na formação da entrada da casa e manter a organização financeira do casal."},
    {name:"Viagem de 2028", objective:"Preparar financeiramente e logisticamente a viagem à Europa em julho de 2028."},
    {name:"Formação intelectual", objective:"Construir uma formação humanista sólida em filosofia, literatura, artes, religião, raciocínio e escrita."},
    {name:"Saúde e autocuidado", objective:"Cuidar da saúde, alimentação, pele, cabelo e manter o Pilates com constância."},
    {name:"Vida espiritual", objective:"Crescer na santidade e nas virtudes, aprofundando a oração, a Escritura e a vida sacramental."},
    {name:"Relacionamentos e vida pessoal", objective:"Cultivar um relacionamento saudável, lazer equilibrado e descanso."}
  ],
  quarters: [
    {name:"1º trimestre · Fundamentos", projects:["Formação técnica: fundamentos de motores Otto, combustão e emissões","Desempenho acadêmico: calendário, provas e estrutura de estudos","Organização financeira e casa: orçamento, entrada e custos"], notes:"Construir bases realistas e organizar o que precisa de atenção."},
    {name:"2º trimestre · Consistência e aprofundamento", projects:["Aplicação profissional: injeção, ignição, estratégias e análise de testes","Formação intelectual: filosofia antiga e medieval, literatura e artes","Formação espiritual: Bíblia, Lectio Divina, virtudes e fé católica"], notes:"Aprofundar o que foi iniciado sem aumentar excessivamente a carga."},
    {name:"3º trimestre · Desenvolvimento e execução", projects:["Desenvolvimento do TCC: escopo, fundamentação, modelo e simulações MATLAB","Preparação da viagem de 2028: idiomas, roteiro, orçamento e reservas","Saúde e autocuidado: Pilates, alimentação, pele e cabelo"], notes:"Transformar os fundamentos em entregas e preparação concreta."},
    {name:"4º trimestre · Consolidação", projects:["Conclusão do TCC: simulações, análise, texto e apresentação","Autonomia profissional: estratégias, investigações e participação nos projetos","Vida pessoal e relacionamentos: comunicação, lazer, descanso e revisão anual"], notes:"Concluir o que é prioritário e preparar a transição para 2028."}
  ],
  habits: [
    {name:"Estudo técnico do trabalho", frequency:2, unit:"vezes por semana", detail:"Sessões de 30–40 min; podem acontecer no trabalho."},
    {name:"Leitura", frequency:3, unit:"vezes por semana", detail:"20–30 min, sem obrigação de dias fixos."},
    {name:"Estudo humanístico", frequency:1, unit:"vez por semana", detail:"40–50 min; registrar fichamento quando fizer sentido."},
    {name:"Francês", frequency:2, unit:"vezes por semana", detail:"20–30 min, com foco em escuta e conversação."},
    {name:"Italiano", frequency:1, unit:"vez por semana", detail:"20–30 min, voltado à viagem."},
    {name:"Pilates", frequency:2, unit:"vezes por semana", detail:"Segunda e sexta, 17h–18h."},
    {name:"Bíblia", frequency:3, unit:"vezes por semana", detail:"Seguir o plano sem tentar compensar dias perdidos."},
    {name:"Meditação litúrgica", frequency:2, unit:"vezes por semana", detail:"Pode coincidir com a leitura bíblica."},
    {name:"Lectio Divina", frequency:1, unit:"vez por semana", detail:"Sem dia fixo."},
    {name:"Meditações em áudio", frequency:2, unit:"vezes por semana", detail:"Podem complementar outras práticas."}
  ],
  weekly: [
    {day:"Segunda", title:"Trabalho · Pilates · faculdade", detail:"Sem tarefas extras planejadas."},
    {day:"Terça", title:"Trabalho · terapia quinzenal ou tempo flexível · faculdade", detail:"Terapia online quinzenal, 16h–17h, no estacionamento da faculdade."},
    {day:"Quarta", title:"Janela principal de desenvolvimento antes da aula", detail:"Escolher uma sessão conforme a necessidade da semana: técnica, intelectual ou idioma."},
    {day:"Quinta", title:"Trabalho · faculdade", detail:"Dia mais apertado; não adicionar obrigações."},
    {day:"Sexta", title:"Trabalho · Pilates", detail:"Noite livre."},
    {day:"Sábado", title:"Organização da casa pela manhã", detail:"Estudo apenas opcional; reservar espaço para lazer."},
    {day:"Domingo", title:"Missa · relacionamento · descanso", detail:"Planejamento semanal de 15–20 min, sem transformar o domingo em dia de tarefas."}
  ],
  review: ["Conferir compromissos de trabalho e faculdade","Verificar provas, trabalhos e prazos","Escolher até três prioridades da semana","Distribuir hábitos por frequência, sem fixar todos os dias","Considerar Missa, lazer, relacionamento e descanso","Verificar necessidades de alimentação e organização da casa"],
  reviewChecks: {}
};
let heroicaData = null, heroicaLoadedFor = null, heroicaBusy = false;
let heroicaTab = "visao";
const cloneHeroica = () => JSON.parse(JSON.stringify(HEROICA_DEFAULT));
const hEsc = v => esc(v);
function ensureHeroica() {
  heroicaData ??= cloneHeroica();
  for (const k of ["pillars","quarters","habits","weekly","review"]) if (!Array.isArray(heroicaData[k])) heroicaData[k] = cloneHeroica()[k];
  if (!heroicaData.reviewChecks || typeof heroicaData.reviewChecks !== "object") heroicaData.reviewChecks = {};
}
async function loadHeroica(force=false) {
  if (!user || !couple || heroicaBusy) return;
  if (!force && heroicaLoadedFor === user.id && heroicaData) { drawHeroica(); return; }
  heroicaBusy = true;
  try {
    const {data,error}=await db.from("life_plans").select("data").eq("user_id",user.id).maybeSingle();
    if (error) throw error;
    heroicaData = data?.data ?? cloneHeroica();
    ensureHeroica();
    heroicaLoadedFor=user.id;
    drawHeroica();
  } catch(e) {
    $("#heroicaBody").innerHTML='<p class="hint">Não foi possível carregar o planejamento. Verifique se a migração SQL foi executada no Supabase.</p>';
    console.error(e);
  } finally { heroicaBusy=false; }
}
async function saveHeroica() {
  if (!user || !couple) return;
  ensureHeroica();
  const {error}=await db.from("life_plans").upsert({user_id:user.id,couple_id:couple,data:heroicaData},{onConflict:"user_id"});
  if (error) { alert("Não foi possível salvar. Verifique se a migração SQL foi executada: "+error.message); return; }
  $("#heroicaStatus").textContent="Planejamento salvo.";
}
function drawHeroica() {
  if (!heroicaData) return;
  const d=heroicaData;
  $("#heroicaBody").innerHTML = `
    <div class="heroica-tabs">
      <button data-htab="visao" aria-pressed="${heroicaTab==="visao"}">Visão anual</button>
      <button data-htab="trimestres" aria-pressed="${heroicaTab==="trimestres"}">Trimestres</button>
      <button data-htab="habitos" aria-pressed="${heroicaTab==="habitos"}">Frequência dos hábitos</button>
      <button data-htab="semana" aria-pressed="${heroicaTab==="semana"}">Ritmo semanal</button>
    </div>
    ${heroicaTab==="visao" ? `
      <p class="hint">O ano tem oito pilares. O objetivo é avançar com equilíbrio, não fazer tudo ao mesmo tempo.</p>
      <div class="heroica-grid">${d.pillars.map((p,i)=>`<article class="heroica-card"><small>Pilar ${i+1}</small><h3>${hEsc(p.name)}</h3><p>${hEsc(p.objective)}</p><button data-hpillar="${i}">Editar</button></article>`).join("")}</div>
    ` : ""}
    ${heroicaTab==="trimestres" ? d.quarters.map((q,i)=>`
      <article class="heroica-quarter"><h3>${hEsc(q.name)}</h3><p class="hint">${hEsc(q.notes||"")}</p><ol>${q.projects.map((p,j)=>`<li>${hEsc(p)} <button data-hproject="${i}:${j}">Editar</button> <button data-hremoveproject="${i}:${j}">Remover</button></li>`).join("")}</ol><button data-haddproject="${i}">Adicionar projeto</button><button data-hquarter="${i}">Editar trimestre</button></article>
    `).join("") : ""}
    ${heroicaTab==="habitos" ? `
      <p class="hint">Metas por frequência, não por dias obrigatórios. A frequência é uma referência semanal flexível.</p>
      ${d.habits.map((h,i)=>`<article class="heroica-line"><div><strong>${hEsc(h.name)}</strong><div class="hint">${Number(h.frequency)||0} ${hEsc(h.unit||"vezes por semana")} · ${hEsc(h.detail||"")}</div></div><div><button data-hhabit="${i}">Editar</button> <button data-hremovehabit="${i}">Excluir</button></div></article>`).join("")}
      <button class="main" data-haddhabit>Adicionar hábito</button>
    ` : ""}
    ${heroicaTab==="semana" ? `
      <p class="hint">Uma semana com dias de intensidades diferentes. Os horários fixos aparecem como referência; as sessões de estudo continuam flexíveis.</p>
      ${d.weekly.map((w,i)=>`<article class="heroica-line"><div><strong>${hEsc(w.day)} — ${hEsc(w.title)}</strong><div class="hint">${hEsc(w.detail||"")}</div></div><button data-hweek="${i}">Editar</button></article>`).join("")}
      <h3>Revisão semanal · domingo (15–20 min)</h3>
      ${d.review.map((x,i)=>`<label class="heroica-check"><input type="checkbox" data-hreview="${i}" ${d.reviewChecks[i] ? "checked" : ""}> ${hEsc(x)}</label>`).join("")}
      <p><button data-hreviewreset>Desmarcar revisão</button></p>
    ` : ""}
    <p class="heroica-save"><button class="main" data-hsave>Salvar alterações</button> <span id="heroicaStatus" class="hint"></span></p>`;
}
$("#menu").insertAdjacentHTML("beforeend",'<button data-page="planejamento">Planejamento 2027</button>');
$("#content").insertAdjacentHTML("beforeend",'<section class="page" id="p-planejamento"><h2>Planejamento 2027</h2><p class="hint">Uma visão integrada dos pilares, projetos trimestrais, hábitos e ritmo semanal.</p><div id="heroicaBody"><p class="hint">Abra esta seção para carregar seu planejamento.</p></div></section>');
$("#heroicaBody").addEventListener("change", e => {
  const i = e.target.dataset.hreview;
  if (i === undefined) return;
  heroicaData.reviewChecks[i] = e.target.checked;
  const status = $("#heroicaStatus");
  if (status) status.textContent = "Revisão alterada. Salve para manter o progresso.";
});
$("#app").addEventListener("click",async e=>{
  const t=e.target.dataset;
  if(t.page==="planejamento") await loadHeroica();
  if(t.htab){heroicaTab=t.htab;drawHeroica();}
  if(t.hsave) await saveHeroica();
  if(t.hpillar!==undefined){
    const p=heroicaData.pillars[Number(t.hpillar)];
    const name=prompt("Nome do pilar:",p.name); if(name===null)return;
    const objective=prompt("Objetivo anual:",p.objective); if(objective===null)return;
    p.name=name.trim()||p.name;p.objective=objective.trim();drawHeroica();
  }
  if(t.hquarter!==undefined){
    const q=heroicaData.quarters[Number(t.hquarter)],notes=prompt("Foco deste trimestre:",q.notes||"");
    if(notes!==null){q.notes=notes;drawHeroica();}
  }
  if(t.haddproject!==undefined){
    const name=prompt("Nome do novo projeto trimestral:");if(name?.trim()){heroicaData.quarters[Number(t.haddproject)].projects.push(name.trim());drawHeroica();}
  }
  if(t.hproject!==undefined){
    const [i,j]=t.hproject.split(":").map(Number),q=heroicaData.quarters[i],name=prompt("Editar projeto:",q.projects[j]);
    if(name?.trim()){q.projects[j]=name.trim();drawHeroica();}
  }
  if(t.hremoveproject!==undefined){
    const [i,j]=t.hremoveproject.split(":").map(Number);
    if(confirm("Remover este projeto do trimestre?")){heroicaData.quarters[i].projects.splice(j,1);drawHeroica();}
  }
  if("haddhabit" in t){
    const name=prompt("Nome do hábito:");if(!name?.trim())return;
    const freq=Number(prompt("Quantas vezes por semana?", "1"));if(!Number.isInteger(freq)||freq<1||freq>7)return alert("Informe uma frequência de 1 a 7.");
    const detail=prompt("Observação ou duração (opcional):")||"";
    heroicaData.habits.push({name:name.trim(),frequency:freq,unit:freq===1?"vez por semana":"vezes por semana",detail});drawHeroica();
  }
  if(t.hhabit!==undefined){
    const h=heroicaData.habits[Number(t.hhabit)],name=prompt("Nome do hábito:",h.name);if(name===null)return;
    const freq=Number(prompt("Frequência semanal (1 a 7):",String(h.frequency)));if(!Number.isInteger(freq)||freq<1||freq>7)return alert("Informe uma frequência de 1 a 7.");
    const detail=prompt("Observação:",h.detail||"");if(detail===null)return;
    h.name=name.trim()||h.name;h.frequency=freq;h.unit=freq===1?"vez por semana":"vezes por semana";h.detail=detail;drawHeroica();
  }
  if(t.hremovehabit!==undefined&&confirm("Excluir este hábito do planejamento?")){heroicaData.habits.splice(Number(t.hremovehabit),1);drawHeroica();}
  if(t.hweek!==undefined){
    const w=heroicaData.weekly[Number(t.hweek)],title=prompt("Resumo do dia:",w.title);if(title===null)return;
    const detail=prompt("Detalhes e compromissos:",w.detail||"");if(detail===null)return;
    w.title=title;w.detail=detail;drawHeroica();
  }
  if("hreviewreset" in t){heroicaData.reviewChecks={};drawHeroica();}
});
db.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT"){heroicaData=null;heroicaLoadedFor=null;$("#heroicaBody").innerHTML="";}});
