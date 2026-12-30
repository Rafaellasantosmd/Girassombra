// Tela para montar o jeito do site em etapas: visualizador de um lado, escolhas do outro. Tudo vale na hora.
import { $, animar, avisar, botao, criar, memoria, vibrar } from "./base.js";
import { PADRAO, aoMudar, mascoteAtual, prefs } from "./preferencias.js";
import { desenharCenas, pecasDeCores, pecasDoCenario, pecasDoMascote, pecasDoOnibus, sincronizar } from "./ajustes.js";
import { aoEntrar, ir } from "./telas.js";

const CHAVE = "girassombra:montar"; // "pendente" até a pessoa terminar ou pular
const CHAVE_CONVITE = "girassombra:convite", VISUAL = ["tema", "cenario", "mascote", "onibus", "faixa", "corFaixa", "letreiro", "letra", "cantos"];
const ETAPAS = [
  { nome: "Mascote", titulo: "Quem vai com você?", pecas: pecasDoMascote },
  { nome: "Cores", titulo: "Escolha as cores", pecas: pecasDeCores },
  { nome: "Cenário", titulo: "Escolha o lugar", pecas: pecasDoCenario },
  { nome: "Ônibus", titulo: "Monte o seu ônibus", pecas: pecasDoOnibus },
];

let etapa = 0, primeiraVez = false, vindoDoSite = false;
const paineis = [], partes = {};
const inicio = () => location.pathname + location.search;

/** Uma tela do site em miniatura. É só para ver, então fica fora do teclado e do leitor de tela. */
function montarVisualizador() {
  const flor = criar("img", { alt: "", width: 92, height: 100 }), fala = criar("p"), balao = criar("p", { class: "mini-balao" });
  const atualizar = (v) => {
    const m = mascoteAtual(v);
    for (const el of [flor, fala, balao]) el.hidden = !m;
    if (!m) return;
    flor.src = m.imagens.direita;
    fala.textContent = m.falas.direito;
    balao.textContent = m.falas.inicio;
  };
  aoMudar(atualizar);
  atualizar(prefs());
  return criar("div", { class: "mini", "aria-hidden": "true", inert: true },
    criar("div", { class: "topo" },
      criar("p", { class: "mini-titulo" }, "De que lado eu sento?"),
      criar("div", { class: "mini-cena" }, criar("div", { class: "cena" }), balao)),
    criar("div", { class: "mini-corpo" },
      criar("p", { class: "mini-campo" }, criar("b", { class: "placa" }, "513"), "Linha do ônibus"),
      criar("p", { class: "principal" }, "Ver o melhor lado"),
      criar("div", { class: "topo mini-resposta" }, criar("p", { class: "mini-titulo" }, "Sente do lado direito"), criar("div", { class: "fala" }, flor, fala))));
}

function montarTela() {
  partes.conta = criar("p", { class: "montar-conta" });
  partes.barra = criar("div", { class: "montar-barra", "aria-hidden": "true" }, ...ETAPAS.map(() => criar("i")));
  partes.sair = botao({ class: "montar-sair" }, pular);
  partes.titulo = criar("h1", { id: "titulo-montar", tabindex: "-1" });
  partes.painel = criar("div", { class: "montar-painel" });
  partes.voltar = botao({ class: "secundario" }, () => history.back(), "Voltar");
  partes.proximo = botao({ class: "principal" }, avancar);
  $("conteudo").append(criar("section", { id: "tela-montar", "aria-labelledby": "titulo-montar", hidden: true },
    criar("div", { class: "montar-topo" }, partes.conta, partes.barra, partes.sair),
    montarVisualizador(),
    criar("div", { class: "montar-escolhas" }, partes.titulo, partes.painel),
    criar("div", { class: "montar-rodape" }, partes.voltar, partes.proximo)));
}

/* ---------- etapas ---------- */
// Cada etapa é um passo no histórico. passos diz quantos existem desde que a tela abriu.
const passos = () => history.state?.montar ?? 0;
function entrar(endereco) {
  const antes = etapa, nova = Math.min(ETAPAS.length, Math.max(1, Number(endereco.split("/")[1]) || 1)) - 1;
  etapa = nova;
  const { nome, titulo, pecas } = ETAPAS[etapa], ultima = etapa === ETAPAS.length - 1;
  if (!paineis[etapa]) {
    paineis[etapa] = criar("div", {}, ...pecas());
    partes.painel.append(paineis[etapa]);
    sincronizar();
  }
  paineis.forEach((p, i) => { p.hidden = i !== etapa; });
  $("tela-montar").dataset.etapa = etapa + 1;
  partes.conta.textContent = `Etapa ${etapa + 1} de ${ETAPAS.length}: ${nome}`;
  [...partes.barra.children].forEach((x, i) => x.toggleAttribute("data-feita", i <= etapa));
  partes.titulo.textContent = titulo;
  partes.titulo.setAttribute("aria-description", partes.conta.textContent);
  partes.sair.textContent = primeiraVez ? "Pular" : "Fechar";
  partes.voltar.hidden = !passos();
  partes.proximo.textContent = ultima ? "Pronto" : "Próximo";
  desenharCenas();
  if (antes === nova) return;
  scrollTo(0, 0);
  partes.titulo.focus({ preventScroll: true });
  animar(paineis[etapa], "surge");
}
function avancar() {
  vibrar();
  if (etapa === ETAPAS.length - 1) { terminar(); return; }
  history.pushState({ montar: passos() + 1 }, "", `#montar/${etapa + 2}`);
  ir(location.hash);
}

/* ---------- saída ---------- */
/** Volta ao começo da tela no histórico e troca aquele endereço, para o voltar do celular não cair em uma etapa. */
function sair(destino) {
  const trocar = (e) => { e?.stopImmediatePropagation(); history.replaceState(null, "", destino); ir(location.hash); };
  memoria.gravar(CHAVE, "visto");
  if (!passos()) { trocar(); return; }
  addEventListener("popstate", trocar, { capture: true, once: true });
  history.go(-passos());
}
function terminar() {
  sair(inicio());
  avisar("Pronto, ficou com a sua cara. Para mudar, abra Ajustes.");
}
function pular() {
  vibrar(6);
  if (primeiraVez) { sair(inicio()); /* o convite embaixo do botão já diz onde montar */ if ($("convite-montar").hidden) avisar("Tudo certo. Dá para montar depois, em Ajustes, “Deixe do seu jeito”."); return; }
  if (vindoDoSite) { memoria.gravar(CHAVE, "visto"); history.go(-passos() - 1); return; }
  sair(`${inicio()}#ajustes`);
}

/* ---------- começo ---------- */
/** Guarda os desenhos do mascote escolhido, para a resposta sair com ele mesmo sem internet. */
let guardado = "";
function buscarPoses() {
  const m = mascoteAtual();
  if (!m || m.id === guardado) return;
  guardado = m.id;
  for (const src of Object.values(m.imagens)) new Image().src = src;
}

/** Chamar depois de prepararAjustes() e antes de comecar(). */
export function prepararMontar() {
  montarTela();
  aoEntrar("montar", entrar);
  aoMudar(() => { if (!$("tela-montar").hidden) buscarPoses(); });
  addEventListener("load", () => setTimeout(buscarPoses, 1500));
  document.querySelectorAll('a[href="#montar"]').forEach((a) => a.addEventListener("click", () => { primeiraVez = false; vindoDoSite = true; }));
  // Convite na tela inicial: só para quem ainda está no visual original e não dispensou.
  const convidar = (v = prefs()) => { $("convite-montar").hidden = memoria.ler(CHAVE_CONVITE) === false || VISUAL.some((k) => v[k] !== PADRAO[k]); };
  $("convite-nao").addEventListener("click", () => { vibrar(6); memoria.gravar(CHAVE_CONVITE, false); $("convite-montar").hidden = true; avisar("Tudo bem. Se mudar de ideia, está em Ajustes, “Deixe do seu jeito”."); });
  aoMudar(convidar);
  convidar();

  // Só na primeira visita, que o começo do index.html percebe. Se a página demorou e a pessoa já está escrevendo, não interrompe.
  const raiz = document.documentElement, ocupada = document.activeElement?.matches("input,button") || $("busca-linha").value;
  try { primeiraVez = localStorage.getItem(CHAVE) === "pendente"; } catch { /* sem memória, a tela fica só em Ajustes */ }
  if (raiz.hasAttribute("data-novo") && !ocupada) history.replaceState(null, "", "#montar");
  raiz.removeAttribute("data-novo");
}
