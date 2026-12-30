// Lugares salvos (Casa, Trabalho...) para "Por endereço". Ficam só no aparelho e no código que a pessoa copia.
import { $, abrirFolha, avisar, botao, criar, memoria, prepararFolha, texto, vibrar } from "./base.js";
import { noRioDeJaneiro } from "./link.js";

const CHAVE = "girassombra:lugares", LIMITE = 6;

/** Aceita dado antigo ou colado e devolve só o que serve. */
export function validarLugares(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.filter((l) => l && typeof l === "object" && typeof l.nome === "string" && l.nome.trim() && noRioDeJaneiro(l)).slice(0, LIMITE)
    .map((l) => ({ apelido: texto(l.apelido ?? "", 24) || texto(l.nome, 24), nome: texto(l.nome, 120), bairro: texto(l.bairro ?? "", 60), lat: l.lat, lon: l.lon, ...(l.achado === true && { achado: true }) }));
}
let salvos = validarLugares(memoria.ler(CHAVE));
export const lugares = () => salvos;
const mesmo = (a, b) => a.nome === b.nome && a.lat.toFixed(4) === b.lat.toFixed(4) && a.lon.toFixed(4) === b.lon.toFixed(4);
export const apelidoDe = (l) => salvos.find((s) => mesmo(s, l))?.apelido ?? "";
const ouvintes = [];
export const aoMudarLugares = (f) => { ouvintes.push(f); };
function gravar(lista) {
  salvos = lista;
  memoria.gravar(CHAVE, salvos);
  for (const f of ouvintes) f();
}
/** Junta os que ainda não existem. Devolve quantos entraram. */
export function acrescentarLugares(novos) {
  const antes = salvos.length;
  gravar([...salvos, ...novos.filter((l) => !apelidoDe(l))].slice(0, LIMITE));
  return salvos.length - antes;
}
export function apagarLugar(l) {
  const antes = salvos;
  gravar(salvos.filter((x) => x !== l));
  avisar(`${l.apelido} foi apagado.`, { rotulo: "Desfazer", fazer: () => gravar(antes) });
}

let escolhido = null;
export function salvarLugar(l) {
  if (salvos.length >= LIMITE) { avisar(`Dá para salvar até ${LIMITE} lugares. Apague um em Ajustes, “O que está guardado”.`); return; }
  escolhido = l;
  $("lugar-endereco").textContent = [l.nome, l.bairro].filter(Boolean).join(", ");
  $("lugar-apelido").value = "";
  abrirFolha($("folha-lugar"));
}
export function prepararLugares() {
  prepararFolha($("folha-lugar"));
  const salvar = (apelido) => {
    $("folha-lugar").close();
    vibrar(15);
    gravar([...salvos, ...validarLugares([{ ...escolhido, apelido }])]);
    avisar(`${salvos.at(-1).apelido} ficou salvo neste aparelho.`);
  };
  $("lugar-prontos").append(...["Casa", "Trabalho", "Estudo"].map((n) => botao({ class: "secundario" }, () => salvar(n), n)));
  $("lugar-form").addEventListener("submit", (e) => { e.preventDefault(); salvar($("lugar-apelido").value); });
}

/** Lista de "O que está guardado", com um botão de apagar em cada um. */
export function listaDeLugares() {
  const caixa = criar("div");
  const desenhar = () => caixa.replaceChildren(...(salvos.length
    ? [criar("ul", { class: "lugares" }, ...salvos.map((l) => criar("li", {}, criar("span", {}, criar("b", {}, l.apelido), criar("small", {}, l.nome)), botao({ class: "secundario perigo", "aria-label": `Apagar ${l.apelido}` }, () => apagarLugar(l), "Apagar"))))]
    : [criar("p", { class: "dica" }, "Nenhum. Em “Por endereço”, escolha um lugar e toque em “Salvar este lugar”.")]));
  aoMudarLugares(desenhar);
  desenhar();
  return caixa;
}
