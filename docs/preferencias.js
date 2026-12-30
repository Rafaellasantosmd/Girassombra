// O que a pessoa escolhe: valores aceitos, padrão, memória e aplicação no site. As telas de escolha ficam em ajustes.js.
import { TEMAS, cssDoTema } from "./temas.js";
import { CENARIOS, FAIXAS } from "./cena.js";
import { MASCOTES, MASCOTE_PADRAO, acharMascote } from "./mascotes.js";
import { memoria, texto, toque } from "./base.js";

const CHAVE = "girassombra:visual", CHAVE_CSS = "girassombra:visual:css";

export const CORES = { "#ffffff": "Branco", "#ffc91f": "Amarelo", "#ff7a1a": "Laranja", "#f0383b": "Vermelho", "#ff5c9e": "Rosa", "#a34ee0": "Roxo", "#1f6fe0": "Azul", "#6fd3ff": "Azul claro", "#12b5a5": "Turquesa", "#2f9e44": "Verde", "#b5e550": "Verde-limão", "#23202e": "Preto" };
export const FAMILIAS = { cartaz: '"Lilita One"', placa: '"Barlow Semi Condensed"', gibi: '"Grandstander"', facil: '"Atkinson Hyperlegible"' };
export const BLOCOS = { horarios: "Em outra hora", barras: "Sol em cada lado", trechos: "Ao longo da viagem", mapa: "Mapa" };
export const OPCOES = {
  tema: { ...Object.fromEntries(Object.entries(TEMAS).map(([k, t]) => [k, t.nome])), meu: "Minhas cores" },
  modo: { auto: "Igual ao aparelho", claro: "Claro", escuro: "Escuro" },
  cenario: CENARIOS, faixa: FAIXAS, letra: { cartaz: "Cartaz", placa: "Placa", gibi: "Gibi", facil: "Fácil de ler" },
  cantos: { reto: "Retos", medio: "Suaves", redondo: "Bem redondos" },
  tamanho: { normal: "Normal", grande: "Grande", enorme: "Enorme" },
  mascote: { ...Object.fromEntries(MASCOTES.map((m) => [m.id, m.nome])), nenhum: "Sem mascote" },
  comecar: { linha: "Pela linha", reta: "Por endereço" },
  abrir: { buscar: "Buscar", viagens: "Minhas viagens" },
};
// "mascote" já foi sim ou não, e um visual pronto o desligava sem avisar. Valor antigo não é um id, então cai no padrão e o mascote volta.
export const PADRAO = {
  tema: "meiodia", corCeu: "#ffd12e", corSombra: "#0b4da2", modo: "auto", cenario: "orla", mascote: MASCOTE_PADRAO,
  onibus: "#ffffff", faixa: "onda", corFaixa: "#1f6fe0", letreiro: "GIRASSOMBRA",
  letra: "cartaz", tamanho: "normal", cantos: "medio", contraste: false, movimento: true, vibracao: true,
  comecar: "linha", abrir: "buscar", clima: true, ordem: "horarios,barras,trechos,mapa", ocultos: "",
};

const ehCor = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
function ordemValida(t) {
  const k = Object.keys(BLOCOS), v = String(t).split(",").filter((x, i, a) => k.includes(x) && a.indexOf(x) === i);
  // Quem escolheu a ordem antes de "Em outra hora" existir recebe o bloco novo no começo.
  return [...(v.includes("horarios") ? [] : ["horarios"]), ...v, ...k.filter((x) => x !== "horarios" && !v.includes(x))].join(",");
}

/** Aceita qualquer coisa, inclusive dado antigo ou colado por outra pessoa, e devolve escolhas válidas. */
export function validar(x) {
  const v = { ...PADRAO };
  if (!x || typeof x !== "object") return v;
  for (const [k, padrao] of Object.entries(PADRAO)) {
    const n = x[k];
    if (n === undefined) continue;
    if (typeof padrao === "boolean") v[k] = n === true;
    else if (k.startsWith("cor") || k === "onibus") { if (ehCor(n)) v[k] = n.toLowerCase(); }
    else if (OPCOES[k]) { if (typeof n === "string" && Object.hasOwn(OPCOES[k], n)) v[k] = n; }
    else if (k === "letreiro") v[k] = texto(n, 18);
    else if (k === "ordem") v[k] = ordemValida(n);
    else if (k === "ocultos") v[k] = String(n).split(",").filter((b) => Object.hasOwn(BLOCOS, b)).join(",");
  }
  return v;
}

let v = validar(memoria.ler(CHAVE));
let passado = [];
const ouvintes = [];
/** Escolhas de agora. Não altere o objeto: use mudar(). */
export const prefs = () => v;
/** O site está no modo escuro agora? */
export const noEscuro = () => v.modo === "escuro" || (v.modo === "auto" && matchMedia("(prefers-color-scheme:dark)").matches);
/** O mascote escolhido, ou null para quem não quer nenhum. */
export const mascoteAtual = (e = v) => (e.mascote === "nenhum" ? null : acharMascote(e.mascote));
export const podeDesfazer = () => passado.length > 0;
export const aoMudar = (f) => { ouvintes.push(f); };

function assumir(novo) {
  v = novo;
  memoria.gravar(CHAVE, v);
  aplicar();
}
/** @param {object} novo só o que muda @param {{junta?:boolean}} [o] junta: não cria um passo novo no desfazer */
export function mudar(novo, { junta = false } = {}) {
  if (!junta) passado = [...passado.slice(-49), v];
  assumir(validar({ ...v, ...novo }));
}
export function desfazer() {
  if (passado.length) assumir(passado.pop());
}

export const coresDoTema = (e = v) => (e.tema === "meu" ? [e.corCeu, e.corSombra] : [TEMAS[e.tema].ceu, TEMAS[e.tema].sombra]);
let folha = document.getElementById("tema-salvo");
export function aplicar() {
  const raiz = document.documentElement, [ceu, sombra] = coresDoTema();
  const css = cssDoTema(ceu, sombra, v.modo, v.contraste)
    + `:root{--titulo:${FAMILIAS[v.letra]},"Barlow Semi Condensed",system-ui,sans-serif;--peso-titulo:${v.letra === "cartaz" ? 400 : 700};--texto:${v.letra === "facil" ? FAMILIAS.facil : "Barlow"},system-ui,sans-serif;--canto:${{ reto: "0", medio: ".8rem", redondo: "1.6rem" }[v.cantos]};font-size:calc(var(--tela,1)*${{ normal: 100, grande: 118, enorme: 137 }[v.tamanho]}%)}`;
  if (!folha) { folha = document.createElement("style"); folha.id = "tema-salvo"; document.head.append(folha); }
  folha.textContent = css;
  memoria.gravar(CHAVE_CSS, css);
  raiz.toggleAttribute("data-parado", !v.movimento);
  raiz.dataset.tamanho = v.tamanho;
  toque.ligado = v.vibracao;
  document.querySelector('meta[name="theme-color"]').setAttribute("content", getComputedStyle(raiz).getPropertyValue("--topo").trim() || ceu);
  for (const f of ouvintes) f(v);
}
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", aplicar);
