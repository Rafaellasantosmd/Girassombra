// Navegação entre telas pelo endereço (#viagens, #ajustes/leitura...). Assim o botão voltar do celular funciona.
import { $, limparAviso, parado, vibrar } from "./base.js";

/* aba: qual fica marcada embaixo. fundo: quantos passos para dentro, para a tela deslizar para o lado certo. */
const TELAS = {
  buscar: { aba: 0, fundo: 0 }, caminhos: { aba: 0, fundo: 1 }, resultado: { aba: 0, fundo: 2 }, viagens: { aba: 1, fundo: 0 }, ajustes: { aba: 2, fundo: 0 },
  montar: { aba: 2, fundo: 1 },
  "ajustes/aparencia": { aba: 2, fundo: 1 }, "ajustes/leitura": { aba: 2, fundo: 1 }, "ajustes/preferencias": { aba: 2, fundo: 1 },
  "ajustes/instalar": { aba: 2, fundo: 1 }, "ajustes/guardados": { aba: 2, fundo: 1 }, "ajustes/sobre": { aba: 2, fundo: 1 },
};
const idDaTela = (rota) => `tela-${rota.split("/").at(-1)}`;
const entradas = {};
const rolagem = {};
let atual = null;
let rotaDoEndereco = () => null;

/** Avisa quando a tela aparece. A função recebe o endereço completo. */
export const aoEntrar = (rota, f) => { (entradas[rota] ??= []).push(f); };
export const rotaAtual = () => atual;
export const ir = (endereco) => { if (location.hash === endereco) mostrar(); else location.hash = endereco; };
export const trocarEndereco = (endereco) => history.replaceState(null, "", endereco);

function lerRota() {
  const h = location.hash.slice(1);
  if (Object.hasOwn(TELAS, h) && !["resultado", "caminhos"].includes(h)) return h;
  if (/^montar\/\d$/.test(h)) return "montar"; // cada etapa tem endereço, para o voltar do celular
  return (h && rotaDoEndereco(location.hash)) || "buscar";
}

function mostrar() {
  const nova = lerRota(), antiga = atual;
  if (nova === antiga) { for (const f of entradas[nova] ?? []) f(location.hash); return; }
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  if (antiga) { rolagem[antiga] = scrollY; limparAviso(); }
  atual = nova;
  const [a, b] = [TELAS[antiga], TELAS[nova]];
  const volta = a && b.fundo < a.fundo;
  const trocar = () => {
    for (const rota of Object.keys(TELAS)) $(idDaTela(rota)).hidden = rota !== nova;
    document.body.dataset.tela = nova.split("/").at(-1);
    document.querySelectorAll(".abas a").forEach((x, i) => (i === b.aba ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")));
    document.documentElement.style.setProperty("--aba", b.aba);
    for (const f of entradas[nova] ?? []) f(location.hash);
    scrollTo(0, volta ? rolagem[nova] ?? 0 : 0);
    // Na primeira abertura o foco fica no começo da página, como em qualquer site.
    if (antiga) $(idDaTela(nova)).querySelector("h1").focus({ preventScroll: true });
  };
  if (!antiga || parado() || !document.startViewTransition) { trocar(); return; }
  if (a.fundo === b.fundo) vibrar(6);
  document.documentElement.dataset.ida = volta ? "volta" : b.fundo > a.fundo ? "frente" : b.aba > a.aba ? "direita" : "esquerda";
  const t = document.startViewTransition(trocar);
  t.ready.catch(() => {}); // outra troca começou antes desta terminar
  t.finished.finally(() => { if (atual === nova) delete document.documentElement.dataset.ida; });
}

/** @param {(endereco:string) => string|null} qual diz se o endereço é de uma viagem ("resultado") ou de uma busca ("caminhos") */
export function comecar(qual) {
  rotaDoEndereco = qual;
  history.scrollRestoration = "manual";
  document.querySelector(".pular").addEventListener("click", (e) => { e.preventDefault(); $("conteudo").focus(); });
  addEventListener("popstate", mostrar);
  mostrar();
}
