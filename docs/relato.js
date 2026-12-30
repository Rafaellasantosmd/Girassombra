// Aviso de erro: mostra o que vai junto e abre o formulário. Nada sai do aparelho antes do toque da pessoa.
import { $, abrirFolha, avisar, prepararFolha, vibrar } from "./base.js";

/** Formulário do Google que não pede conta. Enquanto estiver vazio, o aviso vai pelo GitHub.
 * endereco: "https://docs.google.com/forms/d/e/.../viewform". campo: "entry.123", a pergunta que recebe os dados da viagem. */
const FORMULARIO = { endereco: "", campo: "" };
const GITHUB = "https://github.com/Rafaellasantosmd/Girassombra/issues/new";

/** Endereço do formulário, ou do GitHub, já com os dados da viagem. @param {string} viagem vazio se o aviso não é de uma viagem @param {{endereco:string, campo:string}} [f] */
export function enderecoDoRelato(viagem, f = FORMULARIO) {
  if (f.endereco) return viagem && f.campo ? `${f.endereco}?${new URLSearchParams({ usp: "pp_url", [f.campo]: viagem })}` : f.endereco;
  return `${GITHUB}?${new URLSearchParams({ title: viagem ? "O lado veio errado" : "Aviso de erro", body: `${viagem ? `${viagem}\n\n` : ""}O que aconteceu:\n` })}`;
}

/** @param {string} [viagem] texto que a pessoa vê antes de enviar */
export function abrirRelato(viagem = "") {
  vibrar();
  $("relato-titulo").textContent = viagem ? "O lado veio errado?" : "Avisar um erro";
  $("relato-viagem").hidden = !viagem;
  $("relato-texto").textContent = viagem;
  $("relato-abrir").href = enderecoDoRelato(viagem);
  $("relato-abrir").textContent = FORMULARIO.endereco ? "Abrir o formulário" : "Escrever no GitHub";
  $("relato-dica").textContent = FORMULARIO.endereco ? "Abre no Google Formulários. Não precisa de conta." : "Precisa de conta no GitHub, e o aviso fica público.";
  abrirFolha($("folha-relato"));
}

export function prepararRelato() {
  prepararFolha($("folha-relato"));
  $("relato-abrir").addEventListener("click", () => $("folha-relato").close());
  $("relato-copiar").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("relato-texto").textContent); $("folha-relato").close(); avisar("Dados da viagem copiados."); } catch { avisar("Este navegador não deixou copiar."); }
  });
  $("sobre-avisar").addEventListener("click", () => abrirRelato());
}
