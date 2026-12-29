import { calcularViagem, distancia } from "./calculo.js";
import { lerLinhas, lerLocais, lerSentidos, desembarques, pontosDaLinha, pontosEmReta } from "./dados.js";
import { abrirMapa, fecharMapa, TRACOS } from "./mapa.js";

const $ = (id) => document.getElementById(id);
const CHAVE = "girassombra:viagem";
let linhas = [];
let linha = null;
let sentidos = [];
let sentido = null;
let pedidoDeMapa = 0;

/* ---------- utilidades ---------- */
const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const porcento = (n) => `${Math.round(n * 100)}%`;
const dataBR = (d) => d.split("-").reverse().join("/");

function criar(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, v);
  el.append(...filhos);
  return el;
}

function opcao(nome, id, valor, ...conteudo) {
  return criar("label", { class: "opcao" }, criar("input", { type: "radio", name: nome, id, value: valor }), ...conteudo);
}

// "2026-12-30T08:00" no relógio do Rio, qualquer que seja o fuso do aparelho.
function agoraNoRio() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })
    .format(new Date()).replace(" ", "T");
}

function mostrarErro(campo, caixa, texto) {
  caixa.textContent = texto;
  caixa.hidden = !texto;
  if (campo) texto ? campo.setAttribute("aria-invalid", "true") : campo.removeAttribute("aria-invalid");
}

/* ---------- campo de busca com lista de opções ---------- */
// Usado na linha, na origem e no destino. nota() dá 0 para a melhor resposta e null para o que não serve.
function criarBusca(id, { nota, desenhar, escolher, vazio, limite = 6 }) {
  let itens = null;
  let achados = [];
  const campo = $(`busca-${id}`);
  const b = { escolhido: null, carregar(lista) { itens = lista; listar(); }, erro: (t) => mostrarErro(campo, $(`erro-${id}`), t), campo, escolher: marcar };

  function listar() {
    const termo = semAcento(campo.value.trim());
    if (!itens || !termo) {
      achados = b.escolhido ? [b.escolhido] : [];
      $(`contagem-${id}`).textContent = !itens && termo ? "Carregando a lista…" : "";
    } else {
      const todos = itens.map((x) => [nota(x, termo), x]).filter(([n]) => n !== null).sort((x, y) => x[0] - y[0]);
      achados = todos.slice(0, limite).map(([, x]) => x);
      $(`contagem-${id}`).textContent = !todos.length ? vazio(campo.value.trim())
        : todos.length > limite ? `Mostrando ${limite} de ${todos.length}. Escreva mais para achar o seu.`
        : todos.length === 1 ? "1 resultado" : `${todos.length} resultados`;
    }
    $(`lista-${id}`).replaceChildren(...achados.map((x, i) => {
      const o = opcao(id, `${id}-${i}`, i, ...desenhar(x));
      o.firstChild.checked = x === b.escolhido;
      return o;
    }));
  }
  function marcar(x) {
    b.escolhido = x;
    b.erro("");
    if (!achados.includes(x)) listar();
    escolher?.(x);
  }
  campo.addEventListener("input", listar);
  campo.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
  $(`lista-${id}`).addEventListener("change", (e) => marcar(achados[Number(e.target.value)]));
  return b;
}

const buscaLinha = criarBusca("linha", {
  nota(l, termo) {
    const [n, o] = [semAcento(l.numero), semAcento(l.outro)];
    if (n === termo || o === termo) return 0;
    if (n.startsWith(termo)) return 1;
    // "SV665" e "LECD136" também são achadas só pelos algarismos.
    if (n.replace(/^\D+/, "") === termo) return 2;
    return semAcento(`${l.numero} ${l.outro} ${l.nome}`).includes(termo) ? 3 : null;
  },
  desenhar: (l) => [criar("b", {}, l.numero), criar("span", {}, l.nome)],
  escolher: escolherLinha,
  vazio: (t) => `Não temos “${t}” nos dados da Prefeitura. Confira o número ou use “De onde para onde”.`,
});

const notaLocal = (l, termo) => {
  const n = semAcento(l.nome);
  if (!n.includes(termo)) return null;
  return (n === termo ? 0 : n.startsWith(termo) ? 1 : n.includes(` ${termo}`) ? 2 : 3) + (l.bairro ? 0.5 : 0);
};
const desenharLocal = (l) => [criar("span", {}, l.nome, criar("small", {}, l.bairro ? `Ponto de ônibus, ${l.bairro}` : l.aqui ? "Pela localização do aparelho" : "Bairro"))];
const semLocal = () => "Nenhum lugar encontrado. Tente o nome do bairro.";
const buscaOrigem = criarBusca("origem", { nota: notaLocal, desenhar: desenharLocal, vazio: semLocal });
const buscaDestino = criarBusca("destino", { nota: notaLocal, desenhar: desenharLocal, vazio: semLocal });

/* ---------- formulário ---------- */
async function escolherLinha(l) {
  linha = l;
  sentido = null;
  $("resto").hidden = true;
  let lidos;
  try { lidos = await lerSentidos(l.id); } catch (e) {
    console.error(e);
    if (linha === l) buscaLinha.erro("Não deu para abrir esta linha. Confira a internet e escolha de novo.");
    return;
  }
  if (linha !== l) return;
  sentidos = lidos;
  $("lista-sentidos").replaceChildren(...sentidos.map((s, i) => opcao("sentido", `sentido-${i}`, i, criar("span", {}, s.circular ? "Circular" : `Para ${s.destino}`))));
  $("grupo-sentido").hidden = sentidos.length < 2;
  $("resto").hidden = false;
  escolherSentido(0);
}

function escolherSentido(i) {
  sentido = sentidos[i] ?? sentidos[0];
  $(`sentido-${sentidos.indexOf(sentido)}`).checked = true;
  $("aviso-circular").hidden = !sentido.circular;
  $("embarque").replaceChildren(...sentido.paradas.slice(0, -1).map((p, k) => new Option(p.nome, k)));
  listarDesembarques(sentido.paradas.length - 1);
}

// Só oferece pontos que vêm depois do embarque, então não existe viagem ao contrário.
function listarDesembarques(preferido) {
  const possiveis = desembarques(sentido, Number($("embarque").value));
  $("desembarque").replaceChildren(...possiveis.map((i) => new Option(sentido.paradas[i].nome, i)));
  $("desembarque").value = possiveis.includes(preferido) ? preferido : possiveis[0];
}

const modo = () => ($("modo-reta").checked ? "reta" : "linha");
let locais = null;
function trocarModo() {
  const reta = modo() === "reta";
  $("bloco-reta").hidden = !reta;
  $("bloco-linha").hidden = reta;
  if (!reta || locais) return locais;
  locais = lerLocais().then((l) => { buscaOrigem.carregar(l); buscaDestino.carregar(l); return l; });
  locais.catch((e) => {
    console.error(e);
    locais = null;
    buscaOrigem.erro("Não deu para carregar os lugares. Confira a internet e recarregue a página.");
  });
  return locais;
}

function trocarQuando() {
  const outro = $("quando-outro").checked;
  $("caixa-hora").hidden = !outro;
  if (outro && !$("hora").value) $("hora").value = agoraNoRio();
  mostrarErro($("hora"), $("erro-hora"), "");
}

function usarOndeEstou() {
  if (!navigator.geolocation) { buscaOrigem.erro("Este navegador não informa a localização. Digite o bairro."); return; }
  $("contagem-origem").textContent = "Procurando onde você está…";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    buscaOrigem.campo.value = "";
    buscaOrigem.escolher({ nome: "Onde estou", bairro: "", aqui: true, lat: coords.latitude, lon: coords.longitude });
  }, () => {
    $("contagem-origem").textContent = "";
    buscaOrigem.erro("Não consegui a sua localização. Digite o bairro ou o ponto.");
  }, { timeout: 15000, maximumAge: 60000 });
}

/* ---------- memória do aparelho ---------- */
const chaveLocal = (l) => (l && !l.aqui ? [l.nome, l.bairro] : null);
const viagemAtual = () => (modo() === "reta"
  ? { modo: "reta", origem: chaveLocal(buscaOrigem.escolhido), destino: chaveLocal(buscaDestino.escolhido) }
  : { modo: "linha", linha: linha?.id, sentido: sentidos.indexOf(sentido), embarque: $("embarque").value, desembarque: $("desembarque").value });
function guardar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(viagemAtual()));
  } catch { /* sem armazenamento, o site segue funcionando */ }
}

async function restaurar() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE));
    if (v && !linha) await preencher(v);
  } catch (e) { console.warn("Viagem guardada ignorada", e); }
}

// Preenche o formulário com uma viagem guardada. Devolve false se algo dela não existe mais nos dados.
async function preencher(v) {
  $(v.modo === "reta" ? "modo-reta" : "modo-linha").checked = true;
  if (v.modo === "reta") {
    const lista = await trocarModo();
    const [de, para] = [v.origem, v.destino].map((k) => k && lista.find((x) => x.nome === k[0] && x.bairro === k[1]));
    for (const [b, l] of [[buscaOrigem, de], [buscaDestino, para]]) if (l) { b.campo.value = ""; b.escolher(l); }
    return Boolean(de && para);
  }
  trocarModo();
  const l = linhas.find((x) => x.id === v.linha);
  if (!l) return false;
  buscaLinha.campo.value = "";
  buscaLinha.escolhido = l;
  buscaLinha.carregar(linhas);
  await escolherLinha(l);
  if (linha !== l || !sentidos[v.sentido]) return false;
  escolherSentido(v.sentido);
  if (!(Number(v.embarque) < sentido.paradas.length - 1)) return false;
  $("embarque").value = v.embarque;
  listarDesembarques(Number(v.desembarque));
  return $("desembarque").value === String(v.desembarque);
}

// Toque em uma viagem guardada: preenche e já responde para agora.
async function abrirViagem(v) {
  $("quando-agora").checked = true;
  trocarQuando();
  let certo = false;
  try { certo = await preencher(v); } catch (e) { console.error(e); }
  if (certo) { $("viagem").requestSubmit(); return; }
  const b = v.modo === "reta" ? buscaOrigem : buscaLinha;
  b.erro("Esta viagem guardada mudou nos dados da Prefeitura. Escolha de novo.");
  b.campo.focus();
}

/* ---------- resultado ---------- */
const TEXTOS = {
  esquerdo: ["Sente do lado esquerdo", "É o lado do motorista, olhando para a frente do ônibus."],
  direito: ["Sente do lado direito", "É o lado oposto ao do motorista, olhando para a frente do ônibus."],
  "tanto-faz": ["Tanto faz o lado", "Os dois lados pegam quase o mesmo sol nesta viagem."],
  "sem-sol": ["Não vai ter sol", "Nesse horário o sol já se pôs, ainda não nasceu ou está baixo demais. Escolha o lugar que quiser."],
};

// Ônibus visto de cima, com a frente para o alto. Decorativo: o texto ao lado diz o mesmo.
function desenharOnibus(r) {
  const bom = { esquerdo: r.lado === "esquerdo", direito: r.lado === "direito" };
  const temLado = bom.esquerdo || bom.direito;
  const rotulo = { "tanto-faz": "Parecido", "sem-sol": "Sem sol" }[r.lado];
  const bancos = (x, ok) => [0, 1, 2, 3, 4].map((i) => [0, 1].map((j) =>
    `<rect x="${x + j * 25}" y="${76 + i * 31}" width="21" height="23" rx="5" fill="${ok ? "var(--sobre-azul)" : "#12181f"}" fill-opacity="${ok ? 1 : 0.3}"/>`).join("")).join("");
  const lado = (x, l) => {
    const ok = bom[l];
    return `<path d="${x < 160 ? "M160 30H112a22 22 0 0 0-22 22v166a14 14 0 0 0 14 14h56z" : "M160 30h48a22 22 0 0 1 22 22v166a14 14 0 0 1-14 14h-56z"}" fill="${ok ? "var(--azul)" : temLado ? "#ff9a2e" : "#fff"}"/>${bancos(x, ok)}`;
  };
  const texto = (x, ancora, l) => `<text x="${x}" y="128" text-anchor="${ancora}" fill="var(--tinta)">${l === "esquerdo" ? "Esquerdo" : "Direito"}</text><text x="${x}" y="150" text-anchor="${ancora}" fill="var(--tinta)">${rotulo ?? (bom[l] ? "Menos sol" : "Mais sol")}</text>`;
  const sol = bom.esquerdo ? 276 : 44;
  const raios = [0, 45, 90, 135, 180, 225, 270, 315].map((g) => `<path d="M0-31V-39" transform="translate(${sol} 66) rotate(${g})" stroke="var(--tinta)" stroke-width="4" stroke-linecap="round"/>`).join("");
  return `<svg viewBox="0 0 320 244" aria-hidden="true" focusable="false">
    ${temLado ? `${raios}<circle cx="${sol}" cy="66" r="24" fill="#ff9a2e" stroke="var(--tinta)" stroke-width="4"/>` : ""}
    <text x="160" y="20" text-anchor="middle" fill="var(--tinta)">Frente</text>
    ${lado(97, "esquerdo")}${lado(174, "direito")}
    <circle cx="121" cy="56" r="9" fill="none" stroke="${bom.esquerdo ? "var(--sobre-azul)" : "#12181f"}" stroke-width="4"/>
    <path d="M112 30h96a22 22 0 0 1 22 22v166a14 14 0 0 1-14 14H104a14 14 0 0 1-14-14V52a22 22 0 0 1 22-22z" fill="none" stroke="var(--tinta)" stroke-width="4"/>
    ${texto(80, "end", "esquerdo")}${texto(240, "start", "direito")}</svg>`;
}

function mostrarResultado(r, reta) {
  const [titulo, explica] = TEXTOS[r.lado];
  $("resposta").textContent = titulo;
  $("explica").textContent = explica;
  $("etiqueta-reta").hidden = !reta;
  $("onibus").innerHTML = desenharOnibus(r);
  // Em linha reta não há trechos de verdade, então porcentagem daria uma precisão que não existe.
  for (const id of ["bloco-barras", "bloco-trechos"]) $(id).hidden = reta || r.lado === "sem-sol";

  $("barras").replaceChildren(...["esquerdo", "direito"].map((l) => {
    const cheio = criar("i");
    cheio.style.width = porcento(r.sol[l]);
    return criar("div", { class: "barra" }, criar("span", {}, `Lado ${l}`), criar("span", {}, `${porcento(r.sol[l])} da viagem`),
      criar("div", { class: "trilho", "aria-hidden": "true" }, r.sol[l] > 0 ? cheio : ""));
  }));

  let passado = 0;
  $("trechos").replaceChildren(...r.trechos.map((t) => {
    const faixa = `${Math.round(passado * 100)} a ${porcento(passado + t.fracao)}`;
    passado += t.fracao;
    return criar("li", {}, criar("span", {}, faixa), criar("b", {}, t.sol === "nenhum" ? "Sem sol direto" : `Sol no lado ${t.sol}`));
  }));
}

async function mostrarMapa(pontos, r, reta) {
  const meu = ++pedidoDeMapa;
  fecharMapa();
  $("mapa").replaceChildren();
  if ($("bloco-mapa").hasAttribute("data-oculto")) return; // a pessoa escolheu não ver o mapa
  $("legenda-mapa").textContent = reta
    ? "A linha reta mostra só a direção geral. O ônibus faz outro caminho."
    : "Caminho do ônibus entre os seus pontos.";
  $("cores").replaceChildren(...Object.entries(TRACOS).filter(([l]) => r.segmentos.includes(l)).map(([, t]) => {
    const li = criar("li");
    const traco = t.tracejado ? ` stroke-dasharray="${t.tracejado.map((n) => n * 5)}"` : "";
    li.innerHTML = `<svg width="36" height="8"><rect width="36" height="8" fill="#fff"/><path d="M0 4h36" stroke="${t.cor}" stroke-width="5"${traco}/></svg>`;
    li.append(t.nome);
    return li;
  }));
  $("erro-mapa").textContent = "Carregando o mapa…";
  try {
    await abrirMapa($("mapa"), pontos, r.segmentos, () => meu === pedidoDeMapa);
    if (meu === pedidoDeMapa) $("erro-mapa").textContent = "";
  } catch (e) {
    if (meu !== pedidoDeMapa) return;
    console.error(e);
    fecharMapa();
    $("mapa").replaceChildren();
    $("erro-mapa").textContent = "O mapa não abriu. A resposta acima continua valendo.";
  }
}

function mudarTela(resultado) {
  $("tela-busca").hidden = resultado;
  $("tela-resultado").hidden = !resultado;
  scrollTo(0, 0);
  $(resultado ? "resposta" : "titulo-busca").focus({ preventScroll: true });
}

function lerViagem() {
  if (modo() === "linha") {
    if (!linha) { buscaLinha.erro("Escolha uma linha para continuar."); buscaLinha.campo.focus(); return null; }
    if (!sentido) { buscaLinha.erro("Esta linha ainda está carregando. Tente de novo em instantes."); buscaLinha.campo.focus(); return null; }
    const [de, ate] = [Number($("embarque").value), Number($("desembarque").value)];
    const para = sentido.circular ? "circular" : `para ${sentido.destino}`;
    const ressalva = linha.estimada ? `Esta linha não está no arquivo da Prefeitura. O trajeto foi reconstruído pelo GPS dos ônibus em ${dataBR(linha.estimada)} e pode ter erros.` : "";
    return { reta: false, ressalva, pontos: pontosDaLinha(sentido, de, ate), texto: `Linha ${linha.numero} ${para}, de ${sentido.paradas[de].nome} até ${sentido.paradas[ate].nome}` };
  }
  for (const [b, t] of [[buscaOrigem, "Escolha de onde você sai."], [buscaDestino, "Escolha para onde você vai."]]) {
    if (!b.escolhido) { b.erro(t); b.campo.focus(); return null; }
  }
  const [de, para] = [buscaOrigem.escolhido, buscaDestino.escolhido];
  const metros = distancia(de, para);
  if (metros < 1000) {
    buscaDestino.erro("Os dois lugares são perto demais para estimar. Escolha um destino a mais de 1 km.");
    buscaDestino.campo.focus();
    return null;
  }
  const ressalva = metros < 4000 ? "Em viagem curta, as curvas pesam mais e esta estimativa erra mais. Se souber a linha, procure por ela." : "";
  return { reta: true, ressalva, pontos: pontosEmReta(de, para), texto: `De ${de.nome} até ${para.nome}` };
}

function enviar(ev) {
  ev.preventDefault();
  const viagem = lerViagem();
  if (!viagem) return;
  const outro = $("quando-outro").checked;
  if (outro && !$("hora").value) {
    mostrarErro($("hora"), $("erro-hora"), "Preencha o dia e a hora.");
    $("hora").focus();
    return;
  }
  const local = outro ? $("hora").value : agoraNoRio();
  const r = calcularViagem(viagem.pontos, new Date(`${local}:00-03:00`));
  guardar();
  const [dia, hora] = local.split("T");
  $("resumo-viagem").textContent = `${viagem.texto}, em ${dataBR(dia)} às ${hora}.`;
  $("ressalva").hidden = !viagem.ressalva;
  $("ressalva").textContent = viagem.ressalva;
  mostrarResultado(r, viagem.reta);
  document.dispatchEvent(new CustomEvent("girassombra:resultado", { detail: { lado: r.lado, viagem: viagemAtual(), texto: viagem.texto } }));
  mudarTela(true);
  mostrarMapa(viagem.pontos, r, viagem.reta);
}

/* ---------- início ---------- */
$("lista-sentidos").addEventListener("change", (e) => escolherSentido(Number(e.target.value)));
$("embarque").addEventListener("change", () => listarDesembarques(Number($("desembarque").value)));
for (const id of ["quando-agora", "quando-outro"]) $(id).addEventListener("change", trocarQuando);
for (const id of ["modo-linha", "modo-reta"]) $(id).addEventListener("change", trocarModo);
$("onde-estou").addEventListener("click", usarOndeEstou);
$("viagem").addEventListener("submit", enviar);
$("voltar").addEventListener("click", () => { pedidoDeMapa++; fecharMapa(); mudarTela(false); });
document.addEventListener("girassombra:abrir", (e) => abrirViagem(e.detail));
trocarQuando();
trocarModo();
try {
  const d = await lerLinhas();
  linhas = d.linhas;
  buscaLinha.carregar(linhas);
  const vencido = agoraNoRio().slice(0, 10) > d.validoAte;
  $("data-dados").textContent = `Dados das linhas de ${dataBR(d.arquivo)}, o arquivo mais recente que a Prefeitura publicou${vencido ? `. O prazo dele acabou em ${dataBR(d.validoAte)}, então alguma linha pode ter mudado` : ""}.`;
  await restaurar();
} catch (e) {
  console.error(e);
  buscaLinha.erro("Não deu para carregar as linhas. Confira a internet e recarregue a página.");
}
