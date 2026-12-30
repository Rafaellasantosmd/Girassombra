// Viagens guardadas: lista com a resposta de agora, atalhos no começo do site e ficha de edição.
import { calcularViagem } from "./calculo.js";
import { ICONES, CORES_VIAGEM, corValida, desenharIcone, tintasDaViagem } from "./icones.js";
import { $, abrirFolha, agoraNoRio, avisar, botao, comDesenho, criar, memoria, prepararFolha, texto, vibrar } from "./base.js";
import { carregarViagem } from "./viagem.js";
import { comAgora, escreverLink, lerCaminho, linkDoCaminho } from "./link.js";
import { noRio } from "./horarios.js";
import { abrirSeletor } from "./seletor.js";
import { aoEntrar, ir } from "./telas.js";

const CHAVE = "girassombra:viagens", LIMITE = 30;
const LADOS = { esquerdo: "Lado esquerdo", direito: "Lado direito", "tanto-faz": "Tanto faz", "sem-sol": "Sem sol" };
const ehHora = (h) => typeof h === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

/** Aceita dado antigo ou colado e devolve só o que serve. */
export function validarViagens(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.filter((t) => t && typeof t === "object" && t.viagem && typeof t.viagem === "object").slice(0, LIMITE).map((t, i) => ({
    id: `v${Date.now().toString(36)}${i}`, nome: texto(t.nome ?? "", 40) || "Viagem", resumo: texto(t.resumo ?? "", 160),
    icone: Object.hasOwn(ICONES, t.icone) ? t.icone : "estrela", cor: corValida(t.cor) ? t.cor : "azul", viagem: t.viagem,
    ...(Array.isArray(t.nomes) && t.nomes.length === 2 && { nomes: t.nomes.map((n) => texto(n, 120)) }), ...(ehHora(t.hora) && { hora: t.hora }),
  }));
}
let viagens = validarViagens(memoria.ler(CHAVE));
export const todas = () => viagens;
/** A mesma viagem pode estar guardada em horários diferentes. Prefere a da hora pedida. */
export function igual(viagem, hora) {
  const v = JSON.stringify(viagem), iguais = viagens.filter((t) => JSON.stringify(t.viagem) === v);
  return iguais.find((t) => t.hora === hora) ?? iguais[0];
}
const repetida = (t) => viagens.some((x) => x.id !== t.id && x.hora === t.hora && JSON.stringify(x.viagem) === JSON.stringify(t.viagem));
/** Nome e cores da viagem guardada, para o mapa. null se não está guardada. */
export function corDa(viagem, hora) {
  const t = igual(viagem, hora);
  return t ? { nome: t.nome, ...tintasDaViagem(t.cor) } : null;
}
const ouvintes = [];
export const aoMudarViagens = (f) => { ouvintes.push(f); };
function guardar(lista) {
  viagens = lista;
  memoria.gravar(CHAVE, viagens);
  listar();
  for (const f of ouvintes) f();
}
/** Junta as que ainda não existem. Devolve quantas entraram. */
export function acrescentar(novas) {
  const antes = viagens.length;
  guardar([...viagens, ...novas.filter((t) => !repetida(t))].slice(0, LIMITE));
  return viagens.length - antes;
}
export const apagarTodas = () => { const antes = viagens; guardar([]); return () => guardar(antes); };

/** Quando responder: agora, ou na próxima vez que der a hora de sempre. */
function quando(t) {
  const agora = agoraNoRio();
  if (!t.hora) return agora;
  const hoje = `${agora.slice(0, 10)}T${t.hora}`;
  return hoje >= agora ? hoje : `${agoraNoRio(864e5).slice(0, 10)}T${t.hora}`;
}

async function responder(t, caixa, resumo) {
  let lado = "", frase;
  // A busca por endereço usa um serviço voluntário, então só consulta quando a pessoa abre.
  if (t.viagem.modo === "caminho") { caixa.textContent = `Ver os ônibus ${t.hora ? `das ${t.hora}` : "de agora"}`; return; }
  try {
    const m = await carregarViagem(t.viagem, t), local = quando(t);
    if (m) {
      lado = calcularViagem(m.pontos, noRio(local)).lado;
      // O nome do destino pode ter sido corrigido nos dados depois que a viagem foi guardada.
      t.resumo = resumo.textContent = texto(m.texto, 160);
      frase = `${LADOS[lado]} ${t.hora ? `às ${t.hora}` : "agora"}`;
    } else frase = "Mudou nos dados, escolha de novo";
  } catch { frase = "Sem internet para calcular"; }
  caixa.textContent = frase;
  caixa.dataset.lado = lado;
}

async function abrir(t) {
  vibrar();
  if (t.viagem.modo === "caminho") {
    const h = comAgora(linkDoCaminho(t.viagem, quando(t)), !t.hora);
    if (lerCaminho(h)) ir(h); else avisar("Esta viagem veio com erro. Procure de novo e guarde outra vez.");
    return;
  }
  let m = null;
  try { m = await carregarViagem(t.viagem, t); } catch { avisar("Não deu para abrir esta viagem. Confira a internet e tente de novo."); return; }
  if (!m) { avisar("Esta viagem mudou nos dados da Prefeitura. Procure de novo e guarde outra vez."); ir("#"); return; }
  // Os pontos podem ter mudado de posição na linha. Sem acertar aqui, a resposta não saberia que já está guardada.
  if (JSON.stringify(m.viagem) !== JSON.stringify(t.viagem)) guardar(viagens.map((x) => (x === t ? { ...t, viagem: m.viagem } : x)));
  ir(comAgora(escreverLink(m.viagem, quando(t), m.nomes), !t.hora));
}

/** Quadradinho com o ícone na cor da viagem. */
export function ladrilho(icone, cor) {
  const l = comDesenho(desenharIcone(icone), "ladrilho"), t = tintasDaViagem(cor);
  Object.assign(l.style, { background: t.cor, color: t.tinta });
  return l;
}
function cartao(t, editavel) {
  const resposta = criar("span", { class: "resposta-curta" }, "Calculando…");
  const resumo = criar("small", {}, t.resumo);
  const partes = editavel ? [criar("b", {}, t.nome), resumo, resposta] : [criar("b", {}, t.nome), resposta];
  const b = botao({ class: "ir" }, () => abrir(t), ladrilho(t.icone, t.cor), criar("span", {}, ...partes));
  responder(t, resposta, resumo);
  return criar("li", {}, b, ...(editavel ? [botao({ class: "editar", id: `editar-${t.id}`, "aria-label": `Editar ${t.nome}` }, () => abrirFicha(t), "Editar")] : []));
}
function listar() {
  $("atalhos").hidden = !viagens.length;
  $("lista-atalhos").replaceChildren(...viagens.slice(0, 6).map((t) => cartao(t, false)));
  $("sem-viagens").hidden = viagens.length > 0;
  $("lista-viagens").replaceChildren(...viagens.map((t) => cartao(t, true)));
}

/* ---------- ficha ---------- */
let emEdicao = null, cor = "azul"; // cor: nome da lista ou "#rrggbb"
const marcado = (nome) => document.querySelector(`input[name="ficha-${nome}"]:checked`)?.value;
/** Viagem nova já vem com uma cor que as outras não usam. */
const corLivre = () => ["azul", ...Object.keys(CORES_VIAGEM)].find((c) => !viagens.some((t) => t.cor === c)) ?? "azul";
function mostrarPrevia() {
  $("ficha-previa").replaceChildren(ladrilho(marcado("icone"), cor));
  const livre = !Object.hasOwn(CORES_VIAGEM, cor);
  $("ficha-outra-cor").setAttribute("aria-pressed", livre);
  $("ficha-outra-cor").querySelector(".cor-bola").style.background = livre ? cor : "";
  $("ficha-outra-cor-nome").textContent = livre ? cor.toUpperCase() : "Qualquer uma";
}
function porCor(c) {
  cor = c;
  for (const x of document.querySelectorAll('input[name="ficha-cor"]')) x.checked = x.value === c;
  mostrarPrevia();
}
export function abrirFicha(t) {
  emEdicao = t;
  const nova = !viagens.includes(t);
  $("ficha-titulo").textContent = nova ? "Guardar esta viagem" : "Editar viagem";
  $("ficha-nome").value = t.nome;
  $("ficha-hora").value = t.hora ?? "";
  $("ficha-resumo").textContent = t.resumo;
  document.querySelector(`input[name="ficha-icone"][value="${t.icone}"]`).checked = true;
  porCor(t.cor);
  $("ficha-erro").hidden = true;
  $("ficha-mais").hidden = nova;
  $("ficha-subir").disabled = viagens.indexOf(t) < 1;
  abrirFolha($("ficha"));
}
/** @param {string} [hora] se a pessoa consultou outro horário, ele já vem preenchido */
export const novaFicha = (m, hora) => abrirFicha({ id: `v${Date.now().toString(36)}`, nome: "", resumo: texto(m.texto, 160), icone: "estrela", cor: corLivre(), viagem: m.viagem, ...(m.viagem.modo !== "caminho" && { nomes: m.nomes }), ...(hora && { hora }) });

export function prepararViagens() {
  const op = (nome, id, rotulo, desenho) => criar("label", { class: "amostra" }, criar("input", { type: "radio", name: `ficha-${nome}`, id: `ficha-${nome}-${id}`, value: id }), comDesenho(desenho, "desenho"), criar("span", { class: "nome" }, rotulo));
  $("ficha-icones").append(...Object.entries(ICONES).map(([id, [n]]) => op("icone", id, n, desenharIcone(id))));
  $("ficha-cores").append(...Object.entries(CORES_VIAGEM).map(([id, [n, c]]) => op("cor", id, n, `<svg viewBox="0 0 44 44" width="40" height="40"><circle cx="22" cy="22" r="19" fill="${c}"/></svg>`)));
  prepararFolha($("ficha"));
  $("ficha-form").addEventListener("change", (e) => { if (e.target.name === "ficha-cor") porCor(e.target.value); else mostrarPrevia(); });
  $("ficha-outra-cor").addEventListener("click", () => abrirSeletor("corFaixa", "Cor da viagem", { cor: tintasDaViagem(cor).cor, aoUsar: porCor }));
  const fechar = (lista, aviso, acao) => { $("ficha").close(); guardar(lista); avisar(aviso, acao); };
  $("ficha-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const { hora, ...resto } = emEdicao, nova = !viagens.includes(emEdicao);
    const pronta = { ...resto, nome: texto($("ficha-nome").value, 40) || "Viagem", icone: marcado("icone"), cor, ...(ehHora($("ficha-hora").value) && { hora: $("ficha-hora").value }) };
    if (repetida(pronta)) {
      $("ficha-erro").textContent = pronta.hora ? `Esta viagem já está guardada para as ${pronta.hora}. Escolha outra hora.` : "Esta viagem já está guardada sem hora. Escolha uma hora para esta.";
      $("ficha-erro").hidden = false;
      $("ficha-hora").focus();
      return;
    }
    vibrar(15);
    fechar(nova ? [pronta, ...viagens].slice(0, LIMITE) : viagens.map((t) => (t === emEdicao ? pronta : t)), nova ? `“${pronta.nome}” guardada.` : "Viagem atualizada.");
  });
  $("ficha-outra-hora").addEventListener("click", () => {
    const { hora, ...t } = emEdicao;
    $("ficha").close();
    abrirFicha({ ...t, id: `v${Date.now().toString(36)}`, cor: corLivre() });
    $("ficha-hora").focus();
  });
  $("ficha-subir").addEventListener("click", () => {
    const i = viagens.indexOf(emEdicao), lista = [...viagens];
    [lista[i - 1], lista[i]] = [lista[i], lista[i - 1]];
    fechar(lista, `${emEdicao.nome} subiu.`);
  });
  $("ficha-apagar").addEventListener("click", () => {
    const antes = viagens;
    fechar(viagens.filter((t) => t !== emEdicao), `${emEdicao.nome} foi apagada.`, { rotulo: "Desfazer", fazer: () => { guardar(antes); $("titulo-viagens").focus(); } });
  });
  // A resposta depende da hora, então refaz a conta quando a pessoa volta para a tela.
  aoEntrar("buscar", listar);
  aoEntrar("viagens", listar);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) listar(); });
}
