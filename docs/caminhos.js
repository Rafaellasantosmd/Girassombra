// Tela "de tal até tal": opções de ônibus, com as trocas e o lado em cada um.
import { calcularViagem, posicaoDoSol } from "./calculo.js";
import { descreverSol } from "./ceu.js";
import { noRio, situacao } from "./horarios.js";
import { comAgora, ehAgora, escreverCaminho, lerCaminho, semAgora, viagemDoCaminho } from "./link.js";
import { abrirMapa, atualizarMapa, fecharMapa, legenda } from "./mapa.js";
import { buscarCaminhos, Cheio, menosSol, solDoCaminho } from "./rotas.js";
import { acharTrecho } from "./viagem.js";
import { $, agoraNoRio, animar, botao, criar, dataBR, diaFalado, repassar, vibrar } from "./base.js";
import { aoEntrar, ir, trocarEndereco } from "./telas.js";
import { abrirFicha, aoMudarViagens, corDa, igual, ladrilho, novaFicha } from "./viagens.js";

const LADOS = { esquerdo: "Sente do lado esquerdo", direito: "Sente do lado direito", "tanto-faz": "Tanto faz o lado", "sem-sol": "Sem sol nessa hora" };
const CURTO = { esquerdo: "esquerdo", direito: "direito", "tanto-faz": "tanto faz", "sem-sol": "sem sol" };
const SEM_HORARIO = "Ainda não há horários para esse dia. Tente uma data mais próxima.";
const relogio = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const local = (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(d).replace(" ", "T");
const minutos = (n) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ""}`);

let abrirResultado, usarLinha, estimar;
/** {de, para, local, agora, visto, endereco, lista}. lista só existe depois que a resposta chega. */
let atual = null, pedido = 0, noMapa = 0, pedidoDeMapa = 0;

/** O endereço da página leva os lugares, para o voltar e o recarregar funcionarem. A localização do aparelho fica de fora. */
const enderecoDe = (de, para, quando, agora) => (de.aqui || para.aqui ? "#caminhos" : comAgora(escreverCaminho(de, para, quando), agora));
export const ehCaminho = (h) => lerCaminho(h) !== null || (h === "#caminhos" && atual !== null);
export function abrirCaminhos(de, para, quando, agora = false) {
  atual = { de, para, local: quando, agora, visto: agoraNoRio(), endereco: enderecoDe(de, para, quando, agora) };
  noMapa = 0;
  ir(atual.endereco);
}

/* ---------- guardar ---------- */
/** null se um dos lugares é a localização do aparelho, que não fica guardada. */
const viagem = () => (atual.de.aqui || atual.para.aqui || !lerCaminho(atual.endereco) ? null : viagemDoCaminho(atual.de, atual.para));
const hora = () => atual.local.slice(11);
function mostrarGuardar() {
  const v = viagem(), t = v && igual(v, hora());
  $("caminhos-acoes").hidden = !v;
  $("caminhos-guardar").setAttribute("aria-pressed", Boolean(t));
  $("caminhos-guardar-texto").textContent = t ? "Guardada" : "Guardar";
  $("caminhos-sem-guardar").hidden = Boolean(v);
  $("caminhos-viagem").hidden = !t;
  $("caminhos-viagem").replaceChildren(...(t ? [ladrilho(t.icone, t.cor), criar("b", {}, t.nome)] : []));
}
function guardar() {
  vibrar();
  const v = viagem(), t = igual(v, hora());
  if (t) abrirFicha(t); else novaFicha({ texto: `De ${atual.de.nome} até ${atual.para.nome}`, viagem: v }, atual.agora ? undefined : hora());
}
function compartilhar() {
  const [dia, h] = atual.local.split("T");
  repassar(`Ônibus de ${atual.de.nome} até ${atual.para.nome}, saindo em ${dataBR(dia)} às ${h}, com o lado que pega menos sol.`, semAgora(atual.endereco));
}
const cores = (cena) => legenda(cena.pedacos.flatMap((p) => p.lados), cena.viagem);
function repintar() {
  mostrarGuardar();
  if (!$("caixa-mapa").closest("#lista-caminhos")) return;
  const cena = cenaDe(atual.lista[noMapa]);
  $("cores-caminho").replaceChildren(...cores(cena));
  atualizarMapa(cena);
}

/* ---------- busca ---------- */
/**
 * A Transitous usa o arquivo de linhas da Prefeitura, que atrasa. Se a linha mudou depois, vale o trajeto do site.
 * Quando a linha não passa mais nesses pontos, avisa em vez de dar um lado errado.
 */
async function corrigir(c) {
  const t = await acharTrecho(c).catch(() => null);
  if (!t) return;
  c.numero = t.linha.numero;
  if (t.m) { c.m = t.m; c.destino = t.destino; c.circular = t.circular; c.pontos = t.m.pontos; c.sol = calcularViagem(t.m.pontos, c.saida); } else if (t.mudou) { c.mudou = true; c.sol = null; }
}
const porQueFalhou = (e) => (e instanceof Cheio ? "O serviço que acha os caminhos está cheio agora. Espere um minuto e tente de novo."
  : !navigator.onLine ? "Você está sem internet. A busca de caminhos precisa dela."
  : "A busca de caminhos não respondeu. Pode ser a sua internet ou o serviço, que é voluntário.");
async function procurar() {
  const este = atual, meu = ++pedido;
  mostrar("carregando");
  try {
    const lista = await buscarCaminhos(este.de, este.para, noRio(este.local));
    await Promise.all(lista.flatMap((c) => c.pernas.filter((p) => p.tipo === "conducao").map(corrigir)));
    for (const c of lista) { c.solMinutos = solDoCaminho(c); c.mudou = c.pernas.some((p) => p.mudou); }
    lista.sort((a, b) => a.mudou - b.mudou);
    if (meu !== pedido) return;
    este.lista = lista;
    noMapa = 0;
    mostrar("pronto");
  } catch (e) {
    console.error(e);
    if (meu === pedido) mostrar("falha", String(e.message).includes("400") ? SEM_HORARIO : porQueFalhou(e));
  }
}

/* ---------- tela ---------- */
/** O dia falado e a faixa envelhecem com a tela aberta. A busca não é refeita sozinha, para não pesar no serviço. */
function mostrarQuando(podeAvisar) {
  const { de, para, local: quando } = atual, [dia, h] = quando.split("T"), s = situacao(atual, agoraNoRio());
  $("caminhos-resumo").textContent = `De ${de.nome} até ${para.nome}, saindo ${diaFalado(dia)} às ${h}`;
  $("caminhos-passou").hidden = !podeAvisar || s === "certa";
  $("caminhos-passou-texto").textContent = s === "renovar" && diaFalado(dia) === "hoje" ? `Esta busca é das ${h}.` : `Esta busca era para ${dataBR(dia).slice(0, 5)} às ${h}.`;
}
function mostrar(estado, motivo) {
  const { lista } = atual;
  soltarMapa();
  mostrarGuardar();
  mostrarQuando(estado !== "carregando");
  $("caminhos-carregando").hidden = estado !== "carregando";
  const vazio = estado === "pronto" && !lista.length;
  $("caminhos-estado").textContent = estado === "carregando" ? "Procurando os caminhos…" : estado === "falha" ? motivo
    : vazio ? "Nenhum ônibus liga esses dois lugares nessa hora. Tente outro horário ou um ponto mais perto de uma rua movimentada."
    : `${lista.length} ${lista.length === 1 ? "caminho" : "caminhos"}. Trem, metrô e VLT ainda não entram.`;
  $("caminhos-de-novo").hidden = estado !== "falha" || motivo === SEM_HORARIO;
  $("caminhos-saidas").hidden = estado === "carregando";
  $("caminhos-saidas-dica").textContent = estado === "falha" || vazio ? "Enquanto isso, dá para usar:" : "Não achou o seu ônibus?";
  const destaque = estado === "pronto" ? menosSol(lista) : null;
  $("lista-caminhos").replaceChildren(...(estado === "pronto" ? lista.map((c, i) => cartao(c, i, c === destaque)) : []));
  if (estado === "pronto" && lista.length) {
    animar($("lista-caminhos"), "surge");
  }
}

/** O primeiro vem aberto. Os outros mostram o que decide a escolha e abrem ao toque. */
function cartao(c, i, destaque) {
  const conducoes = c.pernas.filter((p) => p.tipo === "conducao");
  const dia = local(c.saida).slice(0, 10), outroDia = dia !== atual.local.slice(0, 10);
  c.aberto ??= i === 0;
  const resumo = criar("p", { class: "caminho-lados", hidden: c.aberto && "" }, ...conducoes.map((p) => criar("span", {}, criar("b", { class: "placa" }, p.numero), p.mudou ? "confira" : p.sol ? CURTO[p.sol.lado] : "sem cálculo")));
  const tudo = criar("div", { id: `caminho-tudo-${i}`, hidden: !c.aberto && "" });
  const abrir = botao({ class: "caminho-abrir", "aria-expanded": String(c.aberto), "aria-controls": `caminho-tudo-${i}` }, () => {
    vibrar(6);
    c.aberto = !c.aberto;
    if (!c.aberto && $("caixa-mapa").closest(".caminho") === li) soltarMapa();
    abrir.setAttribute("aria-expanded", c.aberto);
    [tudo.hidden, resumo.hidden] = [!c.aberto, c.aberto];
    if (c.aberto) animar(tudo, "surge");
  }, criar("span", {}, `${relogio.format(c.saida)} às ${relogio.format(c.chegada)}`), criar("span", {}, minutos(c.minutos)));
  const li = criar("li", { class: "caminho", "aria-labelledby": `caminho-${i}` },
    criar("h2", { id: `caminho-${i}` }, abrir),
    criar("p", { class: "dica" }, `${c.trocas ? `${c.trocas} ${c.trocas === 1 ? "troca" : "trocas"}` : "Sem troca"}, ${c.andando} min a pé.`),
    outroDia ? criar("p", {}, criar("b", {}, `Só sai ${diaFalado(dia)}.`)) : "",
    destaque ? criar("p", { class: "etiqueta" }, "Menos sol no total") : "",
    resumo, tudo);
  tudo.append(criar("ol", { class: "pernas" }, ...c.pernas.filter((p) => p.tipo === "conducao" || p.minutos > 0).map((p) => (p.tipo === "andar" ? criar("li", { class: "a-pe" }, `Ande ${p.minutos} min`) : perna(p, conducoes)))),
    botao({ class: "secundario", id: `ver-mapa-${i}`, "aria-expanded": "false" }, () => { vibrar(); if (noMapa === i && !$("caixa-mapa").hidden) { soltarMapa(); } else { porNoMapa(i); } }, "Ver no mapa"));
  return li;
}
function perna(p) {
  const texto = p.mudou ? "Confira antes de ir" : p.sol ? LADOS[p.sol.lado] : "Lado ainda não calculado";
  const b = botao({ class: "perna", disabled: !p.sol }, () => detalhar(p),
    criar("span", { class: "placa" }, p.numero),
    criar("span", {}, criar("b", { "data-lado": p.sol?.lado ?? "" }, texto),
      p.mudou ? criar("span", {}, "Esta linha mudou de trajeto e pode não passar mais aqui.") : "",
      criar("span", {}, `${p.veiculo}${p.circular ? " circular" : p.destino ? ` para ${p.destino}` : ""}`),
      criar("span", {}, `Suba às ${relogio.format(p.saida)} em ${p.de.nome}`),
      criar("span", {}, `Desça às ${relogio.format(p.chegada)} em ${p.ate.nome}`)));
  return criar("li", {}, b);
}
/** Abre a tela da resposta só daquele ônibus, com horários, trechos e mapa. */
function detalhar(p) {
  vibrar();
  const nomes = [p.de.nome, p.ate.nome], titulo = `Linha ${p.numero}${p.destino ? ` para ${p.destino}` : ""}`;
  abrirResultado(p.m ?? { reta: false, nomes, titulo, texto: `${titulo}, de ${nomes[0]} até ${nomes[1]}`, ressalva: "", viagem: { modo: "rota" }, pontos: p.pontos, paradas: p.paradas, volta: null }, local(p.saida), atual.endereco);
}

/* ---------- mapa ---------- */
const caixaDoMapa = () => $("caixa-mapa");
function soltarMapa() {
  pedidoDeMapa++;
  fecharMapa();
  $("mapa-caminho").replaceChildren();
  caixaDoMapa().hidden = true;
  $("guarda-mapa").append(caixaDoMapa()); // fora da lista, que é refeita a cada busca
  document.querySelectorAll('.caminho [id^="ver-mapa"]').forEach((b) => { b.setAttribute("aria-expanded", "false"); b.textContent = "Ver no mapa"; });
}
function cenaDe(c) {
  const conducoes = c.pernas.filter((p) => p.tipo === "conducao"), pedacos = c.pernas.filter((p) => p.pontos.length > 1).map((p) => ({ pontos: p.pontos, lados: p.tipo === "andar" ? p.pontos.map(() => "andando") : p.sol?.segmentos ?? p.pontos.map(() => "nenhum") }));
  const pinos = conducoes.map((p, i) => ({ texto: i ? "Troque" : "Suba", lugar: p.pontos[0] ?? p.de, ancora: i % 2 ? "top" : "bottom" }));
  const ultimo = conducoes.at(-1);
  pinos.push({ texto: "Desça", lugar: ultimo.pontos.at(-1) ?? ultimo.ate, ancora: "top" });
  const { lat, lon } = conducoes[0].de;
  const v = viagem();
  return { pedacos, pinos, viagem: v && corDa(v, hora()), sol: posicaoDoSol(conducoes[0].saida, lat, lon) };
}
async function porNoMapa(i) {
  soltarMapa();
  noMapa = i;
  const meu = pedidoDeMapa, c = atual.lista[i], cena = cenaDe(c), b = $(`ver-mapa-${i}`);
  b.setAttribute("aria-expanded", "true");
  b.textContent = "Fechar o mapa";
  b.after(caixaDoMapa());
  caixaDoMapa().hidden = false;
  $("cores-caminho").replaceChildren(...cores(cena));
  $("sol-caminho").textContent = descreverSol(cena.sol, relogio.format(c.pernas.find((p) => p.tipo === "conducao").saida));
  $("erro-mapa-caminho").textContent = "Carregando o mapa…";
  try {
    await abrirMapa($("mapa-caminho"), cena, () => meu === pedidoDeMapa);
    if (meu !== pedidoDeMapa) return;
    $("erro-mapa-caminho").textContent = "";
    atualizarMapa(cenaDe(c)); // a pessoa pode ter guardado enquanto o mapa carregava
  } catch (e) {
    if (meu !== pedidoDeMapa) return;
    console.error(e);
    fecharMapa();
    $("mapa-caminho").replaceChildren();
    $("erro-mapa-caminho").textContent = "O mapa não abriu. O caminho acima continua valendo.";
  }
}

/* ---------- início ---------- */
function mudarHora(minutosAMais) {
  vibrar(6);
  trocarHora(local(new Date(noRio(atual.local).getTime() + minutosAMais * 6e4)), false);
}
function trocarHora(quando, agora) {
  atual = { ...atual, local: quando, agora, visto: agoraNoRio(), lista: undefined, endereco: enderecoDe(atual.de, atual.para, quando, agora) };
  trocarEndereco(atual.endereco);
  procurar();
}
function entrar(endereco) {
  if (atual?.endereco !== endereco) {
    atual = { ...lerCaminho(endereco), agora: ehAgora(endereco), endereco };
    noMapa = 0;
    if (atual.agora) { atual.local = agoraNoRio(); atual.endereco = enderecoDe(atual.de, atual.para, atual.local, true); trocarEndereco(atual.endereco); }
  }
  if (atual.lista) mostrar("pronto"); else procurar();
}
export function prepararCaminhos(acoes) {
  ({ abrirResultado, usarLinha, estimar } = acoes);
  aoEntrar("caminhos", entrar);
  for (const rota of ["buscar", "resultado", "viagens", "ajustes"]) aoEntrar(rota, () => { if ($("caixa-mapa").closest("#lista-caminhos")) soltarMapa(); });
  $("caminhos-antes").addEventListener("click", () => mudarHora(-30));
  $("caminhos-depois").addEventListener("click", () => mudarHora(30));
  $("caminhos-guardar").addEventListener("click", guardar);
  $("caminhos-compartilhar").addEventListener("click", compartilhar);
  $("caminhos-para-agora").addEventListener("click", () => { vibrar(); trocarHora(agoraNoRio(), true); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && atual?.lista && !$("tela-caminhos").hidden) mostrarQuando(true); });
  aoMudarViagens(() => { if (atual?.de && !$("tela-caminhos").hidden) repintar(); });
  $("caminhos-de-novo").addEventListener("click", procurar);
  $("caminhos-linha").addEventListener("click", () => usarLinha());
  $("caminhos-estimar").addEventListener("click", () => estimar(atual.de, atual.para, atual.local, atual.endereco, atual.agora));
}
