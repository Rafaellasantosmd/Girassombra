import { LINHAS } from "./dados-exemplo.js";
import { calcularLado, EXEMPLOS } from "./calculo.js";

const $ = (id) => document.getElementById(id);
const CHAVE = "girassombra:viagem";
let linha = null;
let sentido = null;

/* ---------- utilidades ---------- */
const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const porcento = (n) => `${Math.round(n * 100)}%`;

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

/* ---------- formulário ---------- */
function listarLinhas() {
  const termo = semAcento($("busca-linha").value.trim());
  const achadas = LINHAS.filter((l) => semAcento(`${l.numero} ${l.antigo ?? ""} ${l.nome}`).includes(termo));
  $("lista-linhas").replaceChildren(...achadas.map((l) => {
    const o = opcao("linha", `linha-${l.id}`, l.id, criar("b", {}, l.numero), criar("span", {}, l.nome));
    o.firstChild.checked = l === linha;
    return o;
  }));
  if (!achadas.length) $("lista-linhas").append(criar("p", {}, "Nenhuma linha encontrada. Confira o número ou apague a busca."));
  $("contagem").textContent = achadas.length === 1 ? "1 linha encontrada" : `${achadas.length} linhas encontradas`;
}

function escolherLinha(id) {
  linha = LINHAS.find((l) => l.id === id) ?? null;
  if (!linha) return;
  mostrarErro(null, $("erro-linha"), "");
  $("lista-sentidos").replaceChildren(...linha.sentidos.map((s) => opcao("sentido", `sentido-${s.id}`, s.id, criar("span", {}, `Para ${s.destino}`))));
  $("resto").hidden = false;
  escolherSentido(linha.sentidos[0].id);
}

function escolherSentido(id) {
  sentido = linha.sentidos.find((s) => s.id === id) ?? linha.sentidos[0];
  $(`sentido-${sentido.id}`).checked = true;
  const { pontos } = sentido;
  $("embarque").replaceChildren(...pontos.slice(0, -1).map((p, i) => new Option(p, i)));
  listarDesembarques(pontos.length - 1);
}

// Só oferece pontos depois do embarque, então não existe viagem ao contrário.
function listarDesembarques(preferido) {
  const inicio = Number($("embarque").value) + 1;
  $("desembarque").replaceChildren(...sentido.pontos.slice(inicio).map((p, i) => new Option(p, inicio + i)));
  $("desembarque").value = Math.max(preferido, inicio);
}

function trocarQuando() {
  const outro = $("quando-outro").checked;
  $("caixa-hora").hidden = !outro;
  if (outro && !$("hora").value) $("hora").value = agoraNoRio();
  mostrarErro($("hora"), $("erro-hora"), "");
}

/* ---------- memória do aparelho ---------- */
function guardar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ linha: linha?.id, sentido: sentido?.id, embarque: $("embarque").value, desembarque: $("desembarque").value }));
  } catch { /* sem armazenamento, o site segue funcionando */ }
}

function restaurar() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE));
    if (!v || !LINHAS.some((l) => l.id === v.linha)) return;
    escolherLinha(v.linha);
    escolherSentido(v.sentido);
    if (sentido.pontos[v.embarque] && Number(v.embarque) < sentido.pontos.length - 1) $("embarque").value = v.embarque;
    listarDesembarques(sentido.pontos[v.desembarque] ? Number(v.desembarque) : sentido.pontos.length - 1);
  } catch { /* dado antigo ou inválido: começa do zero */ }
}

/* ---------- resultado ---------- */
const TEXTOS = {
  esquerdo: ["Sente do lado esquerdo", "É o lado do motorista, olhando para a frente do ônibus."],
  direito: ["Sente do lado direito", "É o lado oposto ao do motorista, olhando para a frente do ônibus."],
  "tanto-faz": ["Tanto faz o lado", "Os dois lados pegam quase o mesmo sol nesta viagem."],
  "sem-sol": ["Não vai ter sol", "O sol não bate em nenhum lado nesta viagem. Escolha o lugar que quiser."],
  "sem-dados": ["Ainda não temos esta linha", "O trajeto não está nos dados da Prefeitura, então não dá para indicar um lado."],
};

// Ônibus visto de cima, com a frente para o alto. Decorativo: o texto ao lado diz o mesmo.
function desenharOnibus(r) {
  const bom = { esquerdo: r.lado === "esquerdo", direito: r.lado === "direito" };
  const rotulo = { "tanto-faz": "Parecido", "sem-sol": "Sem sol" }[r.lado];
  const bancos = (x, ok) => [0, 1, 2, 3, 4].map((i) => [0, 1].map((j) =>
    `<rect x="${x + j * 25}" y="${76 + i * 31}" width="21" height="23" rx="5" fill="${ok ? "#fff" : "#12181f"}" fill-opacity="${ok ? 1 : 0.28}"/>`).join("")).join("");
  const lado = (x, l) => {
    const ok = bom[l];
    return `<path d="${x < 160 ? "M160 30H112a22 22 0 0 0-22 22v166a14 14 0 0 0 14 14h56z" : "M160 30h48a22 22 0 0 1 22 22v166a14 14 0 0 1-14 14h-56z"}" fill="${ok ? "#0b4da2" : "#fff"}"/>${bancos(x, ok)}`;
  };
  const texto = (x, ancora, l) => `<text x="${x}" y="128" text-anchor="${ancora}" fill="#12181f">${l === "esquerdo" ? "Esquerdo" : "Direito"}</text><text x="${x}" y="150" text-anchor="${ancora}" fill="#12181f">${rotulo ?? (bom[l] ? "Menos sol" : "Mais sol")}</text>`;
  const sol = bom.esquerdo ? 276 : bom.direito ? 44 : null;
  return `<svg viewBox="0 0 320 244" aria-hidden="true" focusable="false">
    ${sol ? `<circle cx="${sol}" cy="66" r="25" fill="#fff" stroke="#12181f" stroke-width="3"/>` : ""}
    <text x="160" y="20" text-anchor="middle" fill="#12181f">Frente</text>
    ${lado(97, "esquerdo")}${lado(174, "direito")}
    <circle cx="121" cy="56" r="9" fill="none" stroke="${bom.esquerdo ? "#fff" : "#12181f"}" stroke-width="4"/>
    <path d="M112 30h96a22 22 0 0 1 22 22v166a14 14 0 0 1-14 14H104a14 14 0 0 1-14-14V52a22 22 0 0 1 22-22z" fill="none" stroke="#12181f" stroke-width="4"/>
    ${texto(80, "end", "esquerdo")}${texto(240, "start", "direito")}</svg>`;
}

function mostrarResultado(r, chave = r.lado) {
  const [titulo, explica] = TEXTOS[r.lado];
  $("resposta").textContent = titulo;
  $("explica").textContent = explica;
  $("etiqueta-exemplo").hidden = !r.exemplo;
  const temDados = r.lado !== "sem-dados";
  $("onibus").innerHTML = temDados ? desenharOnibus(r) : "";
  $("detalhes").hidden = !temDados || r.lado === "sem-sol";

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

  for (const b of $("cenarios").children) b.setAttribute("aria-pressed", String(b.dataset.chave === chave));
}

function mudarTela(resultado) {
  $("tela-busca").hidden = resultado;
  $("tela-resultado").hidden = !resultado;
  scrollTo(0, 0);
  $(resultado ? "resposta" : "titulo-busca").focus({ preventScroll: true });
}

async function enviar(ev) {
  ev.preventDefault();
  if (!linha) {
    mostrarErro(null, $("erro-linha"), "Escolha uma linha para continuar.");
    ($("lista-linhas").querySelector("input") ?? $("busca-linha")).focus();
    return;
  }
  const outro = $("quando-outro").checked;
  if (outro && !$("hora").value) {
    mostrarErro($("hora"), $("erro-hora"), "Preencha o dia e a hora.");
    $("hora").focus();
    return;
  }
  const local = outro ? $("hora").value : agoraNoRio();
  const pedido = {
    linha: linha.id, sentido: sentido.id,
    embarque: Number($("embarque").value), desembarque: Number($("desembarque").value),
    saida: `${local}:00-03:00`,
  };
  guardar();
  const [dia, hora] = local.split("T");
  const [, m, d] = dia.split("-");
  $("resumo-viagem").textContent = `Linha ${linha.numero} para ${sentido.destino}, de ${sentido.pontos[pedido.embarque]} até ${sentido.pontos[pedido.desembarque]}, em ${d}/${m} às ${hora}.`;
  let r;
  try { r = await calcularLado(pedido); } catch (e) { console.error(e); r = { ...EXEMPLOS["sem-dados"], exemplo: false }; }
  mostrarResultado(r);
  mudarTela(true);
}

/* ---------- início ---------- */
const NOMES = { esquerdo: "Lado esquerdo", direito: "Lado direito", "tanto-faz": "Tanto faz", "sem-sol": "Sem sol", "sem-dados": "Linha sem dados" };
$("cenarios").replaceChildren(...Object.keys(EXEMPLOS).map((k) => {
  const b = criar("button", { type: "button", "data-chave": k }, NOMES[k]);
  b.addEventListener("click", () => { mostrarResultado(EXEMPLOS[k], k); scrollTo(0, 0); $("resposta").focus({ preventScroll: true }); });
  return b;
}));
$("busca-linha").addEventListener("input", listarLinhas);
$("busca-linha").addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
$("lista-linhas").addEventListener("change", (e) => escolherLinha(e.target.value));
$("lista-sentidos").addEventListener("change", (e) => escolherSentido(e.target.value));
$("embarque").addEventListener("change", () => listarDesembarques(Number($("desembarque").value)));
for (const id of ["quando-agora", "quando-outro"]) $(id).addEventListener("change", trocarQuando);
$("viagem").addEventListener("submit", enviar);
$("voltar").addEventListener("click", () => mudarTela(false));
restaurar();
listarLinhas();
trocarQuando();
