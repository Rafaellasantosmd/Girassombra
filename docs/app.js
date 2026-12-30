// Busca e resultado. As outras telas ficam em viagens.js, ajustes.js e instalar.js.
import { calcularViagem, distancia, motivoSemSol, posicaoDoSol } from "./calculo.js";
import { buscaPorTipo, desembarques, paradaMaisPerto, tipoDaLinha } from "./dados.js";
import { abrirMapa, atualizarMapa, fecharMapa, legenda } from "./mapa.js";
import { descreverSol } from "./ceu.js";
import { buscarEndereco, Cheio } from "./rotas.js";
import { abrirCaminhos, ehCaminho, prepararCaminhos } from "./caminhos.js";
import { ladosDoDia, mudaQuando, naOutraEpoca, noRio, quandoVolta, situacao, sugerirVolta } from "./horarios.js";
import { comAgora, ehAgora, escreverLink, lerLink, semAgora } from "./link.js";
import { linhas, locais, sentidosDa, montarLinha, montarReta, pertoDemais, carregarViagem } from "./viagem.js";
import { ceuFechado } from "./clima.js";
import { $, abrirFolha, agoraNoRio, animar, avisar, botao, criar, dataBR, diaFalado, memoria, parado, prepararFolha, repassar, semAcento, telaLarga, vibrar } from "./base.js";
import { aoEntrar, comecar, ir, rotaAtual, trocarEndereco } from "./telas.js";
import { mascoteAtual, prefs } from "./preferencias.js";
import { POSE_POR_SITUACAO } from "./mascotes.js";
import { abrirFicha, aoMudarViagens, corDa, igual, ladrilho, novaFicha, prepararViagens, todas } from "./viagens.js";
import { prepararAjustes } from "./ajustes.js";
import { aoMudarLugares, apelidoDe, lugares, prepararLugares, salvarLugar } from "./lugares.js";
import { prepararMontar } from "./montar.js";
import { prepararInstalar } from "./instalar.js";
import { abrirRelato, prepararRelato } from "./relato.js";

const CHAVE = "girassombra:viagem", CHAVE_RECENTES = "girassombra:recentes", CHAVE_VOLTA = "girassombra:volta";
const porcento = (n) => `${Math.round(n * 100)}%`;

function mostrarErro(campo, caixa, t) {
  caixa.textContent = t;
  caixa.hidden = !t;
  if (t) { campo.setAttribute("aria-invalid", "true"); animar(caixa, "treme"); vibrar(30); } else campo.removeAttribute("aria-invalid");
}

/* ---------- campo de busca com lista de opções ---------- */
// Usado na linha, na origem e no destino. Depois da escolha, o campo dá lugar a um cartão com "Trocar".
// nota() dá 0 para a melhor resposta e null para o que não serve. fora() procura na internet, só quando a pessoa pede.
function criarBusca(id, { nota, desenhar, aoEscolher, vazio, fora, limite = 6 }) {
  let itens = null;
  const campo = $(`busca-${id}`), contagem = $(`contagem-${id}`), lista = $(`lista-${id}`);
  const b = {
    escolhido: null, campo,
    carregar(l) { itens = l; listar(); },
    erro(t) { mostrarErro(campo, $(`erro-${id}`), t); },
    /** Marca sem mexer no foco. */
    marcar(x) {
      b.escolhido = x;
      b.erro("");
      $(`procurar-${id}`).hidden = Boolean(x);
      $(`escolhido-${id}`).hidden = !x;
      $(`escolhido-${id}`).replaceChildren(...(x ? [criar("div", { class: "escolha" }, ...desenhar(x)), botao({ class: "trocar", "aria-label": `Trocar ${x.nome}` }, () => { b.marcar(null); campo.focus(); }, "Trocar")] : []));
      if (x) { campo.value = ""; listar(); animar($(`escolhido-${id}`), "surge"); }
      aoEscolher?.(x);
    },
  };
  function listar() {
    const termo = semAcento(campo.value.trim());
    let achados = [];
    contagem.textContent = "";
    if (termo && !itens) contagem.textContent = "Carregando a lista…";
    else if (termo) {
      const todos = itens.map((x) => [nota(x, termo), x]).filter(([n]) => n !== null).sort((x, y) => x[0] - y[0]);
      achados = todos.slice(0, limite).map(([, x]) => x);
      contagem.replaceChildren(...(!todos.length ? vazio(campo.value.trim())
        : [todos.length > limite ? `Mostrando ${limite} de ${todos.length}. Escreva mais para achar o seu.` : todos.length === 1 ? "1 resultado" : `${todos.length} resultados`]));
    }
    lista.replaceChildren(...achados.map(opcao));
    if (fora && termo.length > 2) lista.append(criar("li", {}, botao({ class: "achado fora" }, procurarFora, criar("span", {}, `Procurar o endereço “${campo.value.trim()}”`))));
  }
  const opcao = (x) => criar("li", {}, botao({ class: "achado" }, () => {
    vibrar();
    b.marcar(x);
    $(`escolhido-${id}`).querySelector(".trocar").focus({ preventScroll: true });
  }, ...desenhar(x)));
  async function procurarFora() {
    const texto = campo.value;
    vibrar();
    contagem.textContent = "Procurando o endereço…";
    lista.replaceChildren();
    campo.focus({ preventScroll: true }); // o botão tocado sumiu
    try {
      const achados = await fora(texto);
      if (campo.value !== texto || b.escolhido) return;
      contagem.textContent = achados.length ? `${achados.length} ${achados.length === 1 ? "lugar" : "lugares"} no Rio` : "Nenhum endereço no Rio com esse nome. Tente a rua com o número, ou o bairro.";
      lista.replaceChildren(...achados.map(opcao));
    } catch (e) {
      console.error(e);
      if (campo.value === texto && !b.escolhido) { contagem.textContent = ""; b.erro(e instanceof Cheio ? "A busca de endereço está cheia agora. Espere um minuto, ou use o bairro ou um ponto de ônibus." : "A busca de endereço não respondeu. Tente de novo ou use o bairro ou um ponto de ônibus."); }
    }
  }
  campo.addEventListener("input", () => { b.erro(""); listar(); });
  // Enter no teclado do celular escolhe o primeiro da lista.
  campo.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); lista.querySelector("button")?.click(); } });
  return b;
}

/** "BRT parador", "Executivo. Também conhecida como LECD125" ou vazio. */
function detalheDaLinha({ id, outro }) {
  const tipo = tipoDaLinha(id), apelido = /^[A-Z]{0,4}\d/.test(outro) ? `Também conhecida como ${outro}` : "";
  return apelido ? [tipo, apelido].filter(Boolean).join(". ") : tipo && outro ? `${tipo} ${outro.toLowerCase()}` : tipo || outro;
}
const buscaLinha = criarBusca("linha", {
  nota(l, digitado) {
    const resto = buscaPorTipo(l.id, digitado), termo = resto || digitado;
    if (resto === "") return 3;
    const [n, o] = [semAcento(l.numero), semAcento(l.outro)];
    if (n === termo || o === termo) return 0;
    if (n.startsWith(termo)) return 1;
    // "SV665" e "LECD136" também são achadas só pelos algarismos.
    if (n.replace(/^\D+/, "") === termo) return 2;
    return semAcento(`${l.numero} ${l.outro} ${l.nome}`).includes(termo) ? 3 : null;
  },
  desenhar: (l) => [criar("b", { class: "placa" }, l.numero), criar("span", {}, l.nome, detalheDaLinha(l) ? criar("small", {}, detalheDaLinha(l)) : "")],
  aoEscolher: escolherLinha,
  vazio: (t) => [`Não achamos “${t}”. Confira o número ou `, botao({ class: "no-texto" }, () => { $("modo-reta").checked = true; trocarModo(); buscaOrigem.campo.focus(); }, "procure de onde para onde"), "."],
});

const notaLocal = (l, termo) => {
  const n = semAcento(l.nome);
  if (!n.includes(termo)) return null;
  return (n === termo ? 0 : n.startsWith(termo) ? 1 : n.includes(` ${termo}`) ? 2 : 3) + (l.bairro ? 0.5 : 0);
};
const desenharLocal = (l) => [criar("span", {}, apelidoDe(l) ? criar("b", { class: "apelido" }, apelidoDe(l)) : "", l.nome, criar("small", {}, l.achado ? l.bairro || "Rio de Janeiro" : l.bairro ? `Ponto de ônibus, ${l.bairro}` : l.aqui ? "Pela localização do aparelho" : "Bairro"))];
const semLocal = (t) => [t.length > 2 ? "Não é bairro nem ponto de ônibus." : "Continue escrevendo."];
const [buscaOrigem, buscaDestino] = ["origem", "destino"].map((id) => criarBusca(id, { nota: notaLocal, desenhar: desenharLocal, vazio: semLocal, aoEscolher: (x) => aoEscolherLocal(id, x), fora: buscarEndereco, limite: 4 }));

/** Lugares salvos aparecem com o campo vazio. Depois de escolher um novo, dá para salvar. A localização do aparelho não. */
function aoEscolherLocal(id, x) {
  $(`salvar-${id}`).hidden = !x || Boolean(x.aqui) || Boolean(apelidoDe(x));
  mostrarSalvos();
}
function mostrarSalvos() {
  for (const [id, b] of [["origem", buscaOrigem], ["destino", buscaDestino]]) {
    $(`salvos-${id}`).hidden = !lugares().length || b.campo.value.trim() !== "";
    $(`salvos-${id}`).replaceChildren(...lugares().map((l) => criar("li", {}, botao({ class: "lugar-salvo", "aria-label": `${l.apelido}, ${l.nome}` }, () => {
      vibrar();
      const { apelido, ...lugar } = l;
      b.marcar(lugar);
      $(`escolhido-${id}`).querySelector(".trocar").focus({ preventScroll: true });
    }, l.apelido))));
  }
}
for (const b of [buscaOrigem, buscaDestino]) b.campo.addEventListener("input", mostrarSalvos);
aoMudarLugares(() => {
  for (const b of [buscaOrigem, buscaDestino]) if (b.escolhido) b.marcar(b.escolhido);
  mostrarSalvos();
});

function localizar(certo, errado) {
  if (!navigator.geolocation) { errado("Este navegador não informa a localização."); return; }
  navigator.geolocation.getCurrentPosition(({ coords }) => certo({ lat: coords.latitude, lon: coords.longitude }), () => errado("Não consegui a sua localização."), { timeout: 15000, maximumAge: 60000 });
}

/* ---------- linha, sentido e pontos ---------- */
let trajeto = null; // {linha, sentidos, i, de, ate}
async function escolherLinha(l) {
  trajeto = null;
  $("resto").hidden = true;
  $("recentes").hidden = Boolean(l) || !$("lista-recentes").childElementCount;
  if (!l) return;
  $("carregando-linha").hidden = false;
  let sentidos;
  try { sentidos = await sentidosDa(l.id); } catch (e) {
    console.error(e);
    if (buscaLinha.escolhido === l) { buscaLinha.marcar(null); buscaLinha.erro("Não deu para abrir esta linha. Confira a internet e escolha de novo."); }
    return;
  } finally { if (!buscaLinha.escolhido || buscaLinha.escolhido === l) $("carregando-linha").hidden = true; }
  if (buscaLinha.escolhido !== l) return;
  trajeto = { linha: l, sentidos };
  $("lista-sentidos").replaceChildren(...sentidos.map((s, i) => criar("label", { class: "opcao" }, criar("input", { type: "radio", name: "sentido", id: `sentido-${i}`, value: i }), criar("span", {}, s.circular ? "Circular" : `Para ${s.destino}`))));
  $("grupo-sentido").hidden = sentidos.length < 2;
  escolherSentido(0);
  $("resto").hidden = false;
  animar($("resto"), "surge");
  // Só quando a pessoa acabou de escolher: no celular, sobe para caberem a linha, os pontos e o botão.
  if (document.activeElement?.closest("#escolhido-linha") && !telaLarga()) $("escolhido-linha").scrollIntoView({ block: "start", behavior: parado() ? "auto" : "smooth" });
}
const sentidoAtual = () => trajeto.sentidos[trajeto.i];
function escolherSentido(i) {
  trajeto.i = i;
  $(`sentido-${i}`).checked = true;
  $("aviso-circular").hidden = !sentidoAtual().circular;
  escolherPontos(0, sentidoAtual().paradas.length - 1);
}
// Só vale descer em um ponto que vem depois do embarque, então não existe viagem ao contrário.
function escolherPontos(de, ate) {
  const s = sentidoAtual(), possiveis = desembarques(s, de);
  Object.assign(trajeto, { de, ate: possiveis.includes(ate) ? ate : possiveis.at(0) });
  $("embarque-nome").textContent = s.paradas[trajeto.de].nome;
  $("desembarque-nome").textContent = s.paradas[trajeto.ate].nome;
  $("dica-pontos").hidden = !(de === 0 && ate === s.paradas.length - 1);
}

/** Folha com os pontos da linha. A pessoa rola, escreve um pedaço do nome ou usa a localização. */
let folhaDe = "embarque", escolheu = false, naResposta = false;
function abrirPontos(qual) {
  folhaDe = qual;
  escolheu = false;
  $("pontos-titulo").textContent = qual === "embarque" ? "Onde você sobe" : "Onde você desce";
  $("busca-ponto").value = "";
  $("pontos-estado").textContent = "";
  listarPontos();
  abrirFolha($("folha-pontos"));
  const marcado = $("lista-pontos").querySelector("[aria-current]");
  if (marcado) { $("lista-pontos").scrollTop = marcado.offsetTop - $("lista-pontos").offsetTop - 90; marcado.focus({ preventScroll: true }); }
}
const pontosPossiveis = () => (folhaDe === "embarque" ? sentidoAtual().paradas.slice(0, -1).map((_, i) => i) : desembarques(sentidoAtual(), trajeto.de));
function listarPontos() {
  const s = sentidoAtual(), termo = semAcento($("busca-ponto").value.trim());
  const achados = pontosPossiveis().filter((i) => semAcento(s.paradas[i].nome).includes(termo));
  const marcado = folhaDe === "embarque" ? trajeto.de : trajeto.ate;
  if (termo) $("pontos-estado").textContent = achados.length ? `${achados.length} ${achados.length === 1 ? "ponto" : "pontos"}` : "Nenhum ponto com esse nome nesta linha.";
  $("lista-pontos").replaceChildren(...achados.map((i) => criar("li", {}, botao({ "aria-current": i === marcado && "true" }, () => usarPonto(i), s.paradas[i].nome))));
}
function usarPonto(i) {
  vibrar();
  if (folhaDe === "embarque") escolherPontos(i, trajeto.ate); else escolherPontos(trajeto.de, i);
  escolheu = true;
  $("folha-pontos").close();
  animar($(folhaDe), "pulsa");
}
/** Na folha, vale para o ponto que ela está pedindo. No formulário, para o embarque. */
function usarPontoPerto(caixa, naFolha) {
  const linha = trajeto;
  caixa.textContent = "Procurando onde você está…";
  localizar((lugar) => {
    caixa.textContent = "";
    if (trajeto !== linha || $("folha-pontos").open !== naFolha) return;
    if (!naFolha) folhaDe = "embarque";
    const p = paradaMaisPerto(sentidoAtual(), pontosPossiveis(), lugar);
    if (!p || p.metros > 3000) { caixa.textContent = "Você está longe dos pontos desta linha. Escolha na lista."; return; }
    usarPonto(p.i);
    avisar(`Ponto mais perto: ${sentidoAtual().paradas[p.i].nome}, a ${p.metros < 950 ? `${Math.max(10, Math.round(p.metros / 10) * 10)} m` : `${(p.metros / 1000).toFixed(1).replace(".", ",")} km`} em linha reta.`);
  }, (t) => { caixa.textContent = `${t} Escolha na lista.`; });
}

/** Na tela da resposta: pede onde sobe, depois onde desce, e refaz a conta ali mesmo. */
async function escolherNaResposta() {
  const { m } = atual;
  vibrar();
  if (trajeto?.linha.id !== m.viagem.linha || trajeto.i !== m.viagem.sentido || modo() !== "linha") await preencher(m);
  else escolherPontos(Number(m.viagem.embarque), Number(m.viagem.desembarque));
  if (atual?.m !== m || rotaAtual() !== "resultado") return;
  naResposta = true;
  abrirPontos("embarque");
}
function aoFecharPontos() {
  if (!naResposta) return;
  if (escolheu && folhaDe === "embarque") { abrirPontos("desembarque"); return; }
  naResposta = false;
  const m = montarLinha(trajeto.linha, trajeto.sentidos, trajeto.i, trajeto.de, trajeto.ate);
  if (rotaAtual() !== "resultado" || JSON.stringify(m.viagem) === JSON.stringify(atual.m.viagem)) return;
  memoria.gravar(CHAVE, { ...m.viagem, nomes: m.nomes });
  atual = { ...atual, m, endereco: enderecoDe(m, atual.local, atual.agora) };
  trocarEndereco(atual.endereco);
  mostrarResultado(false);
  scrollTo(0, 0);
  $("resposta").focus({ preventScroll: true });
}

/* ---------- formulário ---------- */
const modo = () => ($("modo-reta").checked ? "reta" : "linha");
async function trocarModo() {
  const reta = modo() === "reta";
  $("bloco-reta").hidden = !reta;
  $("bloco-linha").hidden = reta;
  $("enviar").textContent = reta ? "Ver os caminhos" : "Ver o melhor lado";
  animar($(reta ? "bloco-reta" : "bloco-linha"), "surge");
  if (!reta) return;
  try { const l = await locais(); buscaOrigem.carregar(l); buscaDestino.carregar(l); } catch (e) {
    console.error(e);
    buscaOrigem.erro("Não deu para carregar os lugares. Confira a internet e recarregue a página.");
  }
}
function trocarQuando() {
  const outro = $("quando-outro").checked;
  $("caixa-hora").hidden = !outro;
  if (outro && !$("hora").value) $("hora").value = agoraNoRio();
  mostrarErro($("hora"), $("erro-hora"), "");
}

function mostrarRecentes() {
  const ids = memoria.ler(CHAVE_RECENTES), achadas = (Array.isArray(ids) ? ids : []).map((id) => dados.linhas.find((l) => l.id === id)).filter(Boolean).slice(0, 4);
  $("lista-recentes").replaceChildren(...achadas.map((l) => criar("li", {}, botao({ class: "ficha-linha", "aria-label": `Linha ${l.numero}, ${l.nome}` }, () => { vibrar(); buscaLinha.marcar(l); $("escolhido-linha").querySelector(".trocar").focus({ preventScroll: true }); }, l.numero))));
  $("recentes").hidden = !achadas.length || Boolean(buscaLinha.escolhido);
}

/** Preenche o formulário com uma viagem que já foi conferida. */
async function preencher(m) {
  const v = m.viagem;
  $(v.modo === "reta" ? "modo-reta" : "modo-linha").checked = true;
  await trocarModo();
  if (v.modo === "reta") {
    const lista = await locais();
    for (const [b, k] of [[buscaOrigem, v.origem], [buscaDestino, v.destino]]) if (k) b.marcar(lista.find((x) => x.nome === k[0] && x.bairro === k[1]));
    return;
  }
  const l = dados.linhas.find((x) => x.id === v.linha);
  if (buscaLinha.escolhido !== l || !trajeto) { buscaLinha.marcar(l); await sentidosDa(l.id); await new Promise((r) => { setTimeout(r); }); }
  if (trajeto?.linha !== l) return;
  escolherSentido(v.sentido);
  escolherPontos(Number(v.embarque), Number(v.desembarque));
}

function lerFormulario() {
  if (modo() === "linha") {
    if (!buscaLinha.escolhido) { buscaLinha.erro("Escolha uma linha para continuar."); buscaLinha.campo.focus(); return null; }
    if (!trajeto) { avisar("Esta linha ainda está carregando. Tente de novo em instantes."); return null; }
    return montarLinha(trajeto.linha, trajeto.sentidos, trajeto.i, trajeto.de, trajeto.ate);
  }
  for (const [b, t] of [[buscaOrigem, "Escolha de onde você sai."], [buscaDestino, "Escolha para onde você vai."]]) {
    if (!b.escolhido) { b.erro(t); b.campo.focus(); return null; }
  }
  const metros = distancia(buscaOrigem.escolhido, buscaDestino.escolhido);
  if (metros < 400) {
    buscaDestino.marcar(null);
    buscaDestino.erro(metros < 20 ? "Você escolheu o mesmo lugar duas vezes." : "Os dois lugares ficam a menos de 400 m. Dá para ir andando.");
    buscaDestino.campo.focus();
    return null;
  }
  return montarReta(buscaOrigem.escolhido, buscaDestino.escolhido);
}
function enviar(ev) {
  ev.preventDefault();
  const m = lerFormulario();
  if (!m) return;
  const outro = $("quando-outro").checked;
  if (outro && !$("hora").value) { mostrarErro($("hora"), $("erro-hora"), "Preencha o dia e a hora."); $("hora").focus(); return; }
  memoria.gravar(CHAVE, { ...m.viagem, nomes: m.nomes });
  if (!m.reta) {
    const antes = memoria.ler(CHAVE_RECENTES);
    memoria.gravar(CHAVE_RECENTES, [m.viagem.linha, ...(Array.isArray(antes) ? antes : []).filter((x) => x !== m.viagem.linha)].slice(0, 4));
  }
  const quando = outro ? $("hora").value.slice(0, 16) : agoraNoRio();
  if (m.reta) abrirCaminhos(...m.lugares, quando, !outro); else abrirResultado(m, quando, "#", !outro);
}
/** Resposta só pela direção geral, para quando os caminhos não carregam ou o ônibus não aparece neles. */
function estimar(de, para, quando, voltar, agora) {
  if (pertoDemais(de, para)) { avisar("Os dois lugares ficam a menos de 1 km, perto demais para estimar."); return; }
  abrirResultado(montarReta(de, para), quando, voltar, agora);
}

/* ---------- resultado ---------- */
const TEXTOS = {
  esquerdo: ["Sente do lado esquerdo", "É o lado do motorista, olhando para a frente do ônibus."],
  direito: ["Sente do lado direito", "É o lado oposto ao do motorista, olhando para a frente do ônibus."],
  "tanto-faz": ["Tanto faz o lado", "Os dois lados pegam quase o mesmo sol nesta viagem."],
  "sem-sol": ["Não vai ter sol", ""],
};
const SEM_SOL = { antes: "O sol ainda não nasceu", depois: "O sol já se pôs", baixo: "O sol está baixo demais para bater nos bancos" };
const CURTO = { esquerdo: "Esquerdo", direito: "Direito", "tanto-faz": "Tanto faz", "sem-sol": "Sem sol" };
const PASSA = { esquerdo: "o melhor lado passa a ser o esquerdo", direito: "o melhor lado passa a ser o direito", "tanto-faz": "tanto faz o lado", "sem-sol": "já não tem sol" };
const EPOCA = { esquerdo: "o melhor lado é o esquerdo", direito: "o melhor lado é o direito", "tanto-faz": "tanto faz o lado", "sem-sol": "não tem sol" };

// Ônibus visto de cima, com a frente para o alto. Decorativo: o texto ao lado diz o mesmo.
function desenharOnibus(lado) {
  const bom = { esquerdo: lado === "esquerdo", direito: lado === "direito" }, temLado = bom.esquerdo || bom.direito;
  const rotulo = { "tanto-faz": "Parecido", "sem-sol": "Sem sol" }[lado];
  const bancos = (x, ok) => [0, 1, 2, 3, 4].map((i) => [0, 1].map((j) =>
    `<rect class="banco" style="--i:${i * 2 + j}" x="${x + j * 25}" y="${76 + i * 31}" width="21" height="23" rx="5" fill="${ok ? "var(--sobre-azul)" : "#12181f"}" fill-opacity="${ok ? 1 : 0.3}"/>`).join("")).join("");
  const metade = (x, l) => {
    const ok = bom[l];
    return `<g class="${ok ? "metade-boa" : "metade"}"><path d="${x < 160 ? "M160 30H112a22 22 0 0 0-22 22v166a14 14 0 0 0 14 14h56z" : "M160 30h48a22 22 0 0 1 22 22v166a14 14 0 0 1-14 14h-56z"}" fill="${ok ? "var(--azul)" : temLado ? "#ff9a2e" : "#fff"}"/>${bancos(x, ok)}</g>`;
  };
  const nome = (x, ancora, l) => `<text x="${x}" y="150" text-anchor="${ancora}" fill="var(--tinta)">${CURTO[l]}</text><text x="${x}" y="172" text-anchor="${ancora}" fill="var(--tinta)">${rotulo ?? (bom[l] ? "Menos sol" : "Mais sol")}</text>`;
  const sol = bom.esquerdo ? 276 : 44, borda = bom.esquerdo ? 230 : 90;
  const raios = [0, 45, 90, 135, 180, 225, 270, 315].map((g) => `<path d="M0-31V-39" transform="rotate(${g})" stroke="var(--tinta)" stroke-width="4" stroke-linecap="round"/>`).join("");
  return `<svg viewBox="0 0 320 244" aria-hidden="true" focusable="false">
    ${temLado ? `<path class="luz" d="M${sol} 66 ${borda} 56V210Z" fill="#ff9a2e" fill-opacity=".45"/><g transform="translate(${sol} 66)"><g class="sol-que-chega" style="--de:${bom.esquerdo ? 90 : -90}px"><g class="raios">${raios}</g><circle r="24" fill="#ff9a2e" stroke="var(--tinta)" stroke-width="4"/></g></g>` : ""}
    <text x="160" y="20" text-anchor="middle" fill="var(--tinta)">Frente</text>
    ${metade(97, "esquerdo")}${metade(174, "direito")}
    <circle cx="121" cy="56" r="9" fill="none" stroke="${bom.esquerdo ? "var(--sobre-azul)" : "#12181f"}" stroke-width="4"/>
    <path d="M112 30h96a22 22 0 0 1 22 22v166a14 14 0 0 1-14 14H104a14 14 0 0 1-14-14V52a22 22 0 0 1 22-22z" fill="none" stroke="var(--tinta)" stroke-width="4"/>
    ${nome(80, "end", "esquerdo")}${nome(240, "start", "direito")}</svg>`;
}

/** Resultado na tela: {m, local, agora, visto, endereco}. m vem de viagem.js e local é "2026-12-30T08:00" no Rio. agora: a pessoa pediu "agora", então a hora anda com o relógio. */
let atual = null;
let pedido = 0, mostrada = null;
const enderecoDe = (m, local, agora) => (m.viagem.modo === "rota" || (m.viagem.modo === "reta" && !(m.viagem.origem && m.viagem.destino)) ? "#resultado" : comAgora(escreverLink(m.viagem, local, m.nomes), agora));
const compartilhavel = () => atual.endereco !== "#resultado";
function abrirResultado(m, local, voltar = "#", agora = false) {
  atual = { m, local, agora, visto: agoraNoRio(), endereco: enderecoDe(m, local, agora), voltar };
  ir(atual.endereco);
}
function porHora(local, agora) {
  atual = { ...atual, local, agora, visto: agoraNoRio(), endereco: enderecoDe(atual.m, local, agora) };
  trocarEndereco(atual.endereco);
}
function mudarHora(local, agora = false) {
  vibrar(6);
  porHora(local, agora);
  mostrarResultado(true);
}
/** Celular guarda a aba aberta por dias. Na volta, "agora" é refeito e "hoje" é conferido. */
let desenhadoEm = 0;
function aoVoltarParaAba() {
  if (document.hidden || rotaAtual() !== "resultado" || !atual || $("tela-resultado").dataset.estado !== "pronto") return;
  if (situacao(atual, agoraNoRio()) === "renovar") {
    porHora(agoraNoRio(), true);
    mostrarResultado(true, false);
    avisar("Atualizado para agora.");
  } else if (Date.now() - desenhadoEm > 6e5) mostrarResultado(true, false);
}

function estado(nome, titulo, explica) {
  $("tela-resultado").dataset.estado = nome;
  if (titulo) { $("resposta").textContent = titulo; $("explica").textContent = explica; }
}
async function entrarNoResultado(endereco) {
  if (atual?.endereco === endereco) {
    if (situacao(atual, agoraNoRio()) === "renovar") porHora(agoraNoRio(), true);
    mostrarResultado(false);
    return;
  }
  const meu = ++pedido, link = lerLink(endereco);
  estado("carregando", "Calculando…", "Buscando o trajeto.");
  try {
    const m = await carregarViagem(link.viagem, { selo: link.selo });
    if (meu !== pedido || location.hash !== endereco) return;
    if (!m) { estado("falha", "Esta viagem mudou", "A linha ou os pontos não são mais os mesmos nos dados da Prefeitura. Procure de novo para ter a resposta certa."); return; }
    atual = { m, local: link.quando, agora: false, endereco };
    if (ehAgora(endereco)) porHora(agoraNoRio(), true);
    mostrarResultado(false);
    await preencher(m);
  } catch (e) {
    console.error(e);
    if (meu === pedido) estado("falha", "Não deu para abrir", "Confira a internet e tente de novo.");
  }
}

/** soHora: a viagem é a mesma. foco: leva o foco para a hora escolhida. */
function mostrarResultado(soHora, foco = soHora) {
  pedido++;
  desenhadoEm = Date.now();
  const volta = $("tela-resultado").querySelector(".voltar"), deCaminhos = (atual.voltar ?? "#") !== "#";
  volta.href = atual.voltar ?? "#";
  volta.lastChild.textContent = deCaminhos ? "Voltar aos caminhos" : "Mudar a viagem";
  const { m, local } = atual, r = calcularViagem(m.pontos, noRio(local)), [dia, hora] = local.split("T");
  const [titulo, explica] = TEXTOS[r.lado];
  estado("pronto", titulo, explica || `${SEM_SOL[porQueSemSol(m, local)]}. Escolha o lugar que quiser.`);
  $("etiqueta-reta").hidden = !m.reta;
  $("ver-caminhos").hidden = !m.reta || deCaminhos;
  $("onibus").innerHTML = desenharOnibus(r.lado);
  // A entrada é da resposta nova. Mudar a hora só se mexe se o lado mudar, e voltar para a mesma resposta não repete nada.
  const nova = mostrada?.m !== m || mostrada.lado !== r.lado;
  if (nova) { animar($("onibus"), "chegando"); animar($("resposta"), "salta"); vibrar(15); }
  mostrada = { m, lado: r.lado };
  $("resumo-titulo").textContent = `${m.titulo}, ${diaFalado(dia)} às ${hora}`;
  $("resumo-de").textContent = m.nomes[0];
  $("resumo-ate").textContent = m.nomes[1];
  $("aviso-inteira").hidden = !m.inteira;
  $("passou").hidden = situacao(atual, agoraNoRio()) !== "passou";
  $("passou-texto").textContent = `Esta resposta era para ${dataBR(dia).slice(0, 5)} às ${hora}.`;
  $("ressalva").hidden = !m.ressalva;
  $("ressalva").textContent = m.ressalva;

  mostrarMascote();

  $("ver-volta").hidden = !m.volta;
  $("compartilhar").hidden = !compartilhavel();
  mostrarGuardar();
  // São mais de cem contas. Em celular lento, espera a troca de tela terminar para a animação não engasgar.
  const este = atual;
  if (soHora) mostrarHorarios(r.lado, true, foco); else setTimeout(() => { if (atual === este) mostrarHorarios(r.lado, false); }, parado() ? 0 : 380);
  mostrarSol(r, nova);
  mostrarNuvens(r.lado, local);
  if (soHora) $("anuncio").textContent = `Saindo às ${hora}: ${TEXTOS[r.lado][0]}.`;
  if (!(soHora && atualizarMapa(cenaDoMapa(r)))) esperarMapa(r);
  mostrarLegenda(r);
}

function porQueSemSol({ pontos }, local) {
  const saida = noRio(local), [a, b] = [pontos[0], pontos.at(-1)];
  return motivoSemSol(posicaoDoSol(saida, a.lat, a.lon), posicaoDoSol(new Date(saida.getTime() + (b.t - a.t) * 1000), b.lat, b.lon));
}
function mostrarMascote() {
  const mascote = mascoteAtual();
  $("fala").hidden = !mascote;
  if (!mascote || !mostrada) return;
  $("fala-flor").src = mascote.imagens[POSE_POR_SITUACAO[mostrada.lado]];
  $("fala-texto").textContent = mascote.falas[mostrada.lado];
}

function mostrarGuardar() {
  if (!atual) return;
  const guardada = compartilhavel() && igual(atual.m.viagem, atual.local.slice(11));
  $("guardar-viagem").hidden = !compartilhavel();
  $("guardar-viagem").setAttribute("aria-pressed", Boolean(guardada));
  $("guardar-texto").textContent = guardada ? "Guardada" : "Guardar";
  $("resumo-viagem").hidden = !guardada;
  $("resumo-viagem").replaceChildren(...(guardada ? [ladrilho(guardada.icone, guardada.cor), criar("b", {}, guardada.nome)] : []));
  $("nota-local").hidden = compartilhavel() || !atual.m.reta;
}

function mostrarHorarios(lado, soHora, foco) {
  const { m, local } = atual, [dia, hora] = local.split("T"), agora = agoraNoRio();
  const muda = mudaQuando(m.pontos, local, lado), epoca = naOutraEpoca(m.pontos, local, lado);
  $("validade").textContent = muda ? `Saindo a partir das ${muda.hora}, ${lado === "sem-sol" ? EPOCA[muda.lado] : PASSA[muda.lado]}.` : lado === "sem-sol" ? "" : "A resposta é a mesma até o fim do dia.";
  $("epoca").textContent = epoca ? `Em ${epoca.mes}, nesta mesma hora, ${EPOCA[epoca.lado]}.` : "";
  // Depois do pôr do sol, a tabela que interessa é a de amanhã.
  const tabela = lado === "sem-sol" && hora > "12:00" ? new Date(Date.parse(`${dia}T12:00Z`) + 864e5).toISOString().slice(0, 10) : dia;
  $("dia-tabela").textContent = `Toque em uma hora para ver a resposta de ${diaFalado(tabela).replace(/^em /, "")}.`;
  const horas = ladosDoDia(m.pontos, tabela).map((h) => ({ ...h, quando: `${tabela}T${h.hora}`, nome: h.hora }));
  if (tabela === dia && !horas.some((h) => h.hora === hora)) horas.push({ hora, lado, quando: local, nome: hora });
  horas.sort((a, b) => a.hora.localeCompare(b.hora));
  const ladoAgora = calcularViagem(m.pontos, noRio(agora)).lado;
  const faixa = $("horarios"), rolado = faixa.scrollLeft;
  const itens = [{ nome: "Agora", quando: agora, lado: ladoAgora }, ...horas.filter((h) => h.quando !== agora)];
  faixa.replaceChildren(...itens.map((h) => criar("li", {}, botao({ class: "hora", "data-lado": h.lado, "aria-pressed": h.quando === local ? "true" : "false" }, () => (h.quando === agora ? mudarHora(agoraNoRio(), true) : mudarHora(h.quando)), criar("b", {}, h.nome), criar("span", {}, CURTO[h.lado])))));
  const marcada = faixa.querySelector('[aria-pressed="true"]');
  faixa.scrollLeft = soHora ? rolado : 0;
  if (marcada) faixa.scrollTo({ left: marcada.offsetLeft - faixa.offsetLeft - faixa.clientWidth / 2 + marcada.offsetWidth / 2, behavior: soHora && !parado() ? "smooth" : "instant" });
  if (foco && marcada) marcada.focus({ preventScroll: true });
}

function mostrarSol(r, nova) {
  const { m } = atual;
  // Em linha reta não há trechos de verdade, então porcentagem daria uma precisão que não existe.
  for (const id of ["bloco-barras", "bloco-trechos"]) $(id).hidden = m.reta || r.lado === "sem-sol";
  $("barras").replaceChildren(...["esquerdo", "direito"].map((l) => {
    const cheio = criar("i");
    cheio.style.width = porcento(r.sol[l]);
    return criar("div", { class: "barra" }, criar("span", {}, `Lado ${l}`), criar("span", {}, `${porcento(r.sol[l])} da viagem`), criar("div", { class: "trilho", "aria-hidden": "true" }, Math.round(r.sol[l] * 100) > 0 ? cheio : ""));
  }));
  if (nova) animar($("barras"), "chegando");
  const total = m.pontos.at(-1).t - m.pontos[0].t, minutos = (s) => Math.round(s / 60);
  let passado = 0;
  $("trechos").replaceChildren(...r.trechos.map((t, i) => {
    const inicio = passado * total;
    passado += t.fracao;
    const fim = passado * total;
    const perto = m.paradas.reduce((a, b) => (Math.abs(b.t - fim) < Math.abs(a.t - fim) ? b : a), m.paradas[0]);
    const ate = i === r.trechos.length - 1 ? m.nomes[1] : perto?.nome;
    return criar("li", { "data-sol": t.sol }, criar("b", {}, t.sol === "nenhum" ? "Sem sol direto" : `Sol no lado ${t.sol}`), criar("span", {}, `De ${minutos(inicio)} a ${minutos(fim)} min${ate ? `, até perto de ${ate}` : ""}`));
  }));
}

async function mostrarNuvens(lado, local) {
  $("nuvens").hidden = true;
  if (!prefs().clima || !["esquerdo", "direito"].includes(lado)) return;
  try {
    const nuvens = await ceuFechado(local);
    if (nuvens === null || atual?.local !== local) return;
    $("nuvens").firstChild.textContent = `A previsão é de céu fechado nessa hora, com ${nuvens}% de nuvens. Se confirmar, o lado faz pouca diferença. `;
    $("nuvens").hidden = false;
  } catch (e) { console.warn("Sem previsão:", e); } // é um extra: a resposta não depende dela
}

/* ---------- mapa ---------- */
// A biblioteca do mapa é pesada, então só vem quando a pessoa rola até perto dele.
let olheiro = null, pedidoDeMapa = 0;
function soltarMapa() {
  olheiro?.disconnect();
  pedidoDeMapa++;
  fecharMapa();
  $("mapa").replaceChildren();
}
function esperarMapa(r) {
  soltarMapa();
  if ($("bloco-mapa").hasAttribute("data-oculto")) return; // a pessoa escolheu não ver o mapa
  $("erro-mapa").textContent = "O mapa abre quando você chega aqui.";
  olheiro = new IntersectionObserver((vistos) => { if (vistos.some((x) => x.isIntersecting)) { olheiro.disconnect(); mostrarMapa(); } }, { rootMargin: "250px" });
  olheiro.observe($("bloco-mapa"));
}
/** Sem o caminho real, o mapa mostra só os dois lugares. Uma linha reta pareceria o trajeto. */
function cenaDoMapa(r) {
  const { m, local } = atual, [a, b] = [m.pontos[0], m.pontos.at(-1)];
  return {
    pedacos: m.reta ? [] : [{ pontos: m.pontos, lados: r.segmentos }], sol: posicaoDoSol(noRio(local), a.lat, a.lon),
    viagem: corDa(m.viagem, local.slice(11)),
    pinos: [{ texto: m.reta ? "Saída" : "Suba", lugar: a }, { texto: m.reta ? "Chegada" : "Desça", lugar: b, ancora: "top" }],
  };
}
function mostrarLegenda(r) {
  const { m, local } = atual;
  $("legenda-mapa").textContent = m.reta ? "Sem o caminho do ônibus, esta resposta é uma estimativa pela direção geral." : "Caminho do ônibus entre os seus pontos.";
  $("cores").replaceChildren(...(m.reta ? [] : legenda(r.segmentos, corDa(m.viagem, local.slice(11)))));
  $("sol-mapa").textContent = descreverSol(cenaDoMapa(r).sol, local.split("T")[1]);
}
async function mostrarMapa() {
  const meu = ++pedidoDeMapa;
  $("erro-mapa").textContent = "Carregando o mapa…";
  try {
    // A hora pode mudar enquanto o mapa carrega.
    const cena = () => cenaDoMapa(calcularViagem(atual.m.pontos, noRio(atual.local)));
    await abrirMapa($("mapa"), cena(), () => meu === pedidoDeMapa);
    if (meu === pedidoDeMapa) atualizarMapa(cena());
    if (meu === pedidoDeMapa) $("erro-mapa").textContent = "";
  } catch (e) {
    if (meu !== pedidoDeMapa) return;
    console.error(e);
    soltarMapa();
    $("erro-mapa").textContent = "O mapa precisa de internet e não abriu. A resposta acima continua valendo.";
  }
}

/* ---------- ações do resultado ---------- */
function compartilhar() {
  const { m, local } = atual, [dia, hora] = local.split("T"), { lado } = calcularViagem(m.pontos, noRio(local));
  repassar(`${TEXTOS[lado][0]}. ${m.texto}, em ${dataBR(dia)} às ${hora}.`, semAgora(atual.endereco));
}
/** Só vai o que a pessoa vê na folha. Na estimativa por endereço, os dois lugares ficam de fora. */
function avisarErro() {
  const { m, local } = atual, [dia, hora] = local.split("T"), { lado } = calcularViagem(m.pontos, noRio(local));
  abrirRelato(`${m.reta ? "Estimativa pela direção geral" : m.texto}\nSaída: ${dataBR(dia)} às ${hora}\nResposta do site: ${TEXTOS[lado][0]}`);
}
/** A volta quase nunca é na hora da ida, e o sol muda de lado. Por isso pergunta. */
function perguntarVolta() {
  $("volta-hora").value = sugerirVolta(atual.local.slice(11), memoria.ler(CHAVE_VOLTA)?.hora);
  dizerDiaDaVolta();
  abrirFolha($("folha-volta"));
}
function dizerDiaDaVolta() {
  const hora = $("volta-hora").value;
  $("volta-dia").textContent = !hora ? "Preencha a hora." : quandoVolta(atual.local, hora).outroDia
    ? `É antes da ida, então vale o dia seguinte, ${dataBR(quandoVolta(atual.local, hora).local.slice(0, 10))}.` : "No mesmo dia da ida.";
}
async function verVolta(ev) {
  ev.preventDefault();
  const { volta } = atual.m, hora = $("volta-hora").value;
  if (!hora) { $("volta-hora").focus(); return; }
  const { local } = quandoVolta(atual.local, hora);
  memoria.gravar(CHAVE_VOLTA, { hora });
  $("folha-volta").close();
  try {
    const m = await carregarViagem(volta.viagem);
    if (m) { abrirResultado(m, local); await preencher(m); }
  } catch (e) { console.error(e); avisar("Não deu para abrir a volta. Confira a internet."); }
}

/* ---------- início ---------- */
let dados = { linhas: [] };
$("lista-sentidos").addEventListener("change", (e) => { vibrar(6); escolherSentido(Number(e.target.value)); });
for (const id of ["embarque", "desembarque"]) $(id).addEventListener("click", () => abrirPontos(id));
$("busca-ponto").addEventListener("input", listarPontos);
$("ponto-perto").addEventListener("click", () => usarPontoPerto($("pontos-estado"), true));
$("perto-de-mim").addEventListener("click", () => { vibrar(); usarPontoPerto($("perto-estado"), false); });
prepararFolha($("folha-pontos"));
for (const id of ["quando-agora", "quando-outro"]) $(id).addEventListener("change", () => { vibrar(6); trocarQuando(); });
for (const id of ["modo-linha", "modo-reta"]) $(id).addEventListener("change", () => { vibrar(6); trocarModo(); });
$("onde-estou").addEventListener("click", () => {
  $("contagem-origem").textContent = "Procurando onde você está…";
  localizar((lugar) => { $("contagem-origem").textContent = ""; buscaOrigem.marcar({ nome: "Onde estou", bairro: "", aqui: true, ...lugar }); }, (t) => { $("contagem-origem").textContent = ""; buscaOrigem.erro(`${t} Digite o bairro ou o ponto.`); });
});
$("inverter").addEventListener("click", () => { const [a, b] = [buscaOrigem.escolhido, buscaDestino.escolhido]; vibrar(); buscaOrigem.marcar(b); buscaDestino.marcar(a); });
$("viagem").addEventListener("submit", enviar);
$("compartilhar").addEventListener("click", compartilhar);
$("avisar-erro").addEventListener("click", avisarErro);
$("ver-volta").addEventListener("click", perguntarVolta);
prepararFolha($("folha-volta"));
$("volta-hora").addEventListener("input", dizerDiaDaVolta);
$("volta-form").addEventListener("submit", verVolta);
$("escolher-pontos").addEventListener("click", escolherNaResposta);
$("folha-pontos").addEventListener("close", aoFecharPontos);
$("para-agora").addEventListener("click", () => mudarHora(agoraNoRio(), true));
document.addEventListener("visibilitychange", aoVoltarParaAba);
$("ver-caminhos").addEventListener("click", () => abrirCaminhos(...atual.m.lugares, atual.local, atual.agora));
$("guardar-viagem").addEventListener("click", () => { const h = atual.local.slice(11), g = igual(atual.m.viagem, h); if (g) abrirFicha(g); else novaFicha(atual.m, atual.agora ? undefined : h); });
aoMudarViagens(() => {
  mostrarGuardar();
  if (rotaAtual() !== "resultado" || !atual) return;
  const r = calcularViagem(atual.m.pontos, noRio(atual.local));
  mostrarLegenda(r);
  atualizarMapa(cenaDoMapa(r));
});
aoEntrar("resultado", entrarNoResultado);
for (const rota of ["buscar", "caminhos", "viagens", "ajustes"]) aoEntrar(rota, soltarMapa);
aoEntrar("buscar", mostrarRecentes);

const lembrada = memoria.ler(CHAVE);
if (prefs().comecar === "reta" && !lembrada) $("modo-reta").checked = true;
if (!location.hash && prefs().abrir === "viagens" && todas().length) history.replaceState(null, "", "#viagens");
trocarQuando();
trocarModo();
prepararViagens();
prepararLugares();
mostrarSalvos();
for (const [id, b] of [["origem", buscaOrigem], ["destino", buscaDestino]]) $(`salvar-${id}`).addEventListener("click", () => salvarLugar(b.escolhido));
prepararAjustes();
prepararMontar();
prepararRelato();
prepararCaminhos({ abrirResultado, estimar, usarLinha() { $("modo-linha").checked = true; trocarModo(); ir("#"); } });
comecar((h) => (ehCaminho(h) ? "caminhos" : lerLink(h) !== null || (h === "#resultado" && atual !== null) ? "resultado" : null));
prepararInstalar();
try {
  dados = await linhas();
  buscaLinha.carregar(dados.linhas);
  const vencido = agoraNoRio().slice(0, 10) > dados.validoAte;
  $("data-dados").textContent = `Dados das linhas de ${dataBR(dados.arquivo)}, os mais recentes da Prefeitura${vencido ? `, com prazo até ${dataBR(dados.validoAte)}` : ""}.`;
  mostrarRecentes();
  if (lembrada && rotaAtual() !== "resultado" && !buscaLinha.escolhido) {
    const { nomes, ...v } = lembrada, m = await carregarViagem(v, { nomes });
    if (m && !buscaLinha.escolhido && !buscaLinha.campo.value) await preencher(m);
  }
} catch (e) {
  console.error(e);
  buscaLinha.erro("Não deu para carregar as linhas. Confira a internet e recarregue a página.");
}
